import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Map as GoogleMap,
  AdvancedMarker,
  useMap,
  useMapsLibrary,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import {
  ArrowLeft,
  Search,
  X,
  MapPin,
  LocateFixed,
  Layers,
} from 'lucide-react';
import {
  getCurrentPosition,
  getAddressFromLatLng,
} from '../services/locationService';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';
import type { Coordinates } from '../types';
import { BrandLogo } from './BrandLogo';

const HAS_GOOGLE_MAPS_KEY = Boolean(
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? ''
);

interface LocationPickerScreenProps {
  initialCoords?: Coordinates | null;
  onBack: () => void;
  onConfirm: (coords: Coordinates) => void;
}

const DEFAULT_CENTER: Coordinates = { lat: 17.385, lng: 78.4867 };
const AUTOCOMPLETE_OPTIONS: Partial<google.maps.places.AutocompleteRequest> = {
  includedRegionCodes: ['in'],
};

interface MapCameraSyncProps {
  target: Coordinates | null;
  viewport: google.maps.LatLngBounds | null;
  onDone: () => void;
}

const MapCameraSync: React.FC<MapCameraSyncProps> = ({
  target,
  viewport,
  onDone,
}) => {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    if (viewport) {
      map.fitBounds(viewport);
      onDone();
    } else if (target) {
      map.panTo(target);
      map.setZoom(16);
      onDone();
    }
  }, [map, target, viewport, onDone]);
  return null;
};

const GoogleLocationPickerScreen: React.FC<LocationPickerScreenProps> = ({
  initialCoords,
  onBack,
  onConfirm,
}) => {
  const placesLib = useMapsLibrary('places');

  const [selected, setSelected] = useState<Coordinates>(
    initialCoords || DEFAULT_CENTER
  );
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');
  const [resolvedName, setResolvedName] = useState<string>(
    'Tap anywhere on the map to place your pin'
  );
  const [resolving, setResolving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [locating, setLocating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [pendingTarget, setPendingTarget] = useState<Coordinates | null>(null);
  const [pendingViewport, setPendingViewport] =
    useState<google.maps.LatLngBounds | null>(null);
  const skipNextReverseRef = useRef(false);

  const {
    suggestions,
    isLoading: isSearching,
    error: searchError,
    retry: retrySearch,
    resetSession,
  } = useAutocompleteSuggestions(searchQuery, AUTOCOMPLETE_OPTIONS);

  useEffect(() => {
    if (skipNextReverseRef.current) {
      skipNextReverseRef.current = false;
      return;
    }
    let cancelled = false;
    setResolving(true);
    const timer = window.setTimeout(async () => {
      const addr = await getAddressFromLatLng(selected.lat, selected.lng);
      if (!cancelled) {
        setResolvedName(addr);
        setResolving(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [selected.lat, selected.lng]);

  const handleMapClick = useCallback((event: MapMouseEvent) => {
    const latLng = event.detail.latLng;
    if (!latLng) return;
    setSelected({ lat: latLng.lat, lng: latLng.lng });
    setErrorMsg('');
  }, []);

  const handleSelectSuggestion = async (
    suggestion: google.maps.places.AutocompleteSuggestion
  ) => {
    if (!placesLib || !suggestion.placePrediction) return;
    const place = suggestion.placePrediction.toPlace();
    try {
      await place.fetchFields({
        fields: ['location', 'viewport', 'displayName', 'formattedAddress'],
      });
      const loc = place.location;
      if (loc) {
        const next: Coordinates = { lat: loc.lat(), lng: loc.lng() };
        skipNextReverseRef.current = true;
        setSelected(next);
        setResolvedName(
          place.formattedAddress ||
            place.displayName ||
            suggestion.placePrediction.text.text
        );
        setResolving(false);
        setPendingViewport(place.viewport ?? null);
        setPendingTarget(place.viewport ? null : next);
      }
      setSearchQuery('');
      resetSession();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('OVER_QUERY_LIMIT') ||
        msg.includes('429')
      ) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      setErrorMsg('Unable to fetch place details. Tap on the map instead.');
      console.error('Place detail fetch failed:', err);
    }
  };

  const handleLocateMe = async () => {
    setLocating(true);
    setErrorMsg('');
    const pos = await getCurrentPosition();
    setLocating(false);
    if (!pos) {
      setErrorMsg('Location unavailable. Tap on the map or search an area.');
      return;
    }
    setSelected(pos);
    setPendingViewport(null);
    setPendingTarget(pos);
  };

  const clearPendingCamera = useCallback(() => {
    setPendingTarget(null);
    setPendingViewport(null);
  }, []);

  return (
    <div className="fixed inset-0 z-[1100] bg-[#FAF6EC] flex flex-col">
      <div className="w-full h-full flex-1 relative">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          defaultCenter={selected}
          defaultZoom={15}
          mapTypeId={mapTypeId}
          gestureHandling="greedy"
          disableDefaultUI
          zoomControl
          onClick={handleMapClick}
          className="w-full h-full"
        >
          <MapCameraSync
            target={pendingTarget}
            viewport={pendingViewport}
            onDone={clearPendingCamera}
          />
          <AdvancedMarker
            position={selected}
            draggable
            title="Delivery location"
            onDragEnd={(e) => {
              const latLng = e.latLng;
              if (!latLng) return;
              setSelected({ lat: latLng.lat(), lng: latLng.lng() });
            }}
          >
            <div className="flex flex-col items-center cursor-grab active:cursor-grabbing transition-transform active:scale-105">
              <div className="w-12 h-12 rounded-full bg-white border-[3px] border-[#13361C] ring-2 ring-[#E6D4A3]/90 shadow-xl flex items-center justify-center overflow-hidden p-0.5">
                <BrandLogo size="sm" ring={false} className="w-full h-full" />
              </div>
              <div className="w-3.5 h-3.5 bg-[#13361C] rotate-45 -mt-2 border-r border-b border-[#E6D4A3]/70 shadow-sm" />
              <div className="w-5 h-1.5 rounded-full bg-[#13361C]/30 blur-[1px] mt-0.5" />
            </div>
          </AdvancedMarker>
        </GoogleMap>
      </div>

      {/* Top search card */}
      <div className="absolute top-0 left-0 right-0 z-[1101] bg-white border-b border-[#E3D7BC] rounded-b-3xl shadow-md px-4 pt-3.5 pb-4 max-w-2xl mx-auto">
        <div className="flex items-center justify-between gap-3 mb-3 select-none">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              aria-label="Go back"
              className="w-9 h-9 rounded-full bg-[#F4EDE0] flex items-center justify-center text-[#13361C] hover:bg-[#EDE2C6] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h2 className="font-display text-lg font-semibold text-[#13361C] leading-tight">
                Set Delivery Location
              </h2>
              <p className="text-[11px] text-[#665B4B]">
                Powered by Google Maps &middot; Drag pin to adjust
              </p>
            </div>
          </div>
          <BrandLogo size="xs" />
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#665B4B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search apartment, street, landmark..."
            aria-label="Search delivery location"
            className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#FAF6EC] border border-[#E3D7BC] text-sm text-[#1B241C] focus:outline-none focus:bg-white focus:border-[#13361C] focus:ring-2 focus:ring-[#5E8439]/20"
          />
          {isSearching ? (
            <span className="w-4 h-4 border-2 border-[#13361C]/25 border-t-[#13361C] rounded-full animate-spin absolute right-3.5 top-1/2 -translate-y-1/2" />
          ) : searchQuery ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setSearchQuery('');
                resetSession();
              }}
              className="p-1 text-[#665B4B] hover:text-[#13361C] absolute right-2.5 top-1/2 -translate-y-1/2"
            >
              <X className="w-4 h-4" />
            </button>
          ) : null}
        </div>

        {searchError && (
          <div className="mt-2 flex items-center justify-between text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
            <span>Unable to search places right now.</span>
            <button
              type="button"
              onClick={retrySearch}
              className="font-bold underline ml-2"
            >
              Retry
            </button>
          </div>
        )}

        {errorMsg && (
          <p className="mt-2 text-xs text-amber-800 font-medium">{errorMsg}</p>
        )}

        {suggestions.length > 0 && (
          <ul className="mt-2 max-h-60 overflow-y-auto bg-white border border-[#E3D7BC] rounded-xl shadow-lg divide-y divide-[#EFE7D6]">
            {suggestions.map((s) => {
              const pred = s.placePrediction;
              if (!pred) return null;
              return (
                <li key={pred.placeId || pred.text.text}>
                  <button
                    type="button"
                    onClick={() => void handleSelectSuggestion(s)}
                    className="w-full flex items-start gap-3 px-3.5 py-3 text-left hover:bg-[#FAF6EC] transition-colors"
                  >
                    <MapPin className="w-4 h-4 text-[#5E8439] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#13361C] truncate">
                        {pred.mainText?.text || pred.text.text}
                      </p>
                      <p className="text-xs text-[#665B4B] truncate">
                        {pred.secondaryText?.text || pred.text.text}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Bottom controls & confirm bar */}
      <div className="absolute bottom-5 left-4 right-4 z-[1101] max-w-2xl mx-auto flex flex-col items-end gap-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setMapTypeId((prev) => (prev === 'roadmap' ? 'hybrid' : 'roadmap'))
            }
            aria-label="Toggle satellite view"
            className="h-10 px-3.5 rounded-xl bg-white shadow-lg border border-[#E3D7BC] flex items-center gap-1.5 text-xs font-semibold text-[#13361C] hover:bg-[#F4EDE0] transition-colors whitespace-nowrap"
          >
            <Layers className="w-4 h-4 text-[#5E8439]" />
            <span>{mapTypeId === 'roadmap' ? 'Satellite' : 'Map'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleLocateMe()}
            aria-label="Use current GPS location"
            className="w-10 h-10 rounded-xl bg-white shadow-lg border border-[#E3D7BC] flex items-center justify-center text-[#13361C] hover:bg-[#F4EDE0] transition-colors"
          >
            {locating ? (
              <span className="w-4 h-4 border-2 border-[#13361C]/25 border-t-[#13361C] rounded-full animate-spin" />
            ) : (
              <LocateFixed className="w-5 h-5" />
            )}
          </button>
        </div>

        <div className="w-full bg-white rounded-2xl shadow-xl border border-[#E3D7BC] p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F4EDE0] text-[#13361C] flex items-center justify-center shrink-0 mt-0.5">
              <MapPin className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#13361C] truncate">
                {resolving ? 'Finding address...' : resolvedName}
              </p>
              <p className="text-[11px] text-[#665B4B] tabular-nums mt-0.5">
                {selected.lat.toFixed(5)}, {selected.lng.toFixed(5)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onConfirm(selected)}
            className="px-6 py-3 rounded-xl bg-[#13361C] text-[#FBF6E9] font-bold text-sm hover:bg-[#0E2915] transition-colors whitespace-nowrap shrink-0"
          >
            Confirm Location
          </button>
        </div>
      </div>
    </div>
  );
};

const MissingGoogleMapsKeyPicker: React.FC<LocationPickerScreenProps> = ({
  initialCoords,
  onBack,
  onConfirm,
}) => {
  const [selected, setSelected] = useState<Coordinates>(
    initialCoords || DEFAULT_CENTER
  );
  const [locating, setLocating] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const handleUseGps = async () => {
    setLocating(true);
    setStatusMsg('');
    const pos = await getCurrentPosition();
    setLocating(false);
    if (!pos) {
      setStatusMsg('Could not get GPS location. Please enable location permission.');
      return;
    }
    setSelected(pos);
    setStatusMsg(`GPS updated: ${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}`);
  };

  return (
    <div className="fixed inset-0 z-[1100] bg-[#FAF6EC] flex flex-col">
      <header className="h-14 bg-white border-b border-[#E3D7BC] px-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="w-9 h-9 rounded-full bg-[#F4EDE0] flex items-center justify-center text-[#13361C] hover:bg-[#EDE2C6]"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex items-center gap-2">
          <BrandLogo size="xs" />
          <h2 className="font-display text-lg font-semibold text-[#13361C]">
            Set Delivery Location
          </h2>
        </div>
        <div className="w-9" />
      </header>

      <div className="flex-1 flex items-center justify-center p-5">
        <div className="w-full max-w-md bg-white rounded-3xl border border-[#E3D7BC] shadow-lg p-6 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F4EDE0] text-[#13361C] flex items-center justify-center">
            <MapPin className="w-7 h-7" />
          </div>
          <div>
            <h3 className="font-display text-xl font-semibold text-[#13361C]">
              Google Maps Key Required
            </h3>
            <p className="mt-1.5 text-xs text-[#665B4B] leading-relaxed">
              Add <code className="px-1.5 py-0.5 rounded bg-[#FAF6EC] text-[#13361C] font-semibold">VITE_GOOGLE_MAPS_API_KEY</code> to your <code className="px-1.5 py-0.5 rounded bg-[#FAF6EC] text-[#13361C] font-semibold">.env</code> file and rebuild to load Google Maps here.
            </p>
          </div>
          <p className="text-[11px] text-[#665B4B] tabular-nums">
            Current coordinates: {selected.lat.toFixed(5)}, {selected.lng.toFixed(5)}
          </p>
          {statusMsg && (
            <p className="text-xs font-medium text-[#5E8439]">{statusMsg}</p>
          )}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void handleUseGps()}
              disabled={locating}
              className="flex-1 h-11 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC] text-[#13361C] text-xs font-bold hover:bg-[#EDE2C6] flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <LocateFixed className="w-4 h-4" />
              <span>{locating ? 'Locating...' : 'Use Current GPS'}</span>
            </button>
            <button
              type="button"
              onClick={() => onConfirm(selected)}
              className="flex-1 h-11 rounded-xl bg-[#13361C] text-[#FBF6E9] text-xs font-bold hover:bg-[#0E2915]"
            >
              Confirm Location
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const LocationPickerScreen: React.FC<LocationPickerScreenProps> = (
  props
) => {
  if (!HAS_GOOGLE_MAPS_KEY) {
    return <MissingGoogleMapsKeyPicker {...props} />;
  }
  return <GoogleLocationPickerScreen {...props} />;
};
