import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:maplibre_gl/maplibre_gl.dart';

/// Available MapLibre basemap styles.
enum FarmMapStyle {
  liberty,
  bright,
  positron,
  satellite,
}

extension FarmMapStyleExt on FarmMapStyle {
  String get label {
    switch (this) {
      case FarmMapStyle.liberty:
        return '3D Vector';
      case FarmMapStyle.bright:
        return 'Bright';
      case FarmMapStyle.positron:
        return 'Clean';
      case FarmMapStyle.satellite:
        return 'Satellite';
    }
  }

  String get description {
    switch (this) {
      case FarmMapStyle.liberty:
        return 'OpenFreeMap 3D buildings & landmarks';
      case FarmMapStyle.bright:
        return 'High-contrast street & terrain map';
      case FarmMapStyle.positron:
        return 'Minimal light delivery tracking map';
      case FarmMapStyle.satellite:
        return 'Aerial imagery with farm overlays';
    }
  }

  IconData get icon {
    switch (this) {
      case FarmMapStyle.liberty:
        return Icons.view_in_ar_rounded;
      case FarmMapStyle.bright:
        return Icons.wb_sunny_outlined;
      case FarmMapStyle.positron:
        return Icons.layers_outlined;
      case FarmMapStyle.satellite:
        return Icons.satellite_alt_rounded;
    }
  }

  String get styleString => MapConfig.styleFor(this);
}

/// Centralized, key-free MapLibre configuration for Jaanu's Farm.
///
/// Any custom or commercial style/routing endpoints can be injected at build
/// time using `--dart-define` so credentials are never hardcoded in source:
/// ```bash
/// flutter run \
///   --dart-define=MAP_VECTOR_STYLE_URL=https://... \
///   --dart-define=MAP_SATELLITE_STYLE_URL=https://... \
///   --dart-define=OSRM_BASE_URL=https://...
/// ```
class MapConfig {
  MapConfig._();

  // Brand palette (clean green & white farm theme)
  static const Color primaryGreen = Color(0xFF1B5E20);
  static const Color secondaryGreen = Color(0xFF2E7D32);
  static const Color accentGreen = Color(0xFF43A047);
  static const Color softGreen = Color(0xFFE8F5E9);
  static const Color mintGreen = Color(0xFF66BB6A);
  static const Color amberAccent = Color(0xFFF57C00);
  static const Color darkSlate = Color(0xFF1A2E1F);

  static const String primaryGreenHex = '#1B5E20';
  static const String secondaryGreenHex = '#2E7D32';
  static const String accentGreenHex = '#43A047';
  static const String routeBlueHex = '#1565C0';

  // Jaanu's Farm HQ coordinates (Suraram, Hyderabad region — matches app address)
  static const LatLng farmCenter = LatLng(17.5082, 78.4310);
  static const LatLng defaultCustomerFallback = LatLng(17.4910, 78.4425);

  static const double farmOverviewZoom = 16.3;
  static const double farm3DPitch = 58.0;
  static const double farm3DBearing = -24.0;
  static const double trackingZoom = 15.2;
  static const double pickerZoom = 16.0;
  static const double adminOverviewZoom = 12.6;

  // OpenFreeMap (free, open-source OSM vector tiles, no API key required)
  static const String _envVectorStyleUrl = String.fromEnvironment(
    'MAP_VECTOR_STYLE_URL',
    defaultValue: 'https://tiles.openfreemap.org/styles/liberty',
  );
  static const String _envBrightStyleUrl = String.fromEnvironment(
    'MAP_BRIGHT_STYLE_URL',
    defaultValue: 'https://tiles.openfreemap.org/styles/bright',
  );
  static const String _envPositronStyleUrl = String.fromEnvironment(
    'MAP_POSITRON_STYLE_URL',
    defaultValue: 'https://tiles.openfreemap.org/styles/positron',
  );
  static const String _envSatelliteStyleUrl = String.fromEnvironment(
    'MAP_SATELLITE_STYLE_URL',
    defaultValue: '',
  );
  static const String _envSatelliteTileUrl = String.fromEnvironment(
    'MAP_SATELLITE_TILE_URL',
    defaultValue:
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  );

  /// Open-source OSRM routing endpoint (override via `--dart-define=OSRM_BASE_URL`).
  static const String osrmBaseUrl = String.fromEnvironment(
    'OSRM_BASE_URL',
    defaultValue: 'https://router.project-osrm.org/route/v1/driving',
  );

  /// OpenStreetMap Nominatim endpoint (no API key; requires User-Agent header).
  static const String nominatimBaseUrl = String.fromEnvironment(
    'NOMINATIM_BASE_URL',
    defaultValue: 'https://nominatim.openstreetmap.org',
  );

  static const String httpUserAgent = 'JaanusFarmDeliveryApp/1.0 (MapLibre)';

  /// Fallback minimal MapLibre style JSON if a remote style fails to load.
  static String get offlineFallbackStyleJson => jsonEncode({
        'version': 8,
        'name': 'Jaanu Farm Offline',
        'sources': {
          'osm': {
            'type': 'raster',
            'tiles': ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            'tileSize': 256,
            'attribution': '© OpenStreetMap contributors',
            'maxzoom': 19,
          },
        },
        'layers': [
          {
            'id': 'bg',
            'type': 'background',
            'paint': {'background-color': '#EEF5EE'},
          },
          {
            'id': 'osm-raster',
            'type': 'raster',
            'source': 'osm',
            'minzoom': 0,
            'maxzoom': 19,
          },
        ],
      });

  /// Builds an inline MapLibre raster style JSON for satellite-style imagery.
  /// If `MAP_SATELLITE_STYLE_URL` is configured at build time, that URL is used.
  static String get satelliteStyleString {
    if (_envSatelliteStyleUrl.isNotEmpty) {
      return _envSatelliteStyleUrl;
    }
    return jsonEncode({
      'version': 8,
      'name': 'Satellite Imagery',
      'sources': {
        'satellite': {
          'type': 'raster',
          'tiles': [_envSatelliteTileUrl],
          'tileSize': 256,
          'maxzoom': 19,
          'attribution': 'Imagery © Esri, Maxar, Earthstar Geographics',
        },
      },
      'layers': [
        {
          'id': 'satellite-bg',
          'type': 'background',
          'paint': {'background-color': '#1B2E1E'},
        },
        {
          'id': 'satellite-layer',
          'type': 'raster',
          'source': 'satellite',
          'minzoom': 0,
          'maxzoom': 19,
        },
      ],
    });
  }

  /// Resolves the MapLibre `styleString` for a given [FarmMapStyle].
  static String styleFor(FarmMapStyle style) {
    switch (style) {
      case FarmMapStyle.liberty:
        return _envVectorStyleUrl;
      case FarmMapStyle.bright:
        return _envBrightStyleUrl;
      case FarmMapStyle.positron:
        return _envPositronStyleUrl;
      case FarmMapStyle.satellite:
        return satelliteStyleString;
    }
  }
}
