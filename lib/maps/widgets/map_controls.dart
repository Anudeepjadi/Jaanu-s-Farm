import 'package:flutter/material.dart';
import '../config/map_config.dart';
import '../models/farm_models.dart';

/// Floating circular glass-white map button matching Jaanu's Farm green theme.
class MapFloatingButton extends StatelessWidget {
  final IconData icon;
  final String tooltip;
  final VoidCallback onTap;
  final bool isActive;
  final Color? activeColor;
  final double size;

  const MapFloatingButton({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.onTap,
    this.isActive = false,
    this.activeColor,
    this.size = 44,
  });

  @override
  Widget build(BuildContext context) {
    final highlight = activeColor ?? MapConfig.primaryGreen;
    return Tooltip(
      message: tooltip,
      child: Material(
        color: isActive ? highlight : Colors.white,
        elevation: 4,
        shadowColor: Colors.black.withValues(alpha: 0.18),
        shape: const CircleBorder(),
        child: InkWell(
          onTap: onTap,
          customBorder: const CircleBorder(),
          child: SizedBox(
            width: size,
            height: size,
            child: Icon(
              icon,
              size: size * 0.48,
              color: isActive ? Colors.white : MapConfig.darkSlate,
            ),
          ),
        ),
      ),
    );
  }
}

/// Vertical floating map control stack (3D toggle, Zoom, Compass, Layers, Recenter).
class FloatingMapControls extends StatelessWidget {
  final bool is3D;
  final VoidCallback onToggle3D;
  final VoidCallback onStyleTap;
  final VoidCallback onRecenter;
  final VoidCallback? onZoomIn;
  final VoidCallback? onZoomOut;
  final VoidCallback? onResetNorth;
  final VoidCallback? onOrbitToggle;
  final bool isOrbiting;

  const FloatingMapControls({
    super.key,
    required this.is3D,
    required this.onToggle3D,
    required this.onStyleTap,
    required this.onRecenter,
    this.onZoomIn,
    this.onZoomOut,
    this.onResetNorth,
    this.onOrbitToggle,
    this.isOrbiting = false,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        MapFloatingButton(
          icon: Icons.layers_rounded,
          tooltip: 'Map style',
          onTap: onStyleTap,
        ),
        const SizedBox(height: 10),
        Material(
          color: is3D ? MapConfig.primaryGreen : Colors.white,
          elevation: 4,
          shadowColor: Colors.black.withValues(alpha: 0.18),
          shape: const CircleBorder(),
          child: InkWell(
            onTap: onToggle3D,
            customBorder: const CircleBorder(),
            child: SizedBox(
              width: 44,
              height: 44,
              child: Center(
                child: Text(
                  is3D ? '3D' : '2D',
                  style: TextStyle(
                    fontWeight: FontWeight.w900,
                    fontSize: 12.5,
                    color: is3D ? Colors.white : MapConfig.darkSlate,
                  ),
                ),
              ),
            ),
          ),
        ),
        if (onOrbitToggle != null) ...[
          const SizedBox(height: 10),
          MapFloatingButton(
            icon: isOrbiting ? Icons.stop_rounded : Icons.threesixty_rounded,
            tooltip: isOrbiting ? 'Stop 3D tour' : '3D orbit tour',
            isActive: isOrbiting,
            onTap: onOrbitToggle!,
          ),
        ],
        if (onResetNorth != null) ...[
          const SizedBox(height: 10),
          MapFloatingButton(
            icon: Icons.explore_rounded,
            tooltip: 'Reset north',
            onTap: onResetNorth!,
          ),
        ],
        if (onZoomIn != null && onZoomOut != null) ...[
          const SizedBox(height: 10),
          Material(
            color: Colors.white,
            elevation: 4,
            shadowColor: Colors.black.withValues(alpha: 0.18),
            borderRadius: BorderRadius.circular(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                InkWell(
                  onTap: onZoomIn,
                  borderRadius:
                      const BorderRadius.vertical(top: Radius.circular(24)),
                  child: const SizedBox(
                    width: 42,
                    height: 38,
                    child: Icon(Icons.add_rounded,
                        size: 20, color: MapConfig.darkSlate),
                  ),
                ),
                Divider(height: 1, color: Colors.grey.shade200),
                InkWell(
                  onTap: onZoomOut,
                  borderRadius:
                      const BorderRadius.vertical(bottom: Radius.circular(24)),
                  child: const SizedBox(
                    width: 42,
                    height: 38,
                    child: Icon(Icons.remove_rounded,
                        size: 20, color: MapConfig.darkSlate),
                  ),
                ),
              ],
            ),
          ),
        ],
        const SizedBox(height: 10),
        MapFloatingButton(
          icon: Icons.my_location_rounded,
          tooltip: 'Recenter',
          onTap: onRecenter,
        ),
      ],
    );
  }
}

/// Modal bottom sheet allowing users to switch between Vector, Bright, Clean, and Satellite styles.
Future<void> showMapStyleSheet({
  required BuildContext context,
  required FarmMapStyle currentStyle,
  required ValueChanged<FarmMapStyle> onSelected,
}) {
  return showModalBottomSheet<void>(
    context: context,
    backgroundColor: Colors.transparent,
    builder: (ctx) {
      return Container(
        decoration: const BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
        child: SafeArea(
          top: false,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  width: 38,
                  height: 4,
                  decoration: BoxDecoration(
                    color: Colors.grey.shade300,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              const Text(
                'Choose Map Style',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  color: MapConfig.darkSlate,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Powered by open-source MapLibre & OpenStreetMap tiles',
                style: TextStyle(fontSize: 12, color: Colors.grey.shade600),
              ),
              const SizedBox(height: 16),
              GridView.count(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                crossAxisCount: 2,
                mainAxisSpacing: 12,
                crossAxisSpacing: 12,
                childAspectRatio: 1.55,
                children: FarmMapStyle.values.map((style) {
                  final selected = style == currentStyle;
                  return InkWell(
                    borderRadius: BorderRadius.circular(16),
                    onTap: () {
                      Navigator.pop(ctx);
                      onSelected(style);
                    },
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 220),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: selected
                            ? MapConfig.softGreen
                            : Colors.grey.shade50,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: selected
                              ? MapConfig.primaryGreen
                              : Colors.grey.shade200,
                          width: selected ? 2 : 1,
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Row(
                            children: [
                              Icon(
                                style.icon,
                                size: 22,
                                color: selected
                                    ? MapConfig.primaryGreen
                                    : Colors.grey.shade700,
                              ),
                              const Spacer(),
                              if (selected)
                                const Icon(
                                  Icons.check_circle_rounded,
                                  size: 18,
                                  color: MapConfig.primaryGreen,
                                ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          Text(
                            style.label,
                            style: TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 13.5,
                              color: selected
                                  ? MapConfig.primaryGreen
                                  : MapConfig.darkSlate,
                            ),
                          ),
                          Text(
                            style.description,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 10.5,
                              color: Colors.grey.shade600,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                }).toList(),
              ),
            ],
          ),
        ),
      );
    },
  );
}

/// Filter pill chip for toggling map layers or jumping to zones.
class FarmFilterChip extends StatelessWidget {
  final String label;
  final IconData icon;
  final bool selected;
  final VoidCallback onTap;
  final Color? selectedColor;

  const FarmFilterChip({
    super.key,
    required this.label,
    required this.icon,
    required this.selected,
    required this.onTap,
    this.selectedColor,
  });

  @override
  Widget build(BuildContext context) {
    final activeBg = selectedColor ?? MapConfig.primaryGreen;
    return Material(
      color: selected ? activeBg : Colors.white,
      elevation: 3,
      shadowColor: Colors.black.withValues(alpha: 0.14),
      borderRadius: BorderRadius.circular(22),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(22),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                icon,
                size: 15,
                color: selected ? Colors.white : MapConfig.primaryGreen,
              ),
              const SizedBox(width: 6),
              Text(
                label,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: selected ? Colors.white : MapConfig.darkSlate,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Zomato-style 4-step delivery progress stepper:
/// Preparing → Dispatched → On the Way → Delivered.
class DeliveryStatusStepper extends StatelessWidget {
  final DeliveryStatus status;

  const DeliveryStatusStepper({super.key, required this.status});

  static const List<DeliveryStatus> _steps = [
    DeliveryStatus.preparing,
    DeliveryStatus.dispatched,
    DeliveryStatus.onTheWay,
    DeliveryStatus.delivered,
  ];

  @override
  Widget build(BuildContext context) {
    final activeStep = status.stepIndex;

    if (status == DeliveryStatus.cancelled) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: Colors.red.shade50,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: Colors.red.shade200),
        ),
        child: Row(
          children: [
            Icon(Icons.cancel_rounded, color: Colors.red.shade700, size: 20),
            const SizedBox(width: 10),
            Text(
              'Order cancelled',
              style: TextStyle(
                color: Colors.red.shade800,
                fontWeight: FontWeight.bold,
              ),
            ),
          ],
        ),
      );
    }

    return Row(
      children: List.generate(_steps.length * 2 - 1, (idx) {
        if (idx.isOdd) {
          final prevStepIdx = idx ~/ 2;
          final completed = prevStepIdx < activeStep;
          return Expanded(
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 350),
              height: 3,
              margin: const EdgeInsets.only(bottom: 18),
              decoration: BoxDecoration(
                color: completed ? MapConfig.accentGreen : Colors.grey.shade200,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          );
        }

        final stepIdx = idx ~/ 2;
        final step = _steps[stepIdx];
        final isDone = stepIdx <= activeStep;
        final isCurrent = stepIdx == activeStep;

        return SizedBox(
          width: 66,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              AnimatedContainer(
                duration: const Duration(milliseconds: 300),
                width: isCurrent ? 36 : 30,
                height: isCurrent ? 36 : 30,
                decoration: BoxDecoration(
                  color: isDone ? MapConfig.primaryGreen : Colors.grey.shade100,
                  shape: BoxShape.circle,
                  border: Border.all(
                    color:
                        isDone ? MapConfig.primaryGreen : Colors.grey.shade300,
                    width: 2,
                  ),
                  boxShadow: isCurrent
                      ? [
                          BoxShadow(
                            color:
                                MapConfig.primaryGreen.withValues(alpha: 0.35),
                            blurRadius: 10,
                            spreadRadius: 2,
                          ),
                        ]
                      : null,
                ),
                child: Icon(
                  step.icon,
                  size: isCurrent ? 18 : 15,
                  color: isDone ? Colors.white : Colors.grey.shade500,
                ),
              ),
              const SizedBox(height: 5),
              Text(
                step.label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 10.5,
                  fontWeight: isDone ? FontWeight.w800 : FontWeight.w500,
                  color: isDone ? MapConfig.darkSlate : Colors.grey.shade500,
                ),
              ),
            ],
          ),
        );
      }),
    );
  }
}

/// Compact floating status / permission / error banner displayed over maps.
class MapInfoBanner extends StatelessWidget {
  final IconData icon;
  final String message;
  final Color backgroundColor;
  final Color foregroundColor;
  final String? actionLabel;
  final VoidCallback? onAction;
  final bool showSpinner;

  const MapInfoBanner({
    super.key,
    required this.icon,
    required this.message,
    this.backgroundColor = const Color(0xFFFFF8E1),
    this.foregroundColor = const Color(0xFFE65100),
    this.actionLabel,
    this.onAction,
    this.showSpinner = false,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: backgroundColor,
      elevation: 4,
      shadowColor: Colors.black.withValues(alpha: 0.12),
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: foregroundColor.withValues(alpha: 0.25)),
        ),
        child: Row(
          children: [
            if (showSpinner)
              SizedBox(
                width: 18,
                height: 18,
                child: CircularProgressIndicator(
                  strokeWidth: 2.2,
                  color: foregroundColor,
                ),
              )
            else
              Icon(icon, size: 19, color: foregroundColor),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                message,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: foregroundColor,
                ),
              ),
            ),
            if (actionLabel != null && onAction != null) ...[
              const SizedBox(width: 6),
              TextButton(
                onPressed: onAction,
                style: TextButton.styleFrom(
                  foregroundColor: foregroundColor,
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  minimumSize: Size.zero,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                ),
                child: Text(
                  actionLabel!,
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 12,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Stat pill card used in farm detail sheets and the admin dashboard.
class FarmStatTile extends StatelessWidget {
  final String label;
  final String value;
  final Color? accentColor;

  const FarmStatTile({
    super.key,
    required this.label,
    required this.value,
    this.accentColor,
  });

  @override
  Widget build(BuildContext context) {
    final color = accentColor ?? MapConfig.primaryGreen;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: color.withValues(alpha: 0.18)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 10.5,
              color: Colors.grey.shade700,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w800,
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}
