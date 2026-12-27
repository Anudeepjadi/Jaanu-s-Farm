import 'dart:async';
import 'package:flutter/material.dart';
import 'package:maplibre_gl/maplibre_gl.dart';
import '../config/map_config.dart';
import '../controllers/farm_map_controller.dart';
import '../data/farm_geojson_data.dart';
import '../models/farm_models.dart';
import '../services/delivery_location_service.dart';
import '../services/route_service.dart';
import '../widgets/map_controls.dart';

/// Zomato-style live milk delivery tracking screen powered by MapLibre GL,
/// Firebase Realtime Database, OSRM routing, and smooth rider marker animation.
class DeliveryTrackingScreen extends StatefulWidget {
  final String orderId;
  final double customerLat;
  final double customerLng;
  final VoidCallback? onBackPressed;

  const DeliveryTrackingScreen({
    super.key,
    required this.orderId,
    this.customerLat = 17.4910,
    this.customerLng = 78.4425,
    this.onBackPressed,
  });

  @override
  State<DeliveryTrackingScreen> createState() => _DeliveryTrackingScreenState();
}

class _DeliveryTrackingScreenState extends State<DeliveryTrackingScreen>
    with TickerProviderStateMixin {
  static const String _srcRouteCompleted = 'dt_src_route_done';
  static const String _srcRouteRemaining = 'dt_src_route_rem';
  static const String _srcCustomer = 'dt_src_customer';
  static const String _srcFarm = 'dt_src_farm';
  static const String _srcRider = 'dt_src_rider';

  static const String _lyrRouteCompleted = 'dt_lyr_route_done';
  static const String _lyrRouteRemaining = 'dt_lyr_route_rem';
  static const String _lyrCustomer = 'dt_lyr_customer';
  static const String _lyrFarm = 'dt_lyr_farm';
  static const String _lyrRider = 'dt_lyr_rider';

  final FarmMapController _controller = FarmMapController(
    initialStyle: FarmMapStyle.positron,
    initial3D: false,
  );
  final DeliveryLocationService _locationService = DeliveryLocationService();
  final RouteService _routeService = RouteService();

  StreamSubscription<Map<String, dynamic>?>? _orderSub;
  StreamSubscription<LatLng?>? _riderSub;
  Timer? _routeThrottleTimer;
  Timer? _simulationTimer;

  DeliveryStatus _orderStatus = DeliveryStatus.preparing;
  String _deliveryAddress = 'Selected Delivery Address';
  double? _orderTotal;
  String _itemsSummary = '';

  LatLng? _riderTargetPos;
  LatLng? _riderDisplayPos;
  LatLng? _riderAnimFrom;
  double _riderBearing = 0;

  List<LatLng> _fullRoute = const [];
  RouteResult? _routeResult;
  bool _followRider = true;
  bool _isSimulating = false;
  bool _isMapLoading = true;
  int _simIndex = 0;
  DateTime? _lastRouteFetch;

  late final AnimationController _pulseCtrl;
  late final Animation<double> _pulseAnim;
  late final AnimationController _riderMoveCtrl;

  LatLng get _customerLatLng => LatLng(widget.customerLat, widget.customerLng);
  LatLng get _farmLatLng => MapConfig.farmCenter;

  @override
  void initState() {
    super.initState();
    _pulseCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1100),
    )..repeat(reverse: true);
    _pulseAnim = Tween<double>(begin: 0.45, end: 1.0).animate(_pulseCtrl);

    _riderMoveCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1400),
    )..addListener(_onRiderAnimationTick);

    _controller.addListener(_onControllerChanged);

    _subscribeOrder();
    _subscribeRiderLocation();
    _fetchRouteFrom(_farmLatLng, force: true);
  }

  void _onControllerChanged() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _orderSub?.cancel();
    _riderSub?.cancel();
    _routeThrottleTimer?.cancel();
    _simulationTimer?.cancel();
    _pulseCtrl.dispose();
    _riderMoveCtrl.dispose();
    _controller.removeListener(_onControllerChanged);
    _controller.dispose();
    super.dispose();
  }

  void _subscribeOrder() {
    _orderSub = _locationService.streamOrder(widget.orderId).listen((order) {
      if (!mounted || order == null) return;
      final items = order['items'];
      String summary = '';
      if (items is List) {
        summary = items
            .whereType<Map>()
            .map((e) => '${e['quantity'] ?? 1}x ${e['title'] ?? 'Item'}')
            .join(', ');
      }
      setState(() {
        _orderStatus = DeliveryStatusExt.fromString(order['status']?.toString());
        if (order['address'] != null && order['address'].toString().isNotEmpty) {
          _deliveryAddress = order['address'].toString();
        }
        _orderTotal = (order['total'] as num?)?.toDouble();
        _itemsSummary = summary;
      });
    });
  }

  void _subscribeRiderLocation() {
    _riderSub = _locationService
        .streamRiderLocation(widget.orderId)
        .listen((coords) {
      if (!mounted || coords == null) return;
      if (_isSimulating) _stopSimulation();
      _animateRiderTo(coords);
      _fetchRouteFrom(coords);
    });
  }

  void _animateRiderTo(LatLng nextPos) {
    final start = _riderDisplayPos ?? nextPos;
    _riderBearing = start == nextPos
        ? _riderBearing
        : DeliveryLocationService.computeBearing(start, nextPos);
    _riderAnimFrom = start;
    _riderTargetPos = nextPos;
    _riderMoveCtrl.forward(from: 0);

    if (_riderDisplayPos == null) {
      _riderDisplayPos = nextPos;
      _syncOverlayLayers();
    }
  }

  void _onRiderAnimationTick() {
    if (_riderAnimFrom == null || _riderTargetPos == null) return;
    final curved = Curves.easeInOut.transform(_riderMoveCtrl.value);
    _riderDisplayPos = DeliveryLocationService.interpolate(
      _riderAnimFrom!,
      _riderTargetPos!,
      curved,
    );
    _syncRiderOnly();
    if (_followRider && _controller.isReady && _riderMoveCtrl.value == 1.0) {
      _fitActiveRoute();
    }
  }

  Future<void> _fetchRouteFrom(LatLng origin, {bool force = false}) async {
    final now = DateTime.now();
    if (!force &&
        _lastRouteFetch != null &&
        now.difference(_lastRouteFetch!) < const Duration(seconds: 12)) {
      return;
    }
    _lastRouteFetch = now;

    final result = await _routeService.getRoute(origin, _customerLatLng);
    if (!mounted) return;
    setState(() {
      _routeResult = result;
      if (force || _fullRoute.isEmpty) {
        _fullRoute = result.points;
      }
    });
    await _syncOverlayLayers();
    if (force) {
      await _fitActiveRoute();
    }
  }

  Future<void> _onMapCreated(MapLibreMapController raw) async {
    _controller.attach(raw);
  }

  Future<void> _onStyleLoaded() async {
    await _controller.onStyleLoaded();
    await _controller.renderFarmEstate(
      showBoundaries: true,
      showStructures3D: _controller.is3DMode,
      showInfraMarkers: false,
    );
    await _syncOverlayLayers();
    await _fitActiveRoute();
    if (mounted) setState(() => _isMapLoading = false);
  }

  Future<void> _syncOverlayLayers() async {
    final c = _controller.rawController;
    if (!_controller.isStyleLoaded || c == null) return;

    final routeBase = _fullRoute.isNotEmpty
        ? _fullRoute
        : FarmGeoJsonData.defaultPreviewRoute(_customerLatLng);

    final riderPos = _riderDisplayPos;
    final (completed, remaining) = riderPos != null
        ? RouteService.splitRouteAtPosition(routeBase, riderPos)
        : (const <LatLng>[], routeBase);

    await _upsertLineLayer(
      c,
      _srcRouteCompleted,
      _lyrRouteCompleted,
      completed,
      color: '#9E9E9E',
      width: 4.5,
      dashed: true,
    );
    await _upsertLineLayer(
      c,
      _srcRouteRemaining,
      _lyrRouteRemaining,
      remaining,
      color: MapConfig.primaryGreenHex,
      width: 5.5,
    );

    await _controller.markerManager.upsertSymbolLayer(
      controller: c,
      sourceId: _srcFarm,
      layerId: _lyrFarm,
      geoJson: FarmGeoJsonData.pointToGeoJson(
        _farmLatLng,
        id: 'origin_farm',
        iconKey: 'farm_hq',
        title: "Jaanu's Farm",
      ),
      iconSize: 0.62,
      showTextLabel: true,
    );

    await _controller.markerManager.upsertSymbolLayer(
      controller: c,
      sourceId: _srcCustomer,
      layerId: _lyrCustomer,
      geoJson: FarmGeoJsonData.pointToGeoJson(
        _customerLatLng,
        id: 'dest_customer',
        iconKey: 'customer_home',
        title: 'Your Location',
      ),
      iconSize: 0.64,
      showTextLabel: true,
    );

    if (riderPos != null) {
      await _syncRiderOnly();
    }
  }

  Future<void> _syncRiderOnly() async {
    final c = _controller.rawController;
    final riderPos = _riderDisplayPos;
    if (!_controller.isStyleLoaded || c == null || riderPos == null) return;

    await _controller.markerManager.upsertSymbolLayer(
      controller: c,
      sourceId: _srcRider,
      layerId: _lyrRider,
      geoJson: FarmGeoJsonData.pointToGeoJson(
        riderPos,
        id: 'live_rider',
        iconKey: 'delivery_rider',
        bearing: _riderBearing,
      ),
      iconSize: 0.72,
      rotateWithBearing: true,
    );
  }

  Future<void> _upsertLineLayer(
    MapLibreMapController c,
    String sourceId,
    String layerId,
    List<LatLng> points, {
    required String color,
    required double width,
    bool dashed = false,
  }) async {
    try {
      final geoJson = FarmGeoJsonData.lineToGeoJson(points, color: color);
      final sources = await c.getSourceIds();
      if (sources.contains(sourceId)) {
        await c.setGeoJsonSource(sourceId, geoJson);
      } else {
        await c.addGeoJsonSource(sourceId, geoJson);
      }
      final layers = await c.getLayerIds();
      if (!layers.contains(layerId)) {
        await c.addLineLayer(
          sourceId,
          layerId,
          LineLayerProperties(
            lineColor: color,
            lineWidth: width,
            lineCap: 'round',
            lineJoin: 'round',
            lineDasharray: dashed ? const [2.0, 1.5] : null,
          ),
        );
      }
    } catch (e) {
      debugPrint('DeliveryTrackingScreen line error ($layerId): $e');
    }
  }

  Future<void> _fitActiveRoute() async {
    final points = <LatLng>[
      _customerLatLng,
      _riderDisplayPos ?? _farmLatLng,
      if (_fullRoute.isNotEmpty) ...[
        _fullRoute.first,
        _fullRoute[_fullRoute.length ~/ 2],
      ],
    ];
    await _controller.fitBounds(
      points,
      left: 56,
      top: 130,
      right: 56,
      bottom: 330,
    );
  }

  /// Starts a smooth client-side route preview when no live GPS is streaming yet.
  void _toggleSimulation() {
    if (_isSimulating) {
      _stopSimulation();
      return;
    }
    final path = _fullRoute.isNotEmpty
        ? _fullRoute
        : FarmGeoJsonData.defaultPreviewRoute(_customerLatLng);
    if (path.length < 2) return;

    setState(() {
      _isSimulating = true;
      _simIndex = 0;
      _followRider = true;
      if (_orderStatus == DeliveryStatus.preparing) {
        _orderStatus = DeliveryStatus.onTheWay;
      }
    });

    _animateRiderTo(path.first);
    _simulationTimer = Timer.periodic(const Duration(milliseconds: 1600), (t) {
      if (!mounted) {
        t.cancel();
        return;
      }
      _simIndex++;
      if (_simIndex >= path.length) {
        _stopSimulation();
        setState(() => _orderStatus = DeliveryStatus.delivered);
        return;
      }
      final next = path[_simIndex];
      _animateRiderTo(next);

      final remainingMeters = DeliveryLocationService.haversineMeters(
        next,
        _customerLatLng,
      );
      setState(() {
        _routeResult = RouteResult(
          points: path.sublist(_simIndex),
          distanceMeters: remainingMeters * 1.15,
          durationSeconds: (remainingMeters * 1.15) / 6.67,
          isEstimatedFallback: true,
        );
      });
    });
  }

  void _stopSimulation() {
    _simulationTimer?.cancel();
    _simulationTimer = null;
    if (mounted) {
      setState(() => _isSimulating = false);
    }
  }

  Future<void> _toggle3D() async {
    await _controller.toggle3DMode(
      focusTarget: _riderDisplayPos ?? _customerLatLng,
    );
    await _controller.setLayerGroupVisible(
      [FarmMapController.layerStructures3D],
      _controller.is3DMode,
    );
  }

  @override
  Widget build(BuildContext context) {
    final topPad = MediaQuery.of(context).padding.top;
    final shortId = widget.orderId.length > 8
        ? widget.orderId.substring(0, 8).toUpperCase()
        : widget.orderId.toUpperCase();

    final etaHeadline = _orderStatus == DeliveryStatus.delivered
        ? 'Delivered!'
        : _routeResult != null
            ? '${_routeResult!.formattedEta} away'
            : 'Calculating ETA...';

    return Scaffold(
      backgroundColor: MapConfig.softGreen,
      body: Stack(
        children: [
          MapLibreMap(
            styleString: _controller.currentStyle.styleString,
            initialCameraPosition: CameraPosition(
              target: _customerLatLng,
              zoom: MapConfig.trackingZoom,
            ),
            compassEnabled: false,
            rotateGesturesEnabled: true,
            tiltGesturesEnabled: true,
            trackCameraPosition: true,
            onMapCreated: _onMapCreated,
            onStyleLoadedCallback: _onStyleLoaded,
          ),

          if (_isMapLoading)
            Positioned.fill(
              child: Container(
                color: MapConfig.softGreen.withValues(alpha: 0.9),
                child: const Center(
                  child: CircularProgressIndicator(
                    color: MapConfig.primaryGreen,
                  ),
                ),
              ),
            ),

          // Top bar
          Positioned(
            top: topPad + 10,
            left: 14,
            right: 14,
            child: Column(
              children: [
                Row(
                  children: [
                    MapFloatingButton(
                      icon: Icons.arrow_back_rounded,
                      tooltip: 'Back',
                      onTap: () {
                        if (widget.onBackPressed != null) {
                          widget.onBackPressed!();
                        } else {
                          Navigator.pop(context);
                        }
                      },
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
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              FadeTransition(
                                opacity: _pulseAnim,
                                child: Container(
                                  width: 9,
                                  height: 9,
                                  decoration: BoxDecoration(
                                    color: _riderDisplayPos != null
                                        ? MapConfig.accentGreen
                                        : MapConfig.amberAccent,
                                    shape: BoxShape.circle,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  'Order #$shortId • ${_orderStatus.label}',
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w800,
                                    fontSize: 13.5,
                                    color: MapConfig.darkSlate,
                                  ),
                                ),
                              ),
                              if (_isSimulating)
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 7,
                                    vertical: 2,
                                  ),
                                  decoration: BoxDecoration(
                                    color: Colors.blue.shade50,
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: Text(
                                    'PREVIEW',
                                    style: TextStyle(
                                      fontSize: 9.5,
                                      fontWeight: FontWeight.w900,
                                      color: Colors.blue.shade800,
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
                if (_riderDisplayPos == null &&
                    _orderStatus != DeliveryStatus.delivered &&
                    !_isSimulating) ...[
                  const SizedBox(height: 10),
                  MapInfoBanner(
                    icon: Icons.gps_not_fixed_rounded,
                    showSpinner: true,
                    message:
                        'Waiting for rider GPS signal. Preview live route?',
                    actionLabel: 'Preview',
                    onAction: _toggleSimulation,
                  ),
                ],
              ],
            ),
          ),

          // Floating controls on right
          Positioned(
            right: 14,
            bottom: 315,
            child: FloatingMapControls(
              is3D: _controller.is3DMode,
              onToggle3D: _toggle3D,
              onStyleTap: () => showMapStyleSheet(
                context: context,
                currentStyle: _controller.currentStyle,
                onSelected: _controller.setStyle,
              ),
              onZoomIn: _controller.zoomIn,
              onZoomOut: _controller.zoomOut,
              onRecenter: () {
                setState(() => _followRider = true);
                _fitActiveRoute();
              },
            ),
          ),

          // Draggable Zomato-style tracking sheet
          DraggableScrollableSheet(
            initialChildSize: 0.37,
            minChildSize: 0.2,
            maxChildSize: 0.65,
            builder: (context, scrollController) {
              return Container(
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius:
                      const BorderRadius.vertical(top: Radius.circular(28)),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.14),
                      blurRadius: 20,
                      offset: const Offset(0, -4),
                    ),
                  ],
                ),
                child: ListView(
                  controller: scrollController,
                  padding: const EdgeInsets.fromLTRB(20, 10, 20, 24),
                  children: [
                    Center(
                      child: Container(
                        width: 40,
                        height: 4,
                        margin: const EdgeInsets.only(bottom: 14),
                        decoration: BoxDecoration(
                          color: Colors.grey.shade300,
                          borderRadius: BorderRadius.circular(2),
                        ),
                      ),
                    ),

                    // Hero ETA Card
                    Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          colors: [
                            MapConfig.primaryGreen,
                            MapConfig.secondaryGreen,
                          ],
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                        ),
                        borderRadius: BorderRadius.circular(18),
                      ),
                      child: Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(10),
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.18),
                              borderRadius: BorderRadius.circular(14),
                            ),
                            child: Icon(
                              _orderStatus.icon,
                              color: Colors.white,
                              size: 26,
                            ),
                          ),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  etaHeadline,
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 20,
                                    fontWeight: FontWeight.w900,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  _orderStatus.subtitle,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    color: Colors.white70,
                                    fontSize: 11.5,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          if (_routeResult != null)
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 6,
                              ),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                borderRadius: BorderRadius.circular(14),
                              ),
                              child: Text(
                                _routeResult!.formattedDistance,
                                style: const TextStyle(
                                  color: MapConfig.primaryGreen,
                                  fontWeight: FontWeight.w900,
                                  fontSize: 12,
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 18),

                    // 4-step Status Tracker
                    DeliveryStatusStepper(status: _orderStatus),
                    const SizedBox(height: 16),
                    Divider(color: Colors.grey.shade200, height: 1),
                    const SizedBox(height: 14),

                    // Rider info row
                    Row(
                      children: [
                        Stack(
                          children: [
                            CircleAvatar(
                              radius: 23,
                              backgroundColor: MapConfig.softGreen,
                              child: const Icon(
                                Icons.delivery_dining_rounded,
                                color: MapConfig.primaryGreen,
                                size: 24,
                              ),
                            ),
                            Positioned(
                              right: 0,
                              bottom: 0,
                              child: Container(
                                width: 12,
                                height: 12,
                                decoration: BoxDecoration(
                                  color: _riderDisplayPos != null
                                      ? MapConfig.accentGreen
                                      : Colors.orange,
                                  shape: BoxShape.circle,
                                  border: Border.all(
                                    color: Colors.white,
                                    width: 2,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                "Jaanu's Farm Express Rider",
                                style: TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 14,
                                  color: MapConfig.darkSlate,
                                ),
                              ),
                              Text(
                                _riderDisplayPos != null
                                    ? 'Chilled insulated bag • 4°C'
                                    : 'Assigning nearest EV rider',
                                style: TextStyle(
                                  color: Colors.grey.shade600,
                                  fontSize: 11.5,
                                ),
                              ),
                            ],
                          ),
                        ),
                        _RoundActionIcon(
                          icon: Icons.phone_rounded,
                          color: MapConfig.primaryGreen,
                          onTap: () =>
                              ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(
                              content: Text('Calling delivery partner...'),
                              behavior: SnackBarBehavior.floating,
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        _RoundActionIcon(
                          icon: Icons.chat_bubble_rounded,
                          color: const Color(0xFF1565C0),
                          onTap: () =>
                              ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(
                              content: Text('Rider chat coming soon'),
                              behavior: SnackBarBehavior.floating,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),

                    // Destination address card
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: Colors.grey.shade50,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: Colors.grey.shade200),
                      ),
                      child: Row(
                        children: [
                          const Icon(
                            Icons.location_on_rounded,
                            color: Color(0xFFE65100),
                            size: 20,
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text(
                                  'Delivery Destination',
                                  style: TextStyle(
                                    fontSize: 10.5,
                                    color: Colors.grey,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                Text(
                                  _deliveryAddress,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w700,
                                    color: MapConfig.darkSlate,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),

                    if (_itemsSummary.isNotEmpty || _orderTotal != null) ...[
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: MapConfig.softGreen.withValues(alpha: 0.6),
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: Row(
                          children: [
                            const Icon(
                              Icons.shopping_bag_outlined,
                              color: MapConfig.primaryGreen,
                              size: 18,
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Text(
                                _itemsSummary.isNotEmpty
                                    ? _itemsSummary
                                    : 'Fresh Farm Order',
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  color: MapConfig.darkSlate,
                                ),
                              ),
                            ),
                            if (_orderTotal != null)
                              Text(
                                '₹${_orderTotal!.toStringAsFixed(0)}',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w900,
                                  color: MapConfig.primaryGreen,
                                  fontSize: 14,
                                ),
                              ),
                          ],
                        ),
                      ),
                    ],

                    // Demo preview button when no live GPS broadcast
                    if (_orderStatus != DeliveryStatus.delivered) ...[
                      const SizedBox(height: 14),
                      OutlinedButton.icon(
                        onPressed: _toggleSimulation,
                        icon: Icon(
                          _isSimulating
                              ? Icons.stop_rounded
                              : Icons.play_arrow_rounded,
                          size: 18,
                        ),
                        label: Text(
                          _isSimulating
                              ? 'Stop Route Preview'
                              : 'Simulate Live Rider Movement',
                        ),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: MapConfig.primaryGreen,
                          side: const BorderSide(color: MapConfig.primaryGreen),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          padding: const EdgeInsets.symmetric(vertical: 11),
                        ),
                      ),
                    ],
                  ],
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}

class _RoundActionIcon extends StatelessWidget {
  final IconData icon;
  final Color color;
  final VoidCallback onTap;

  const _RoundActionIcon({
    required this.icon,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: color.withValues(alpha: 0.1),
      shape: const CircleBorder(),
      child: InkWell(
        onTap: onTap,
        customBorder: const CircleBorder(),
        child: Padding(
          padding: const EdgeInsets.all(10),
          child: Icon(icon, size: 19, color: color),
        ),
      ),
    );
  }
}
