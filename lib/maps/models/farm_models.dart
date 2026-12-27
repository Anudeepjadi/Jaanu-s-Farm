import 'package:flutter/material.dart';
import 'package:maplibre_gl/maplibre_gl.dart';

/// Standardized milk delivery statuses shown across tracking UI.
enum DeliveryStatus {
  preparing,
  dispatched,
  onTheWay,
  delivered,
  cancelled,
}

extension DeliveryStatusExt on DeliveryStatus {
  String get label {
    switch (this) {
      case DeliveryStatus.preparing:
        return 'Preparing';
      case DeliveryStatus.dispatched:
        return 'Dispatched';
      case DeliveryStatus.onTheWay:
        return 'On the Way';
      case DeliveryStatus.delivered:
        return 'Delivered';
      case DeliveryStatus.cancelled:
        return 'Cancelled';
    }
  }

  String get subtitle {
    switch (this) {
      case DeliveryStatus.preparing:
        return 'Chilling & sealing fresh milk at Jaanu\'s Farm';
      case DeliveryStatus.dispatched:
        return 'Picked up by delivery partner & departing farm';
      case DeliveryStatus.onTheWay:
        return 'Rider is heading straight to your doorstep';
      case DeliveryStatus.delivered:
        return 'Fresh milk delivered safely to your location';
      case DeliveryStatus.cancelled:
        return 'This order was cancelled';
    }
  }

  /// Firebase status string compatible with existing Jaanu's Farm orders.
  String get firebaseValue {
    switch (this) {
      case DeliveryStatus.preparing:
        return 'Preparing';
      case DeliveryStatus.dispatched:
        return 'Dispatched';
      case DeliveryStatus.onTheWay:
        return 'On the Way';
      case DeliveryStatus.delivered:
        return 'Delivered';
      case DeliveryStatus.cancelled:
        return 'Cancelled';
    }
  }

  int get stepIndex {
    switch (this) {
      case DeliveryStatus.preparing:
        return 0;
      case DeliveryStatus.dispatched:
        return 1;
      case DeliveryStatus.onTheWay:
        return 2;
      case DeliveryStatus.delivered:
        return 3;
      case DeliveryStatus.cancelled:
        return -1;
    }
  }

  Color get color {
    switch (this) {
      case DeliveryStatus.preparing:
        return const Color(0xFFF57C00);
      case DeliveryStatus.dispatched:
        return const Color(0xFF00897B);
      case DeliveryStatus.onTheWay:
        return const Color(0xFF1565C0);
      case DeliveryStatus.delivered:
        return const Color(0xFF2E7D32);
      case DeliveryStatus.cancelled:
        return const Color(0xFFC62828);
    }
  }

  IconData get icon {
    switch (this) {
      case DeliveryStatus.preparing:
        return Icons.inventory_2_outlined;
      case DeliveryStatus.dispatched:
        return Icons.outbound_rounded;
      case DeliveryStatus.onTheWay:
        return Icons.electric_moped_rounded;
      case DeliveryStatus.delivered:
        return Icons.verified_rounded;
      case DeliveryStatus.cancelled:
        return Icons.cancel_outlined;
    }
  }

  /// Maps legacy and new Firebase status strings to [DeliveryStatus].
  static DeliveryStatus fromString(String? raw) {
    final normalized = (raw ?? '').trim().toLowerCase();
    switch (normalized) {
      case 'placed':
      case 'processing':
      case 'preparing':
      case 'confirmed':
        return DeliveryStatus.preparing;
      case 'picked up':
      case 'dispatched':
      case 'packed':
        return DeliveryStatus.dispatched;
      case 'on the way':
      case 'out for delivery':
      case 'in transit':
        return DeliveryStatus.onTheWay;
      case 'delivered':
      case 'completed':
        return DeliveryStatus.delivered;
      case 'cancelled':
      case 'canceled':
        return DeliveryStatus.cancelled;
      default:
        return DeliveryStatus.preparing;
    }
  }
}

/// Categories for farm zones and 3D extruded structures.
enum FarmZoneCategory {
  boundary,
  pasture,
  cattleShed,
  milkingUnit,
  coldStorage,
  processing,
  dispatchBay,
  warehouse,
  waterUtility,
  biogas,
}

/// A polygon zone or 3D structure inside Jaanu's Farm.
class FarmZone {
  final String id;
  final String name;
  final String shortLabel;
  final String description;
  final FarmZoneCategory category;
  final List<LatLng> polygon;
  final String colorHex;
  final String outlineHex;
  final double extrusionHeight; // meters (0 for flat zones)
  final double baseHeight;
  final double fillOpacity;
  final Map<String, String> stats;

  const FarmZone({
    required this.id,
    required this.name,
    required this.shortLabel,
    required this.description,
    required this.category,
    required this.polygon,
    required this.colorHex,
    required this.outlineHex,
    this.extrusionHeight = 0,
    this.baseHeight = 0,
    this.fillOpacity = 0.25,
    this.stats = const {},
  });

  bool get is3DStructure => extrusionHeight > 0;

  LatLng get centroid {
    if (polygon.isEmpty) return const LatLng(0, 0);
    double sumLat = 0;
    double sumLng = 0;
    final count = polygon.length > 1 && polygon.first == polygon.last
        ? polygon.length - 1
        : polygon.length;
    for (int i = 0; i < count; i++) {
      sumLat += polygon[i].latitude;
      sumLng += polygon[i].longitude;
    }
    return LatLng(sumLat / count, sumLng / count);
  }

  /// Ensures closed ring in GeoJSON `[lng, lat]` order.
  List<List<double>> get geoJsonRing {
    final coords =
        polygon.map((p) => <double>[p.longitude, p.latitude]).toList();
    if (coords.isNotEmpty &&
        (coords.first[0] != coords.last[0] ||
            coords.first[1] != coords.last[1])) {
      coords.add(List<double>.from(coords.first));
    }
    return coords;
  }

  Map<String, dynamic> toGeoJsonFeature() => {
        'type': 'Feature',
        'id': id,
        'properties': {
          'id': id,
          'name': name,
          'shortLabel': shortLabel,
          'category': category.name,
          'color': colorHex,
          'outlineColor': outlineHex,
          'height': extrusionHeight,
          'baseHeight': baseHeight,
          'opacity': fillOpacity,
          'description': description,
        },
        'geometry': {
          'type': 'Polygon',
          'coordinates': [geoJsonRing],
        },
      };
}

/// Interactive marker displayed on MapLibre symbol layers.
class FarmMarkerItem {
  final String id;
  final String title;
  final String subtitle;
  final String category;
  final String iconKey;
  final LatLng position;
  final String status;
  final String colorHex;
  final double bearing;
  final Map<String, String> details;

  const FarmMarkerItem({
    required this.id,
    required this.title,
    required this.subtitle,
    required this.category,
    required this.iconKey,
    required this.position,
    this.status = 'Active',
    this.colorHex = '#1B5E20',
    this.bearing = 0,
    this.details = const {},
  });

  Map<String, dynamic> toGeoJsonFeature() => {
        'type': 'Feature',
        'id': id,
        'properties': {
          'id': id,
          'title': title,
          'subtitle': subtitle,
          'category': category,
          'iconKey': iconKey,
          'status': status,
          'color': colorHex,
          'bearing': bearing,
        },
        'geometry': {
          'type': 'Point',
          'coordinates': [position.longitude, position.latitude],
        },
      };
}

/// Delivery vehicle shown on the Admin Dashboard map.
class DeliveryVehicle {
  final String id;
  final String name;
  final String driverName;
  final String plateNumber;
  final String vehicleType; // e.g., 'E-Scooter', 'Chiller Van'
  final String phone;
  final LatLng position;
  final double bearing;
  final String status; // 'En Route', 'Loading', 'Idle'
  final int activeOrders;
  final double loadLiters;
  final double capacityLiters;

  const DeliveryVehicle({
    required this.id,
    required this.name,
    required this.driverName,
    required this.plateNumber,
    required this.vehicleType,
    required this.phone,
    required this.position,
    this.bearing = 0,
    required this.status,
    required this.activeOrders,
    required this.loadLiters,
    required this.capacityLiters,
  });

  bool get isVan => vehicleType.toLowerCase().contains('van');
  double get utilization =>
      capacityLiters <= 0 ? 0 : (loadLiters / capacityLiters).clamp(0, 1);

  DeliveryVehicle copyWith({
    LatLng? position,
    double? bearing,
    String? status,
    int? activeOrders,
  }) {
    return DeliveryVehicle(
      id: id,
      name: name,
      driverName: driverName,
      plateNumber: plateNumber,
      vehicleType: vehicleType,
      phone: phone,
      position: position ?? this.position,
      bearing: bearing ?? this.bearing,
      status: status ?? this.status,
      activeOrders: activeOrders ?? this.activeOrders,
      loadLiters: loadLiters,
      capacityLiters: capacityLiters,
    );
  }
}

/// Daily delivery route plan shown on the Admin Dashboard.
class DeliveryRoutePlan {
  final String id;
  final String name;
  final String vehicleId;
  final String driverName;
  final String colorHex;
  final List<LatLng> waypoints;
  final int stopsCount;
  final double distanceKm;
  final int estimatedMinutes;
  final String scheduleWindow;

  const DeliveryRoutePlan({
    required this.id,
    required this.name,
    required this.vehicleId,
    required this.driverName,
    required this.colorHex,
    required this.waypoints,
    required this.stopsCount,
    required this.distanceKm,
    required this.estimatedMinutes,
    required this.scheduleWindow,
  });

  Map<String, dynamic> toGeoJsonFeature() => {
        'type': 'Feature',
        'id': id,
        'properties': {
          'id': id,
          'name': name,
          'driverName': driverName,
          'color': colorHex,
          'stopsCount': stopsCount,
          'distanceKm': distanceKm,
        },
        'geometry': {
          'type': 'LineString',
          'coordinates':
              waypoints.map((p) => <double>[p.longitude, p.latitude]).toList(),
        },
      };
}

/// Label types supported for customer delivery addresses.
enum AddressLabel {
  home,
  office,
  custom,
}

extension AddressLabelExt on AddressLabel {
  String get displayName {
    switch (this) {
      case AddressLabel.home:
        return 'Home';
      case AddressLabel.office:
        return 'Office';
      case AddressLabel.custom:
        return 'Custom';
    }
  }

  IconData get icon {
    switch (this) {
      case AddressLabel.home:
        return Icons.home_rounded;
      case AddressLabel.office:
        return Icons.work_rounded;
      case AddressLabel.custom:
        return Icons.location_on_rounded;
    }
  }

  String get markerIconKey {
    switch (this) {
      case AddressLabel.home:
        return 'customer_home';
      case AddressLabel.office:
        return 'customer_office';
      case AddressLabel.custom:
        return 'customer_pin';
    }
  }

  static AddressLabel fromString(String? value) {
    switch ((value ?? '').toLowerCase()) {
      case 'office':
      case 'work':
        return AddressLabel.office;
      case 'custom':
      case 'other':
        return AddressLabel.custom;
      case 'home':
      default:
        return AddressLabel.home;
    }
  }
}

/// Saved customer delivery address with coordinates and tag.
class SavedAddress {
  final String id;
  final AddressLabel label;
  final String? customLabel;
  final String fullAddress;
  final String? houseOrLandmark;
  final double latitude;
  final double longitude;
  final bool isDefault;
  final int updatedAtMillis;

  const SavedAddress({
    required this.id,
    required this.label,
    this.customLabel,
    required this.fullAddress,
    this.houseOrLandmark,
    required this.latitude,
    required this.longitude,
    this.isDefault = false,
    this.updatedAtMillis = 0,
  });

  LatLng get latLng => LatLng(latitude, longitude);

  String get title {
    if (label == AddressLabel.custom &&
        customLabel != null &&
        customLabel!.trim().isNotEmpty) {
      return customLabel!.trim();
    }
    return label.displayName;
  }

  String get formattedFullAddress {
    if (houseOrLandmark != null && houseOrLandmark!.trim().isNotEmpty) {
      return '${houseOrLandmark!.trim()}, $fullAddress';
    }
    return fullAddress;
  }

  SavedAddress copyWith({
    String? id,
    AddressLabel? label,
    String? customLabel,
    String? fullAddress,
    String? houseOrLandmark,
    double? latitude,
    double? longitude,
    bool? isDefault,
    int? updatedAtMillis,
  }) {
    return SavedAddress(
      id: id ?? this.id,
      label: label ?? this.label,
      customLabel: customLabel ?? this.customLabel,
      fullAddress: fullAddress ?? this.fullAddress,
      houseOrLandmark: houseOrLandmark ?? this.houseOrLandmark,
      latitude: latitude ?? this.latitude,
      longitude: longitude ?? this.longitude,
      isDefault: isDefault ?? this.isDefault,
      updatedAtMillis: updatedAtMillis ?? this.updatedAtMillis,
    );
  }

  Map<String, dynamic> toMap() => {
        'id': id,
        'label': label.name,
        'customLabel': customLabel,
        'fullAddress': fullAddress,
        'houseOrLandmark': houseOrLandmark,
        'latitude': latitude,
        'longitude': longitude,
        'isDefault': isDefault,
        'updatedAtMillis': updatedAtMillis,
      };

  factory SavedAddress.fromMap(String id, Map<dynamic, dynamic> map) {
    return SavedAddress(
      id: id,
      label: AddressLabelExt.fromString(map['label']?.toString()),
      customLabel: map['customLabel']?.toString(),
      fullAddress: map['fullAddress']?.toString() ?? '',
      houseOrLandmark: map['houseOrLandmark']?.toString(),
      latitude: (map['latitude'] as num?)?.toDouble() ?? 17.5082,
      longitude: (map['longitude'] as num?)?.toDouble() ?? 78.4310,
      isDefault: map['isDefault'] == true,
      updatedAtMillis: (map['updatedAtMillis'] as num?)?.toInt() ?? 0,
    );
  }
}

/// Result returned by [RouteService].
class RouteResult {
  final List<LatLng> points;
  final double distanceMeters;
  final double durationSeconds;
  final bool isEstimatedFallback;

  const RouteResult({
    required this.points,
    required this.distanceMeters,
    required this.durationSeconds,
    this.isEstimatedFallback = false,
  });

  String get formattedDistance {
    if (distanceMeters >= 1000) {
      return '${(distanceMeters / 1000).toStringAsFixed(1)} km';
    }
    return '${distanceMeters.toStringAsFixed(0)} m';
  }

  String get formattedEta {
    if (distanceMeters < 80) return 'Arriving now';
    final minutes = (durationSeconds / 60).ceil().clamp(1, 240);
    if (minutes >= 60) {
      final h = minutes ~/ 60;
      final m = minutes % 60;
      return m > 0 ? '${h}h ${m}m' : '${h}h';
    }
    return '$minutes min';
  }
}

/// Autocomplete suggestion returned by [GeocodingService].
class PlaceSuggestion {
  final String displayName;
  final String shortTitle;
  final String subtitle;
  final double latitude;
  final double longitude;
  final String? placeType;

  const PlaceSuggestion({
    required this.displayName,
    required this.shortTitle,
    required this.subtitle,
    required this.latitude,
    required this.longitude,
    this.placeType,
  });

  LatLng get latLng => LatLng(latitude, longitude);
}
