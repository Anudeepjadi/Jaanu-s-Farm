import { r as reactExports, j as jsxRuntimeExports, d as deliveryBikeImg } from "./index-CdsUNcK-.js";
import { L } from "./leaflet-FC_FGM1p.js";
const OSRM_BASE_URL = "https://router.project-osrm.org/route/v1/driving";
function toRadians(deg) {
  return deg * Math.PI / 180;
}
function haversineDistanceMetres(origin, dest) {
  const R = 6371e3;
  const dLat = toRadians(dest.lat - origin.lat);
  const dLng = toRadians(dest.lng - origin.lng);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(toRadians(origin.lat)) * Math.cos(toRadians(dest.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
async function getRoute(originLat, originLng, destLat, destLng) {
  var _a;
  try {
    const url = `${OSRM_BASE_URL}/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson`;
    const response = await fetch(url);
    if (response.ok) {
      const data = await response.json();
      if (data.code === "Ok" && Array.isArray(data.routes) && data.routes.length > 0) {
        const route = data.routes[0];
        const coords = ((_a = route.geometry) == null ? void 0 : _a.type) === "LineString" && Array.isArray(route.geometry.coordinates) ? route.geometry.coordinates.map((c) => [c[1], c[0]]) : [
          [originLat, originLng],
          [destLat, destLng]
        ];
        return {
          points: coords,
          distance: Number(route.distance) || 0,
          duration: Number(route.duration) || 0
        };
      }
    }
  } catch {
  }
  const distance = haversineDistanceMetres(
    { lat: originLat, lng: originLng },
    { lat: destLat, lng: destLng }
  );
  const duration = Math.max(60, distance / 6.9);
  return {
    points: [
      [originLat, originLng],
      [destLat, destLng]
    ],
    distance,
    duration
  };
}
const STREET_TILES = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const SATELLITE_TILES = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
function createCustomerPinIcon() {
  return L.divIcon({
    className: "jaanu-customer-pin",
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;">
        <div style="width:44px;height:44px;border-radius:9999px;background:#fff;border:3px solid #13361C;box-shadow:0 8px 20px rgba(19,54,28,0.28);display:flex;align-items:center;justify-content:center;overflow:hidden;padding:2px;">
          <img src="/assets/icons/Janus_farms.jpeg" alt="Delivery Address" style="width:100%;height:100%;object-fit:contain;border-radius:9999px;" />
        </div>
        <div style="width:12px;height:12px;background:#13361C;transform:rotate(45deg);margin-top:-7px;border-right:1px solid rgba(230,212,163,0.7);border-bottom:1px solid rgba(230,212,163,0.7);"></div>
      </div>
    `,
    iconSize: [44, 52],
    iconAnchor: [22, 50]
  });
}
function createPartnerBikeIcon(facingLeft) {
  const flip = facingLeft ? "transform:scaleX(-1.08);" : "transform:scale(1.08);";
  return L.divIcon({
    className: "jaanu-bike-pin",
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
    iconAnchor: [36, 70]
  });
}
const OpenDeliveryMap = ({
  customerPos,
  partnerLocation,
  deliveryAddress,
  mapTypeId,
  recenterSignal,
  onSummary
}) => {
  const containerRef = reactExports.useRef(null);
  const mapRef = reactExports.useRef(null);
  const tileRef = reactExports.useRef(null);
  const customerMarkerRef = reactExports.useRef(null);
  const partnerMarkerRef = reactExports.useRef(null);
  const routeLineRef = reactExports.useRef(null);
  const boundsRef = reactExports.useRef(null);
  const onSummaryRef = reactExports.useRef(onSummary);
  reactExports.useEffect(() => {
    onSummaryRef.current = onSummary;
  });
  reactExports.useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [customerPos.lat, customerPos.lng],
      zoom: 15,
      zoomControl: false
    });
    L.control.zoom({ position: "bottomright" }).addTo(map);
    tileRef.current = L.tileLayer(
      mapTypeId === "hybrid" ? SATELLITE_TILES : STREET_TILES,
      { maxZoom: 19, attribution: "&copy; OpenStreetMap" }
    ).addTo(map);
    const popupContent = document.createElement("div");
    const titleEl = document.createElement("strong");
    titleEl.textContent = "Delivery Address";
    const brEl = document.createElement("br");
    const addrEl = document.createElement("span");
    addrEl.textContent = deliveryAddress;
    popupContent.append(titleEl, brEl, addrEl);
    customerMarkerRef.current = L.marker([customerPos.lat, customerPos.lng], {
      icon: createCustomerPinIcon(),
      zIndexOffset: 200
    }).addTo(map).bindPopup(popupContent);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      customerMarkerRef.current = null;
      partnerMarkerRef.current = null;
      routeLineRef.current = null;
    };
  }, []);
  reactExports.useEffect(() => {
    if (!tileRef.current) return;
    tileRef.current.setUrl(mapTypeId === "hybrid" ? SATELLITE_TILES : STREET_TILES);
    if (routeLineRef.current) {
      routeLineRef.current.setStyle({
        color: mapTypeId === "hybrid" ? "#F5D076" : "#13361C"
      });
    }
  }, [mapTypeId]);
  reactExports.useEffect(() => {
    if (customerMarkerRef.current) {
      customerMarkerRef.current.setLatLng([customerPos.lat, customerPos.lng]);
    }
  }, [customerPos.lat, customerPos.lng]);
  reactExports.useEffect(() => {
    if (!mapRef.current || recenterSignal === 0) return;
    if (boundsRef.current) {
      mapRef.current.fitBounds(boundsRef.current, { padding: [70, 50] });
    } else {
      mapRef.current.setView([customerPos.lat, customerPos.lng], 15, { animate: true });
    }
  }, [recenterSignal, customerPos.lat, customerPos.lng]);
  reactExports.useEffect(() => {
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
        zIndexOffset: 300
      }).addTo(map).bindPopup("<strong>Jaanu's Farm Express</strong><br/>Live delivery");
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
          color: mapTypeId === "hybrid" ? "#F5D076" : "#13361C",
          weight: 5,
          opacity: 0.94
        }).addTo(mapRef.current);
      }
      const b = routeLineRef.current.getBounds();
      boundsRef.current = b;
      mapRef.current.fitBounds(b, { paddingTopLeft: [40, 88], paddingBottomRight: [40, 48] });
      onSummaryRef.current({
        distanceMeters: res.distance,
        durationMillis: res.duration * 1e3
      });
    });
    return () => {
      active = false;
    };
  }, [partnerLocation, customerPos.lat, customerPos.lng, mapTypeId]);
  return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { ref: containerRef, className: "w-full h-full z-0" });
};
export {
  OpenDeliveryMap
};
