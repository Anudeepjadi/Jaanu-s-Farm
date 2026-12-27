import 'dart:async';
import 'dart:math' as math;
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_database/firebase_database.dart';
import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';
import 'package:maplibre_gl/maplibre_gl.dart';
import '../../firebase_service.dart';
import '../../location_service.dart';
import '../models/farm_models.dart';

/// Result of checking or requesting device location permission.
enum LocationPermissionStatus {
  granted,
  denied,
  deniedForever,
  serviceDisabled,
}

/// Manages live GPS location, permissions, smooth marker math, and Firebase
/// Realtime Database sync for milk deliveries and saved customer addresses.
class DeliveryLocationService {
  DeliveryLocationService({FirebaseService? firebaseService})
      : _firebaseService = firebaseService;

  FirebaseService? _firebaseService;

  FirebaseService? get _safeFirebaseService {
    if (_firebaseService != null) return _firebaseService;
    if (Firebase.apps.isEmpty) return null;
    try {
      _firebaseService = FirebaseService();
      return _firebaseService;
    } catch (e) {
      debugPrint('DeliveryLocationService Firebase unavailable: $e');
      return null;
    }
  }

  DatabaseReference? get _safeDbRef {
    if (Firebase.apps.isEmpty) return null;
    try {
      return FirebaseDatabase.instanceFor(
        app: Firebase.app(),
        databaseURL:
            'https://jaanu-s-farm-default-rtdb.asia-southeast1.firebasedatabase.app',
      ).ref();
    } catch (e) {
      debugPrint('DeliveryLocationService DB unavailable: $e');
      return null;
    }
  }

  // ─── Permissions & Device Location ────────────────────────────────────────

  /// Checks and optionally requests location permissions.
  static Future<LocationPermissionStatus> ensurePermission({
    bool requestIfDenied = true,
  }) async {
    try {
      final serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) {
        return LocationPermissionStatus.serviceDisabled;
      }

      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied && requestIfDenied) {
        permission = await Geolocator.requestPermission();
      }

      if (permission == LocationPermission.denied) {
        return LocationPermissionStatus.denied;
      }
      if (permission == LocationPermission.deniedForever) {
        return LocationPermissionStatus.deniedForever;
      }
      return LocationPermissionStatus.granted;
    } catch (e) {
      debugPrint('Permission check error: $e');
      return LocationPermissionStatus.denied;
    }
  }

  /// Opens the OS app settings screen so the user can grant permissions.
  static Future<bool> openAppSettings() => Geolocator.openAppSettings();

  /// Opens device location settings when GPS is switched off.
  static Future<bool> openLocationSettings() =>
      Geolocator.openLocationSettings();

  /// Returns current device position as a MapLibre [LatLng], or null.
  static Future<LatLng?> getCurrentLatLng() async {
    final pos = await LocationService.getCurrentPosition();
    if (pos == null) return null;
    return LatLng(pos.latitude, pos.longitude);
  }

  /// Starts live device GPS broadcasting to Firebase for [orderId].
  Future<bool> startRiderBroadcast(String orderId) async {
    final started = await LocationService.startTracking((Position pos) async {
      await _safeFirebaseService?.updateDeliveryPartnerLocation(
        orderId: orderId,
        latitude: pos.latitude,
        longitude: pos.longitude,
      );
    });
    if (started) {
      await updateOrderStatus(orderId, DeliveryStatus.dispatched);
    }
    return started;
  }

  /// Stops live device GPS broadcasting and clears the live coordinate node.
  Future<void> stopRiderBroadcast(String? orderId) async {
    await LocationService.stopTracking();
    if (orderId != null && orderId.isNotEmpty) {
      await _safeFirebaseService?.clearDeliveryPartnerLocation(orderId);
    }
  }

  // ─── Firebase Real-Time Order & Rider Streams ─────────────────────────────

  /// Streams live rider coordinates from `deliveries/{orderId}/partnerLocation`.
  Stream<LatLng?> streamRiderLocation(String orderId) {
    final service = _safeFirebaseService;
    if (service == null || orderId.isEmpty) {
      return Stream<LatLng?>.value(null);
    }
    return service
        .streamDeliveryPartnerLocation(orderId)
        .map((coords) {
          if (coords == null) return null;
          final lat = coords['lat'];
          final lng = coords['lng'];
          if (lat == null || lng == null) return null;
          return LatLng(lat, lng);
        })
        .handleError((Object e) {
          debugPrint('Rider location stream error: $e');
        });
  }

  /// Streams live order document from Firebase RTDB.
  Stream<Map<String, dynamic>?> streamOrder(String orderId) {
    final service = _safeFirebaseService;
    if (service == null || orderId.isEmpty) {
      return Stream<Map<String, dynamic>?>.value(null);
    }
    return service.streamOrder(orderId).handleError((Object e) {
      debugPrint('Order stream error: $e');
    });
  }

  /// Streams all orders for the Admin Dashboard.
  Stream<List<Map<String, dynamic>>> streamAllOrders() {
    final service = _safeFirebaseService;
    if (service == null) return Stream.value(const []);
    return service.getAllOrders().handleError((Object e) {
      debugPrint('Admin orders stream error: $e');
    });
  }

  /// Streams all active delivery rider coordinates across orders (`deliveries`).
  Stream<Map<String, LatLng>> streamActiveFleetLocations() {
    final db = _safeDbRef;
    if (db == null) return Stream.value(const {});
    return db.child('deliveries').onValue.map((event) {
      final raw = event.snapshot.value;
      if (raw == null || raw is! Map) return <String, LatLng>{};
      final result = <String, LatLng>{};
      raw.forEach((key, value) {
        if (value is Map && value['partnerLocation'] is Map) {
          final loc = value['partnerLocation'] as Map;
          final lat = (loc['lat'] as num?)?.toDouble();
          final lng = (loc['lng'] as num?)?.toDouble();
          if (lat != null && lng != null) {
            result[key.toString()] = LatLng(lat, lng);
          }
        }
      });
      return result;
    }).handleError((Object e) {
      debugPrint('Fleet stream error: $e');
    });
  }

  /// Updates the order status in Firebase using normalized [DeliveryStatus].
  Future<void> updateOrderStatus(String orderId, DeliveryStatus status) async {
    await _safeFirebaseService?.updateOrderStatus(orderId, status.firebaseValue);
  }

  /// Pushes a single rider position (used by rider apps or admin simulator).
  Future<void> pushRiderLocation({
    required String orderId,
    required double latitude,
    required double longitude,
  }) async {
    await _safeFirebaseService?.updateDeliveryPartnerLocation(
      orderId: orderId,
      latitude: latitude,
      longitude: longitude,
    );
  }

  // ─── Saved Customer Addresses (Firebase RTDB) ─────────────────────────────

  /// Loads saved addresses for the currently authenticated Firebase user.
  Future<List<SavedAddress>> fetchSavedAddresses() async {
    final db = _safeDbRef;
    final uid = Firebase.apps.isNotEmpty
        ? FirebaseAuth.instance.currentUser?.uid
        : null;
    if (db == null || uid == null) return const [];

    try {
      final snap = await db.child('users').child(uid).child('addresses').get();
      if (!snap.exists || snap.value is! Map) return const [];
      final map = snap.value as Map;
      return map.entries
          .where((e) => e.value is Map)
          .map(
            (e) => SavedAddress.fromMap(
              e.key.toString(),
              e.value as Map<dynamic, dynamic>,
            ),
          )
          .toList()
        ..sort((a, b) => b.updatedAtMillis.compareTo(a.updatedAtMillis));
    } catch (e) {
      debugPrint('Fetch saved addresses error: $e');
      return const [];
    }
  }

  /// Persists or updates a saved address under `users/{uid}/addresses/{id}`.
  Future<void> saveAddress(SavedAddress address) async {
    final db = _safeDbRef;
    final uid = Firebase.apps.isNotEmpty
        ? FirebaseAuth.instance.currentUser?.uid
        : null;
    if (db == null || uid == null) return;
    try {
      await db
          .child('users')
          .child(uid)
          .child('addresses')
          .child(address.id)
          .set(address.toMap());
    } catch (e) {
      debugPrint('Save address error: $e');
    }
  }

  /// Deletes a saved address from Firebase RTDB.
  Future<void> deleteAddress(String addressId) async {
    final db = _safeDbRef;
    final uid = Firebase.apps.isNotEmpty
        ? FirebaseAuth.instance.currentUser?.uid
        : null;
    if (db == null || uid == null) return;
    try {
      await db
          .child('users')
          .child(uid)
          .child('addresses')
          .child(addressId)
          .remove();
    } catch (e) {
      debugPrint('Delete address error: $e');
    }
  }

  // ─── Smooth Marker Interpolation & Geo Math ───────────────────────────────

  /// Linearly interpolates between [from] and [to] at progress [t] in `[0, 1]`.
  static LatLng interpolate(LatLng from, LatLng to, double t) {
    final clamped = t.clamp(0.0, 1.0);
    return LatLng(
      from.latitude + (to.latitude - from.latitude) * clamped,
      from.longitude + (to.longitude - from.longitude) * clamped,
    );
  }

  /// Computes compass bearing in degrees `[0, 360)` from [from] to [to].
  static double computeBearing(LatLng from, LatLng to) {
    final lat1 = _degToRad(from.latitude);
    final lat2 = _degToRad(to.latitude);
    final dLng = _degToRad(to.longitude - from.longitude);

    final y = math.sin(dLng) * math.cos(lat2);
    final x = math.cos(lat1) * math.sin(lat2) -
        math.sin(lat1) * math.cos(lat2) * math.cos(dLng);
    final brng = _radToDeg(math.atan2(y, x));
    return (brng + 360.0) % 360.0;
  }

  /// Haversine straight-line distance in meters between [a] and [b].
  static double haversineMeters(LatLng a, LatLng b) {
    const double earthRadiusM = 6371000.0;
    final dLat = _degToRad(b.latitude - a.latitude);
    final dLng = _degToRad(b.longitude - a.longitude);
    final lat1 = _degToRad(a.latitude);
    final lat2 = _degToRad(b.latitude);

    final h = math.sin(dLat / 2) * math.sin(dLat / 2) +
        math.cos(lat1) *
            math.cos(lat2) *
            math.sin(dLng / 2) *
            math.sin(dLng / 2);
    final c = 2 * math.atan2(math.sqrt(h), math.sqrt(1 - h));
    return earthRadiusM * c;
  }

  /// Computes a bounding box containing all [points] with a small safety pad.
  static LatLngBounds boundsFromPoints(List<LatLng> points) {
    assert(points.isNotEmpty, 'boundsFromPoints requires at least one point');
    double minLat = points.first.latitude;
    double maxLat = points.first.latitude;
    double minLng = points.first.longitude;
    double maxLng = points.first.longitude;

    for (final p in points) {
      if (p.latitude < minLat) minLat = p.latitude;
      if (p.latitude > maxLat) maxLat = p.latitude;
      if (p.longitude < minLng) minLng = p.longitude;
      if (p.longitude > maxLng) maxLng = p.longitude;
    }

    // Prevent zero-area bounds crashes when all points coincide
    const minSpan = 0.002;
    if ((maxLat - minLat).abs() < minSpan) {
      minLat -= minSpan / 2;
      maxLat += minSpan / 2;
    }
    if ((maxLng - minLng).abs() < minSpan) {
      minLng -= minSpan / 2;
      maxLng += minSpan / 2;
    }

    return LatLngBounds(
      southwest: LatLng(minLat, minLng),
      northeast: LatLng(maxLat, maxLng),
    );
  }

  static double _degToRad(double deg) => deg * (math.pi / 180.0);
  static double _radToDeg(double rad) => rad * (180.0 / math.pi);
}
