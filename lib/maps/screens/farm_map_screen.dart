import 'dart:math' show Point;
import 'package:flutter/material.dart';
import 'package:maplibre_gl/maplibre_gl.dart';
import '../config/map_config.dart';
import '../controllers/farm_map_controller.dart';
import '../data/farm_geojson_data.dart';
import '../models/farm_models.dart';
import '../widgets/map_controls.dart';

/// Interactive 3D MapLibre visualization of Jaanu's Farm featuring boundary
/// polygons, grazing pastures, 3D extruded cattle sheds & milking units,
/// cold storage, dispatch bay, custom markers, and satellite style switching.
class FarmMapScreen extends StatefulWidget {
  const FarmMapScreen({super.key});

  @override
  State<FarmMapScreen> createState() => _FarmMapScreenState();
}

class _FarmMapScreenState extends State<FarmMapScreen> {
  final FarmMapController _controller = FarmMapController(
    initialStyle: FarmMapStyle.liberty,
    initial3D: true,
  );

  bool _showBoundaries = true;
  bool _show3DBuildings = true;
  bool _showMarkers = true;
  bool _isMapLoading = true;
  String? _selectedFilterId = 'all';

  FarmZone? _selectedZone;
  FarmMarkerItem? _selectedMarker;

  @override
  void initState() {
    super.initState();
    _controller.addListener(_onControllerChanged);
  }

  void _onControllerChanged() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _controller.removeListener(_onControllerChanged);
    _controller.dispose();
    super.dispose();
  }

  Future<void> _onMapCreated(MapLibreMapController raw) async {
    _controller.attach(raw);
    _controller.addFeatureTapListener(_handleFeatureTap);
  }

  Future<void> _onStyleLoaded() async {
    await _controller.onStyleLoaded();
    await _controller.renderFarmEstate(
      showBoundaries: _showBoundaries,
      showStructures3D: _show3DBuildings,
      showInfraMarkers: _showMarkers,
    );
    if (mounted) setState(() => _isMapLoading = false);
  }

  void _handleFeatureTap(
    Point<double> point,
    LatLng coordinates,
    String id,
    String layerId,
    Annotation? annotation,
  ) {
    if (!mounted) return;
    _controller.stopOrbit();

    if (layerId == FarmMapController.layerInfraMarkers) {
      final match = FarmGeoJsonData.infrastructureMarkers.where((m) => m.id == id);
      if (match.isNotEmpty) {
        setState(() {
          _selectedMarker = match.first;
          _selectedZone = null;
        });
        _controller.flyTo(match.first.position, zoom: 17.4);
      }
      return;
    }

    if (layerId == FarmMapController.layerStructures3D ||
        layerId == FarmMapController.layerStructuresFlat) {
      final match = FarmGeoJsonData.structures3D.where((z) => z.id == id);
      if (match.isNotEmpty) {
        setState(() {
          _selectedZone = match.first;
          _selectedMarker = null;
        });
        _controller.flyTo(match.first.centroid, zoom: 17.5);
      }
      return;
    }

    if (layerId == FarmMapController.layerPasturesFill) {
      final match = FarmGeoJsonData.pastureZones.where((z) => z.id == id);
      if (match.isNotEmpty) {
        setState(() {
          _selectedZone = match.first;
          _selectedMarker = null;
        });
      }
    }
  }

  Future<void> _jumpToQuickFilter(String id) async {
    setState(() {
      _selectedFilterId = id;
      _selectedZone = null;
      _selectedMarker = null;
    });

    switch (id) {
      case 'all':
        await _controller.flyTo(
          MapConfig.farmCenter,
          zoom: MapConfig.farmOverviewZoom,
          tilt: _controller.is3DMode ? MapConfig.farm3DPitch : 0,
          bearing: _controller.is3DMode ? MapConfig.farm3DBearing : 0,
        );
        break;
      case 'sheds':
        final shed = FarmGeoJsonData.structures3D[0];
        setState(() => _selectedZone = shed);
        await _controller.flyTo(shed.centroid, zoom: 17.7, tilt: 60);
        break;
      case 'milking':
        final unit = FarmGeoJsonData.structures3D[2];
        setState(() => _selectedZone = unit);
        await _controller.flyTo(unit.centroid, zoom: 17.8, tilt: 60);
        break;
      case 'storage':
        final storage = FarmGeoJsonData.structures3D[3];
        setState(() => _selectedZone = storage);
        await _controller.flyTo(storage.centroid, zoom: 17.8, tilt: 60);
        break;
      case 'dispatch':
        final dispatch = FarmGeoJsonData.structures3D[5];
        setState(() => _selectedZone = dispatch);
        await _controller.flyTo(dispatch.centroid, zoom: 17.8, tilt: 58);
        break;
    }
  }

  Future<void> _toggleBoundaries() async {
    setState(() => _showBoundaries = !_showBoundaries);
    await _controller.renderFarmEstate(
      showBoundaries: _showBoundaries,
      showStructures3D: _show3DBuildings,
      showInfraMarkers: _showMarkers,
    );
  }

  Future<void> _toggleMarkers() async {
    setState(() => _showMarkers = !_showMarkers);
    await _controller.setLayerGroupVisible(
      [FarmMapController.layerInfraMarkers],
      _showMarkers,
    );
  }

  Future<void> _toggle3D() async {
    final next3D = !_controller.is3DMode;
    setState(() => _show3DBuildings = next3D);
    await _controller.toggle3DMode(focusTarget: MapConfig.farmCenter);
    await _controller.setLayerGroupVisible(
      [FarmMapController.layerStructures3D],
      next3D,
    );
  }

  @override
  Widget build(BuildContext context) {
    final topPad = MediaQuery.of(context).padding.top;
    final hasSelection = _selectedZone != null || _selectedMarker != null;

    return Scaffold(
      backgroundColor: MapConfig.softGreen,
      body: Stack(
        children: [
          MapLibreMap(
            styleString: _controller.currentStyle.styleString,
            initialCameraPosition: const CameraPosition(
              target: MapConfig.farmCenter,
              zoom: MapConfig.farmOverviewZoom,
              tilt: MapConfig.farm3DPitch,
              bearing: MapConfig.farm3DBearing,
            ),
            compassEnabled: false,
            rotateGesturesEnabled: true,
            tiltGesturesEnabled: true,
            trackCameraPosition: true,
            minMaxZoomPreference: const MinMaxZoomPreference(11, 20),
            onMapCreated: _onMapCreated,
            onStyleLoadedCallback: _onStyleLoaded,
            onMapClick: (_, _) {
              if (hasSelection) {
                setState(() {
                  _selectedZone = null;
                  _selectedMarker = null;
                });
              }
            },
          ),

          // Loading indicator overlay
          if (_isMapLoading)
            Positioned.fill(
              child: Container(
                color: MapConfig.softGreen.withValues(alpha: 0.9),
                child: const Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      CircularProgressIndicator(color: MapConfig.primaryGreen),
                      SizedBox(height: 14),
                      Text(
                        "Loading 3D Jaanu's Farm...",
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          color: MapConfig.primaryGreen,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),

          // Top floating header bar
          Positioned(
            top: topPad + 10,
            left: 14,
            right: 14,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    MapFloatingButton(
                      icon: Icons.arrow_back_rounded,
                      tooltip: 'Back',
                      onTap: () => Navigator.pop(context),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Material(
                        color: Colors.white,
                        elevation: 4,
                        shadowColor: Colors.black.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(24),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 10,
                          ),
                          child: Row(
                            children: [
                              Container(
                                padding: const EdgeInsets.all(6),
                                decoration: const BoxDecoration(
                                  color: MapConfig.softGreen,
                                  shape: BoxShape.circle,
                                ),
                                child: const Icon(
                                  Icons.eco_rounded,
                                  size: 16,
                                  color: MapConfig.primaryGreen,
                                ),
                              ),
                              const SizedBox(width: 10),
                              const Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text(
                                      "Jaanu's Farm 3D",
                                      style: TextStyle(
                                        fontSize: 14,
                                        fontWeight: FontWeight.w800,
                                        color: MapConfig.darkSlate,
                                      ),
                                    ),
                                    Text(
                                      '8.4 Acres • Suraram Organic Dairy',
                                      style: TextStyle(
                                        fontSize: 11,
                                        color: Colors.grey,
                                      ),
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ],
                                ),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 4,
                                ),
                                decoration: BoxDecoration(
                                  color: MapConfig.softGreen,
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: const Text(
                                  'LIVE',
                                  style: TextStyle(
                                    color: MapConfig.primaryGreen,
                                    fontSize: 10,
                                    fontWeight: FontWeight.w900,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                // Quick jump chips
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      FarmFilterChip(
                        label: 'Overview',
                        icon: Icons.landscape_rounded,
                        selected: _selectedFilterId == 'all',
                        onTap: () => _jumpToQuickFilter('all'),
                      ),
                      const SizedBox(width: 8),
                      FarmFilterChip(
                        label: 'Cattle Sheds',
                        icon: Icons.grass_rounded,
                        selected: _selectedFilterId == 'sheds',
                        onTap: () => _jumpToQuickFilter('sheds'),
                      ),
                      const SizedBox(width: 8),
                      FarmFilterChip(
                        label: 'Milking Unit',
                        icon: Icons.local_drink_rounded,
                        selected: _selectedFilterId == 'milking',
                        onTap: () => _jumpToQuickFilter('milking'),
                      ),
                      const SizedBox(width: 8),
                      FarmFilterChip(
                        label: 'Cold Storage',
                        icon: Icons.ac_unit_rounded,
                        selected: _selectedFilterId == 'storage',
                        onTap: () => _jumpToQuickFilter('storage'),
                      ),
                      const SizedBox(width: 8),
                      FarmFilterChip(
                        label: 'Dispatch Bay',
                        icon: Icons.local_shipping_rounded,
                        selected: _selectedFilterId == 'dispatch',
                        onTap: () => _jumpToQuickFilter('dispatch'),
                      ),
                    ],
                  ),
                ),
                if (_controller.lastError != null) ...[
                  const SizedBox(height: 10),
                  MapInfoBanner(
                    icon: Icons.cloud_off_rounded,
                    message: _controller.lastError!,
                    actionLabel: 'Dismiss',
                    onAction: _controller.clearError,
                  ),
                ],
              ],
            ),
          ),

          // Right floating map controls
          Positioned(
            right: 14,
            bottom: hasSelection ? 270 : 185,
            child: FloatingMapControls(
              is3D: _controller.is3DMode,
              isOrbiting: _controller.isOrbiting,
              onToggle3D: _toggle3D,
              onOrbitToggle: () =>
                  _controller.toggleOrbit(target: MapConfig.farmCenter),
              onStyleTap: () => showMapStyleSheet(
                context: context,
                currentStyle: _controller.currentStyle,
                onSelected: _controller.setStyle,
              ),
              onResetNorth: _controller.resetNorth,
              onZoomIn: _controller.zoomIn,
              onZoomOut: _controller.zoomOut,
              onRecenter: () => _jumpToQuickFilter('all'),
            ),
          ),

          // Animated bottom sheet: selected zone/marker OR farm overview card
          AnimatedPositioned(
            duration: const Duration(milliseconds: 320),
            curve: Curves.easeOutCubic,
            left: 0,
            right: 0,
            bottom: 0,
            child: hasSelection
                ? _buildSelectionCard()
                : _buildOverviewCard(),
          ),
        ],
      ),
    );
  }

  Widget _buildOverviewCard() {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(26)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.14),
            blurRadius: 18,
            offset: const Offset(0, -4),
          ),
        ],
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(18, 10, 18, 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  width: 38,
                  height: 4,
                  margin: const EdgeInsets.only(bottom: 12),
                  decoration: BoxDecoration(
                    color: Colors.grey.shade300,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
              Row(
                children: [
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Farm Operations Snapshot',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                            color: MapConfig.darkSlate,
                          ),
                        ),
                        SizedBox(height: 2),
                        Text(
                          'Tap any 3D shed or pin to inspect details',
                          style: TextStyle(fontSize: 11.5, color: Colors.grey),
                        ),
                      ],
                    ),
                  ),
                  _MiniLayerToggle(
                    label: 'Bounds',
                    active: _showBoundaries,
                    onTap: _toggleBoundaries,
                  ),
                  const SizedBox(width: 6),
                  _MiniLayerToggle(
                    label: 'Pins',
                    active: _showMarkers,
                    onTap: _toggleMarkers,
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  const Expanded(
                    child: FarmStatTile(
                      label: 'Daily Yield',
                      value: '2,450 L',
                    ),
                  ),
                  const SizedBox(width: 8),
                  const Expanded(
                    child: FarmStatTile(
                      label: 'Cattle',
                      value: '114 Head',
                      accentColor: Color(0xFF00897B),
                    ),
                  ),
                  const SizedBox(width: 8),
                  const Expanded(
                    child: FarmStatTile(
                      label: 'Chiller Temp',
                      value: '3.8°C',
                      accentColor: Color(0xFF1565C0),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildSelectionCard() {
    final title = _selectedZone?.name ?? _selectedMarker?.title ?? '';
    final subtitle = _selectedZone?.description ?? _selectedMarker?.subtitle ?? '';
    final badge = _selectedMarker?.status ??
        (_selectedZone != null ? '${_selectedZone!.extrusionHeight.toStringAsFixed(0)}m 3D Structure' : '');
    final stats = _selectedZone?.stats ?? _selectedMarker?.details ?? const {};

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(26)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.16),
            blurRadius: 20,
            offset: const Offset(0, -4),
          ),
        ],
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(18, 12, 18, 18),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: MapConfig.softGreen,
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: const Icon(
                      Icons.verified_rounded,
                      color: MapConfig.primaryGreen,
                      size: 22,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          title,
                          style: const TextStyle(
                            fontSize: 16.5,
                            fontWeight: FontWeight.w800,
                            color: MapConfig.darkSlate,
                          ),
                        ),
                        if (badge.isNotEmpty)
                          Container(
                            margin: const EdgeInsets.only(top: 3),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 8,
                              vertical: 2,
                            ),
                            decoration: BoxDecoration(
                              color: MapConfig.softGreen,
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Text(
                              badge,
                              style: const TextStyle(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700,
                                color: MapConfig.primaryGreen,
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close_rounded, color: Colors.grey),
                    onPressed: () => setState(() {
                      _selectedZone = null;
                      _selectedMarker = null;
                    }),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                subtitle,
                style: TextStyle(
                  fontSize: 12.5,
                  color: Colors.grey.shade700,
                  height: 1.4,
                ),
              ),
              if (stats.isNotEmpty) ...[
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: stats.entries.map((e) {
                    return SizedBox(
                      width: (MediaQuery.of(context).size.width - 52) / 2,
                      child: FarmStatTile(label: e.key, value: e.value),
                    );
                  }).toList(),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _MiniLayerToggle extends StatelessWidget {
  final String label;
  final bool active;
  final VoidCallback onTap;

  const _MiniLayerToggle({
    required this.label,
    required this.active,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(14),
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: active ? MapConfig.softGreen : Colors.grey.shade100,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: active ? MapConfig.primaryGreen : Colors.grey.shade300,
          ),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 11,
            fontWeight: FontWeight.w700,
            color: active ? MapConfig.primaryGreen : Colors.grey.shade600,
          ),
        ),
      ),
    );
  }
}
