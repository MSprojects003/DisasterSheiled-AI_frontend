// src/services/geocoding.ts

import type { Shelter } from "@/types/shelter";

// ============================================================
// CONSTANTS
// ============================================================
const GOOGLE_MAPS_API_KEY = 'AIzaSyAWexXBk7meWgT4u4C_10XCd39OgIVRezk';

// Search radii (meters) tried in order, anchored on the shelter's existing
// lat/lon. Nearby Search HARD-restricts results to this radius (unlike Text
// Search's "location" param, which only nudges ranking) — that's what stops
// a search for "St. Thomas College" from matching the wrong campus across
// the country. We start tight and widen only if nothing is found, so we
// never accidentally pick a same-named place from a different city.
const SEARCH_RADII_M = [3000, 8000, 20000];

// Sanity backstop: if a shelter had rough coordinates to begin with, reject
// any match farther than this from them, even if Nearby Search returned one
// (guards against the last, widest radius tier matching too loosely).
const MAX_DRIFT_KM = 25;

// ============================================================
// TYPES
// ============================================================
export interface GeocodingResult {
  lat: number;
  lon: number;
  formatted_address: string;
  place_id: string;
  accuracy?: 'ROOFTOP' | 'RANGE_INTERPOLATED' | 'GEOMETRIC_CENTER' | 'APPROXIMATE';
}

// ============================================================
// DISTANCE HELPER
// ============================================================
export function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// ============================================================
// TRUST CHECK
// ============================================================
// Shelters coming from the backend's own verified data stores already
// carry accurate coordinates (that's the whole point of ChromaDB RAG /
// DMC records). Re-geocoding them and overwriting with a Google Places
// keyword match is exactly what caused "Colombo Municipal Hall" to jump
// to the Central Bank location — Nearby Search's keyword match is fuzzy
// and can return the wrong nearby venue even when radius-restricted.
// So: if a shelter is already trusted AND already has coordinates, never
// touch it.
function isTrustedSource(shelter: Shelter): boolean {
  const anyShelter = shelter as any;
  const src = String(
    anyShelter.source ?? anyShelter.data_source ?? ''
  ).toLowerCase();

  return (
    anyShelter.is_verified === true ||
    src.includes('chromadb') ||
    src.includes('rag') ||
    src.includes('dmc')
  );
}

// ============================================================
// NEARBY SEARCH (anchored, radius-restricted — used when we already
// have an approximate lat/lon for the shelter, which is the normal case)
// ============================================================
async function nearbySearchForName(
  name: string,
  anchorLat: number,
  anchorLon: number,
  radiusM: number
): Promise<GeocodingResult | null> {
  const url =
    `https://maps.googleapis.com/maps/api/place/nearbysearch/json?` +
    `location=${anchorLat},${anchorLon}&radius=${radiusM}` +
    `&keyword=${encodeURIComponent(name)}&key=${GOOGLE_MAPS_API_KEY}`;

  const response = await fetch(url);
  const data = await response.json();

  if (data.status !== 'OK' || !data.results || data.results.length === 0) {
    return null;
  }

  // Among the (radius-restricted) candidates, pick the one physically
  // closest to the anchor point — handles cases where the keyword matches
  // more than one nearby place (e.g. "X College" and "X College Annex").
  let best = data.results[0];
  let bestDist = Infinity;
  for (const place of data.results) {
    const d = calculateDistance(
      anchorLat, anchorLon,
      place.geometry.location.lat, place.geometry.location.lng
    );
    if (d < bestDist) {
      bestDist = d;
      best = place;
    }
  }

  return {
    lat: best.geometry.location.lat,
    lon: best.geometry.location.lng,
    formatted_address: best.vicinity || best.name || '',
    place_id: best.place_id,
    accuracy: 'ROOFTOP',
  };
}

// ============================================================
// TEXT SEARCH (unanchored fallback — only used when a shelter has
// no coordinates at all to restrict the search to)
// ============================================================
async function textSearchForName(name: string, district?: string): Promise<GeocodingResult | null> {
  const query = district ? `${name}, ${district}, Sri Lanka` : `${name}, Sri Lanka`;
  const url = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(query)}&key=${GOOGLE_MAPS_API_KEY}`;

  const response = await fetch(url);
  const data = await response.json();

  if (data.status !== 'OK' || data.results.length === 0) return null;

  const result = data.results[0];
  return {
    lat: result.geometry.location.lat,
    lon: result.geometry.location.lng,
    formatted_address: result.formatted_address,
    place_id: result.place_id,
    accuracy: 'APPROXIMATE',
  };
}

/**
 * Resolve a single shelter name to precise coordinates.
 *
 * Strategy:
 * 1. If the shelter already has approximate coordinates, run Nearby Search
 *    anchored on that point, widening the radius (3km -> 8km -> 20km) only
 *    if nothing is found closer in. This is a HARD restriction, so a
 *    same-named venue in another city/district is never picked.
 * 2. If the shelter has no coordinates at all, fall back to a plain Text
 *    Search (name + district), since there's nothing to anchor a Nearby
 *    Search to.
 */
export async function geocodeAddress(
  name: string,
  district?: string,
  anchorLat?: number,
  anchorLon?: number
): Promise<GeocodingResult | null> {
  try {
    const hasAnchor =
      typeof anchorLat === 'number' &&
      typeof anchorLon === 'number' &&
      !(anchorLat === 0 && anchorLon === 0);

    if (hasAnchor) {
      for (const radius of SEARCH_RADII_M) {
        const match = await nearbySearchForName(name, anchorLat as number, anchorLon as number, radius);
        if (match) return match;
      }
      // Nothing found near the anchor at any radius — don't wander off to
      // an unrelated match from a global text search; better to keep the
      // original point than silently jump to the wrong city.
      return null;
    }

    // No anchor to restrict to — best effort plain search.
    return await textSearchForName(name, district);
  } catch (error) {
    console.error('Geocoding error:', error);
    return null;
  }
}

/**
 * Geocode/correct coordinates for a full shelter list.
 *
 * Rule: a shelter is only sent to Google if it (a) is missing coordinates,
 * or (b) comes from a source we don't trust to have set them correctly.
 * Verified/ChromaDB-RAG/DMC shelters that already have coordinates are
 * left completely untouched — that's the backend's source of truth, and
 * a Google Places keyword match can legitimately return the wrong nearby
 * venue (this was the cause of the Municipal Hall -> Central Bank bug).
 */
export async function geocodeShelters(shelters: Shelter[]): Promise<Shelter[]> {
  if (!shelters || shelters.length === 0) return [];

  const geocodedShelters = await Promise.all(
    shelters.map(async (shelter) => {
      const hasCoords =
        typeof shelter.lat === 'number' &&
        typeof shelter.lon === 'number' &&
        !(shelter.lat === 0 && shelter.lon === 0);

      // Trusted + already has coordinates -> never touch it.
      if (hasCoords && isTrustedSource(shelter)) {
        return shelter;
      }

      try {
        const result = await geocodeAddress(
          shelter.name,
          shelter.district,
          hasCoords ? shelter.lat : undefined,
          hasCoords ? shelter.lon : undefined
        );

        if (!result) {
          // No confident nearby match — keep the shelter's existing data
          // untouched rather than guessing.
          return shelter;
        }

        // Sanity backstop against the widest search radius over-matching.
        if (hasCoords) {
          const drift = calculateDistance(shelter.lat, shelter.lon, result.lat, result.lon);
          if (drift > MAX_DRIFT_KM) {
            console.warn(
              `Rejected geocode for "${shelter.name}": ${drift.toFixed(1)}km from original, keeping original.`
            );
            return shelter;
          }
        }

        return {
          ...shelter,
          lat: result.lat,
          lon: result.lon,
          address: result.formatted_address || shelter.address,
          geocoded: true,
          source: shelter.source || 'Google Maps Geocoded',
        };
      } catch (error) {
        console.error(`Geocoding failed for ${shelter.name}:`, error);
        return shelter;
      }
    })
  );
  return geocodedShelters;
}

/**
 * Search for shelters near a location using Google Places API (Nearby Search).
 */
export async function searchNearbyShelters(
  lat: number,
  lon: number,
  radius: number = 5000
): Promise<GeocodingResult[]> {
  try {
    const response = await fetch(
      `https://maps.googleapis.com/maps/api/place/nearbysearch/json?` +
      `location=${lat},${lon}&radius=${radius}&keyword=evacuation%20center%20shelter&key=${GOOGLE_MAPS_API_KEY}`
    );

    const data = await response.json();

    if (data.status === 'OK') {
      return data.results.map((place: any) => ({
        lat: place.geometry.location.lat,
        lon: place.geometry.location.lng,
        formatted_address: place.vicinity || '',
        place_id: place.place_id,
        accuracy: 'ROOFTOP',
      }));
    }
    return [];
  } catch (error) {
    console.error('Google Places search error:', error);
    return [];
  }
}