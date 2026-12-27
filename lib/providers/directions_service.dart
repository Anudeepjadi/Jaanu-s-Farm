import 'package:maplibre_gl/maplibre_gl.dart';
import '../maps/services/route_service.dart';

/// Backwards-compatible wrapper delegating to [RouteService] with MapLibre [LatLng].
class DirectionsService {
  static final RouteService _routeService = RouteService();

  /// Fetches a route between two coordinates using OSRM (open-source, keyless).
  /// Returns a map containing `points` (`List<LatLng>`), `distance` (meters),
  /// and `duration` (seconds).
  static Future<Map<String, dynamic>?> getRoute(
    double originLat,
    double originLng,
    double destLat,
    double destLng,
  ) async {
    try {
      final result = await _routeService.getRoute(
        LatLng(originLat, originLng),
        LatLng(destLat, destLng),
      );
      return {
        'points': result.points,
        'distance': result.distanceMeters,
        'duration': result.durationSeconds,
        'isEstimated': result.isEstimatedFallback,
      };
    } catch (_) {
      return null;
    }
  }
}
