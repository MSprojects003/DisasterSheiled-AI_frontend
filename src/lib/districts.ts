export interface DistrictInfo {
  name: string
  lat: number
  lng: number
  province: string
}

export const SRI_LANKA_DISTRICTS: DistrictInfo[] = [
  { name: "Colombo", lat: 6.9271, lng: 79.8612, province: "Western" },
  { name: "Gampaha", lat: 7.0889, lng: 79.9967, province: "Western" },
  { name: "Kalutara", lat: 6.5833, lng: 79.9667, province: "Western" },
  { name: "Galle", lat: 6.0535, lng: 80.221, province: "Southern" },
  { name: "Matara", lat: 5.9484, lng: 80.541, province: "Southern" },
  { name: "Hambantota", lat: 6.1248, lng: 81.1185, province: "Southern" },
  { name: "Kandy", lat: 7.2906, lng: 80.6337, province: "Central" },
  { name: "Matale", lat: 7.4675, lng: 80.6234, province: "Central" },
  { name: "Nuwara Eliya", lat: 6.9497, lng: 80.7891, province: "Central" },
  { name: "Kurunegala", lat: 7.4833, lng: 80.3667, province: "North Western" },
  { name: "Puttalam", lat: 8.0333, lng: 79.8333, province: "North Western" },
  { name: "Anuradhapura", lat: 8.3114, lng: 80.4037, province: "North Central" },
  { name: "Polonnaruwa", lat: 7.9403, lng: 81.0188, province: "North Central" },
  { name: "Badulla", lat: 6.9833, lng: 81.05, province: "Uva" },
  { name: "Monaragala", lat: 6.8728, lng: 81.3509, province: "Uva" },
  { name: "Ratnapura", lat: 6.6833, lng: 80.4, province: "Sabaragamuwa" },
  { name: "Kegalle", lat: 7.2513, lng: 80.3464, province: "Sabaragamuwa" },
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
