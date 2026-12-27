import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:maplibre_gl/maplibre_gl.dart' as ml;
import 'package:latlong2/latlong.dart' as ll;
import '../../providers/location_provider.dart';
import '../config/map_config.dart';
import '../models/farm_models.dart';
import '../services/delivery_location_service.dart';

/// Holds customer's saved delivery addresses (Home, Office, Custom) and active selection.
class SavedAddressesState {
  final List<SavedAddress> addresses;
  final SavedAddress? selectedAddress;
  final bool isLoading;

  const SavedAddressesState({
    this.addresses = const [],
    this.selectedAddress,
    this.isLoading = false,
  });

  SavedAddressesState copyWith({
    List<SavedAddress>? addresses,
    SavedAddress? selectedAddress,
    bool? isLoading,
  }) {
    return SavedAddressesState(
      addresses: addresses ?? this.addresses,
      selectedAddress: selectedAddress ?? this.selectedAddress,
      isLoading: isLoading ?? this.isLoading,
    );
  }
}

class SavedAddressesNotifier extends StateNotifier<SavedAddressesState> {
  SavedAddressesNotifier(this._ref) : super(_initialState()) {
    _loadFromFirebase();
  }

  final Ref _ref;
  final DeliveryLocationService _service = DeliveryLocationService();

  static SavedAddressesState _initialState() {
    final defaultHome = SavedAddress(
      id: 'default_home',
      label: AddressLabel.home,
      fullAddress:
          'Plot 1, Road No 1, Vaishnavi Nagar, Suraram, Hyderabad - 500055',
      latitude: MapConfig.defaultCustomerFallback.latitude,
      longitude: MapConfig.defaultCustomerFallback.longitude,
      isDefault: true,
      updatedAtMillis: DateTime.now().millisecondsSinceEpoch,
    );
    return SavedAddressesState(
      addresses: [defaultHome],
      selectedAddress: defaultHome,
    );
  }

  Future<void> _loadFromFirebase() async {
    state = state.copyWith(isLoading: true);
    final remote = await _service.fetchSavedAddresses();
    if (remote.isNotEmpty) {
      final preferred = remote.firstWhere(
        (a) => a.isDefault,
        orElse: () => remote.first,
      );
      state = SavedAddressesState(
        addresses: remote,
        selectedAddress: preferred,
        isLoading: false,
      );
      _syncToLocationProvider(preferred);
    } else {
      state = state.copyWith(isLoading: false);
    }
  }

  /// Adds or updates a saved address and selects it for checkout.
  Future<void> upsertAddress(
    SavedAddress address, {
    bool selectImmediately = true,
  }) async {
    final now = DateTime.now().millisecondsSinceEpoch;
    final updated = address.copyWith(updatedAtMillis: now);
    final list = [...state.addresses];
    final existingIdx = list.indexWhere((a) => a.id == updated.id);
    if (existingIdx >= 0) {
      list[existingIdx] = updated;
    } else {
      list.insert(0, updated);
    }

    state = state.copyWith(
      addresses: list,
      selectedAddress: selectImmediately ? updated : state.selectedAddress,
    );

    if (selectImmediately) {
      _syncToLocationProvider(updated);
    }

    await _service.saveAddress(updated);
  }

  /// Marks an existing address as the active delivery destination.
  Future<void> selectAddress(SavedAddress address) async {
    final updatedList = state.addresses
        .map((a) => a.copyWith(isDefault: a.id == address.id))
        .toList();
    final selected = address.copyWith(isDefault: true);
    state = state.copyWith(
      addresses: updatedList,
      selectedAddress: selected,
    );
    _syncToLocationProvider(selected);
    await _service.saveAddress(selected);
  }

  /// Removes a saved address by ID.
  Future<void> deleteAddress(String id) async {
    final remaining = state.addresses.where((a) => a.id != id).toList();
    final newSelected = state.selectedAddress?.id == id
        ? (remaining.isNotEmpty ? remaining.first : null)
        : state.selectedAddress;
    state = state.copyWith(
      addresses: remaining,
      selectedAddress: newSelected,
    );
    await _service.deleteAddress(id);
  }

  /// Mirrors the selected address into the app's existing [locationProvider].
  void _syncToLocationProvider(SavedAddress address) {
    final coords = ll.LatLng(address.latitude, address.longitude);
    _ref.read(locationProvider.notifier).setAddressDirectly(
          coords,
          address.formattedFullAddress,
        );
  }

  /// Converts between `maplibre_gl.LatLng` and `latlong2.LatLng`.
  static ll.LatLng toLatLong2(ml.LatLng p) => ll.LatLng(p.latitude, p.longitude);
}

final savedAddressesProvider =
    StateNotifierProvider<SavedAddressesNotifier, SavedAddressesState>((ref) {
  return SavedAddressesNotifier(ref);
});
