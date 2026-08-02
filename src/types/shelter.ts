// src/types/shelter.ts

export interface Shelter {
  id?: string
  name: string
  district: string
  lat: number
  lon: number
  capacity?: number
  current_occupancy?: number
  status?: "open" | "full" | "closed" | "unknown"
  address?: string
  contact?: string
  facilities?: string[]
  distance_km?: number
  // ===== ADDED FOR GEOCODING =====
  geocoded?: boolean          // True if location was verified by Google Maps
  source?: string             // Data source (ChromaDB RAG, Google Maps API, etc.)
  data_source?: string        // Alternative source field
  is_verified?: boolean       // True if shelter is verified by DMC
  relevance_score?: number    // Relevance score from ChromaDB
  shelter_id?: string         // Unique shelter ID
  type?: string               // Shelter type (Government, School, etc.)
  available?: number          // Available capacity
  phone?: string              // Phone number
  rating?: number             // Google Maps rating
  user_ratings_total?: number // Total ratings
  website?: string            // Website URL
  accuracy?: string           // Accuracy level (high/medium/low)
  place_types?: string[]      // Google Maps place types
  keyword_found?: string      // Keyword that found this shelter
  // ===== FOR EVACUATION PLAN =====
  available_capacity?: number // Alias for available
  maps_link?: string          // Google Maps link
  vector_source?: string      // Source vector
}

export interface SheltersResponse {
  district: string
  data_source?: string
  total_shelters: number
  shelters: Shelter[]
}

export interface EvacuationPlan {
  district: string
  risk_level: string
  risk_score?: number
  recommended_shelter?: Shelter
  origin?: {
    lat: number
    lon: number
  }
  route?: {
    distance_km: number
    duration_minutes: number
    waypoints: Array<[number, number]> | Array<{ lat: number; lon: number }>
    safety_score?: number
  }
  shelters?: Shelter[]
  shelters_in_district?: Shelter[]
  instructions?: string[]
  road_conditions?: any[]
  data_source?: string
  rag_enabled?: boolean
  gemini_enhanced?: boolean
  vector_db?: string
  error?: string
  timestamp?: string
  nearest_shelter?: Shelter & {
    distance_km?: number
    available_capacity?: number
    maps_link?: string
  }
}

// ============================================================
// GEOCODING TYPES
// ============================================================
export interface GeocodingResult {
  lat: number
  lon: number
  formatted_address: string
  place_id: string
  accuracy?: 'ROOFTOP' | 'RANGE_INTERPOLATED' | 'GEOMETRIC_CENTER' | 'APPROXIMATE'
}

export interface GeocodingRequest {
  address: string
  district?: string
  country?: string
}

// ============================================================
// HELPER FUNCTIONS
// ============================================================
export function isShelterVerified(shelter: Shelter): boolean {
  return shelter.is_verified === true || shelter.source?.includes('ChromaDB') === true
}

export function isShelterGeocoded(shelter: Shelter): boolean {
  return shelter.geocoded === true
}

export function getShelterDisplayName(shelter: Shelter): string {
  return shelter.name || 'Unknown Shelter'
}

export function getShelterLocation(shelter: Shelter): string {
  return shelter.address || `${shelter.district} District`
}

export function getShelterCapacity(shelter: Shelter): string {
  if (shelter.capacity) {
    return `${shelter.capacity} people`
  }
  return 'Capacity unknown'
}

export function getShelterAvailability(shelter: Shelter): string {
  if (shelter.available !== undefined) {
    return `${shelter.available} available`
  }
  if (shelter.current_occupancy !== undefined && shelter.capacity) {
    const available = shelter.capacity - shelter.current_occupancy
    return `${available} available`
  }
  return 'Availability unknown'
}

export function getShelterOccupancyRate(shelter: Shelter): number {
  if (shelter.current_occupancy && shelter.capacity) {
    return Math.round((shelter.current_occupancy / shelter.capacity) * 100)
  }
  if (shelter.available && shelter.capacity) {
    return Math.round(((shelter.capacity - shelter.available) / shelter.capacity) * 100)
  }
  return 0
}

export function getShelterStatusBadge(shelter: Shelter): {
  label: string
  color: 'default' | 'destructive' | 'success' | 'warning' | 'secondary'
} {
  const status = shelter.status || 'unknown'
  
  switch (status) {
    case 'open':
      return { label: 'Open — Spaces Available', color: 'success' }
    case 'full':
      return { label: 'Full', color: 'warning' }
    case 'closed':
      return { label: 'Closed', color: 'destructive' }
    default:
      return { label: 'Unknown', color: 'secondary' }
  }
}