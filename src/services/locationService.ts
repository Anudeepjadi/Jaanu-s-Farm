import type { Coordinates } from '../types';

let activeWatchId: number | null = null;

export function getCurrentPosition(): Promise<Coordinates | null> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      () => resolve(null),
      {
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 15000,
      }
    );
  });
}

export function startTracking(
  onPosition: (coords: Coordinates) => void,
  onError?: (err: string) => void
): boolean {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    onError?.('Geolocation is not supported in this browser.');
    return false;
  }
  stopTracking();
  activeWatchId = navigator.geolocation.watchPosition(
    (position) => {
      onPosition({
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      });
    },
    (err) => {
      onError?.(err.message || 'Location permission denied.');
    },
    {
      enableHighAccuracy: true,
      maximumAge: 3000,
      timeout: 10000,
    }
  );
  return true;
}

export function stopTracking(): void {
  if (
    activeWatchId !== null &&
    typeof navigator !== 'undefined' &&
    navigator.geolocation
  ) {
    navigator.geolocation.clearWatch(activeWatchId);
    activeWatchId = null;
  }
}

export async function getAddressFromLatLng(
  latitude: number,
  longitude: number
): Promise<string> {
  try {
    const params = new URLSearchParams({
      lat: String(latitude),
      lon: String(longitude),
      format: 'json',
      addressdetails: '1',
    });
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?${params.toString()}`,
      {
        headers: {
          Accept: 'application/json',
        },
      }
    );
    if (response.ok) {
      const data = await response.json();
      const addr = data.address;
      if (addr) {
        const parts = [
          addr.road || addr.neighbourhood || addr.suburb,
          addr.suburb !== addr.neighbourhood ? addr.city_district || addr.suburb : null,
          addr.city || addr.town || addr.village || addr.state_district,
        ].filter(Boolean);
        if (parts.length > 0) {
          return parts.join(', ');
        }
      }
      if (typeof data.display_name === 'string' && data.display_name.trim()) {
        return data.display_name.split(',').slice(0, 3).join(',').trim();
      }
    }
  } catch {
    // Fallback to formatted coordinates
  }
  return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
}
