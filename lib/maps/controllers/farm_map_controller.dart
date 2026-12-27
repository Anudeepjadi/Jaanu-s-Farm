import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/foundation.dart';
import 'package:maplibre_gl/maplibre_gl.dart';
import '../config/map_config.dart';
import '../data/farm_geojson_data.dart';
import '../models/farm_models.dart';
import '../services/delivery_location_service.dart';
import '../services/map_marker_manager.dart';

/// Reusable high-level controller around [MapLibreMapController] providing
/// safe lifecycle handling, smooth camera animations, 3D extrusion layers,
/// GeoJSON overlays, runtime style switching, and custom marker management.
class FarmMapController extends ChangeNotifier {
  FarmMapController({
    FarmMapStyle initialStyle = FarmMapStyle.liberty,
    bool initial3D = true,
  })  : _currentStyle = initialStyle,
        _is3DMode = initial3D;

  static const String sourceBoundary = 'jf_src_boundary';
  static const String sourcePastures = 'jf_src_pastures';
  static const String sourceFarmRoads = 'jf_src_farm_roads';
  static const String sourceStructures = 'jf_src_structures';
  static const String sourceInfraMarkers = 'jf_src_infra_markers';
  static const String sourceCollectionPoints = 'jf_src_collection_points';
  static const String sourceRoutes = 'jf_src_routes';
  static const String sourceVehicles = 'jf_src_vehicles';
  static const String sourceActiveOrders = 'jf_src_active_orders';

  static const String layerBoundaryFill = 'jf_lyr_boundary_fill';
  static const String layerBoundaryLine = 'jf_lyr_boundary_line';
  static const String layerPasturesFill = 'jf_lyr_pastures_fill';
  static const String layerPasturesLine = 'jf_lyr_pastures_line';
  static const String layerFarmRoads = 'jf_lyr_farm_roads';
  static const String layerStructures3D = 'jf_lyr_structures_3d';
  static const String layerStructuresFlat = 'jf_lyr_structures_flat';
  static const String layerInfraMarkers = 'jf_lyr_infra_markers';
  static const String layerCollectionPoints = 'jf_lyr_collection_points';
  static const String layerRoutes = 'jf_lyr_routes';
  static const String layerVehicles = 'jf_lyr_vehicles';
  static const String layerActiveOrders = 'jf_lyr_active_orders';

  MapLibreMapController? _mapController;
  final MapMarkerManager markerManager = MapMarkerManager();

  FarmMapStyle _currentStyle;
  bool _is3DMode;
  bool _isStyleLoaded = false;
  bool _isDisposed = false;
  String? _lastError;
  Timer? _orbitTimer;
  bool _isOrbiting = false;

  // Exposed state getters
  MapLibreMapController? get rawController => _mapController;
  FarmMapStyle get currentStyle => _currentStyle;
  bool get is3DMode => _is3DMode;
  bool get isStyleLoaded => _isStyleLoaded && _mapController != null && !_isDisposed;
  bool get isReady => _mapController != null && !_isDisposed;
  bool get isOrbiting => _isOrbiting;
  String? get lastError => _lastError;

  double get currentZoom =>
      _mapController?.cameraPosition?.zoom ?? MapConfig.farmOverviewZoom;
  double get currentBearing => _mapController?.cameraPosition?.bearing ?? 0;
  double get currentTilt => _mapController?.cameraPosition?.tilt ?? 0;
  LatLng? get currentTarget => _mapController?.cameraPosition?.target;

  /// Attaches the native [MapLibreMapController] when `onMapCreated` fires.
  void attach(MapLibreMapController controller) {
    if (_isDisposed) return;
    _mapController = controller;
    _lastError = null;
    notifyListeners();
  }

  /// Marks the active style as loaded and registers all custom marker sprites.
  Future<void> onStyleLoaded() async {
    if (!isReady) return;
    _isStyleLoaded = true;
    _lastError = null;
    markerManager.resetForNewStyle();
    await markerManager.registerAllSprites(_mapController!);
    notifyListeners();
  }

  /// Clears error messages.
  void clearError() {
    _lastError = null;
    notifyListeners();
  }

  /// Switches the basemap style at runtime (e.g., 3D Vector ↔ Satellite).
  Future<void> setStyle(FarmMapStyle style) async {
    if (!isReady || _currentStyle == style) return;
    _currentStyle = style;
    _isStyleLoaded = false;
    notifyListeners();
    try {
      await _mapController!.setStyle(style.styleString);
    } catch (e) {
      _lastError = 'Could not load ${style.label} style. Showing fallback.';
      debugPrint('FarmMapController setStyle error: $e');
      try {
        await _mapController!.setStyle(MapConfig.offlineFallbackStyleJson);
      } catch (_) {}
      notifyListeners();
    }
  }

  // ─── Smooth Camera Animations ─────────────────────────────────────────────

  /// Flies smoothly to a target coordinate with optional zoom, tilt, and bearing.
  Future<void> flyTo(
    LatLng target, {
    double? zoom,
    double? tilt,
    double? bearing,
    Duration duration = const Duration(milliseconds: 900),
  }) async {
    if (!isReady) return;
    stopOrbit();
    try {
      await _mapController!.animateCamera(
        CameraUpdate.newCameraPosition(
          CameraPosition(
            target: target,
            zoom: zoom ?? currentZoom,
            tilt: tilt ?? (_is3DMode ? MapConfig.farm3DPitch : 0),
            bearing: bearing ?? currentBearing,
          ),
        ),
        duration: duration,
      );
    } catch (e) {
      debugPrint('FarmMapController flyTo error: $e');
    }
  }

  /// Fits the camera comfortably around a list of [points].
  Future<void> fitBounds(
    List<LatLng> points, {
    double left = 48,
    double top = 120,
    double right = 48,
    double bottom = 240,
    Duration duration = const Duration(milliseconds: 850),
  }) async {
    if (!isReady || points.isEmpty) return;
    stopOrbit();
    try {
      final bounds = DeliveryLocationService.boundsFromPoints(points);
      await _mapController!.animateCamera(
        CameraUpdate.newLatLngBounds(
          bounds,
          left: left,
          top: top,
          right: right,
          bottom: bottom,
        ),
        duration: duration,
      );
    } catch (e) {
      debugPrint('FarmMapController fitBounds error: $e');
    }
  }

  /// Toggles smoothly between flat 2D overhead and tilted 3D visualization.
  Future<void> toggle3DMode({LatLng? focusTarget}) async {
    _is3DMode = !_is3DMode;
    notifyListeners();
    if (!isReady) return;
    final target = focusTarget ?? currentTarget ?? MapConfig.farmCenter;
    await flyTo(
      target,
      zoom: _is3DMode
          ? math.max(currentZoom, MapConfig.farmOverviewZoom)
          : math.min(currentZoom, 15.8),
      tilt: _is3DMode ? MapConfig.farm3DPitch : 0,
      bearing: _is3DMode ? MapConfig.farm3DBearing : 0,
      duration: const Duration(milliseconds: 800),
    );
  }

  Future<void> zoomIn() async {
    if (!isReady) return;
    try {
      await _mapController!.animateCamera(
        CameraUpdate.zoomIn(),
        duration: const Duration(milliseconds: 280),
      );
    } catch (_) {}
  }

  Future<void> zoomOut() async {
    if (!isReady) return;
    try {
      await _mapController!.animateCamera(
        CameraUpdate.zoomOut(),
        duration: const Duration(milliseconds: 280),
      );
    } catch (_) {}
  }

  Future<void> resetNorth() async {
    if (!isReady) return;
    stopOrbit();
    try {
      await _mapController!.animateCamera(
        CameraUpdate.newCameraPosition(
          CameraPosition(
            target: currentTarget ?? MapConfig.farmCenter,
            zoom: currentZoom,
            tilt: _is3DMode ? MapConfig.farm3DPitch : 0,
            bearing: 0,
          ),
        ),
        duration: const Duration(milliseconds: 600),
      );
    } catch (_) {}
  }

  Future<void> rotateBy(double deltaDegrees) async {
    if (!isReady) return;
    stopOrbit();
    try {
      await _mapController!.animateCamera(
        CameraUpdate.newCameraPosition(
          CameraPosition(
            target: currentTarget ?? MapConfig.farmCenter,
            zoom: currentZoom,
            tilt: currentTilt,
            bearing: (currentBearing + deltaDegrees) % 360,
          ),
        ),
        duration: const Duration(milliseconds: 450),
      );
    } catch (_) {}
  }

  /// Gently orbits the camera around the farm for a cinematic 3D showcase.
  void toggleOrbit({LatLng target = MapConfig.farmCenter}) {
    if (_isOrbiting) {
      stopOrbit();
      return;
    }
    if (!isReady) return;
    _is3DMode = true;
    _isOrbiting = true;
    notifyListeners();

    double bearing = currentBearing;
    _orbitTimer = Timer.periodic(const Duration(milliseconds: 120), (_) {
      if (!isReady || !_isOrbiting) {
        stopOrbit();
        return;
      }
      bearing = (bearing + 1.4) % 360;
      _mapController!.moveCamera(
        CameraUpdate.newCameraPosition(
          CameraPosition(
            target: target,
            zoom: MapConfig.farmOverviewZoom + 0.15,
            tilt: MapConfig.farm3DPitch,
            bearing: bearing,
          ),
        ),
      );
    });
  }

  void stopOrbit() {
    if (!_isOrbiting && _orbitTimer == null) return;
    _orbitTimer?.cancel();
    _orbitTimer = null;
    _isOrbiting = false;
    if (!_isDisposed) notifyListeners();
  }

  // ─── GeoJSON Farm Boundaries, 3D Extrusions & Overlays ────────────────────

  /// Renders Jaanu's Farm boundaries, pastures, internal roads, and 3D buildings.
  Future<void> renderFarmEstate({
    bool showBoundaries = true,
    bool showStructures3D = true,
    bool showInfraMarkers = true,
  }) async {
    if (!isStyleLoaded) return;
    final c = _mapController!;

    // 1. Outer farm boundary polygon
    await _upsertSource(
      sourceBoundary,
      FarmGeoJsonData.zonesToGeoJson([FarmGeoJsonData.farmBoundary]),
    );
    await _ensureFillLayer(
      sourceId: sourceBoundary,
      layerId: layerBoundaryFill,
      properties: const FillLayerProperties(
        fillColor: [Expressions.get, 'color'],
        fillOpacity: 0.16,
      ),
    );
    await _ensureLineLayer(
      sourceId: sourceBoundary,
      layerId: layerBoundaryLine,
      properties: const LineLayerProperties(
        lineColor: [Expressions.get, 'outlineColor'],
        lineWidth: 3.2,
        lineDasharray: [2.5, 1.5],
      ),
    );

    // 2. Grazing pastures
    await _upsertSource(
      sourcePastures,
      FarmGeoJsonData.zonesToGeoJson(FarmGeoJsonData.pastureZones),
    );
    await _ensureFillLayer(
      sourceId: sourcePastures,
      layerId: layerPasturesFill,
      properties: const FillLayerProperties(
        fillColor: [Expressions.get, 'color'],
        fillOpacity: 0.28,
      ),
    );
    await _ensureLineLayer(
      sourceId: sourcePastures,
      layerId: layerPasturesLine,
      properties: const LineLayerProperties(
        lineColor: [Expressions.get, 'outlineColor'],
        lineWidth: 1.6,
      ),
    );

    // 3. Internal paved farm roads
    await _upsertSource(
      sourceFarmRoads,
      FarmGeoJsonData.internalRoadsToGeoJson(),
    );
    await _ensureLineLayer(
      sourceId: sourceFarmRoads,
      layerId: layerFarmRoads,
      properties: const LineLayerProperties(
        lineColor: '#FFFFFF',
        lineWidth: 4.5,
        lineOpacity: 0.85,
        lineCap: 'round',
        lineJoin: 'round',
      ),
    );

    // 4. Farm structures: flat footprint + 3D fill-extrusion
    await _upsertSource(
      sourceStructures,
      FarmGeoJsonData.zonesToGeoJson(FarmGeoJsonData.structures3D),
    );
    await _ensureFillLayer(
      sourceId: sourceStructures,
      layerId: layerStructuresFlat,
      properties: const FillLayerProperties(
        fillColor: [Expressions.get, 'color'],
        fillOpacity: 0.82,
        fillOutlineColor: '#1B5E20',
      ),
    );

    final existingLayers = await c.getLayerIds();
    if (!existingLayers.contains(layerStructures3D)) {
      try {
        await c.addFillExtrusionLayer(
          sourceStructures,
          layerStructures3D,
          const FillExtrusionLayerProperties(
            fillExtrusionColor: [Expressions.get, 'color'],
            fillExtrusionHeight: [Expressions.get, 'height'],
            fillExtrusionBase: [Expressions.get, 'baseHeight'],
            fillExtrusionOpacity: 0.9,
          ),
        );
      } catch (e) {
        debugPrint('FarmMapController addFillExtrusionLayer error: $e');
      }
    }

    // 5. Infrastructure markers
    await markerManager.upsertSymbolLayer(
      controller: c,
      sourceId: sourceInfraMarkers,
      layerId: layerInfraMarkers,
      geoJson:
          FarmGeoJsonData.markersToGeoJson(FarmGeoJsonData.infrastructureMarkers),
      iconSize: 0.64,
      showTextLabel: true,
    );

    await setLayerGroupVisible(
      [
        layerBoundaryFill,
        layerBoundaryLine,
        layerPasturesFill,
        layerPasturesLine,
        layerFarmRoads,
      ],
      showBoundaries,
    );
    await setLayerGroupVisible([layerStructures3D], showStructures3D);
    await setLayerGroupVisible([layerStructuresFlat], showBoundaries);
    await setLayerGroupVisible([layerInfraMarkers], showInfraMarkers);
  }

  /// Renders regional milk collection points.
  Future<void> renderCollectionPoints({
    List<FarmMarkerItem>? points,
    bool visible = true,
  }) async {
    if (!isStyleLoaded) return;
    await markerManager.upsertSymbolLayer(
      controller: _mapController!,
      sourceId: sourceCollectionPoints,
      layerId: layerCollectionPoints,
      geoJson: FarmGeoJsonData.markersToGeoJson(
        points ?? FarmGeoJsonData.milkCollectionPoints,
      ),
      iconSize: 0.6,
      showTextLabel: true,
    );
    await setLayerGroupVisible([layerCollectionPoints], visible);
  }

  /// Renders daily delivery route polylines.
  Future<void> renderDailyRoutes({
    List<DeliveryRoutePlan>? routes,
    bool visible = true,
  }) async {
    if (!isStyleLoaded) return;
    await _upsertSource(
      sourceRoutes,
      FarmGeoJsonData.routesToGeoJson(routes ?? FarmGeoJsonData.dailyRoutes),
    );
    await _ensureLineLayer(
      sourceId: sourceRoutes,
      layerId: layerRoutes,
      properties: const LineLayerProperties(
        lineColor: [Expressions.get, 'color'],
        lineWidth: 4.5,
        lineOpacity: 0.85,
        lineCap: 'round',
        lineJoin: 'round',
      ),
    );
    await setLayerGroupVisible([layerRoutes], visible);
  }

  /// Renders live or fleet delivery vehicles.
  Future<void> renderVehicles(
    List<DeliveryVehicle> vehicles, {
    bool visible = true,
  }) async {
    if (!isStyleLoaded) return;
    await markerManager.upsertSymbolLayer(
      controller: _mapController!,
      sourceId: sourceVehicles,
      layerId: layerVehicles,
      geoJson: FarmGeoJsonData.markersToGeoJson(
        FarmGeoJsonData.vehiclesToMarkers(vehicles),
      ),
      iconSize: 0.66,
      showTextLabel: true,
      rotateWithBearing: false,
    );
    await setLayerGroupVisible([layerVehicles], visible);
  }

  /// Renders active customer order markers for the Admin Dashboard.
  Future<void> renderActiveOrders(
    List<FarmMarkerItem> orderMarkers, {
    bool visible = true,
  }) async {
    if (!isStyleLoaded) return;
    await markerManager.upsertSymbolLayer(
      controller: _mapController!,
      sourceId: sourceActiveOrders,
      layerId: layerActiveOrders,
      geoJson: FarmGeoJsonData.markersToGeoJson(orderMarkers),
      iconSize: 0.58,
      showTextLabel: false,
    );
    await setLayerGroupVisible([layerActiveOrders], visible);
  }

  /// Updates visibility for a group of layer IDs safely.
  Future<void> setLayerGroupVisible(List<String> layerIds, bool visible) async {
    if (!isStyleLoaded) return;
    final existing = await _mapController!.getLayerIds();
    for (final id in layerIds) {
      if (existing.contains(id)) {
        try {
          await _mapController!.setLayerVisibility(id, visible);
        } catch (_) {}
      }
    }
  }

  /// Registers a tap callback for GeoJSON features (markers & 3D polygons).
  void addFeatureTapListener(OnFeatureInteractionCallback callback) {
    _mapController?.onFeatureTapped.add(callback);
  }

  void removeFeatureTapListener(OnFeatureInteractionCallback callback) {
    _mapController?.onFeatureTapped.remove(callback);
  }

  // ─── Internal Layer Helpers ───────────────────────────────────────────────

  Future<void> _upsertSource(
    String sourceId,
    Map<String, dynamic> geoJson,
  ) async {
    if (!isStyleLoaded) return;
    try {
      final existing = await _mapController!.getSourceIds();
      if (existing.contains(sourceId)) {
        await _mapController!.setGeoJsonSource(sourceId, geoJson);
      } else {
        await _mapController!.addGeoJsonSource(sourceId, geoJson);
      }
    } catch (e) {
      debugPrint('FarmMapController _upsertSource($sourceId) error: $e');
    }
  }

  Future<void> _ensureFillLayer({
    required String sourceId,
    required String layerId,
    required FillLayerProperties properties,
  }) async {
    if (!isStyleLoaded) return;
    try {
      final existing = await _mapController!.getLayerIds();
      if (!existing.contains(layerId)) {
        await _mapController!.addFillLayer(sourceId, layerId, properties);
      }
    } catch (e) {
      debugPrint('FarmMapController _ensureFillLayer($layerId) error: $e');
    }
  }

  Future<void> _ensureLineLayer({
    required String sourceId,
    required String layerId,
    required LineLayerProperties properties,
  }) async {
    if (!isStyleLoaded) return;
    try {
      final existing = await _mapController!.getLayerIds();
      if (!existing.contains(layerId)) {
        await _mapController!.addLineLayer(sourceId, layerId, properties);
      }
    } catch (e) {
      debugPrint('FarmMapController _ensureLineLayer($layerId) error: $e');
    }
  }

  @override
  void dispose() {
    _isDisposed = true;
    stopOrbit();
    _mapController = null;
    super.dispose();
  }
}
