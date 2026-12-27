import 'package:maplibre_gl/maplibre_gl.dart';
import '../config/map_config.dart';
import '../models/farm_models.dart';

/// Sample GeoJSON datasets for Jaanu's Farm (Suraram, Hyderabad).
///
/// Replace these polygons/coordinates with surveyed farm boundaries or
/// stream them dynamically from Firebase / backend when available.
class FarmGeoJsonData {
  FarmGeoJsonData._();

  static const LatLng farmCenter = MapConfig.farmCenter;

  // Offset helper (meters approx near 17.5° N)
  static LatLng _offset(double dNorthMeters, double dEastMeters) {
    const double metersPerDegLat = 110680.0;
    const double metersPerDegLng = 106150.0;
    return LatLng(
      farmCenter.latitude + (dNorthMeters / metersPerDegLat),
      farmCenter.longitude + (dEastMeters / metersPerDegLng),
    );
  }

  /// Outer perimeter fence of Jaanu's Farm (~8.4 acres).
  static final FarmZone farmBoundary = FarmZone(
    id: 'zone_boundary',
    name: "Jaanu's Farm Estate",
    shortLabel: "Jaanu's Farm",
    description:
        'Certified organic dairy farm spanning 8.4 acres with rotational grazing paddocks, automated milking, and solar-powered cold chain.',
    category: FarmZoneCategory.boundary,
    polygon: [
      _offset(105, -135),
      _offset(112, 128),
      _offset(-98, 138),
      _offset(-108, -125),
      _offset(105, -135),
    ],
    colorHex: '#2E7D32',
    outlineHex: '#1B5E20',
    extrusionHeight: 0,
    fillOpacity: 0.14,
    stats: const {
      'Total Area': '8.4 Acres',
      'Livestock': '142 Cows & Buffaloes',
      'Daily Yield': '2,450 Liters',
      'Certification': 'Organic A2 Dairy',
    },
  );

  /// Green rotational grazing pastures.
  static final List<FarmZone> pastureZones = [
    FarmZone(
      id: 'zone_pasture_north',
      name: 'North Clover Paddock',
      shortLabel: 'Pasture A',
      description: 'Irrigated organic fodder and free-range grazing pasture.',
      category: FarmZoneCategory.pasture,
      polygon: [
        _offset(94, -120),
        _offset(98, 5),
        _offset(20, 8),
        _offset(18, -118),
        _offset(94, -120),
      ],
      colorHex: '#66BB6A',
      outlineHex: '#2E7D32',
      extrusionHeight: 0,
      fillOpacity: 0.28,
      stats: const {
        'Crop': 'Napier & Clover',
        'Area': '2.1 Acres',
        'Status': 'Grazing Open',
      },
    ),
    FarmZone(
      id: 'zone_pasture_south',
      name: 'South Meadow Paddock',
      shortLabel: 'Pasture B',
      description: 'Rotational resting pasture for Buffalo herd.',
      category: FarmZoneCategory.pasture,
      polygon: [
        _offset(-26, -114),
        _offset(-24, -12),
        _offset(-94, -10),
        _offset(-96, -112),
        _offset(-26, -114),
      ],
      colorHex: '#81C784',
      outlineHex: '#388E3C',
      extrusionHeight: 0,
      fillOpacity: 0.28,
      stats: const {
        'Crop': 'Alfalfa & Millet',
        'Area': '1.6 Acres',
        'Status': 'Regenerating',
      },
    ),
  ];

  /// 3D extruded buildings & farm infrastructure.
  static final List<FarmZone> structures3D = [
    FarmZone(
      id: 'bldg_cattle_shed_a',
      name: 'Gir Cow Shed A',
      shortLabel: 'Cow Shed A',
      description:
          'Ventilated free-stall barn housing 68 indigenous Gir A2 cows with misting fans and rubber mats.',
      category: FarmZoneCategory.cattleShed,
      polygon: [
        _offset(78, 22),
        _offset(78, 86),
        _offset(46, 86),
        _offset(46, 22),
        _offset(78, 22),
      ],
      colorHex: '#43A047',
      outlineHex: '#1B5E20',
      extrusionHeight: 11.5,
      fillOpacity: 0.92,
      stats: const {
        'Capacity': '75 Cows',
        'Occupancy': '68 Head',
        'Daily Yield': '1,240 L',
        'Temp': '24.2°C',
      },
    ),
    FarmZone(
      id: 'bldg_cattle_shed_b',
      name: 'Murrah Buffalo Shed B',
      shortLabel: 'Buffalo Shed B',
      description:
          'Climate-controlled shed with cooling pool for 46 Murrah buffaloes producing rich cream milk.',
      category: FarmZoneCategory.cattleShed,
      polygon: [
        _offset(38, 22),
        _offset(38, 86),
        _offset(10, 86),
        _offset(10, 22),
        _offset(38, 22),
      ],
      colorHex: '#2E7D32',
      outlineHex: '#1B5E20',
      extrusionHeight: 10.5,
      fillOpacity: 0.92,
      stats: const {
        'Capacity': '55 Buffaloes',
        'Occupancy': '46 Head',
        'Daily Yield': '910 L',
        'Fat Avg': '7.4%',
      },
    ),
    FarmZone(
      id: 'bldg_milking_unit',
      name: 'Automated Milking Parlor',
      shortLabel: 'Milking Unit',
      description:
          'Touch-free stainless steel herringbone milking unit with inline mastitis & temperature sensors.',
      category: FarmZoneCategory.milkingUnit,
      polygon: [
        _offset(-2, 22),
        _offset(-2, 68),
        _offset(-34, 68),
        _offset(-34, 22),
        _offset(-2, 22),
      ],
      colorHex: '#00897B',
      outlineHex: '#004D40',
      extrusionHeight: 14.0,
      fillOpacity: 0.95,
      stats: const {
        'Stalls': '16 Rotary Bays',
        'Hygiene': '99.4% Passed',
        'Cycles/Day': '2 (4 AM / 4 PM)',
        'Status': 'Operating',
      },
    ),
    FarmZone(
      id: 'bldg_cold_storage',
      name: 'Cold Storage & Chilling Center',
      shortLabel: 'Cold Storage',
      description:
          'Rapid plate-chiller and insulated bulk milk coolers holding fresh milk strictly at 3.8°C.',
      category: FarmZoneCategory.coldStorage,
      polygon: [
        _offset(-44, 22),
        _offset(-44, 72),
        _offset(-76, 72),
        _offset(-76, 22),
        _offset(-44, 22),
      ],
      colorHex: '#1976D2',
      outlineHex: '#0D47A1',
      extrusionHeight: 13.0,
      fillOpacity: 0.95,
      stats: const {
        'Tank Capacity': '5,000 L',
        'Current Stock': '1,820 L',
        'Temperature': '3.8°C',
        'Backup': 'Solar + GenSet',
      },
    ),
    FarmZone(
      id: 'bldg_processing',
      name: 'Paneer & Dairy Processing',
      shortLabel: 'Processing',
      description:
          'Hygienic glass-bottling, paneer pressing, curd culturing, and bilona ghee unit.',
      category: FarmZoneCategory.processing,
      polygon: [
        _offset(10, -56),
        _offset(10, -8),
        _offset(-18, -8),
        _offset(-18, -56),
        _offset(10, -56),
      ],
      colorHex: '#66BB6A',
      outlineHex: '#1B5E20',
      extrusionHeight: 12.0,
      fillOpacity: 0.94,
      stats: const {
        'Bottling Line': '1,200 Bottles/hr',
        'Paneer Output': '140 kg/day',
        'Packaging': 'Glass & Eco Pouch',
      },
    ),
    FarmZone(
      id: 'bldg_dispatch_bay',
      name: 'Express Dispatch Bay',
      shortLabel: 'Dispatch Bay',
      description:
          'Loading dock for refrigerated milk vans and EV delivery scooters serving Hyderabad north.',
      category: FarmZoneCategory.dispatchBay,
      polygon: [
        _offset(-46, 84),
        _offset(-46, 122),
        _offset(-80, 122),
        _offset(-80, 84),
        _offset(-46, 84),
      ],
      colorHex: '#F57C00',
      outlineHex: '#E65100',
      extrusionHeight: 9.0,
      fillOpacity: 0.95,
      stats: const {
        'Loading Docks': '6 EV Bays',
        'Active Fleet': '5 Vehicles',
        'Avg Dispatch': '8 mins',
      },
    ),
    FarmZone(
      id: 'bldg_feed_warehouse',
      name: 'Feed & Organic Hay Store',
      shortLabel: 'Feed Store',
      description:
          'Dry climate storage for organic silage, mineral mixes, and hay bales.',
      category: FarmZoneCategory.warehouse,
      polygon: [
        _offset(78, 96),
        _offset(78, 122),
        _offset(20, 122),
        _offset(20, 96),
        _offset(78, 96),
      ],
      colorHex: '#8D6E63',
      outlineHex: '#4E342E',
      extrusionHeight: 9.5,
      fillOpacity: 0.92,
      stats: const {
        'Reserve': '18 Tons Hay',
        'Days Supply': '32 Days',
        'Humidity': '44%',
      },
    ),
    FarmZone(
      id: 'bldg_biogas',
      name: 'Solar Biogas & Water Unit',
      shortLabel: 'Biogas Plant',
      description:
          'Zero-waste anaerobic digester converting farm waste into clean energy and organic compost.',
      category: FarmZoneCategory.biogas,
      polygon: [
        _offset(10, -110),
        _offset(10, -74),
        _offset(-16, -74),
        _offset(-16, -110),
        _offset(10, -110),
      ],
      colorHex: '#00ACC1',
      outlineHex: '#006064',
      extrusionHeight: 8.5,
      fillOpacity: 0.9,
      stats: const {
        'Output': '45 kW Solar+Gas',
        'Water Recycled': '82%',
        'Status': 'Green Certified',
      },
    ),
  ];

  /// Internal farm road paths linking sheds → milking → cold storage → dispatch.
  static List<LatLng> get internalFarmRoads => [
        _offset(98, 15),
        _offset(-88, 15),
      ];

  static List<LatLng> get internalCrossRoad => [
        _offset(-40, -110),
        _offset(-40, 124),
      ];

  /// Custom markers for key farm infrastructure points.
  static List<FarmMarkerItem> get infrastructureMarkers => [
        FarmMarkerItem(
          id: 'mk_farm_hq',
          title: "Jaanu's Farm HQ",
          subtitle: 'Main Gate & Quality Lab',
          category: 'hq',
          iconKey: 'farm_hq',
          position: _offset(-94, 15),
          status: 'Open 24×7',
          colorHex: '#1B5E20',
          details: const {
            'Address': 'Plot 1, Suraram, Hyderabad - 500055',
            'Daily Production': '2,450 L Fresh A2 Milk',
            'Lab Grade': 'ISO 22000 Dairy Verified',
          },
        ),
        FarmMarkerItem(
          id: 'mk_shed_a',
          title: 'Gir Cow Shed A',
          subtitle: '68 A2 Gir Cows • 1,240 L/day',
          category: 'cattle_shed',
          iconKey: 'cattle_shed',
          position: structures3D[0].centroid,
          status: '24.2°C Optimal',
          colorHex: '#43A047',
          details: structures3D[0].stats,
        ),
        FarmMarkerItem(
          id: 'mk_shed_b',
          title: 'Murrah Buffalo Shed B',
          subtitle: '46 Buffaloes • 910 L/day',
          category: 'cattle_shed',
          iconKey: 'cattle_shed',
          position: structures3D[1].centroid,
          status: 'Cooling Active',
          colorHex: '#2E7D32',
          details: structures3D[1].stats,
        ),
        FarmMarkerItem(
          id: 'mk_milking',
          title: 'Automated Milking Parlor',
          subtitle: '16 Rotary Bays • 99.4% Hygiene',
          category: 'milking_unit',
          iconKey: 'milking_unit',
          position: structures3D[2].centroid,
          status: 'Operating',
          colorHex: '#00897B',
          details: structures3D[2].stats,
        ),
        FarmMarkerItem(
          id: 'mk_cold_storage',
          title: 'Cold Storage Center',
          subtitle: '5,000 L Bulk Cooler • 3.8°C',
          category: 'cold_storage',
          iconKey: 'cold_storage',
          position: structures3D[3].centroid,
          status: '3.8°C Chilled',
          colorHex: '#1976D2',
          details: structures3D[3].stats,
        ),
        FarmMarkerItem(
          id: 'mk_processing',
          title: 'Processing & Bottling',
          subtitle: 'Glass Bottles • Paneer • Ghee',
          category: 'processing',
          iconKey: 'processing',
          position: structures3D[4].centroid,
          status: 'Active Shift',
          colorHex: '#66BB6A',
          details: structures3D[4].stats,
        ),
        FarmMarkerItem(
          id: 'mk_dispatch',
          title: 'Express Dispatch Bay',
          subtitle: '6 EV Loading Docks',
          category: 'dispatch',
          iconKey: 'dispatch_bay',
          position: structures3D[5].centroid,
          status: '5 Vehicles Ready',
          colorHex: '#F57C00',
          details: structures3D[5].stats,
        ),
        FarmMarkerItem(
          id: 'mk_biogas',
          title: 'Biogas & Solar Unit',
          subtitle: '45 kW Clean Energy',
          category: 'utility',
          iconKey: 'water_utility',
          position: structures3D[7].centroid,
          status: 'Green Certified',
          colorHex: '#00ACC1',
          details: structures3D[7].stats,
        ),
      ];

  /// Regional milk collection points (for Admin Dashboard).
  static List<FarmMarkerItem> get milkCollectionPoints => [
        FarmMarkerItem(
          id: 'cp_suraram',
          title: 'Suraram Village Hub',
          subtitle: 'Morning Intake: 420 L',
          category: 'collection_point',
          iconKey: 'collection_point',
          position: const LatLng(17.5138, 78.4235),
          status: 'Collected 05:20 AM',
          colorHex: '#00897B',
          details: const {
            'Farmers': '18 Partner Farms',
            'Volume': '420 L',
            'Avg Fat': '6.2%',
          },
        ),
        FarmMarkerItem(
          id: 'cp_jeedimetla',
          title: 'Jeedimetla Chilling Point',
          subtitle: 'Morning Intake: 680 L',
          category: 'collection_point',
          iconKey: 'collection_point',
          position: const LatLng(17.5192, 78.4510),
          status: 'Chilling 3.9°C',
          colorHex: '#00897B',
          details: const {
            'Farmers': '26 Partner Farms',
            'Volume': '680 L',
            'Avg Fat': '5.8%',
          },
        ),
        FarmMarkerItem(
          id: 'cp_kompally',
          title: 'Kompally Collection Center',
          subtitle: 'Morning Intake: 540 L',
          category: 'collection_point',
          iconKey: 'collection_point',
          position: const LatLng(17.5355, 78.4840),
          status: 'Active',
          colorHex: '#00897B',
          details: const {
            'Farmers': '21 Partner Farms',
            'Volume': '540 L',
            'Avg Fat': '6.5%',
          },
        ),
        FarmMarkerItem(
          id: 'cp_kukatpally',
          title: 'Kukatpally Dispatch Point',
          subtitle: 'Afternoon Intake: 310 L',
          category: 'collection_point',
          iconKey: 'collection_point',
          position: const LatLng(17.4849, 78.4138),
          status: 'Ready',
          colorHex: '#00897B',
          details: const {
            'Farmers': '12 Partner Farms',
            'Volume': '310 L',
            'Avg Fat': '6.0%',
          },
        ),
      ];

  /// Fleet of delivery vehicles for the Admin Dashboard.
  static List<DeliveryVehicle> get fleetVehicles => const [
        DeliveryVehicle(
          id: 'veh_ev01',
          name: 'EV Rider 01',
          driverName: 'Ravi Kumar',
          plateNumber: 'TS 08 EX 2104',
          vehicleType: 'E-Scooter',
          phone: '+91 98480 11223',
          position: LatLng(17.5015, 78.4362),
          bearing: 135,
          status: 'En Route',
          activeOrders: 4,
          loadLiters: 28,
          capacityLiters: 40,
        ),
        DeliveryVehicle(
          id: 'veh_van02',
          name: 'Chiller Van 02',
          driverName: 'Suresh Reddy',
          plateNumber: 'TS 08 JF 4401',
          vehicleType: 'Chiller Van',
          phone: '+91 98480 33445',
          position: LatLng(17.5230, 78.4660),
          bearing: 60,
          status: 'En Route',
          activeOrders: 14,
          loadLiters: 310,
          capacityLiters: 450,
        ),
        DeliveryVehicle(
          id: 'veh_ev03',
          name: 'EV Rider 03',
          driverName: 'Kiran Yadav',
          plateNumber: 'TS 08 EX 3398',
          vehicleType: 'E-Scooter',
          phone: '+91 98480 55667',
          position: LatLng(17.4922, 78.4198),
          bearing: 210,
          status: 'En Route',
          activeOrders: 6,
          loadLiters: 34,
          capacityLiters: 40,
        ),
        DeliveryVehicle(
          id: 'veh_van04',
          name: 'Chiller Van 04',
          driverName: 'Mahesh Naik',
          plateNumber: 'TS 08 JF 8820',
          vehicleType: 'Chiller Van',
          phone: '+91 98480 77889',
          position: LatLng(17.5076, 78.4318),
          bearing: 0,
          status: 'Loading',
          activeOrders: 0,
          loadLiters: 180,
          capacityLiters: 450,
        ),
      ];

  /// Daily planned milk delivery loops for Admin Dashboard.
  static List<DeliveryRoutePlan> get dailyRoutes => const [
        DeliveryRoutePlan(
          id: 'route_north',
          name: 'Kompally Morning Loop',
          vehicleId: 'veh_van02',
          driverName: 'Suresh Reddy',
          colorHex: '#1565C0',
          stopsCount: 14,
          distanceKm: 11.4,
          estimatedMinutes: 42,
          scheduleWindow: '05:30 AM – 06:30 AM',
          waypoints: [
            LatLng(17.5082, 78.4310),
            LatLng(17.5150, 78.4420),
            LatLng(17.5192, 78.4510),
            LatLng(17.5230, 78.4660),
            LatLng(17.5355, 78.4840),
            LatLng(17.5280, 78.4720),
            LatLng(17.5180, 78.4580),
          ],
        ),
        DeliveryRoutePlan(
          id: 'route_central',
          name: 'Suraram Express',
          vehicleId: 'veh_ev01',
          driverName: 'Ravi Kumar',
          colorHex: '#2E7D32',
          stopsCount: 9,
          distanceKm: 5.8,
          estimatedMinutes: 24,
          scheduleWindow: '06:00 AM – 06:45 AM',
          waypoints: [
            LatLng(17.5082, 78.4310),
            LatLng(17.5045, 78.4338),
            LatLng(17.5015, 78.4362),
            LatLng(17.4960, 78.4410),
            LatLng(17.4910, 78.4425),
            LatLng(17.4985, 78.4480),
          ],
        ),
        DeliveryRoutePlan(
          id: 'route_west',
          name: 'Kukatpally West Run',
          vehicleId: 'veh_ev03',
          driverName: 'Kiran Yadav',
          colorHex: '#F57C00',
          stopsCount: 11,
          distanceKm: 8.2,
          estimatedMinutes: 31,
          scheduleWindow: '06:15 AM – 07:00 AM',
          waypoints: [
            LatLng(17.5082, 78.4310),
            LatLng(17.5040, 78.4230),
            LatLng(17.4965, 78.4210),
            LatLng(17.4922, 78.4198),
            LatLng(17.4849, 78.4138),
          ],
        ),
      ];

  /// Default sample customer route (used only when previewing a tracking simulation).
  static List<LatLng> defaultPreviewRoute(LatLng destination) {
    final start = MapConfig.farmCenter;
    const steps = 12;
    final pts = <LatLng>[];
    for (int i = 0; i <= steps; i++) {
      final t = i / steps;
      // Gentle road-like curve
      final curve = 0.0018 * (t * (1 - t) * 4);
      pts.add(LatLng(
        start.latitude + (destination.latitude - start.latitude) * t + curve,
        start.longitude + (destination.longitude - start.longitude) * t - curve * 0.5,
      ));
    }
    return pts;
  }

  /// Helper: builds a GeoJSON FeatureCollection from a list of polygons.
  static Map<String, dynamic> zonesToGeoJson(List<FarmZone> zones) => {
        'type': 'FeatureCollection',
        'features': zones.map((z) => z.toGeoJsonFeature()).toList(),
      };

  /// Helper: builds a GeoJSON FeatureCollection from marker items.
  static Map<String, dynamic> markersToGeoJson(List<FarmMarkerItem> markers) =>
      {
        'type': 'FeatureCollection',
        'features': markers.map((m) => m.toGeoJsonFeature()).toList(),
      };

  /// Helper: builds a GeoJSON FeatureCollection from route plans.
  static Map<String, dynamic> routesToGeoJson(List<DeliveryRoutePlan> routes) =>
      {
        'type': 'FeatureCollection',
        'features': routes.map((r) => r.toGeoJsonFeature()).toList(),
      };

  /// Helper: builds a single LineString FeatureCollection.
  static Map<String, dynamic> lineToGeoJson(
    List<LatLng> points, {
    String color = MapConfig.primaryGreenHex,
    String id = 'line_0',
  }) =>
      {
        'type': 'FeatureCollection',
        'features': points.length < 2
            ? []
            : [
                {
                  'type': 'Feature',
                  'id': id,
                  'properties': {'color': color},
                  'geometry': {
                    'type': 'LineString',
                    'coordinates': points
                        .map((p) => <double>[p.longitude, p.latitude])
                        .toList(),
                  },
                },
              ],
      };

  /// Helper: builds a single Point FeatureCollection.
  static Map<String, dynamic> pointToGeoJson(
    LatLng point, {
    required String id,
    required String iconKey,
    String title = '',
    double bearing = 0,
    String color = MapConfig.primaryGreenHex,
  }) =>
      {
        'type': 'FeatureCollection',
        'features': [
          {
            'type': 'Feature',
            'id': id,
            'properties': {
              'id': id,
              'iconKey': iconKey,
              'title': title,
              'bearing': bearing,
              'color': color,
            },
            'geometry': {
              'type': 'Point',
              'coordinates': [point.longitude, point.latitude],
            },
          },
        ],
      };

  /// Helper: internal farm roads GeoJSON.
  static Map<String, dynamic> internalRoadsToGeoJson() => {
        'type': 'FeatureCollection',
        'features': [
          {
            'type': 'Feature',
            'id': 'road_main',
            'properties': {'name': 'Main Farm Lane'},
            'geometry': {
              'type': 'LineString',
              'coordinates': internalFarmRoads
                  .map((p) => <double>[p.longitude, p.latitude])
                  .toList(),
            },
          },
          {
            'type': 'Feature',
            'id': 'road_cross',
            'properties': {'name': 'Dispatch Lane'},
            'geometry': {
              'type': 'LineString',
              'coordinates': internalCrossRoad
                  .map((p) => <double>[p.longitude, p.latitude])
                  .toList(),
            },
          },
        ],
      };

  /// Helper: converts fleet vehicles into markers.
  static List<FarmMarkerItem> vehiclesToMarkers(
    List<DeliveryVehicle> vehicles,
  ) =>
      vehicles
          .map(
            (v) => FarmMarkerItem(
              id: v.id,
              title: v.name,
              subtitle: '${v.driverName} • ${v.status}',
              category: 'vehicle',
              iconKey: v.isVan ? 'delivery_van' : 'delivery_rider',
              position: v.position,
              status: v.status,
              bearing: v.bearing,
              colorHex: v.status == 'En Route' ? '#1565C0' : '#F57C00',
              details: {
                'Driver': v.driverName,
                'Vehicle': v.vehicleType,
                'Plate': v.plateNumber,
                'Active Orders': '${v.activeOrders}',
                'Milk Load':
                    '${v.loadLiters.toStringAsFixed(0)} / ${v.capacityLiters.toStringAsFixed(0)} L',
              },
            ),
          )
          .toList();
}
