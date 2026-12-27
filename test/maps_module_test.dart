import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:maplibre_gl/maplibre_gl.dart';
import 'package:jaanus_farm/maps/maps.dart';

void main() {
  group('DeliveryStatus mapping', () {
    test('maps legacy and new Firebase status strings accurately', () {
      expect(DeliveryStatusExt.fromString('Placed'), DeliveryStatus.preparing);
      expect(DeliveryStatusExt.fromString('Processing'), DeliveryStatus.preparing);
      expect(DeliveryStatusExt.fromString('Preparing'), DeliveryStatus.preparing);
      expect(DeliveryStatusExt.fromString('Picked Up'), DeliveryStatus.dispatched);
      expect(DeliveryStatusExt.fromString('Dispatched'), DeliveryStatus.dispatched);
      expect(DeliveryStatusExt.fromString('On the Way'), DeliveryStatus.onTheWay);
      expect(DeliveryStatusExt.fromString('Delivered'), DeliveryStatus.delivered);
      expect(DeliveryStatusExt.fromString('Cancelled'), DeliveryStatus.cancelled);
      expect(DeliveryStatusExt.fromString(null), DeliveryStatus.preparing);
    });

    test('step indices follow Preparing -> Dispatched -> On the Way -> Delivered', () {
      expect(DeliveryStatus.preparing.stepIndex, 0);
      expect(DeliveryStatus.dispatched.stepIndex, 1);
      expect(DeliveryStatus.onTheWay.stepIndex, 2);
      expect(DeliveryStatus.delivered.stepIndex, 3);
      expect(DeliveryStatus.cancelled.stepIndex, -1);
    });
  });

  group('MapConfig', () {
    test('uses keyless OpenFreeMap vector style URLs by default', () {
      expect(
        MapConfig.styleFor(FarmMapStyle.liberty),
        contains('openfreemap.org'),
      );
      expect(
        MapConfig.styleFor(FarmMapStyle.bright),
        contains('openfreemap.org'),
      );
      expect(
        MapConfig.styleFor(FarmMapStyle.positron),
        contains('openfreemap.org'),
      );
    });

    test('satellite style resolves to valid MapLibre style JSON', () {
      final raw = MapConfig.satelliteStyleString;
      final decoded = jsonDecode(raw) as Map<String, dynamic>;
      expect(decoded['version'], 8);
      expect(decoded['sources'], isA<Map<String, dynamic>>());
      expect(decoded['layers'], isA<List<dynamic>>());
    });

    test('offline fallback style is valid MapLibre style JSON', () {
      final decoded =
          jsonDecode(MapConfig.offlineFallbackStyleJson) as Map<String, dynamic>;
      expect(decoded['version'], 8);
      expect(decoded['sources']['osm']['type'], 'raster');
    });
  });

  group('FarmGeoJsonData', () {
    test('farm boundary polygon ring is closed in GeoJSON [lng, lat] order', () {
      final ring = FarmGeoJsonData.farmBoundary.geoJsonRing;
      expect(ring.length, greaterThanOrEqualTo(4));
      expect(ring.first[0], ring.last[0]);
      expect(ring.first[1], ring.last[1]);
      // Longitude (~78.43) should come before latitude (~17.50)
      expect(ring.first[0], greaterThan(70));
      expect(ring.first[1], lessThan(25));
    });

    test('all 3D farm structures have positive extrusion height', () {
      expect(FarmGeoJsonData.structures3D, isNotEmpty);
      for (final zone in FarmGeoJsonData.structures3D) {
        expect(zone.is3DStructure, isTrue);
        expect(zone.extrusionHeight, greaterThan(0));
        final feature = zone.toGeoJsonFeature();
        expect(feature['type'], 'Feature');
        expect(feature['geometry']['type'], 'Polygon');
      }
    });

    test('produces valid FeatureCollections for markers, points, and routes', () {
      final infra =
          FarmGeoJsonData.markersToGeoJson(FarmGeoJsonData.infrastructureMarkers);
      expect(infra['type'], 'FeatureCollection');
      expect((infra['features'] as List).length,
          FarmGeoJsonData.infrastructureMarkers.length);

      final collectionPts =
          FarmGeoJsonData.markersToGeoJson(FarmGeoJsonData.milkCollectionPoints);
      expect((collectionPts['features'] as List).length,
          greaterThanOrEqualTo(3));

      final routes = FarmGeoJsonData.routesToGeoJson(FarmGeoJsonData.dailyRoutes);
      expect(routes['type'], 'FeatureCollection');
      expect((routes['features'] as List).length,
          FarmGeoJsonData.dailyRoutes.length);
    });
  });

  group('DeliveryLocationService math', () {
    test('interpolate computes exact midpoint', () {
      final a = const LatLng(17.50, 78.40);
      final b = const LatLng(17.52, 78.44);
      final mid = DeliveryLocationService.interpolate(a, b, 0.5);
      expect(mid.latitude, closeTo(17.51, 1e-6));
      expect(mid.longitude, closeTo(78.42, 1e-6));
    });

    test('computeBearing returns cardinal bearings', () {
      final north = DeliveryLocationService.computeBearing(
        const LatLng(17.50, 78.43),
        const LatLng(17.51, 78.43),
      );
      expect(north, closeTo(0, 1.0));

      final east = DeliveryLocationService.computeBearing(
        const LatLng(17.50, 78.43),
        const LatLng(17.50, 78.44),
      );
      expect(east, closeTo(90, 1.0));
    });

    test('haversineMeters calculates reasonable Hyderabad distance', () {
      final dist = DeliveryLocationService.haversineMeters(
        MapConfig.farmCenter,
        MapConfig.defaultCustomerFallback,
      );
      expect(dist, greaterThan(1500));
      expect(dist, lessThan(4000));
    });

    test('boundsFromPoints pads identical points to avoid zero-area bounds', () {
      final b = DeliveryLocationService.boundsFromPoints([MapConfig.farmCenter]);
      expect(b.northeast.latitude, greaterThan(b.southwest.latitude));
      expect(b.northeast.longitude, greaterThan(b.southwest.longitude));
    });
  });

  group('RouteService fallback & splitting', () {
    test('buildFallbackRoute produces valid geometry and ETA', () {
      final route = RouteService.buildFallbackRoute(
        MapConfig.farmCenter,
        MapConfig.defaultCustomerFallback,
      );
      expect(route.points.length, greaterThan(5));
      expect(route.distanceMeters, greaterThan(1000));
      expect(route.durationSeconds, greaterThan(60));
      expect(route.formattedDistance, endsWith('km'));
      expect(route.formattedEta, contains('min'));
      expect(route.isEstimatedFallback, isTrue);
    });

    test('splitRouteAtPosition divides trail into completed and remaining', () {
      final line = FarmGeoJsonData.defaultPreviewRoute(
        MapConfig.defaultCustomerFallback,
      );
      final mid = line[line.length ~/ 2];
      final (completed, remaining) = RouteService.splitRouteAtPosition(line, mid);
      expect(completed.length, greaterThanOrEqualTo(2));
      expect(remaining.length, greaterThanOrEqualTo(2));
    });
  });

  group('SavedAddress serialization', () {
    test('round-trips Home, Office, and Custom labels cleanly', () {
      const addr = SavedAddress(
        id: 'addr_1',
        label: AddressLabel.custom,
        customLabel: 'Parents House',
        fullAddress: 'Suraram, Hyderabad',
        houseOrLandmark: 'Plot 12',
        latitude: 17.5082,
        longitude: 78.4310,
        isDefault: true,
        updatedAtMillis: 123456,
      );
      final restored = SavedAddress.fromMap(addr.id, addr.toMap());
      expect(restored.title, 'Parents House');
      expect(restored.formattedFullAddress, 'Plot 12, Suraram, Hyderabad');
      expect(restored.latitude, closeTo(17.5082, 1e-6));
      expect(restored.longitude, closeTo(78.4310, 1e-6));
      expect(restored.isDefault, isTrue);
    });
  });

  group('Reusable Map UI Widgets', () {
    testWidgets('DeliveryStatusStepper renders all four statuses', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: DeliveryStatusStepper(status: DeliveryStatus.onTheWay),
          ),
        ),
      );
      expect(find.text('Preparing'), findsOneWidget);
      expect(find.text('Dispatched'), findsOneWidget);
      expect(find.text('On the Way'), findsOneWidget);
      expect(find.text('Delivered'), findsOneWidget);
    });

    testWidgets('FloatingMapControls triggers callbacks', (tester) async {
      bool toggled3D = false;
      bool styleTapped = false;
      bool recentered = false;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: FloatingMapControls(
              is3D: true,
              onToggle3D: () => toggled3D = true,
              onStyleTap: () => styleTapped = true,
              onRecenter: () => recentered = true,
            ),
          ),
        ),
      );

      await tester.tap(find.text('3D'));
      await tester.tap(find.byIcon(Icons.layers_rounded));
      await tester.tap(find.byIcon(Icons.my_location_rounded));
      expect(toggled3D, isTrue);
      expect(styleTapped, isTrue);
      expect(recentered, isTrue);
    });
  });
}
