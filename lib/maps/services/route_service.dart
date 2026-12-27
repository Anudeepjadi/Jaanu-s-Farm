import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:maplibre_gl/maplibre_gl.dart';
import '../config/map_config.dart';
import '../models/farm_models.dart';
import 'delivery_location_service.dart';

/// Free open-source routing & ETA service powered by OSRM.
///
/// Includes short-lived caching and graceful Haversine fallback when offline
/// or when public rate limits are reached.
class RouteService {
  RouteService({http.Client? client}) : _client = client ?? http.Client();

  final http.Client _client;
  static final Map<String, _CachedRoute> _cache = {};
  static const Duration _cacheTtl = Duration(seconds: 25);

  /// Average urban milk delivery speed used for offline fallback ETA (~24 km/h).
  static const double _fallbackSpeedMetersPerSec = 6.67;

  /// Fetches a driving route between [origin] and [destination].
  Future<RouteResult> getRoute(
    LatLng origin,
    LatLng destination, {
    bool useFallbackOnError = true,
  }) async {
    final key = _cacheKey(origin, destination);
    final cached = _cache[key];
    if (cached != null && DateTime.now().difference(cached.timestamp) < _cacheTtl) {
      return cached.result;
    }

    try {
      // OSRM expects longitude,latitude order
      final uri = Uri.parse(
        '${MapConfig.osrmBaseUrl}/'
        '${origin.longitude},${origin.latitude};'
        '${destination.longitude},${destination.latitude}'
        '?overview=full&geometries=geojson',
      );

      final response = await _client
          .get(uri, headers: {'User-Agent': MapConfig.httpUserAgent})
          .timeout(const Duration(seconds: 7));

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        final routes = data['routes'] as List<dynamic>?;
        if (data['code'] == 'Ok' && routes != null && routes.isNotEmpty) {
          final route = routes.first as Map<String, dynamic>;
          final geometry = route['geometry'] as Map<String, dynamic>?;
          final coords = geometry?['coordinates'] as List<dynamic>? ?? const [];

          final points = coords
              .whereType<List<dynamic>>()
              .where((c) => c.length >= 2)
              .map(
                (c) => LatLng(
                  (c[1] as num).toDouble(),
                  (c[0] as num).toDouble(),
                ),
              )
              .toList();

          if (points.length >= 2) {
            final result = RouteResult(
              points: points,
              distanceMeters: (route['distance'] as num?)?.toDouble() ??
                  DeliveryLocationService.haversineMeters(origin, destination),
              durationSeconds: (route['duration'] as num?)?.toDouble() ??
                  _estimateDuration(origin, destination),
              isEstimatedFallback: false,
            );
            _cache[key] = _CachedRoute(result: result, timestamp: DateTime.now());
            return result;
          }
        }
      }
    } catch (e) {
      debugPrint('RouteService OSRM error: $e');
    }

    if (!useFallbackOnError) {
      throw Exception('Unable to fetch delivery route.');
    }

    return buildFallbackRoute(origin, destination);
  }

  /// Builds a smooth, curved fallback route & realistic ETA without network.
  static RouteResult buildFallbackRoute(LatLng origin, LatLng destination) {
    final straightMeters =
        DeliveryLocationService.haversineMeters(origin, destination);
    // Urban road detour factor ~1.22x
    final roadMeters = straightMeters * 1.22;
    final durationSec = roadMeters / _fallbackSpeedMetersPerSec;

    const segments = 16;
    final points = <LatLng>[];
    for (int i = 0; i <= segments; i++) {
      final t = i / segments;
      final arch = 0.0009 * (4 * t * (1 - t));
      points.add(LatLng(
        origin.latitude + (destination.latitude - origin.latitude) * t + arch,
        origin.longitude +
            (destination.longitude - origin.longitude) * t -
            arch * 0.4,
      ));
    }

    return RouteResult(
      points: points,
      distanceMeters: roadMeters,
      durationSeconds: durationSec,
      isEstimatedFallback: true,
    );
  }

  /// Splits [routePoints] into `[completed, remaining]` at the closest point
  /// to [currentPosition] so the rider leaves a subtle trail behind them.
  static (List<LatLng>, List<LatLng>) splitRouteAtPosition(
    List<LatLng> routePoints,
    LatLng currentPosition,
  ) {
    if (routePoints.length < 2) return (const [], routePoints);

    int closestIndex = 0;
    double closestDist = double.infinity;
    for (int i = 0; i < routePoints.length; i++) {
      final d = DeliveryLocationService.haversineMeters(
        routePoints[i],
        currentPosition,
      );
      if (d < closestDist) {
        closestDist = d;
        closestIndex = i;
      }
    }

    final completed = <LatLng>[
      ...routePoints.sublist(0, closestIndex + 1),
      currentPosition,
    ];
    final remaining = <LatLng>[
      currentPosition,
      if (closestIndex + 1 < routePoints.length)
        ...routePoints.sublist(closestIndex + 1),
    ];
    return (completed, remaining);
  }

  static double _estimateDuration(LatLng a, LatLng b) {
    final meters = DeliveryLocationService.haversineMeters(a, b) * 1.22;
    return meters / _fallbackSpeedMetersPerSec;
  }

  static String _cacheKey(LatLng a, LatLng b) =>
      '${a.latitude.toStringAsFixed(4)},${a.longitude.toStringAsFixed(4)}'
      '->${b.latitude.toStringAsFixed(4)},${b.longitude.toStringAsFixed(4)}';

  static void clearCache() => _cache.clear();
}

class _CachedRoute {
  final RouteResult result;
  final DateTime timestamp;
  const _CachedRoute({required this.result, required this.timestamp});
}
