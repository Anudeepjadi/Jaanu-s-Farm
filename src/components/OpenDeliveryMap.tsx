import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { getRoute } from '../services/directionsService';
import type { Coordinates } from '../types';
import deliveryBikeImg from '../assets/images/jaanu_delivery_bike_1798368361777.jpg';

interface OpenDeliveryMapProps {
  customerPos: Coordinates;
  partnerLocation: Coordinates | null;
  deliveryAddress: string;
  mapTypeId: 'roadmap' | 'hybrid';
  recenterSignal: number;
  onSummary: (summary: { distanceMeters: number; durationMillis: number } | null) => void;
}

const STREET_TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const SATELLITE_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

function createCustomerPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'jaanu-customer-pin',
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;">
        <div style="width:44px;height:44px;border-radius:9999px;background:#fff;border:3px solid #13361C;box-shadow:0 8px 20px rgba(19,54,28,0.28);display:flex;align-items:center;justify-content:center;overflow:hidden;padding:2px;">
          <img src="/assets/icons/Janus_farms.jpeg" alt="Delivery Address" style="width:100%;height:100%;object-fit:contain;border-radius:9999px;" />
        </div>
        <div style="width:12px;height:12px;background:#13361C;transform:rotate(45deg);margin-top:-7px;border-right:1px solid rgba(230,212,163,0.7);border-bottom:1px solid rgba(230,212,163,0.7);"></div>
      </div>
    `,
    iconSize: [44, 52],
    iconAnchor: [22, 50],
  });
}

function createPartnerBikeIcon(facingLeft: boolean): L.DivIcon {
  const flip = facingLeft ? 'transform:scaleX(-1.08);' : 'transform:scale(1.08);';
  return L.divIcon({
    className: 'jaanu-bike-pin',
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;position:relative;">
        <div style="width:54px;height:54px;border-radius:9999px;background:#fff;border:3px solid #13361C;box-shadow:0 10px 24px rgba(19,54,28,0.34);display:flex;align-items:center;justify-content:center;overflow:hidden;padding:2px;">
          <img src="${deliveryBikeImg}" alt="Jaanu's Farm Delivery Bike" style="width:100%;height:100%;object-fit:contain;${flip}" />
        </div>
        <div style="position:relative;z-index:10;margin-top:-5px;padding:2px 8px;border-radius:9999px;background:#13361C;color:#FBF6E9;font-size:9px;line-height:1.1;font-weight:700;white-space:nowrap;border:1px solid rgba(230,212,163,0.8);box-shadow:0 2px 6px rgba(0,0,0,0.2);">
          Jaanu's Farm
        </div>
        <div style="width:10px;height:10px;border-radius:9999px;background:#5E8439;border:2px solid #fff;margin-top:-2px;"></div>
      </div>
    `,
    iconSize: [72, 74],
    iconAnchor: [36, 70],
  });
}

export const OpenDeliveryMap: React.FC<OpenDeliveryMapProps> = ({
  customerPos,
  partnerLocation,
  deliveryAddress,
  mapTypeId,
  recenterSignal,
  onSummary,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const customerMarkerRef = useRef<L.Marker | null>(null);
  const partnerMarkerRef = useRef<L.Marker | null>(null);
  const routeLineRef = useRef<L.Polyline | null>(null);
  const boundsRef = useRef<L.LatLngBounds | null>(null);
  const onSummaryRef = useRef(onSummary);

  useEffect(() => {
    onSummaryRef.current = onSummary;
  });

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [customerPos.lat, customerPos.lng],
      zoom: 15,
      zoomControl: false,
    });
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    tileRef.current = L.tileLayer(
      mapTypeId === 'hybrid' ? SATELLITE_TILES : STREET_TILES,
      { maxZoom: 19, attribution: '&copy; OpenStreetMap' }
    ).addTo(map);

    const popupContent = document.createElement('div');
    const titleEl = document.createElement('strong');
    titleEl.textContent = 'Delivery Address';
    const brEl = document.createElement('br');
    const addrEl = document.createElement('span');
    addrEl.textContent = deliveryAddress;
    popupContent.append(titleEl, brEl, addrEl);

    customerMarkerRef.current = L.marker([customerPos.lat, customerPos.lng], {
      icon: createCustomerPinIcon(),
      zIndexOffset: 200,
    })
      .addTo(map)
      .bindPopup(popupContent);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      customerMarkerRef.current = null;
      partnerMarkerRef.current = null;
      routeLineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!tileRef.current) return;
    tileRef.current.setUrl(mapTypeId === 'hybrid' ? SATELLITE_TILES : STREET_TILES);
    if (routeLineRef.current) {
      routeLineRef.current.setStyle({
        color: mapTypeId === 'hybrid' ? '#F5D076' : '#13361C',
      });
    }
  }, [mapTypeId]);

  useEffect(() => {
    if (customerMarkerRef.current) {
      customerMarkerRef.current.setLatLng([customerPos.lat, customerPos.lng]);
    }
  }, [customerPos.lat, customerPos.lng]);

  useEffect(() => {
    if (!mapRef.current || recenterSignal === 0) return;
    if (boundsRef.current) {
      mapRef.current.fitBounds(boundsRef.current, { padding: [70, 50] });
    } else {
      mapRef.current.setView([customerPos.lat, customerPos.lng], 15, { animate: true });
    }
  }, [recenterSignal, customerPos.lat, customerPos.lng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!partnerLocation) {
      if (partnerMarkerRef.current) {
        partnerMarkerRef.current.remove();
        partnerMarkerRef.current = null;
      }
      if (routeLineRef.current) {
        routeLineRef.current.remove();
        routeLineRef.current = null;
      }
      boundsRef.current = null;
      onSummaryRef.current(null);
      return;
    }

    const facingLeft = partnerLocation.lng > customerPos.lng;
    const icon = createPartnerBikeIcon(facingLeft);
    if (!partnerMarkerRef.current) {
      partnerMarkerRef.current = L.marker([partnerLocation.lat, partnerLocation.lng], {
        icon,
        zIndexOffset: 300,
      })
        .addTo(map)
        .bindPopup("<strong>Jaanu's Farm Express</strong><br/>Live delivery");
    } else {
      partnerMarkerRef.current.setLatLng([partnerLocation.lat, partnerLocation.lng]);
      partnerMarkerRef.current.setIcon(icon);
    }

    let active = true;
    void getRoute(
      partnerLocation.lat,
      partnerLocation.lng,
      customerPos.lat,
      customerPos.lng
    ).then((res) => {
      if (!active || !mapRef.current) return;
      if (routeLineRef.current) {
        routeLineRef.current.setLatLngs(res.points);
      } else {
        routeLineRef.current = L.polyline(res.points, {
          color: mapTypeId === 'hybrid' ? '#F5D076' : '#13361C',
          weight: 5,
          opacity: 0.94,
        }).addTo(mapRef.current);
      }
      const b = routeLineRef.current.getBounds();
      boundsRef.current = b;
      mapRef.current.fitBounds(b, { paddingTopLeft: [40, 88], paddingBottomRight: [40, 48] });
      onSummaryRef.current({
        distanceMeters: res.distance,
        durationMillis: res.duration * 1000,
      });
    });

    return () => {
      active = false;
    };
  }, [partnerLocation, customerPos.lat, customerPos.lng, mapTypeId]);

  return <div ref={containerRef} className="w-full h-full z-0" />;
};
