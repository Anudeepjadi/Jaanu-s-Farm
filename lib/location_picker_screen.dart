import 'package:flutter/material.dart';
import 'package:latlong2/latlong.dart' as ll;
import 'maps/models/farm_models.dart';
import 'maps/screens/address_picker_screen.dart';

/// Backwards-compatible wrapper returning a `latlong2.LatLng` from the new
/// MapLibre-powered [AddressPickerScreen].
class LocationPickerScreen extends StatelessWidget {
  const LocationPickerScreen({super.key});

  /// Helper that pushes [AddressPickerScreen] and returns `latlong2.LatLng?`.
  static Future<ll.LatLng?> pickLatLng(BuildContext context) async {
    final SavedAddress? result = await Navigator.push<SavedAddress>(
      context,
      MaterialPageRoute(builder: (_) => const AddressPickerScreen()),
    );
    if (result == null) return null;
    return ll.LatLng(result.latitude, result.longitude);
  }

  @override
  Widget build(BuildContext context) {
    return const AddressPickerScreen();
  }
}
