export interface DistrictInfo {
  name: string
  lat: number
  lng: number
  province: string
  latitude?: number
  longitude?: number
}

export const SRI_LANKA_DISTRICTS: DistrictInfo[] = [
  { name: "Colombo", lat: 6.9271, lng: 79.8612, province: "Western", latitude: 6.9271, longitude: 79.8612 },
  { name: "Gampaha", lat: 7.0889, lng: 79.9967, province: "Western", latitude: 7.0889, longitude: 79.9967 },
  { name: "Kalutara", lat: 6.5833, lng: 79.9667, province: "Western", latitude: 6.5833, longitude: 79.9667 },
  { name: "Galle", lat: 6.0535, lng: 80.221, province: "Southern", latitude: 6.0535, longitude: 80.221 },
  { name: "Matara", lat: 5.9484, lng: 80.541, province: "Southern", latitude: 5.9484, longitude: 80.541 },
  { name: "Hambantota", lat: 6.1248, lng: 81.1185, province: "Southern", latitude: 6.1248, longitude: 81.1185 },
  { name: "Kandy", lat: 7.2906, lng: 80.6337, province: "Central", latitude: 7.2906, longitude: 80.6337 },
  { name: "Matale", lat: 7.4675, lng: 80.6234, province: "Central", latitude: 7.4675, longitude: 80.6234 },
  { name: "Nuwara Eliya", lat: 6.9497, lng: 80.7891, province: "Central", latitude: 6.9497, longitude: 80.7891 },
  { name: "Kurunegala", lat: 7.4833, lng: 80.3667, province: "North Western", latitude: 7.4833, longitude: 80.3667 },
  { name: "Puttalam", lat: 8.0333, lng: 79.8333, province: "North Western", latitude: 8.0333, longitude: 79.8333 },
  { name: "Anuradhapura", lat: 8.3114, lng: 80.4037, province: "North Central", latitude: 8.3114, longitude: 80.4037 },
  { name: "Polonnaruwa", lat: 7.9403, lng: 81.0188, province: "North Central", latitude: 7.9403, longitude: 81.0188 },
  { name: "Badulla", lat: 6.9833, lng: 81.05, province: "Uva", latitude: 6.9833, longitude: 81.05 },
  { name: "Monaragala", lat: 6.8728, lng: 81.3509, province: "Uva", latitude: 6.8728, longitude: 81.3509 },
  { name: "Ratnapura", lat: 6.6833, lng: 80.4, province: "Sabaragamuwa", latitude: 6.6833, longitude: 80.4 },
  { name: "Kegalle", lat: 7.2513, lng: 80.3464, province: "Sabaragamuwa", latitude: 7.2513, longitude: 80.3464 },
]

export const SRI_LANKA_CENTER: [number, number] = [7.8731, 80.7718]

export function getDistrictCoords(name: string): [number, number] | null {
  const district = SRI_LANKA_DISTRICTS.find(
    (d) => d.name.toLowerCase() === name.toLowerCase()
  )
  return district ? [district.lat, district.lng] : null
}

export function getRiskColor(level?: string): string {
  switch (level?.toLowerCase()) {
    case "critical":
      return "#dc2626"
    case "high":
      return "#ea580c"
    case "medium":
      return "#ca8a04"
    case "low":
      return "#16a34a"
    default:
      return "#64748b"
  }
}

export function getRiskClass(level?: string): string {
  switch (level?.toLowerCase()) {
    case "critical":
      return "risk-critical"
    case "high":
      return "risk-high"
    case "medium":
      return "risk-medium"
    case "low":
      return "risk-low"
    default:
      return "bg-muted"
  }
}
