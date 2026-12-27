import type { PlaceSuggestion } from '../types';

const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';

/**
 * Fetches address autocomplete suggestions using Nominatim (OpenStreetMap),
 * preserving the keyless lookup from Flutter's PlacesService.
 */
export async function getAutocompleteSuggestions(
  query: string
): Promise<PlaceSuggestion[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  try {
    const params = new URLSearchParams({
      q: trimmed,
      format: 'json',
      addressdetails: '1',
      limit: '5',
      countrycodes: 'in',
    });
    const response = await fetch(`${NOMINATIM_SEARCH_URL}?${params.toString()}`, {
      headers: {
        Accept: 'application/json',
      },
    });
    if (!response.ok) return [];
    const data = await response.json();
    if (!Array.isArray(data)) return [];
    return data.map((item) => ({
      description: String(item.display_name || ''),
      lat: Number(item.lat),
      lon: Number(item.lon),
    }));
  } catch {
    return [];
  }
}
