import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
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
import { getAutocompleteSuggestions } from '../services/placesService';
import type { Coordinates, PlaceSuggestion } from '../types';
import { BrandLogo } from './BrandLogo';

interface OpenLocationPickerProps {
  initialCoords?: Coordinates | null;
  onBack: () => void;
  onConfirm: (coords: Coordinates) => void;
}

const DEFAULT_CENTER: Coordinates = { lat: 17.385, lng: 78.4867 };
const STREET_TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const SATELLITE_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

function createBrandPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'jaanu-brand-pin',
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;cursor:grab;">
        <div style="width:48px;height:48px;border-radius:9999px;background:#fff;border:3px solid #13361C;box-shadow:0 8px 20px rgba(19,54,28,0.28);display:flex;align-items:center;justify-content:center;overflow:hidden;padding:2px;">
          <img src="/assets/icons/Janus_farms.jpeg" alt="Jaanu's Farm" style="width:100%;height:100%;object-fit:contain;border-radius:9999px;" />
        </div>
        <div style="width:14px;height:14px;background:#13361C;transform:rotate(45deg);margin-top:-8px;border-right:1px solid rgba(230,212,163,0.7);border-bottom:1px solid rgba(230,212,163,0.7);"></div>
        <div style="width:20px;height:6px;border-radius:9999px;background:rgba(19,54,28,0.28);margin-top:2px;"></div>
      </div>
    `,
    iconSize: [48, 60],
    iconAnchor: [24, 56],
  });
}

export const OpenLocationPicker: React.FC<OpenLocationPickerProps> = ({
  initialCoords,
  onBack,
  onConfirm,
}) => {
  const [selected, setSelected] = useState<Coordinates>(
    initialCoords || DEFAULT_CENTER
  );
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [resolvedName, setResolvedName] = useState('Tap or drag pin to select');
  const [resolving, setResolving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [satellite, setSatellite] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [selected.lat, selected.lng],
      zoom: 15,
      zoomControl: false,
    });
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const tiles = L.tileLayer(STREET_TILES, {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);
    tileLayerRef.current = tiles;

    const marker = L.marker([selected.lat, selected.lng], {
      icon: createBrandPinIcon(),
      draggable: true,
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      setSelected({ lat: pos.lat, lng: pos.lng });
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      setSelected({ lat: e.latlng.lat, lng: e.latlng.lng });
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      tileLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (markerRef.current) {
      markerRef.current.setLatLng([selected.lat, selected.lng]);
    }
  }, [selected]);

  useEffect(() => {
    if (!mapRef.current) return;
    if (tileLayerRef.current) {
      tileLayerRef.current.setUrl(satellite ? SATELLITE_TILES : STREET_TILES);
    }
  }, [satellite]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setResolving(true);
      const addr = await getAddressFromLatLng(selected.lat, selected.lng);
      if (active) {
        setResolvedName(addr);
        setResolving(false);
      }
    }, 320);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [selected.lat, selected.lng]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      return;
    }
    let active = true;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      const results = await getAutocompleteSuggestions(trimmed);
      if (active) {
        setSuggestions(results);
        setSearching(false);
      }
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  const handleSelectSuggestion = useCallback((item: PlaceSuggestion) => {
    const next = { lat: item.lat, lng: item.lon };
    setSelected(next);
    setResolvedName(item.description);
    setQuery('');
    setSuggestions([]);
    mapRef.current?.setView([next.lat, next.lng], 16, { animate: true });
  }, []);

  const handleLocateMe = async () => {
    setLocating(true);
    const pos = await getCurrentPosition();
    setLocating(false);
    if (!pos) return;
    setSelected(pos);
    mapRef.current?.setView([pos.lat, pos.lng], 16, { animate: true });
  };

  return (
    <div className="fixed inset-0 z-[1100] bg-[#FAF6EC] flex flex-col">
      <div ref={mapContainerRef} className="w-full h-full flex-1 z-0" />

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
                Jaanu&apos;s Farm Map &middot; Drag pin to adjust
              </p>
            </div>
          </div>
          <BrandLogo size="xs" />
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#665B4B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search apartment, street, landmark..."
            aria-label="Search delivery location"
            className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-[#FAF6EC] border border-[#E3D7BC] text-sm text-[#1B241C] focus:outline-none focus:bg-white focus:border-[#13361C] focus:ring-2 focus:ring-[#5E8439]/25"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setQuery('');
                setSuggestions([]);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#665B4B] hover:text-[#13361C]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {(searching || suggestions.length > 0) && (
          <div className="mt-2 bg-white border border-[#E3D7BC] rounded-2xl shadow-lg max-h-60 overflow-y-auto divide-y divide-[#EFE7D6]">
            {searching && suggestions.length === 0 && (
              <p className="px-4 py-3 text-xs text-[#665B4B]">
                Searching places...
              </p>
            )}
            {suggestions.map((item, idx) => (
              <button
                key={`${item.lat}-${item.lon}-${idx}`}
                type="button"
                onClick={() => handleSelectSuggestion(item)}
                className="w-full flex items-start gap-2.5 px-4 py-3 text-left hover:bg-[#FAF6EC] transition-colors"
              >
                <MapPin className="w-4 h-4 text-[#5E8439] mt-0.5 shrink-0" />
                <p className="text-xs font-medium text-[#13361C] line-clamp-2">
                  {item.description}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Map view & GPS controls */}
      <div className="fixed bottom-28 right-16 z-[1101] flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSatellite((s) => !s)}
          aria-label="Toggle satellite view"
          className="h-10 px-3 rounded-xl bg-white shadow-md border border-[#E3D7BC] flex items-center gap-1.5 text-xs font-semibold text-[#13361C] hover:bg-[#F4EDE0] transition-colors whitespace-nowrap"
        >
          <Layers className="w-3.5 h-3.5 text-[#5E8439]" />
          <span>{satellite ? 'Map' : 'Satellite'}</span>
        </button>
        <button
          type="button"
          onClick={() => void handleLocateMe()}
          disabled={locating}
          aria-label="Use current GPS location"
          className="h-10 w-10 rounded-xl bg-white shadow-md border border-[#E3D7BC] flex items-center justify-center text-[#13361C] hover:bg-[#F4EDE0] transition-colors disabled:opacity-60"
        >
          {locating ? (
            <span className="w-4 h-4 border-2 border-[#13361C]/25 border-t-[#13361C] rounded-full animate-spin" />
          ) : (
            <LocateFixed className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Bottom confirm card */}
      <div className="absolute bottom-4 left-4 right-16 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-[calc(100%-9rem)] sm:max-w-xl z-[1101] bg-white rounded-2xl border border-[#E3D7BC] shadow-xl px-4 py-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F4EDE0] text-[#13361C] flex items-center justify-center shrink-0">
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
