import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:maplibre_gl/maplibre_gl.dart';
import '../config/map_config.dart';
import '../controllers/farm_map_controller.dart';
import '../models/farm_models.dart';
import '../providers/saved_addresses_provider.dart';
import '../services/delivery_location_service.dart';
import '../services/geocoding_service.dart';
import '../widgets/map_controls.dart';

/// Zomato/Blinkit-style interactive MapLibre delivery address picker featuring
/// address autocomplete, live reverse geocoding on map pan, GPS permission
/// handling, Home/Office/Custom labels, and checkout confirmation.
class AddressPickerScreen extends ConsumerStatefulWidget {
  final SavedAddress? initialAddress;
  final bool isCheckoutConfirmation;

  const AddressPickerScreen({
    super.key,
    this.initialAddress,
    this.isCheckoutConfirmation = false,
  });

  @override
  ConsumerState<AddressPickerScreen> createState() =>
      _AddressPickerScreenState();
}

class _AddressPickerScreenState extends ConsumerState<AddressPickerScreen>
    with SingleTickerProviderStateMixin {
  final FarmMapController _controller = FarmMapController(
    initialStyle: FarmMapStyle.bright,
    initial3D: false,
  );
  final GeocodingService _geocoding = GeocodingService();
  final TextEditingController _searchCtrl = TextEditingController();
  final TextEditingController _landmarkCtrl = TextEditingController();
  final TextEditingController _customLabelCtrl = TextEditingController();

  late LatLng _selectedCoords;
  String _resolvedAddress = 'Move map to select delivery spot';
  bool _isResolvingAddress = false;
  bool _isSearching = false;
  bool _isPinLifted = false;
  bool _isLocatingGps = false;
  String? _permissionMessage;
  bool _openSettingsOnBannerTap = false;

  AddressLabel _selectedLabel = AddressLabel.home;
  List<PlaceSuggestion> _suggestions = const [];
  Timer? _searchDebounce;
  Timer? _reverseDebounce;

  @override
  void initState() {
    super.initState();
    final saved = widget.initialAddress ??
        ref.read(savedAddressesProvider).selectedAddress;
    if (saved != null) {
      _selectedCoords = saved.latLng;
      _resolvedAddress = saved.fullAddress;
      _selectedLabel = saved.label;
      _customLabelCtrl.text = saved.customLabel ?? '';
      _landmarkCtrl.text = saved.houseOrLandmark ?? '';
    } else {
      _selectedCoords = MapConfig.defaultCustomerFallback;
      _reverseGeocode(_selectedCoords);
    }
    _controller.addListener(_onControllerChanged);
  }

  void _onControllerChanged() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _searchDebounce?.cancel();
    _reverseDebounce?.cancel();
    _searchCtrl.dispose();
    _landmarkCtrl.dispose();
    _customLabelCtrl.dispose();
    _controller.removeListener(_onControllerChanged);
    _controller.dispose();
    super.dispose();
  }

  Future<void> _onMapCreated(MapLibreMapController raw) async {
    _controller.attach(raw);
  }

  Future<void> _onStyleLoaded() async {
    await _controller.onStyleLoaded();
  }

  void _onCameraMoveStarted(CameraMoveReason reason) {
    if (!_isPinLifted && mounted) {
      setState(() {
        _isPinLifted = true;
        _suggestions = const [];
      });
    }
  }

  void _onCameraIdle() {
    final target = _controller.currentTarget;
    if (mounted) setState(() => _isPinLifted = false);
    if (target == null) return;

    _selectedCoords = target;
    _reverseDebounce?.cancel();
    _reverseDebounce = Timer(const Duration(milliseconds: 550), () {
      _reverseGeocode(target);
    });
  }

  Future<void> _reverseGeocode(LatLng coords) async {
    if (!mounted) return;
    setState(() => _isResolvingAddress = true);
    final address = await _geocoding.reverseGeocode(coords);
    if (mounted) {
      setState(() {
        _resolvedAddress = address;
        _isResolvingAddress = false;
      });
    }
  }

  void _onSearchChanged(String query) {
    _searchDebounce?.cancel();
    if (query.trim().length < 2) {
      setState(() {
        _suggestions = const [];
        _isSearching = false;
      });
      return;
    }

    _searchDebounce = Timer(const Duration(milliseconds: 450), () async {
      if (!mounted) return;
      setState(() => _isSearching = true);
      final results = await _geocoding.searchAddresses(query);
      if (mounted) {
        setState(() {
          _suggestions = results;
          _isSearching = false;
        });
      }
    });
  }

  Future<void> _selectSuggestion(PlaceSuggestion place) async {
    FocusScope.of(context).unfocus();
    setState(() {
      _suggestions = const [];
      _searchCtrl.text = place.shortTitle;
      _selectedCoords = place.latLng;
      _resolvedAddress = place.displayName;
    });
    await _controller.flyTo(place.latLng, zoom: 16.8, tilt: 0);
  }

  Future<void> _useCurrentGps() async {
    setState(() {
      _isLocatingGps = true;
      _permissionMessage = null;
      _openSettingsOnBannerTap = false;
    });

    final status = await DeliveryLocationService.ensurePermission();
    if (!mounted) return;

    if (status == LocationPermissionStatus.serviceDisabled) {
      setState(() {
        _isLocatingGps = false;
        _permissionMessage = 'Turn on device GPS to detect your address.';
        _openSettingsOnBannerTap = true;
      });
      return;
    }
    if (status == LocationPermissionStatus.denied) {
      setState(() {
        _isLocatingGps = false;
        _permissionMessage =
            'Location permission denied. Pan the map or search manually.';
        _openSettingsOnBannerTap = false;
      });
      return;
    }
    if (status == LocationPermissionStatus.deniedForever) {
      setState(() {
        _isLocatingGps = false;
        _permissionMessage =
            'Location access is permanently denied. Enable it in Settings.';
        _openSettingsOnBannerTap = true;
      });
      return;
    }

    final current = await DeliveryLocationService.getCurrentLatLng();
    if (!mounted) return;

    setState(() => _isLocatingGps = false);
    if (current != null) {
      _selectedCoords = current;
      await _controller.flyTo(current, zoom: 17.0, tilt: 0);
      await _reverseGeocode(current);
    } else {
      setState(() {
        _permissionMessage =
            'Could not determine GPS position. Please drag the map pin.';
      });
    }
  }

  Future<void> _confirmAddress() async {
    final id = widget.initialAddress?.id ??
        'addr_${_selectedLabel.name}_${DateTime.now().millisecondsSinceEpoch}';
    final address = SavedAddress(
      id: id,
      label: _selectedLabel,
      customLabel: _selectedLabel == AddressLabel.custom
          ? _customLabelCtrl.text.trim()
          : null,
      fullAddress: _resolvedAddress,
      houseOrLandmark: _landmarkCtrl.text.trim(),
      latitude: _selectedCoords.latitude,
      longitude: _selectedCoords.longitude,
      isDefault: true,
      updatedAtMillis: DateTime.now().millisecondsSinceEpoch,
    );

    await ref.read(savedAddressesProvider.notifier).upsertAddress(address);
    if (mounted) {
      Navigator.pop(context, address);
    }
  }

  @override
  Widget build(BuildContext context) {
    final topPad = MediaQuery.of(context).padding.top;
    final bottomInset = MediaQuery.of(context).viewInsets.bottom;

    return Scaffold(
      resizeToAvoidBottomInset: false,
      backgroundColor: MapConfig.softGreen,
      body: Stack(
        children: [
          // Interactive MapLibre Canvas
          MapLibreMap(
            styleString: _controller.currentStyle.styleString,
            initialCameraPosition: CameraPosition(
              target: _selectedCoords,
              zoom: MapConfig.pickerZoom,
            ),
            compassEnabled: false,
            rotateGesturesEnabled: true,
            tiltGesturesEnabled: false,
            trackCameraPosition: true,
            onMapCreated: _onMapCreated,
            onStyleLoadedCallback: _onStyleLoaded,
            onCameraMoveStarted: _onCameraMoveStarted,
            onCameraIdle: _onCameraIdle,
            onMapClick: (_, coords) async {
              FocusScope.of(context).unfocus();
              setState(() => _suggestions = const []);
              await _controller.flyTo(coords, zoom: _controller.currentZoom);
            },
          ),

          // Center fixed bounce pin (Zomato / Blinkit style)
          IgnorePointer(
            child: Center(
              child: Padding(
                padding: const EdgeInsets.only(bottom: 110),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    AnimatedContainer(
                      duration: const Duration(milliseconds: 180),
                      curve: Curves.easeOut,
                      transform: Matrix4.translationValues(
                        0,
                        _isPinLifted ? -16 : 0,
                        0,
                      ),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 5,
                            ),
                            decoration: BoxDecoration(
                              color: MapConfig.darkSlate,
                              borderRadius: BorderRadius.circular(14),
                              boxShadow: [
                                BoxShadow(
                                  color: Colors.black.withValues(alpha: 0.2),
                                  blurRadius: 8,
                                ),
                              ],
                            ),
                            child: Text(
                              _isPinLifted
                                  ? 'Release to pin'
                                  : 'Deliver milk here',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                          const SizedBox(height: 4),
                          Icon(
                            _selectedLabel.icon,
                            size: 16,
                            color: Colors.transparent,
                          ),
                          Container(
                            width: 38,
                            height: 38,
                            decoration: BoxDecoration(
                              color: MapConfig.primaryGreen,
                              shape: BoxShape.circle,
                              border: Border.all(color: Colors.white, width: 3),
                              boxShadow: [
                                BoxShadow(
                                  color: MapConfig.primaryGreen
                                      .withValues(alpha: 0.4),
                                  blurRadius: 12,
                                ),
                              ],
                            ),
                            child: Icon(
                              _selectedLabel.icon,
                              color: Colors.white,
                              size: 19,
                            ),
                          ),
                          Container(
                            width: 3,
                            height: 12,
                            color: MapConfig.primaryGreen,
                          ),
                        ],
                      ),
                    ),
                    // Ground dot shadow
                    AnimatedContainer(
                      duration: const Duration(milliseconds: 180),
                      width: _isPinLifted ? 16 : 10,
                      height: _isPinLifted ? 7 : 5,
                      decoration: BoxDecoration(
                        color: Colors.black.withValues(
                          alpha: _isPinLifted ? 0.16 : 0.3,
                        ),
                        borderRadius: BorderRadius.circular(6),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),

          // Top Search Bar Overlay
          Positioned(
            top: topPad + 10,
            left: 14,
            right: 14,
            child: Column(
              children: [
                Material(
                  color: Colors.white,
                  elevation: 5,
                  shadowColor: Colors.black.withValues(alpha: 0.15),
                  borderRadius: BorderRadius.circular(18),
                  child: Padding(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                    child: Row(
                      children: [
                        IconButton(
                          icon: const Icon(
                            Icons.arrow_back_rounded,
                            color: MapConfig.darkSlate,
                          ),
                          onPressed: () => Navigator.pop(context),
                        ),
                        Expanded(
                          child: TextField(
                            controller: _searchCtrl,
                            onChanged: _onSearchChanged,
                            textInputAction: TextInputAction.search,
                            decoration: InputDecoration(
                              hintText: 'Search area, street, landmark...',
                              hintStyle: TextStyle(
                                color: Colors.grey.shade500,
                                fontSize: 13.5,
                              ),
                              border: InputBorder.none,
                              isDense: true,
                              contentPadding:
                                  const EdgeInsets.symmetric(vertical: 12),
                            ),
                          ),
                        ),
                        if (_isSearching)
                          const Padding(
                            padding: EdgeInsets.all(10),
                            child: SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: MapConfig.primaryGreen,
                              ),
                            ),
                          )
                        else if (_searchCtrl.text.isNotEmpty)
                          IconButton(
                            icon: const Icon(Icons.close_rounded, size: 20),
                            color: Colors.grey,
                            onPressed: () {
                              _searchCtrl.clear();
                              setState(() => _suggestions = const []);
                            },
                          )
                        else
                          IconButton(
                            icon: const Icon(
                              Icons.layers_rounded,
                              size: 20,
                              color: MapConfig.primaryGreen,
                            ),
                            onPressed: () => showMapStyleSheet(
                              context: context,
                              currentStyle: _controller.currentStyle,
                              onSelected: _controller.setStyle,
                            ),
                          ),
                      ],
                    ),
                  ),
                ),

                // Autocomplete results dropdown
                if (_suggestions.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Material(
                    color: Colors.white,
                    elevation: 6,
                    borderRadius: BorderRadius.circular(16),
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxHeight: 260),
                      child: ListView.separated(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        shrinkWrap: true,
                        itemCount: _suggestions.length,
                        separatorBuilder: (_, _) => Divider(
                          height: 1,
                          color: Colors.grey.shade100,
                        ),
                        itemBuilder: (_, idx) {
                          final place = _suggestions[idx];
                          return ListTile(
                            dense: true,
                            leading: Container(
                              padding: const EdgeInsets.all(7),
                              decoration: const BoxDecoration(
                                color: MapConfig.softGreen,
                                shape: BoxShape.circle,
                              ),
                              child: const Icon(
                                Icons.location_on_outlined,
                                color: MapConfig.primaryGreen,
                                size: 17,
                              ),
                            ),
                            title: Text(
                              place.shortTitle,
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 13.5,
                              ),
                            ),
                            subtitle: Text(
                              place.subtitle,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 11.5,
                                color: Colors.grey.shade600,
                              ),
                            ),
                            onTap: () => _selectSuggestion(place),
                          );
                        },
                      ),
                    ),
                  ),
                ],

                // Permission / GPS warning banner
                if (_permissionMessage != null) ...[
                  const SizedBox(height: 8),
                  MapInfoBanner(
                    icon: Icons.location_off_rounded,
                    message: _permissionMessage!,
                    actionLabel: _openSettingsOnBannerTap ? 'Settings' : 'OK',
                    onAction: () async {
                      if (_openSettingsOnBannerTap) {
                        await DeliveryLocationService.openAppSettings();
                      }
                      if (mounted) {
                        setState(() => _permissionMessage = null);
                      }
                    },
                  ),
                ],
              ],
            ),
          ),

          // GPS recenter button above bottom card
          Positioned(
            right: 16,
            bottom: 300 + bottomInset,
            child: Material(
              color: Colors.white,
              elevation: 4,
              borderRadius: BorderRadius.circular(24),
              child: InkWell(
                borderRadius: BorderRadius.circular(24),
                onTap: _isLocatingGps ? null : _useCurrentGps,
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 10,
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (_isLocatingGps)
                        const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: MapConfig.primaryGreen,
                          ),
                        )
                      else
                        const Icon(
                          Icons.my_location_rounded,
                          size: 18,
                          color: MapConfig.primaryGreen,
                        ),
                      const SizedBox(width: 6),
                      const Text(
                        'Use GPS',
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w800,
                          color: MapConfig.primaryGreen,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),

          // Bottom Address Confirmation Sheet
          Positioned(
            left: 0,
            right: 0,
            bottom: bottomInset,
            child: Container(
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius:
                    const BorderRadius.vertical(top: Radius.circular(26)),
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
                  padding: const EdgeInsets.fromLTRB(18, 12, 18, 16),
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
                          Container(
                            padding: const EdgeInsets.all(9),
                            decoration: const BoxDecoration(
                              color: MapConfig.softGreen,
                              shape: BoxShape.circle,
                            ),
                            child: _isResolvingAddress
                                ? const SizedBox(
                                    width: 18,
                                    height: 18,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                      color: MapConfig.primaryGreen,
                                    ),
                                  )
                                : Icon(
                                    _selectedLabel.icon,
                                    size: 20,
                                    color: MapConfig.primaryGreen,
                                  ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  _isResolvingAddress
                                      ? 'Detecting exact address...'
                                      : _resolvedAddress,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w800,
                                    color: MapConfig.darkSlate,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  '${_selectedCoords.latitude.toStringAsFixed(5)}, '
                                  '${_selectedCoords.longitude.toStringAsFixed(5)}',
                                  style: TextStyle(
                                    fontSize: 11,
                                    color: Colors.grey.shade500,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),

                      // House / Flat / Landmark field
                      TextField(
                        controller: _landmarkCtrl,
                        decoration: InputDecoration(
                          hintText: 'Flat / House No. / Landmark (optional)',
                          hintStyle: TextStyle(
                            color: Colors.grey.shade500,
                            fontSize: 12.5,
                          ),
                          filled: true,
                          fillColor: Colors.grey.shade50,
                          isDense: true,
                          prefixIcon: const Icon(
                            Icons.edit_location_alt_outlined,
                            size: 18,
                            color: MapConfig.primaryGreen,
                          ),
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 11,
                          ),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(color: Colors.grey.shade200),
                          ),
                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(color: Colors.grey.shade200),
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),

                      // Save as: Home / Office / Custom
                      Row(
                        children: AddressLabel.values.map((label) {
                          final active = label == _selectedLabel;
                          return Expanded(
                            child: Padding(
                              padding: EdgeInsets.only(
                                right: label == AddressLabel.custom ? 0 : 8,
                              ),
                              child: InkWell(
                                borderRadius: BorderRadius.circular(12),
                                onTap: () =>
                                    setState(() => _selectedLabel = label),
                                child: AnimatedContainer(
                                  duration: const Duration(milliseconds: 200),
                                  padding: const EdgeInsets.symmetric(
                                    vertical: 8,
                                  ),
                                  decoration: BoxDecoration(
                                    color: active
                                        ? MapConfig.primaryGreen
                                        : Colors.grey.shade100,
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Row(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    children: [
                                      Icon(
                                        label.icon,
                                        size: 15,
                                        color: active
                                            ? Colors.white
                                            : Colors.grey.shade700,
                                      ),
                                      const SizedBox(width: 5),
                                      Text(
                                        label.displayName,
                                        style: TextStyle(
                                          fontSize: 12,
                                          fontWeight: FontWeight.w700,
                                          color: active
                                              ? Colors.white
                                              : Colors.grey.shade800,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          );
                        }).toList(),
                      ),

                      if (_selectedLabel == AddressLabel.custom) ...[
                        const SizedBox(height: 8),
                        TextField(
                          controller: _customLabelCtrl,
                          decoration: InputDecoration(
                            hintText: 'Custom name (e.g., Parents House, Gym)',
                            filled: true,
                            fillColor: Colors.grey.shade50,
                            isDense: true,
                            border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(12),
                              borderSide: BorderSide(color: Colors.grey.shade200),
                            ),
                          ),
                        ),
                      ],
                      const SizedBox(height: 14),

                      SizedBox(
                        width: double.infinity,
                        height: 50,
                        child: ElevatedButton.icon(
                          onPressed: _confirmAddress,
                          icon: const Icon(Icons.check_circle_outline_rounded),
                          label: Text(
                            widget.isCheckoutConfirmation
                                ? 'Confirm Delivery Address'
                                : 'Save & Use Address',
                            style: const TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: MapConfig.primaryGreen,
                            foregroundColor: Colors.white,
                            elevation: 3,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(14),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
