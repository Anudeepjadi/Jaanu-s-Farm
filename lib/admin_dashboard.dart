import 'dart:async';
import 'dart:math' show Point;
import 'package:flutter/material.dart';
import 'package:maplibre_gl/maplibre_gl.dart';
import 'delivery_screen.dart';
import 'login_screen.dart';
import 'manage_logins_screen.dart';
import 'maps/config/map_config.dart';
import 'maps/controllers/farm_map_controller.dart';
import 'maps/data/farm_geojson_data.dart';
import 'maps/models/farm_models.dart';
import 'maps/services/delivery_location_service.dart';
import 'maps/widgets/map_controls.dart';

/// Upgraded Farm Admin Dashboard with live MapLibre operations view showing:
/// - Farm location, boundary polygons & 3D infrastructure
/// - Milk collection points
/// - Delivery vehicles (fleet + live Firebase riders)
/// - Daily delivery routes
/// - Active delivery orders with GPS broadcasting & status updates
class AdminDashboard extends StatefulWidget {
  const AdminDashboard({super.key});

  @override
  State<AdminDashboard> createState() => _AdminDashboardState();
}

class _AdminDashboardState extends State<AdminDashboard> {
  final DeliveryLocationService _locationService = DeliveryLocationService();
  final FarmMapController _mapController = FarmMapController(
    initialStyle: FarmMapStyle.liberty,
    initial3D: false,
  );

  int _selectedTab = 0;

  // Map layer toggles
  bool _showBoundaries = true;
  bool _showInfra = true;
  bool _showCollectionPoints = true;
  bool _showVehicles = true;
  bool _showRoutes = true;
  bool _showActiveOrders = true;
  bool _isMapLoading = true;

  // Selected feature detail card
  FarmMarkerItem? _selectedMarker;
  DeliveryRoutePlan? _selectedRoute;

  // Live Firebase state
  List<Map<String, dynamic>> _allOrders = const [];
  Map<String, LatLng> _liveRiderCoords = const {};
  StreamSubscription<List<Map<String, dynamic>>>? _ordersSub;
  StreamSubscription<Map<String, LatLng>>? _fleetSub;

  // Currently broadcasting order (driver mode)
  String? _broadcastingOrderId;
  bool _isGpsActive = false;

  @override
  void initState() {
    super.initState();
    _mapController.addListener(_onMapChanged);
    _subscribeStreams();
  }

  void _onMapChanged() {
    if (mounted) setState(() {});
  }

  void _subscribeStreams() {
    _ordersSub = _locationService.streamAllOrders().listen((orders) {
      if (!mounted) return;
      setState(() => _allOrders = orders);
      _syncDynamicLayers();
    });

    _fleetSub = _locationService.streamActiveFleetLocations().listen((fleet) {
      if (!mounted) return;
      setState(() => _liveRiderCoords = fleet);
      _syncDynamicLayers();
    });
  }

  @override
  void dispose() {
    _ordersSub?.cancel();
    _fleetSub?.cancel();
    _stopBroadcasting();
    _mapController.removeListener(_onMapChanged);
    _mapController.dispose();
    super.dispose();
  }

  List<Map<String, dynamic>> get _activeOrders => _allOrders
      .where((o) {
        final st = DeliveryStatusExt.fromString(o['status']?.toString());
        return st != DeliveryStatus.delivered && st != DeliveryStatus.cancelled;
      })
      .toList();

  double get _totalRevenue => _allOrders.fold<double>(
        0,
        (sum, o) => sum + ((o['total'] as num?)?.toDouble() ?? 0),
      );

  int get _deliveredCount => _allOrders
      .where(
        (o) =>
            DeliveryStatusExt.fromString(o['status']?.toString()) ==
            DeliveryStatus.delivered,
      )
      .length;

  List<DeliveryVehicle> get _combinedVehicles {
    final base = List<DeliveryVehicle>.from(FarmGeoJsonData.fleetVehicles);
    int idx = 1;
    _liveRiderCoords.forEach((orderId, coords) {
      final shortId = orderId.length > 6
          ? orderId.substring(0, 6).toUpperCase()
          : orderId.toUpperCase();
      base.add(
        DeliveryVehicle(
          id: 'live_$orderId',
          name: 'Live Rider #$shortId',
          driverName: 'Firebase GPS $idx',
          plateNumber: 'LIVE',
          vehicleType: 'E-Scooter',
          phone: '',
          position: coords,
          status: 'En Route',
          activeOrders: 1,
          loadLiters: 12,
          capacityLiters: 40,
        ),
      );
      idx++;
    });
    return base;
  }

  List<FarmMarkerItem> get _activeOrderMarkers => _activeOrders
      .where((o) => o['latitude'] != null && o['longitude'] != null)
      .map((order) {
        final id = order['id']?.toString() ?? 'order';
        final shortId = id.length > 8
            ? id.substring(0, 8).toUpperCase()
            : id.toUpperCase();
        final status = DeliveryStatusExt.fromString(order['status']?.toString());
        return FarmMarkerItem(
          id: 'ord_$id',
          title: 'ORD-$shortId',
          subtitle: order['address']?.toString() ?? 'Customer Address',
          category: 'order',
          iconKey: 'order_pin',
          position: LatLng(
            (order['latitude'] as num).toDouble(),
            (order['longitude'] as num).toDouble(),
          ),
          status: status.label,
          details: {
            'Order ID': 'ORD-$shortId',
            'Status': status.label,
            'Total': '₹${((order['total'] as num?)?.toDouble() ?? 0).toStringAsFixed(0)}',
          },
        );
      })
      .toList();

  Future<void> _onMapCreated(MapLibreMapController raw) async {
    _mapController.attach(raw);
    _mapController.addFeatureTapListener(_handleFeatureTap);
  }

  Future<void> _onStyleLoaded() async {
    await _mapController.onStyleLoaded();
    await _syncAllMapLayers();
    if (mounted) setState(() => _isMapLoading = false);
  }

  Future<void> _syncAllMapLayers() async {
    if (!_mapController.isStyleLoaded) return;
    await _mapController.renderFarmEstate(
      showBoundaries: _showBoundaries,
      showStructures3D: _mapController.is3DMode,
      showInfraMarkers: _showInfra,
    );
    await _mapController.renderCollectionPoints(visible: _showCollectionPoints);
    await _mapController.renderDailyRoutes(visible: _showRoutes);
    await _syncDynamicLayers();
  }

  Future<void> _syncDynamicLayers() async {
    if (!_mapController.isStyleLoaded) return;
    await _mapController.renderVehicles(
      _combinedVehicles,
      visible: _showVehicles,
    );
    await _mapController.renderActiveOrders(
      _activeOrderMarkers,
      visible: _showActiveOrders,
    );
  }

  void _handleFeatureTap(
    Point<double> point,
    LatLng coordinates,
    String id,
    String layerId,
    Annotation? annotation,
  ) {
    if (!mounted) return;
    if (layerId == FarmMapController.layerInfraMarkers) {
      final hit = FarmGeoJsonData.infrastructureMarkers.where((m) => m.id == id);
      if (hit.isNotEmpty) {
        setState(() {
          _selectedMarker = hit.first;
          _selectedRoute = null;
        });
      }
      return;
    }
    if (layerId == FarmMapController.layerCollectionPoints) {
      final hit = FarmGeoJsonData.milkCollectionPoints.where((m) => m.id == id);
      if (hit.isNotEmpty) {
        setState(() {
          _selectedMarker = hit.first;
          _selectedRoute = null;
        });
      }
      return;
    }
    if (layerId == FarmMapController.layerVehicles) {
      final hit = FarmGeoJsonData.vehiclesToMarkers(_combinedVehicles)
          .where((m) => m.id == id);
      if (hit.isNotEmpty) {
        setState(() {
          _selectedMarker = hit.first;
          _selectedRoute = null;
        });
      }
      return;
    }
    if (layerId == FarmMapController.layerActiveOrders) {
      final hit = _activeOrderMarkers.where((m) => m.id == id);
      if (hit.isNotEmpty) {
        setState(() {
          _selectedMarker = hit.first;
          _selectedRoute = null;
        });
      }
      return;
    }
    if (layerId == FarmMapController.layerRoutes) {
      final hit = FarmGeoJsonData.dailyRoutes.where((r) => r.id == id);
      if (hit.isNotEmpty) {
        setState(() {
          _selectedRoute = hit.first;
          _selectedMarker = null;
        });
      }
    }
  }

  Future<void> _startBroadcasting(String orderId) async {
    await _stopBroadcasting();
    final started = await _locationService.startRiderBroadcast(orderId);
    if (!started) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Location permission denied. Cannot broadcast GPS.'),
            backgroundColor: Colors.red,
          ),
        );
      }
      return;
    }
    if (mounted) {
      setState(() {
        _broadcastingOrderId = orderId;
        _isGpsActive = true;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text('Live GPS broadcasting started!'),
          backgroundColor: MapConfig.primaryGreen,
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  Future<void> _stopBroadcasting() async {
    await _locationService.stopRiderBroadcast(_broadcastingOrderId);
    if (mounted) {
      setState(() {
        _broadcastingOrderId = null;
        _isGpsActive = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF4F7F4),
      appBar: AppBar(
        backgroundColor: MapConfig.primaryGreen,
        foregroundColor: Colors.white,
        elevation: 0,
        title: const Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              "Jaanu's Farm Admin",
              style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17),
            ),
            Text(
              'Smart Farm & Fleet Operations',
              style: TextStyle(fontSize: 11, color: Colors.white70),
            ),
          ],
        ),
        actions: [
          if (_isGpsActive)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 6),
              child: Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(18),
                ),
                child: const Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.gps_fixed, size: 13, color: MapConfig.primaryGreen),
                    SizedBox(width: 4),
                    Text(
                      'LIVE',
                      style: TextStyle(
                        color: MapConfig.primaryGreen,
                        fontWeight: FontWeight.w900,
                        fontSize: 11,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          IconButton(
            tooltip: 'Manage Users',
            onPressed: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const ManageLoginsScreen()),
            ),
            icon: const Icon(Icons.group_outlined),
          ),
          IconButton(
            tooltip: 'Logout',
            onPressed: () => Navigator.pushReplacement(
              context,
              MaterialPageRoute(builder: (_) => const LoginScreen()),
            ),
            icon: const Icon(Icons.logout_rounded),
          ),
        ],
      ),
      body: Column(
        children: [
          // Compact KPI strip
          Container(
            color: MapConfig.primaryGreen,
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 14),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _headerStat('${_activeOrders.length}', 'Active', Icons.local_shipping),
                _headerStat('${_combinedVehicles.length}', 'Fleet', Icons.electric_moped),
                _headerStat('₹${_totalRevenue.toStringAsFixed(0)}', 'Revenue', Icons.currency_rupee),
                _headerStat('$_deliveredCount', 'Delivered', Icons.verified),
              ],
            ),
          ),

          if (_isGpsActive && _broadcastingOrderId != null)
            _buildBroadcastBanner(),

          Expanded(
            child: IndexedStack(
              index: _selectedTab,
              children: [
                _buildLiveMapTab(),
                _buildOrdersTab(),
                _buildFleetAndRoutesTab(),
              ],
            ),
          ),
        ],
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _selectedTab,
        backgroundColor: Colors.white,
        indicatorColor: MapConfig.softGreen,
        onDestinationSelected: (idx) => setState(() => _selectedTab = idx),
        destinations: [
          const NavigationDestination(
            icon: Icon(Icons.map_outlined),
            selectedIcon: Icon(Icons.map_rounded, color: MapConfig.primaryGreen),
            label: 'Live Map',
          ),
          NavigationDestination(
            icon: Badge(
              label: Text('${_activeOrders.length}'),
              isLabelVisible: _activeOrders.isNotEmpty,
              child: const Icon(Icons.receipt_long_outlined),
            ),
            selectedIcon: Badge(
              label: Text('${_activeOrders.length}'),
              isLabelVisible: _activeOrders.isNotEmpty,
              child: const Icon(Icons.receipt_long_rounded, color: MapConfig.primaryGreen),
            ),
            label: 'Orders',
          ),
          const NavigationDestination(
            icon: Icon(Icons.route_outlined),
            selectedIcon: Icon(Icons.route_rounded, color: MapConfig.primaryGreen),
            label: 'Fleet & Routes',
          ),
        ],
      ),
    );
  }

  Widget _headerStat(String value, String label, IconData icon) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, color: Colors.white70, size: 17),
        const SizedBox(height: 2),
        Text(
          value,
          style: const TextStyle(
            color: Colors.white,
            fontWeight: FontWeight.w900,
            fontSize: 15,
          ),
        ),
        Text(
          label,
          style: const TextStyle(color: Colors.white70, fontSize: 10.5),
        ),
      ],
    );
  }

  Widget _buildBroadcastBanner() {
    final id = _broadcastingOrderId!;
    final shortId =
        id.length > 8 ? id.substring(0, 8).toUpperCase() : id.toUpperCase();
    return Container(
      margin: const EdgeInsets.fromLTRB(14, 10, 14, 0),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: MapConfig.secondaryGreen,
        borderRadius: BorderRadius.circular(14),
      ),
      child: Row(
        children: [
          const Icon(Icons.gps_fixed, color: Colors.white, size: 22),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              'Broadcasting GPS for Order #$shortId',
              style: const TextStyle(
                color: Colors.white,
                fontWeight: FontWeight.bold,
                fontSize: 13,
              ),
            ),
          ),
          ElevatedButton(
            onPressed: _stopBroadcasting,
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.white,
              foregroundColor: MapConfig.primaryGreen,
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
              minimumSize: Size.zero,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
              ),
            ),
            child: const Text('Stop', style: TextStyle(fontWeight: FontWeight.w800)),
          ),
        ],
      ),
    );
  }

  Widget _buildLiveMapTab() {
    return Stack(
      children: [
        MapLibreMap(
          styleString: _mapController.currentStyle.styleString,
          initialCameraPosition: const CameraPosition(
            target: MapConfig.farmCenter,
            zoom: MapConfig.adminOverviewZoom,
          ),
          compassEnabled: false,
          rotateGesturesEnabled: true,
          tiltGesturesEnabled: true,
          trackCameraPosition: true,
          onMapCreated: _onMapCreated,
          onStyleLoadedCallback: _onStyleLoaded,
          onMapClick: (_, _) {
            if (_selectedMarker != null || _selectedRoute != null) {
              setState(() {
                _selectedMarker = null;
                _selectedRoute = null;
              });
            }
          },
        ),

        if (_isMapLoading)
          Positioned.fill(
            child: Container(
              color: MapConfig.softGreen.withValues(alpha: 0.85),
              child: const Center(
                child: CircularProgressIndicator(color: MapConfig.primaryGreen),
              ),
            ),
          ),

        // Layer filter chip bar
        Positioned(
          top: 12,
          left: 12,
          right: 12,
          child: SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                FarmFilterChip(
                  label: 'Farm & Bounds',
                  icon: Icons.fence_rounded,
                  selected: _showBoundaries,
                  onTap: () async {
                    setState(() => _showBoundaries = !_showBoundaries);
                    await _syncAllMapLayers();
                  },
                ),
                const SizedBox(width: 8),
                FarmFilterChip(
                  label: 'Collection (${FarmGeoJsonData.milkCollectionPoints.length})',
                  icon: Icons.storefront_rounded,
                  selected: _showCollectionPoints,
                  selectedColor: const Color(0xFF00796B),
                  onTap: () async {
                    setState(
                      () => _showCollectionPoints = !_showCollectionPoints,
                    );
                    await _mapController.setLayerGroupVisible(
                      [FarmMapController.layerCollectionPoints],
                      _showCollectionPoints,
                    );
                  },
                ),
                const SizedBox(width: 8),
                FarmFilterChip(
                  label: 'Vehicles (${_combinedVehicles.length})',
                  icon: Icons.electric_moped_rounded,
                  selected: _showVehicles,
                  selectedColor: const Color(0xFF1565C0),
                  onTap: () async {
                    setState(() => _showVehicles = !_showVehicles);
                    await _mapController.setLayerGroupVisible(
                      [FarmMapController.layerVehicles],
                      _showVehicles,
                    );
                  },
                ),
                const SizedBox(width: 8),
                FarmFilterChip(
                  label: 'Routes (${FarmGeoJsonData.dailyRoutes.length})',
                  icon: Icons.route_rounded,
                  selected: _showRoutes,
                  selectedColor: const Color(0xFFF57C00),
                  onTap: () async {
                    setState(() => _showRoutes = !_showRoutes);
                    await _mapController.setLayerGroupVisible(
                      [FarmMapController.layerRoutes],
                      _showRoutes,
                    );
                  },
                ),
                const SizedBox(width: 8),
                FarmFilterChip(
                  label: 'Orders (${_activeOrderMarkers.length})',
                  icon: Icons.shopping_bag_rounded,
                  selected: _showActiveOrders,
                  selectedColor: const Color(0xFFD84315),
                  onTap: () async {
                    setState(() => _showActiveOrders = !_showActiveOrders);
                    await _mapController.setLayerGroupVisible(
                      [FarmMapController.layerActiveOrders],
                      _showActiveOrders,
                    );
                  },
                ),
                const SizedBox(width: 8),
                FarmFilterChip(
                  label: 'Infrastructure',
                  icon: Icons.agriculture_rounded,
                  selected: _showInfra,
                  onTap: () async {
                    setState(() => _showInfra = !_showInfra);
                    await _mapController.setLayerGroupVisible(
                      [FarmMapController.layerInfraMarkers],
                      _showInfra,
                    );
                  },
                ),
              ],
            ),
          ),
        ),

        // Floating map controls
        Positioned(
          right: 12,
          bottom: (_selectedMarker != null || _selectedRoute != null) ? 185 : 22,
          child: FloatingMapControls(
            is3D: _mapController.is3DMode,
            onToggle3D: () async {
              await _mapController.toggle3DMode(
                focusTarget: MapConfig.farmCenter,
              );
              await _mapController.setLayerGroupVisible(
                [FarmMapController.layerStructures3D],
                _mapController.is3DMode,
              );
            },
            onStyleTap: () => showMapStyleSheet(
              context: context,
              currentStyle: _mapController.currentStyle,
              onSelected: _mapController.setStyle,
            ),
            onZoomIn: _mapController.zoomIn,
            onZoomOut: _mapController.zoomOut,
            onRecenter: () => _mapController.flyTo(
              MapConfig.farmCenter,
              zoom: MapConfig.adminOverviewZoom,
              tilt: _mapController.is3DMode ? MapConfig.farm3DPitch : 0,
              bearing: 0,
            ),
          ),
        ),

        // Selected item detail card
        if (_selectedMarker != null || _selectedRoute != null)
          Positioned(
            left: 12,
            right: 12,
            bottom: 14,
            child: _buildMapDetailCard(),
          ),
      ],
    );
  }

  Widget _buildMapDetailCard() {
    if (_selectedRoute != null) {
      final route = _selectedRoute!;
      return Material(
        color: Colors.white,
        elevation: 8,
        borderRadius: BorderRadius.circular(20),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(Icons.route_rounded, color: MapConfig.primaryGreen),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      route.name,
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 15,
                      ),
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close, size: 18),
                    onPressed: () => setState(() => _selectedRoute = null),
                  ),
                ],
              ),
              Text(
                'Driver: ${route.driverName} • ${route.scheduleWindow}',
                style: TextStyle(color: Colors.grey.shade600, fontSize: 12),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: FarmStatTile(
                      label: 'Stops',
                      value: '${route.stopsCount} drops',
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: FarmStatTile(
                      label: 'Distance',
                      value: '${route.distanceKm} km',
                      accentColor: const Color(0xFF1565C0),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: FarmStatTile(
                      label: 'Est. Time',
                      value: '${route.estimatedMinutes} min',
                      accentColor: const Color(0xFFF57C00),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      );
    }

    final m = _selectedMarker!;
    return Material(
      color: Colors.white,
      elevation: 8,
      borderRadius: BorderRadius.circular(20),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: MapConfig.softGreen,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Icon(
                    Icons.place_rounded,
                    color: MapConfig.primaryGreen,
                    size: 20,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        m.title,
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 14.5,
                        ),
                      ),
                      Text(
                        m.subtitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 11.5,
                          color: Colors.grey.shade600,
                        ),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.close, size: 18),
                  onPressed: () => setState(() => _selectedMarker = null),
                ),
              ],
            ),
            if (m.details.isNotEmpty) ...[
              const SizedBox(height: 10),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: m.details.entries.map((e) {
                    return Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: SizedBox(
                        width: 120,
                        child: FarmStatTile(label: e.key, value: e.value),
                      ),
                    );
                  }).toList(),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildOrdersTab() {
    final active = _activeOrders;
    final history = _allOrders
        .where((o) {
          final st = DeliveryStatusExt.fromString(o['status']?.toString());
          return st == DeliveryStatus.delivered ||
              st == DeliveryStatus.cancelled;
        })
        .take(10)
        .toList();

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text(
          'Active Delivery Orders',
          style: TextStyle(
            fontSize: 18,
            fontWeight: FontWeight.w800,
            color: MapConfig.darkSlate,
          ),
        ),
        const SizedBox(height: 10),
        if (active.isEmpty)
          Card(
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
            ),
            child: const Padding(
              padding: EdgeInsets.all(28),
              child: Center(
                child: Text(
                  'No active orders right now',
                  style: TextStyle(color: Colors.grey),
                ),
              ),
            ),
          )
        else
          ...active.map(_orderCard),
        if (history.isNotEmpty) ...[
          const SizedBox(height: 18),
          const Text(
            'Recent Completed Orders',
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w800,
              color: MapConfig.darkSlate,
            ),
          ),
          const SizedBox(height: 10),
          ...history.map(_orderCard),
        ],
      ],
    );
  }

  Widget _orderCard(Map<String, dynamic> order) {
    final String orderId = order['id']?.toString() ?? '';
    final String shortId = orderId.length > 8
        ? orderId.substring(0, 8).toUpperCase()
        : orderId.toUpperCase();
    final DeliveryStatus status =
        DeliveryStatusExt.fromString(order['status']?.toString());
    final bool isActive =
        status != DeliveryStatus.delivered && status != DeliveryStatus.cancelled;
    final bool isBroadcastingThis = _broadcastingOrderId == orderId;
    final double total = (order['total'] as num?)?.toDouble() ?? 0;

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: isBroadcastingThis
            ? Border.all(color: MapConfig.primaryGreen, width: 2)
            : Border.all(color: Colors.grey.shade200),
      ),
      padding: const EdgeInsets.all(14),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'ORD-$shortId',
                style: const TextStyle(
                  fontWeight: FontWeight.w800,
                  fontSize: 14.5,
                ),
              ),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: status.color.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Text(
                  status.label,
                  style: TextStyle(
                    color: status.color,
                    fontWeight: FontWeight.w800,
                    fontSize: 11.5,
                  ),
                ),
              ),
            ],
          ),
          const Divider(height: 16),
          Row(
            children: [
              const Icon(Icons.location_on_outlined,
                  size: 16, color: Colors.grey),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  order['address']?.toString() ?? 'No address',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: Colors.grey, fontSize: 12),
                ),
              ),
              Text(
                '₹${total.toStringAsFixed(0)}',
                style: const TextStyle(
                  fontWeight: FontWeight.w900,
                  color: MapConfig.primaryGreen,
                  fontSize: 14.5,
                ),
              ),
            ],
          ),
          if (isActive) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(child: _nextStatusButton(orderId, status)),
                const SizedBox(width: 8),
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: () => Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => DeliveryScreen(
                          orderId: orderId,
                          customerLat: (order['latitude'] as num?)?.toDouble() ??
                              MapConfig.defaultCustomerFallback.latitude,
                          customerLng:
                              (order['longitude'] as num?)?.toDouble() ??
                                  MapConfig.defaultCustomerFallback.longitude,
                        ),
                      ),
                    ),
                    icon: const Icon(Icons.map_rounded, size: 16),
                    label: const Text('Track'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: MapConfig.softGreen,
                      foregroundColor: MapConfig.primaryGreen,
                      elevation: 0,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: isBroadcastingThis
                    ? _stopBroadcasting
                    : () => _startBroadcasting(orderId),
                icon: Icon(
                  isBroadcastingThis ? Icons.gps_off : Icons.gps_fixed,
                  size: 16,
                ),
                label: Text(
                  isBroadcastingThis ? 'Stop Live GPS' : 'Start Live GPS',
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: isBroadcastingThis
                      ? Colors.red.shade600
                      : MapConfig.primaryGreen,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(10),
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _nextStatusButton(String orderId, DeliveryStatus current) {
    const flow = [
      DeliveryStatus.preparing,
      DeliveryStatus.dispatched,
      DeliveryStatus.onTheWay,
      DeliveryStatus.delivered,
    ];
    final idx = flow.indexOf(current);
    final next =
        (idx >= 0 && idx < flow.length - 1) ? flow[idx + 1] : null;
    if (next == null) return const SizedBox.shrink();

    return OutlinedButton(
      onPressed: () => _locationService.updateOrderStatus(orderId, next),
      style: OutlinedButton.styleFrom(
        foregroundColor: MapConfig.primaryGreen,
        side: const BorderSide(color: MapConfig.primaryGreen),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
      child: Text(
        'Mark: ${next.label}',
        overflow: TextOverflow.ellipsis,
        style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700),
      ),
    );
  }

  Widget _buildFleetAndRoutesTab() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text(
          'Daily Delivery Routes',
          style: TextStyle(
            fontSize: 17,
            fontWeight: FontWeight.w800,
            color: MapConfig.darkSlate,
          ),
        ),
        const SizedBox(height: 10),
        ...FarmGeoJsonData.dailyRoutes.map((route) {
          final color = Color(
            int.parse(route.colorHex.replaceFirst('#', '0xFF')),
          );
          return Card(
            margin: const EdgeInsets.only(bottom: 10),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
            ),
            child: ListTile(
              leading: CircleAvatar(
                backgroundColor: color.withValues(alpha: 0.14),
                child: Icon(Icons.route_rounded, color: color),
              ),
              title: Text(
                route.name,
                style: const TextStyle(fontWeight: FontWeight.w800),
              ),
              subtitle: Text(
                '${route.driverName} • ${route.stopsCount} stops • '
                '${route.distanceKm} km • ${route.scheduleWindow}',
                style: const TextStyle(fontSize: 12),
              ),
              trailing: Text(
                '${route.estimatedMinutes}m',
                style: TextStyle(fontWeight: FontWeight.w900, color: color),
              ),
              onTap: () {
                setState(() {
                  _selectedTab = 0;
                  _selectedRoute = route;
                  _selectedMarker = null;
                });
                _mapController.fitBounds(route.waypoints);
              },
            ),
          );
        }),
        const SizedBox(height: 16),
        const Text(
          'Delivery Vehicles',
          style: TextStyle(
            fontSize: 17,
            fontWeight: FontWeight.w800,
            color: MapConfig.darkSlate,
          ),
        ),
        const SizedBox(height: 10),
        ..._combinedVehicles.map((v) {
          return Card(
            margin: const EdgeInsets.only(bottom: 10),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
            ),
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                children: [
                  Row(
                    children: [
                      CircleAvatar(
                        backgroundColor: MapConfig.softGreen,
                        child: Icon(
                          v.isVan
                              ? Icons.local_shipping_rounded
                              : Icons.electric_moped_rounded,
                          color: MapConfig.primaryGreen,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '${v.name} • ${v.driverName}',
                              style: const TextStyle(
                                fontWeight: FontWeight.w800,
                                fontSize: 14,
                              ),
                            ),
                            Text(
                              '${v.vehicleType} • ${v.plateNumber} • ${v.activeOrders} orders',
                              style: TextStyle(
                                fontSize: 11.5,
                                color: Colors.grey.shade600,
                              ),
                            ),
                          ],
                        ),
                      ),
                      TextButton(
                        onPressed: () {
                          setState(() => _selectedTab = 0);
                          _mapController.flyTo(v.position, zoom: 15.5);
                        },
                        child: const Text('Locate'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(6),
                    child: LinearProgressIndicator(
                      value: v.utilization,
                      minHeight: 7,
                      backgroundColor: Colors.grey.shade200,
                      valueColor: const AlwaysStoppedAnimation<Color>(
                        MapConfig.primaryGreen,
                      ),
                    ),
                  ),
                  const SizedBox(height: 4),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        'Milk Load: ${v.loadLiters.toStringAsFixed(0)} / '
                        '${v.capacityLiters.toStringAsFixed(0)} L',
                        style: TextStyle(
                          fontSize: 11,
                          color: Colors.grey.shade600,
                        ),
                      ),
                      Text(
                        v.status,
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                          color: MapConfig.primaryGreen,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          );
        }),
        const SizedBox(height: 16),
        const Text(
          'Milk Collection Points',
          style: TextStyle(
            fontSize: 17,
            fontWeight: FontWeight.w800,
            color: MapConfig.darkSlate,
          ),
        ),
        const SizedBox(height: 10),
        ...FarmGeoJsonData.milkCollectionPoints.map((cp) {
          return Card(
            margin: const EdgeInsets.only(bottom: 10),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
            ),
            child: ListTile(
              leading: const CircleAvatar(
                backgroundColor: Color(0xFFE0F2F1),
                child: Icon(Icons.storefront_rounded, color: Color(0xFF00796B)),
              ),
              title: Text(
                cp.title,
                style: const TextStyle(fontWeight: FontWeight.w800),
              ),
              subtitle: Text('${cp.subtitle} • ${cp.status}'),
              trailing: const Icon(Icons.chevron_right_rounded),
              onTap: () {
                setState(() {
                  _selectedTab = 0;
                  _selectedMarker = cp;
                  _selectedRoute = null;
                });
                _mapController.flyTo(cp.position, zoom: 15.8);
              },
            ),
          );
        }),
      ],
    );
  }
}
