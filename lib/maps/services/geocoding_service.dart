import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:geocoding/geocoding.dart' as platform_geo;
import 'package:http/http.dart' as http;
import 'package:maplibre_gl/maplibre_gl.dart';
import '../config/map_config.dart';
import '../models/farm_models.dart';

/// Free, keyless address search & reverse geocoding via OpenStreetMap Nominatim
/// with platform geocoding fallback.
class GeocodingService {
  GeocodingService({http.Client? client}) : _client = client ?? http.Client();

  final http.Client _client;
  DateTime? _lastReverseRequest;

  /// Forward address search returning structured suggestions.
  Future<List<PlaceSuggestion>> searchAddresses(
    String query, {
    String countryCodes = 'in',
    int limit = 6,
  }) async {
    final trimmed = query.trim();
    if (trimmed.length < 2) return const [];

    try {
      final uri = Uri.parse(
        '${MapConfig.nominatimBaseUrl}/search'
        '?q=${Uri.encodeComponent(trimmed)}'
        '&format=json&addressdetails=1&limit=$limit'
        '&countrycodes=$countryCodes',
      );

      final response = await _client
          .get(uri, headers: {'User-Agent': MapConfig.httpUserAgent})
          .timeout(const Duration(seconds: 7));

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as List<dynamic>;
        return data
            .whereType<Map<String, dynamic>>()
            .map(_parseNominatimPlace)
            .whereType<PlaceSuggestion>()
            .toList();
      }
    } catch (e) {
      debugPrint('GeocodingService search error: $e');
    }
    return const [];
  }

  /// Converts a [LatLng] coordinate into a clean human-readable address.
  Future<String> reverseGeocode(LatLng coords) async {
    // 1. Respect Nominatim rate limit gracefully
    final now = DateTime.now();
    if (_lastReverseRequest != null &&
        now.difference(_lastReverseRequest!) < const Duration(milliseconds: 900)) {
      return _fallbackPlatformReverse(coords);
    }
    _lastReverseRequest = now;

    try {
      final uri = Uri.parse(
        '${MapConfig.nominatimBaseUrl}/reverse'
        '?lat=${coords.latitude}&lon=${coords.longitude}'
        '&format=json&addressdetails=1&zoom=18',
      );
      final response = await _client
          .get(uri, headers: {'User-Agent': MapConfig.httpUserAgent})
          .timeout(const Duration(seconds: 6));

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        final formatted = _formatAddressFromNominatim(data);
        if (formatted.isNotEmpty) return formatted;
      }
    } catch (e) {
      debugPrint('GeocodingService reverse error: $e');
    }

    return _fallbackPlatformReverse(coords);
  }

  Future<String> _fallbackPlatformReverse(LatLng coords) async {
    try {
      final placemarks = await platform_geo.placemarkFromCoordinates(
        coords.latitude,
        coords.longitude,
      );
      if (placemarks.isNotEmpty) {
        final p = placemarks.first;
        final parts = [
          p.name,
          p.street,
          p.subLocality,
          p.locality,
          p.postalCode,
        ]
            .whereType<String>()
            .map((s) => s.trim())
            .where((s) => s.isNotEmpty)
            .toSet()
            .toList();
        if (parts.isNotEmpty) return parts.join(', ');
      }
    } catch (e) {
      debugPrint('Platform geocoding fallback error: $e');
    }
    return '${coords.latitude.toStringAsFixed(5)}, ${coords.longitude.toStringAsFixed(5)}';
  }

  PlaceSuggestion? _parseNominatimPlace(Map<String, dynamic> item) {
    final lat = double.tryParse(item['lat']?.toString() ?? '');
    final lon = double.tryParse(item['lon']?.toString() ?? '');
    final displayName = item['display_name']?.toString() ?? '';
    if (lat == null || lon == null || displayName.isEmpty) return null;

    final segments = displayName.split(',').map((s) => s.trim()).toList();
    final shortTitle = segments.first;
    final subtitle = segments.length > 1
        ? segments.skip(1).take(3).join(', ')
        : displayName;

    return PlaceSuggestion(
      displayName: displayName,
      shortTitle: shortTitle,
      subtitle: subtitle,
      latitude: lat,
      longitude: lon,
      placeType: item['type']?.toString(),
    );
  }

  String _formatAddressFromNominatim(Map<String, dynamic> data) {
    final address = data['address'];
    if (address is Map<String, dynamic>) {
      final parts = [
        address['house_number'],
        address['road'] ?? address['pedestrian'] ?? address['neighbourhood'],
        address['suburb'] ?? address['village'] ?? address['residential'],
        address['city_district'] ?? address['city'] ?? address['town'],
        address['postcode'],
      ]
          .whereType<String>()
          .map((s) => s.trim())
          .where((s) => s.isNotEmpty)
          .toSet()
          .toList();
      if (parts.isNotEmpty) return parts.join(', ');
    }
    return data['display_name']?.toString() ?? '';
  }
}
