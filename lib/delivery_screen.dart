import 'package:flutter/material.dart';
import 'maps/screens/delivery_tracking_screen.dart';

/// Backwards-compatible wrapper that delegates to the MapLibre-powered
/// [DeliveryTrackingScreen].
class DeliveryScreen extends StatelessWidget {
  final String orderId;
  final double customerLat;
  final double customerLng;
  final VoidCallback? onBackPressed;

  const DeliveryScreen({
    super.key,
    required this.orderId,
    this.customerLat = 17.4910,
    this.customerLng = 78.4425,
    this.onBackPressed,
  });

  @override
  Widget build(BuildContext context) {
    return DeliveryTrackingScreen(
      orderId: orderId,
      customerLat: customerLat,
      customerLng: customerLng,
      onBackPressed: onBackPressed,
    );
  }
}
