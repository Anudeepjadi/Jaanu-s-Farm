import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Map as GoogleMap,
  AdvancedMarker,
  InfoWindow,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  ArrowLeft,
  Bike,
  Phone,
  MessageSquare,
  MapPin,
  Receipt,
  Package,
  CheckCircle2,
  X,
  Send,
  Layers,
  Crosshair,
} from 'lucide-react';
import {
  subscribeOrder,
  subscribeDeliveryPartnerLocation,
} from '../services/dataService';
import { useApp } from '../context/AppContext';
import { formatOrderCode, type Coordinates, type OrderStatus } from '../types';
import { BrandLogo } from './BrandLogo';
import deliveryBikeImg from '../assets/images/jaanu_delivery_bike_1798368361777.jpg';

const HAS_GOOGLE_MAPS_KEY = Boolean(
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? ''
);

interface DeliveryScreenProps {
  orderId: string;
  customerLat?: number;
  customerLng?: number;
  onBack?: () => void;
  fullScreen?: boolean;
}

interface QuickNote {
  id: number;
  text: string;
  time: string;
  from: 'you' | 'partner';
}

interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
}

type ComputeRoutesPromise = ReturnType<
  typeof google.maps.routes.Route.computeRoutes
>;

const STEPS = [
  { label: 'Placed', icon: Receipt },
  { label: 'Picked Up', icon: Package },
  { label: 'On the Way', icon: Bike },
  { label: 'Delivered', icon: CheckCircle2 },
];

const QUICK_REPLIES = [
  'Please ring the doorbell',
  'Leave at the front gate',
  'Call me on arrival',
];

function getStepIndex(status: OrderStatus): number {
  switch (status) {
    case 'Picked Up':
      return 1;
    case 'On the Way':
      return 2;
    case 'Delivered':
      return 3;
    default:
      return 0;
  }
}

interface LiveRouteLayerProps {
  origin: Coordinates | null;
  destination: Coordinates;
  mapTypeId: 'roadmap' | 'hybrid';
  recenterSignal: number;
  onSummary: (summary: RouteSummary | null) => void;
}

/**
 * Computes and renders the live delivery route using Google Routes API
 * (`routesLib.Route.computeRoutes` + `createPolylines()`).
 */
const LiveRouteLayer: React.FC<LiveRouteLayerProps> = ({
  origin,
  destination,
  mapTypeId,
  recenterSignal,
  onSummary,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ComputeRoutesPromise;
  } | null>(null);
  const onSummaryRef = useRef(onSummary);
  const lastViewportRef = useRef<google.maps.LatLngBounds | null>(null);
  const mapTypeIdRef = useRef<'roadmap' | 'hybrid'>(mapTypeId);

  useEffect(() => {
    onSummaryRef.current = onSummary;
  });

  useEffect(() => {
    mapTypeIdRef.current = mapTypeId;
    const strokeColor = mapTypeId === 'hybrid' ? '#F5D076' : '#13361C';
    const strokeOpacity = mapTypeId === 'hybrid' ? 0.96 : 0.94;
    polylinesRef.current.forEach((p) => {
      p.setOptions({ strokeColor, strokeWeight: 6, strokeOpacity });
    });
  }, [mapTypeId]);

  // Bucket coordinates to ~10m precision so tiny GPS jitter doesn't hammer the Routes API
  const originKey = origin
    ? `${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}`
    : '';
  const destKey = `${destination.lat.toFixed(4)},${destination.lng.toFixed(4)}`;

  useEffect(() => {
    if (!map) return;
    if (recenterSignal === 0) return;
    if (lastViewportRef.current) {
      map.fitBounds(lastViewportRef.current, { top: 80, bottom: 40, left: 40, right: 40 });
    } else {
      map.panTo(destination);
      map.setZoom(15);
    }
  }, [map, recenterSignal, destination]);

  useEffect(() => {
    if (!originKey || !destKey) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      lastViewportRef.current = null;
      inFlightRef.current = null;
      onSummaryRef.current(null);
      return;
    }

    if (!routesLib || !map || !origin) return;

    const requestKey = `${originKey}->${destKey}:DRIVING`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    let activePromise: ComputeRoutesPromise;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      activePromise = routesLib.Route.computeRoutes({
        origin: { lat: origin.lat, lng: origin.lng },
        destination: { lat: destination.lat, lng: destination.lng },
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      });
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          onSummaryRef.current(null);
          return;
        }

        const newPolylines = primaryRoute.createPolylines();
        const isSatellite = mapTypeIdRef.current === 'hybrid';
        newPolylines.forEach((poly: google.maps.Polyline) => {
          poly.setOptions({
            strokeColor: isSatellite ? '#F5D076' : '#13361C',
            strokeWeight: 6,
            strokeOpacity: isSatellite ? 0.96 : 0.94,
          });
          poly.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          lastViewportRef.current = primaryRoute.viewport;
          map.fitBounds(primaryRoute.viewport, {
            top: 88,
            bottom: 40,
            left: 40,
            right: 40,
          });
        }

        onSummaryRef.current({
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('429')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Error computing delivery route:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destKey, origin, destination]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
};

export const DeliveryScreen: React.FC<DeliveryScreenProps> = ({
  orderId,
  customerLat = 17.385,
  customerLng = 78.4867,
  onBack,
  fullScreen = false,
}) => {
  const { showToast } = useApp();

  const [orderStatus, setOrderStatus] = useState<OrderStatus>('Placed');
  const [deliveryAddress, setDeliveryAddress] = useState('Your Location');
  const [partnerLocation, setPartnerLocation] = useState<Coordinates | null>(null);
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [activeInfo, setActiveInfo] = useState<'customer' | 'partner' | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [notes, setNotes] = useState<QuickNote[]>([
    {
      id: 1,
      from: 'partner',
      text: "Hello! Your order has been received by Jaanu's Farm Express.",
      time: 'Just now',
    },
  ]);

  const orderCode = formatOrderCode(orderId);
  const customerPos: Coordinates = { lat: customerLat, lng: customerLng };

  useEffect(() => {
    const unsub = subscribeOrder(orderId, (order) => {
      if (!order) return;
      setOrderStatus(order.status);
      if (order.address) {
        setDeliveryAddress(order.address);
      }
    });
    return unsub;
  }, [orderId]);

  useEffect(() => {
    const unsub = subscribeDeliveryPartnerLocation(orderId, (coords) => {
      setPartnerLocation(coords);
    });
    return unsub;
  }, [orderId]);

  const handleSummary = useCallback((summary: RouteSummary | null) => {
    setRouteSummary(summary);
  }, []);

  const sendNote = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const nowLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    setNotes((prev) => [
      ...prev,
      { id: Date.now(), from: 'you', text: trimmed, time: nowLabel },
    ]);
    setNoteInput('');
    showToast('Delivery note sent');
  };

  let etaText = 'Order Placed';
  let statusText = "Order received by Jaanu's Farm";

  if (orderStatus === 'Delivered') {
    etaText = 'Delivered';
    statusText = 'Order delivered successfully';
  } else if (orderStatus === 'Cancelled') {
    etaText = 'Cancelled';
    statusText = 'This order was cancelled';
  } else if (routeSummary && routeSummary.distanceMeters > 0) {
    etaText =
      routeSummary.distanceMeters < 100
        ? 'Arrived'
        : `${Math.max(1, Math.ceil(routeSummary.durationMillis / 60000))} min away`;
    statusText =
      routeSummary.distanceMeters < 200
        ? 'Almost at your doorstep'
        : 'Partner is on the way';
  } else if (orderStatus === 'Processing') {
    etaText = 'Preparing';
    statusText = "Chilling & packing fresh milk at Jaanu's Farm";
  } else if (orderStatus === 'Picked Up') {
    etaText = 'Picked Up';
    statusText = 'Partner is heading to your address';
  } else if (orderStatus === 'On the Way') {
    etaText = 'On the Way';
    statusText = 'Out for doorstep delivery';
  }

  const distanceLabel =
    !routeSummary || routeSummary.distanceMeters <= 0
      ? null
      : routeSummary.distanceMeters >= 1000
        ? `${(routeSummary.distanceMeters / 1000).toFixed(1)} km`
        : `${Math.round(routeSummary.distanceMeters)} m`;

  const activeStep = getStepIndex(orderStatus);

  return (
    <div
      className={`${
        fullScreen
          ? 'fixed inset-0 z-[1100]'
          : 'flex flex-col h-[calc(100dvh-4rem)]'
      } w-full bg-[#FAF6EC] flex flex-col overflow-hidden`}
    >
      <div className="relative flex-1 min-h-[240px]">
        {HAS_GOOGLE_MAPS_KEY ? (
          <GoogleMap
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            defaultCenter={customerPos}
            defaultZoom={15}
            mapTypeId={mapTypeId}
            gestureHandling="greedy"
            disableDefaultUI
            zoomControl
            className="w-full h-full"
          >
            <LiveRouteLayer
              origin={partnerLocation}
              destination={customerPos}
              mapTypeId={mapTypeId}
              recenterSignal={recenterSignal}
              onSummary={handleSummary}
            />

            {/* Customer drop-off pin — Jaanu's Farm logo teardrop location marker */}
            <AdvancedMarker
              position={customerPos}
              title="Delivery Address"
              zIndex={20}
              onClick={() => setActiveInfo('customer')}
            >
              <div className="flex flex-col items-center cursor-pointer transition-transform hover:scale-105">
                <div className="w-11 h-11 rounded-full bg-white border-[3px] border-[#13361C] ring-2 ring-[#E6D4A3]/90 shadow-xl flex items-center justify-center overflow-hidden p-0.5">
                  <BrandLogo size="sm" ring={false} className="w-full h-full" />
                </div>
                <div className="w-3 h-3 bg-[#13361C] rotate-45 -mt-2 border-r border-b border-[#E6D4A3]/70 shadow-sm" />
                <div className="w-5 h-1.5 rounded-full bg-[#13361C]/30 blur-[1px] mt-0.5" />
              </div>
            </AdvancedMarker>

            {/* Delivery partner — Zomato/Blinkit-style Jaanu's Farm scooter rider */}
            {partnerLocation && (() => {
              const facingLeft = partnerLocation.lng > customerPos.lng;
              return (
                <AdvancedMarker
                  position={partnerLocation}
                  title="Jaanu's Farm Express"
                  zIndex={30}
                  onClick={() => setActiveInfo('partner')}
                >
                  <div className="relative flex flex-col items-center cursor-pointer transition-transform hover:scale-105">
                    <div className="relative flex items-center justify-center">
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-[#5E8439]/35 animate-ping"
                      />
                      <div className="relative w-14 h-14 rounded-full bg-white border-[3px] border-[#13361C] ring-2 ring-[#B68B38]/80 shadow-2xl overflow-hidden flex items-center justify-center p-0.5">
                        <img
                          src={deliveryBikeImg}
                          alt="Jaanu's Farm Delivery Bike"
                          className={`w-full h-full object-contain scale-[1.08] ${
                            facingLeft ? '-scale-x-[1.08]' : ''
                          }`}
                        />
                      </div>
                    </div>
                    <div className="relative z-10 -mt-1 px-2 py-0.5 rounded-full bg-[#13361C] text-[#FBF6E9] text-[9px] leading-none font-bold tracking-wide shadow-md border border-[#E6D4A3]/80 whitespace-nowrap">
                      Jaanu&apos;s Farm
                    </div>
                    <div className="relative z-0 w-2.5 h-2.5 rounded-full bg-[#5E8439] border-2 border-white shadow -mt-0.5" />
                  </div>
                </AdvancedMarker>
              );
            })()}

            {activeInfo === 'customer' && (
              <InfoWindow
                position={customerPos}
                onCloseClick={() => setActiveInfo(null)}
              >
                <div className="text-xs max-w-[200px] p-0.5">
                  <p className="font-bold text-[#13361C]">Delivery Address</p>
                  <p className="text-[#665B4B] mt-0.5">{deliveryAddress}</p>
                </div>
              </InfoWindow>
            )}

            {activeInfo === 'partner' && partnerLocation && (
              <InfoWindow
                position={partnerLocation}
                onCloseClick={() => setActiveInfo(null)}
              >
                <div className="text-xs p-0.5">
                  <p className="font-bold text-[#4F3017]">Jaanu&apos;s Farm Express</p>
                  <p className="text-[#665B4B] mt-0.5">
                    {distanceLabel ? `${distanceLabel} away` : 'Live GPS active'}
                  </p>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        ) : (
          <div className="w-full h-full flex items-center justify-center p-6 bg-[#FAF6EC]">
            <div className="max-w-sm bg-white rounded-2xl border border-[#E3D7BC] shadow-md p-5 text-center space-y-2">
              <MapPin className="w-7 h-7 mx-auto text-[#13361C]" />
              <p className="font-display text-lg font-semibold text-[#13361C]">
                Google Maps Key Required
              </p>
              <p className="text-xs text-[#665B4B] leading-relaxed">
                Set <code className="px-1 py-0.5 rounded bg-[#FAF6EC] text-[#13361C] font-semibold">VITE_GOOGLE_MAPS_API_KEY</code> in <code className="px-1 py-0.5 rounded bg-[#FAF6EC] text-[#13361C] font-semibold">.env</code> and rebuild to display live Google Maps tracking.
              </p>
            </div>
          </div>
        )}

        {/* Top overlay bar */}
        <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="pointer-events-auto w-10 h-10 rounded-full bg-white shadow-md border border-[#E3D7BC] flex items-center justify-center text-[#13361C] hover:bg-[#FAF6EC]"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          ) : (
            <div className="w-10" />
          )}

          <div className="pointer-events-auto pl-1.5 pr-4 py-1 rounded-full bg-white shadow-md border border-[#E3D7BC] flex items-center gap-2 text-xs font-bold text-[#13361C] tabular-nums select-none">
            <BrandLogo size="xs" ring={false} />
            <span>Live Tracking &middot; {orderCode}</span>
          </div>

          <div className="w-10" />
        </div>

        {/* Map view & re-center buttons — positioned clear of Google Maps zoom controls */}
        <div className="absolute bottom-7 right-16 z-10 flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setMapTypeId((prev) => (prev === 'roadmap' ? 'hybrid' : 'roadmap'))
            }
            aria-label="Toggle satellite view"
            className="h-9 px-3 rounded-xl bg-white shadow-md border border-[#E3D7BC] flex items-center gap-1.5 text-xs font-semibold text-[#13361C] hover:bg-[#F4EDE0] transition-colors whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5 text-[#5E8439]" />
            <span>{mapTypeId === 'roadmap' ? 'Satellite' : 'Map'}</span>
          </button>
          <button
            type="button"
            onClick={() => setRecenterSignal((c) => c + 1)}
            aria-label="Re-center map"
            className="h-9 w-9 rounded-xl bg-white shadow-md border border-[#E3D7BC] flex items-center justify-center text-[#13361C] hover:bg-[#F4EDE0] transition-colors"
          >
            <Crosshair className="w-4 h-4" />
          </button>
        </div>

        {!partnerLocation &&
          orderStatus !== 'Delivered' &&
          orderStatus !== 'Cancelled' && (
            <div className="absolute top-16 left-4 right-4 z-10 max-w-md mx-auto">
              <div className="px-3.5 py-2.5 rounded-xl bg-white/95 border border-[#E3D7BC] shadow-sm flex items-center gap-2.5">
                <span className="w-3.5 h-3.5 border-2 border-[#13361C]/25 border-t-[#13361C] rounded-full animate-spin shrink-0" />
                <p className="text-xs font-medium text-[#4F3017]">
                  {orderStatus === 'Picked Up' || orderStatus === 'On the Way'
                    ? 'Syncing live partner coordinates...'
                    : 'Waiting for pickup & GPS launch...'}
                </p>
              </div>
            </div>
          )}
      </div>

      {/* Bottom status sheet */}
      <div className="bg-white rounded-t-3xl shadow-[0_-6px_24px_rgba(19,54,28,0.08)] border-t border-[#E3D7BC] shrink-0">
        <div className="max-w-2xl mx-auto px-5 pt-4 pb-5">
          <div className="w-10 h-1 rounded-full bg-[#D9C79B] mx-auto mb-4" />

          <div className="flex items-start justify-between mb-4">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              const isDone =
                orderStatus !== 'Cancelled' && index <= activeStep;
              const isCurrent =
                orderStatus !== 'Cancelled' && index === activeStep;
              return (
                <div key={step.label} className="flex-1 flex items-center">
                  <div className="flex-1 flex flex-col items-center text-center">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                        isDone
                          ? isCurrent
                            ? 'bg-[#13361C] text-[#FBF6E9] ring-4 ring-[#EDE2C6]'
                            : 'bg-[#5E8439] text-white'
                          : 'bg-[#F4EDE0] text-[#665B4B]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span
                      className={`mt-1.5 text-[11px] leading-tight whitespace-nowrap ${
                        isDone
                          ? 'font-bold text-[#13361C]'
                          : 'font-medium text-[#665B4B]'
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                  {index < STEPS.length - 1 && (
                    <div
                      className={`h-0.5 flex-1 -mt-5 ${
                        orderStatus !== 'Cancelled' && index < activeStep
                          ? 'bg-[#5E8439]'
                          : 'bg-[#E3D7BC]'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>

          <hr className="border-[#EFE7D6] mb-4" />

          <div className="flex items-center gap-3.5 mb-4">
            <div className="w-14 h-14 rounded-2xl bg-white border border-[#D9C79B] shadow-sm flex items-center justify-center shrink-0 overflow-hidden p-0.5">
              <img
                src={deliveryBikeImg}
                alt="Jaanu's Farm Delivery Bike"
                className="w-full h-full object-contain scale-[1.06]"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display text-xl font-semibold text-[#13361C] leading-tight">
                {etaText}
              </p>
              <p className="text-xs text-[#665B4B] truncate mt-0.5">
                {statusText}
              </p>
            </div>
            {distanceLabel && (
              <span className="text-xs font-bold text-[#4F3017] tabular-nums shrink-0">
                {distanceLabel}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 mb-3.5">
            <BrandLogo size="sm" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-[#13361C]">
                Delivery Partner
              </p>
              <p className="text-xs text-[#4F3017] font-medium">
                Jaanu&apos;s Farm Express
              </p>
            </div>
            <button
              type="button"
              aria-label="Call delivery partner"
              onClick={() => showToast('Calling delivery partner...')}
              className="w-10 h-10 rounded-xl bg-[#F4EDE0] text-[#13361C] hover:bg-[#13361C] hover:text-[#FBF6E9] flex items-center justify-center transition-colors"
            >
              <Phone className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Message delivery partner"
              onClick={() => setChatOpen(true)}
              className="w-10 h-10 rounded-xl border border-[#E3D7BC] bg-white text-[#13361C] hover:bg-[#F4EDE0] flex items-center justify-center transition-colors"
            >
              <MessageSquare className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#FAF6EC] border border-[#E3D7BC]">
            <MapPin className="w-4 h-4 text-[#5E8439] shrink-0" />
            <p className="text-xs text-[#4F3017] truncate">{deliveryAddress}</p>
          </div>
        </div>
      </div>

      {chatOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[1300] bg-[#0E2915]/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-[#E3D7BC] shadow-2xl overflow-hidden flex flex-col max-h-[75vh]">
            <div className="px-4 py-3.5 border-b border-[#EFE7D6] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BrandLogo size="xs" />
                <div>
                  <h2 className="text-sm font-bold text-[#13361C]">
                    Delivery Notes
                  </h2>
                  <p className="text-[11px] text-[#665B4B]">
                    Jaanu&apos;s Farm Express &middot; {orderCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close delivery notes"
                onClick={() => setChatOpen(false)}
                className="p-2 rounded-full text-[#665B4B] hover:bg-[#F4EDE0]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-[#FAF6EC]">
              {notes.map((n) => (
                <div
                  key={n.id}
                  className={`flex flex-col ${
                    n.from === 'you' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                      n.from === 'you'
                        ? 'bg-[#13361C] text-[#FBF6E9]'
                        : 'bg-white border border-[#E3D7BC] text-[#1B241C]'
                    }`}
                  >
                    {n.text}
                  </div>
                  <span className="mt-1 text-[10px] text-[#665B4B] px-1">
                    {n.time}
                  </span>
                </div>
              ))}
            </div>

            <div className="p-3 border-t border-[#EFE7D6] bg-white space-y-2.5">
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                {QUICK_REPLIES.map((qr) => (
                  <button
                    key={qr}
                    type="button"
                    onClick={() => sendNote(qr)}
                    className="px-3 py-1.5 rounded-lg border border-[#E3D7BC] bg-[#FAF6EC] text-[11px] font-medium text-[#4F3017] hover:border-[#13361C] whitespace-nowrap shrink-0"
                  >
                    {qr}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendNote(noteInput);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Write an instruction for delivery..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF6EC] border border-[#E3D7BC] text-xs text-[#1B241C] focus:outline-none focus:ring-2 focus:ring-[#5E8439]/25"
                />
                <button
                  type="submit"
                  aria-label="Send note"
                  className="w-10 h-10 rounded-xl bg-[#13361C] text-[#FBF6E9] flex items-center justify-center hover:bg-[#0E2915] shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
