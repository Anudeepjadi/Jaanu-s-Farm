import 'dart:typed_data';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:maplibre_gl/maplibre_gl.dart';

/// Generates crisp custom farm-themed marker icons programmatically and
/// registers them with a [MapLibreMapController] so no external PNG assets
/// or API keys are required.
class MapMarkerManager {
  MapMarkerManager();

  static final Map<String, Uint8List> _spriteCache = {};
  final Set<String> _registeredKeys = {};

  /// All built-in farm & delivery sprite keys.
  static const List<String> allSpriteKeys = [
    'farm_hq',
    'cattle_shed',
    'milking_unit',
    'cold_storage',
    'processing',
    'dispatch_bay',
    'water_utility',
    'collection_point',
    'delivery_rider',
    'delivery_van',
    'customer_home',
    'customer_office',
    'customer_pin',
    'order_pin',
  ];

  /// Clears registered keys when a new MapLibre style loads.
  void resetForNewStyle() {
    _registeredKeys.clear();
  }

  /// Registers all custom marker sprites with [controller].
  Future<void> registerAllSprites(MapLibreMapController controller) async {
    for (final key in allSpriteKeys) {
      if (_registeredKeys.contains(key)) continue;
      final bytes = await _getOrRenderSprite(key);
      try {
        await controller.addImage(key, bytes);
        _registeredKeys.add(key);
      } catch (e) {
        debugPrint('MapMarkerManager failed to add sprite $key: $e');
      }
    }
  }

  /// Adds or updates a single GeoJSON point source + symbol layer cleanly.
  Future<void> upsertSymbolLayer({
    required MapLibreMapController controller,
    required String sourceId,
    required String layerId,
    required Map<String, dynamic> geoJson,
    double iconSize = 0.62,
    bool showTextLabel = false,
    bool rotateWithBearing = false,
    bool allowOverlap = true,
  }) async {
    try {
      final existingSources = await controller.getSourceIds();
      if (existingSources.contains(sourceId)) {
        await controller.setGeoJsonSource(sourceId, geoJson);
      } else {
        await controller.addGeoJsonSource(sourceId, geoJson);
      }

      final existingLayers = await controller.getLayerIds();
      if (!existingLayers.contains(layerId)) {
        await controller.addSymbolLayer(
          sourceId,
          layerId,
          SymbolLayerProperties(
            iconImage: [Expressions.get, 'iconKey'],
            iconSize: iconSize,
            iconAllowOverlap: allowOverlap,
            iconIgnorePlacement: allowOverlap,
            iconAnchor: 'center',
            iconRotate: rotateWithBearing
                ? [Expressions.get, 'bearing']
                : 0,
            iconRotationAlignment:
                rotateWithBearing ? 'map' : 'viewport',
            textField: showTextLabel ? [Expressions.get, 'title'] : null,
            textSize: showTextLabel ? 11.5 : null,
            textOffset: showTextLabel ? const [0, 1.9] : null,
            textAnchor: showTextLabel ? 'top' : null,
            textColor: showTextLabel ? '#1A2E1F' : null,
            textHaloColor: showTextLabel ? '#FFFFFF' : null,
            textHaloWidth: showTextLabel ? 1.8 : null,
            textOptional: true,
          ),
        );
      }
    } catch (e) {
      debugPrint('MapMarkerManager upsertSymbolLayer($layerId) error: $e');
    }
  }

  /// Renders (or retrieves cached) high-DPI circular badge marker bytes.
  static Future<Uint8List> _getOrRenderSprite(String key) async {
    final cached = _spriteCache[key];
    if (cached != null) return cached;

    final spec = _specForKey(key);
    final bytes = await _renderBadgeIcon(
      bgColor: spec.bgColor,
      borderColor: spec.borderColor,
      icon: spec.icon,
      iconColor: Colors.white,
      size: spec.size,
      isDirectional: spec.isDirectional,
    );
    _spriteCache[key] = bytes;
    return bytes;
  }

  static _MarkerSpec _specForKey(String key) {
    switch (key) {
      case 'farm_hq':
        return const _MarkerSpec(
          bgColor: Color(0xFF1B5E20),
          borderColor: Colors.white,
          icon: Icons.agriculture_rounded,
          size: 108,
        );
      case 'cattle_shed':
        return const _MarkerSpec(
          bgColor: Color(0xFF2E7D32),
          borderColor: Colors.white,
          icon: Icons.grass_rounded,
        );
      case 'milking_unit':
        return const _MarkerSpec(
          bgColor: Color(0xFF00897B),
          borderColor: Colors.white,
          icon: Icons.local_drink_rounded,
        );
      case 'cold_storage':
        return const _MarkerSpec(
          bgColor: Color(0xFF1565C0),
          borderColor: Colors.white,
          icon: Icons.ac_unit_rounded,
        );
      case 'processing':
        return const _MarkerSpec(
          bgColor: Color(0xFF43A047),
          borderColor: Colors.white,
          icon: Icons.factory_rounded,
        );
      case 'dispatch_bay':
        return const _MarkerSpec(
          bgColor: Color(0xFFF57C00),
          borderColor: Colors.white,
          icon: Icons.local_shipping_rounded,
        );
      case 'water_utility':
        return const _MarkerSpec(
          bgColor: Color(0xFF00ACC1),
          borderColor: Colors.white,
          icon: Icons.wb_sunny_rounded,
        );
      case 'collection_point':
        return const _MarkerSpec(
          bgColor: Color(0xFF00796B),
          borderColor: Colors.white,
          icon: Icons.storefront_rounded,
        );
      case 'delivery_rider':
        return const _MarkerSpec(
          bgColor: Color(0xFF1B5E20),
          borderColor: Colors.white,
          icon: Icons.delivery_dining_rounded,
          size: 112,
          isDirectional: true,
        );
      case 'delivery_van':
        return const _MarkerSpec(
          bgColor: Color(0xFF1565C0),
          borderColor: Colors.white,
          icon: Icons.local_shipping_rounded,
          size: 108,
        );
      case 'customer_home':
        return const _MarkerSpec(
          bgColor: Color(0xFFE65100),
          borderColor: Colors.white,
          icon: Icons.home_rounded,
          size: 104,
        );
      case 'customer_office':
        return const _MarkerSpec(
          bgColor: Color(0xFF5E35B1),
          borderColor: Colors.white,
          icon: Icons.work_rounded,
          size: 104,
        );
      case 'order_pin':
        return const _MarkerSpec(
          bgColor: Color(0xFFD84315),
          borderColor: Colors.white,
          icon: Icons.shopping_bag_rounded,
        );
      case 'customer_pin':
      default:
        return const _MarkerSpec(
          bgColor: Color(0xFFD32F2F),
          borderColor: Colors.white,
          icon: Icons.location_on_rounded,
          size: 104,
        );
    }
  }

  /// Draws a polished shadow + colored badge + Material glyph onto a PNG byte buffer.
  static Future<Uint8List> _renderBadgeIcon({
    required Color bgColor,
    required Color borderColor,
    required IconData icon,
    Color iconColor = Colors.white,
    double size = 96,
    bool isDirectional = false,
  }) async {
    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder);
    final center = Offset(size / 2, size / 2);
    final radius = size * 0.38;

    // Optional directional nose pointer for moving riders
    if (isDirectional) {
      final path = Path()
        ..moveTo(center.dx, center.dy - radius - size * 0.13)
        ..lineTo(center.dx - size * 0.13, center.dy - radius * 0.65)
        ..lineTo(center.dx + size * 0.13, center.dy - radius * 0.65)
        ..close();
      canvas.drawPath(path, Paint()..color = bgColor);
      canvas.drawPath(
        path,
        Paint()
          ..color = borderColor
          ..style = PaintingStyle.stroke
          ..strokeWidth = 3.5
          ..strokeJoin = StrokeJoin.round,
      );
    }

    // Drop shadow
    canvas.drawCircle(
      center.translate(0, 4),
      radius,
      Paint()
        ..color = Colors.black.withValues(alpha: 0.25)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 5),
    );

    // Outer white ring
    canvas.drawCircle(center, radius, Paint()..color = borderColor);

    // Inner filled badge
    canvas.drawCircle(center, radius - 5.5, Paint()..color = bgColor);

    // Crisp Material icon glyph
    final textPainter = TextPainter(textDirection: TextDirection.ltr);
    textPainter.text = TextSpan(
      text: String.fromCharCode(icon.codePoint),
      style: TextStyle(
        fontSize: radius * 1.05,
        fontFamily: icon.fontFamily,
        package: icon.fontPackage,
        color: iconColor,
      ),
    );
    textPainter.layout();
    textPainter.paint(
      canvas,
      Offset(
        center.dx - textPainter.width / 2,
        center.dy - textPainter.height / 2,
      ),
    );

    final picture = recorder.endRecording();
    final image = await picture.toImage(size.toInt(), size.toInt());
    final byteData = await image.toByteData(format: ui.ImageByteFormat.png);
    return byteData!.buffer.asUint8List();
  }
}

class _MarkerSpec {
  final Color bgColor;
  final Color borderColor;
  final IconData icon;
  final double size;
  final bool isDirectional;

  const _MarkerSpec({
    required this.bgColor,
    required this.borderColor,
    required this.icon,
    this.size = 96,
    this.isDirectional = false,
  });
}
