import type { Coordinates, RouteResult } from '../types';

const OSRM_BASE_URL = 'https://router.project-osrm.org/route/v1/driving';

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceMetres(
  origin: Coordinates,
  dest: Coordinates
): number {
  const R = 6371000;
  const dLat = toRadians(dest.lat - origin.lat);
  const dLng = toRadians(dest.lng - origin.lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(origin.lat)) *
      Math.cos(toRadians(dest.lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Fetches a driving route using OSRM public API (matching Flutter DirectionsService).
 * Falls back to straight-line distance/ETA if rate-limited or offline.
 */
export async function getRoute(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number
): Promise<RouteResult> {
  try {
    const url = `${OSRM_BASE_URL}/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson`;
    const response = await fetch(url);
    if (response.ok) {
      const data = await response.json();
      if (data.code === 'Ok' && Array.isArray(data.routes) && data.routes.length > 0) {
        const route = data.routes[0];
        const coords: [number, number][] =
          route.geometry?.type === 'LineString' && Array.isArray(route.geometry.coordinates)
            ? route.geometry.coordinates.map((c: [number, number]) => [c[1], c[0]])
            : [
                [originLat, originLng],
                [destLat, destLng],
              ];
        return {
          points: coords,
          distance: Number(route.distance) || 0,
          duration: Number(route.duration) || 0,
        };
      }
    }
  } catch {
    // Fall back to direct line estimate
  }

  const distance = haversineDistanceMetres(
    { lat: originLat, lng: originLng },
    { lat: destLat, lng: destLng }
  );
  // Estimate urban scooter speed ~25 km/h (~6.9 m/s)
  const duration = Math.max(60, distance / 6.9);
  return {
    points: [
      [originLat, originLng],
      [destLat, destLng],
    ],
    distance,
    duration,
  };
}
