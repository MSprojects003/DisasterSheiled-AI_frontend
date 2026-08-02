// components/shelters/SheltersPage.tsx

import { useState, useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import { evacuationApi } from "@/api/evacuation"
import { SRI_LANKA_DISTRICTS } from "@/lib/districts"
import type { Shelter } from "@/types/shelter"
import { geocodeShelters, calculateDistance } from "@/services/geocoding"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet"
import { MapPin, Navigation, Phone, Users, RefreshCw, Home, Crosshair } from "lucide-react"

// ============================================================
// NOTE:
// Geocoding logic (geocodeAddress / geocodeShelters) and the distance
// helper live in src/services/geocoding.ts. That service skips
// re-geocoding for shelters that are already trusted (is_verified,
// ChromaDB RAG, DMC) and already have coordinates, so the backend's
// own lat/lon is never overwritten by a Google Places guess.
//
// NORMALIZATION:
// The backend returns `shelter_id` (not `id`) and `available` (spaces
// left, not `current_occupancy`). Both are normalized right after the
// fetch, before anything else touches the data, so every downstream
// piece of the page (selection, geocoding, occupancy bars) works off
// consistent field names.
// ============================================================

function normalizeShelter(raw: any): Shelter {
  const capacity = raw.capacity ?? 0
  const hasOccupancy = typeof raw.current_occupancy === "number"
  const hasAvailable = typeof raw.available === "number"

  return {
    ...raw,
    id: raw.id ?? raw.shelter_id ?? raw.name,
    current_occupancy: hasOccupancy
      ? raw.current_occupancy
      : hasAvailable
        ? Math.max(capacity - raw.available, 0)
        : 0,
  } as Shelter
}

// ============================================================
// MAP RESIZER
// ============================================================
function MapResizer() {
  const map = useMap()
  useEffect(() => {
    const timer = setTimeout(() => map.invalidateSize(), 100)
    return () => clearTimeout(timer)
  }, [map])
  return null
}

// ============================================================
// MAIN COMPONENT
// ============================================================
export function SheltersPage() {
  const [selectedDistrict, setSelectedDistrict] = useState<string>("Colombo")
  const [selectedShelterId, setSelectedShelterId] = useState<string | null>(null)
  const [userLocation, setUserLocation] = useState<{ lat: number, lon: number } | null>(null)
  const [isLocating, setIsLocating] = useState(false)
  const [isGeocoding, setIsGeocoding] = useState(false)
  const [geocodedShelters, setGeocodedShelters] = useState<Shelter[]>([])

  // Get user's current location
  const getUserLocation = () => {
    setIsLocating(true)
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lon: position.coords.longitude
          })
          setIsLocating(false)
        },
        (error) => {
          console.error("Error getting location:", error)
          setIsLocating(false)
          const district = SRI_LANKA_DISTRICTS.find(d => d.name === selectedDistrict)
          if (district) {
            setUserLocation({ lat: district.lat, lon: district.lng })
          }
        }
      )
    } else {
      const district = SRI_LANKA_DISTRICTS.find(d => d.name === selectedDistrict)
      if (district) {
        setUserLocation({ lat: district.lat, lon: district.lng })
      }
      setIsLocating(false)
    }
  }

  // Get location on mount and when district changes
  useEffect(() => {
    getUserLocation()
  }, [selectedDistrict])

  // Query shelters
  const { data, refetch, isFetching } = useQuery({
    queryKey: ["shelters", selectedDistrict],
    queryFn: () => evacuationApi.getShelters(selectedDistrict),
    retry: 1,
  })

  // ============================================================
  // NORMALIZE + GEOCODE SHELTERS WHEN DATA ARRIVES
  // ============================================================
  useEffect(() => {
    const geocode = async () => {
      if (data?.shelters && data.shelters.length > 0) {
        const normalized = data.shelters.map(normalizeShelter)
        setIsGeocoding(true)
        try {
          const geocoded = await geocodeShelters(normalized)
          setGeocodedShelters(geocoded)
        } catch (error) {
          console.error("Geocoding failed:", error)
          setGeocodedShelters(normalized)
        } finally {
          setIsGeocoding(false)
        }
      } else {
        setGeocodedShelters([])
      }
    }

    geocode()
  }, [data])

  // ============================================================
  // PROCESS SHELTERS WITH DISTANCE
  // ============================================================
  const processSheltersWithDistance = (shelters: Shelter[]): Shelter[] => {
    if (!shelters || shelters.length === 0) return []

    const refLat = userLocation?.lat ?? SRI_LANKA_DISTRICTS.find(d => d.name === selectedDistrict)?.lat ?? 6.9271
    const refLon = userLocation?.lon ?? SRI_LANKA_DISTRICTS.find(d => d.name === selectedDistrict)?.lng ?? 79.8612

    return shelters.map((shelter) => {
      // Always recompute distance from the (now-corrected) shelter coordinates
      // and the current reference point, rather than trusting a stale value
      // that may have been calculated against the wrong lat/lon.
      const distance = calculateDistance(refLat, refLon, shelter.lat, shelter.lon)

      return {
        ...shelter,
        distance_km: Math.round(distance * 100) / 100,
      }
    })
  }

  // ============================================================
  // FALLBACK DEMO DATA
  // ============================================================
  const getDemoShelters = (district: string): Shelter[] => {
    const districtData = SRI_LANKA_DISTRICTS.find(d => d.name === district)
    const baseLat = districtData?.lat ?? 6.9271
    const baseLon = districtData?.lng ?? 79.8612

    return [
      {
        id: "sh-1",
        name: `${district} General College Shelter`,
        district: district,
        lat: baseLat - 0.008,
        lon: baseLon - 0.012,
        capacity: 500,
        current_occupancy: 320,
        status: "open",
        address: "12, School Lane, " + district,
        contact: "+94 11 234 5678",
        facilities: ["First Aid", "Clean Water", "Food Kits", "Backup Generator"],
        distance_km: 0,
      },
      {
        id: "sh-2",
        name: `Vidyalaya Temple Ground Shelter`,
        district: district,
        lat: baseLat + 0.010,
        lon: baseLon + 0.015,
        capacity: 300,
        current_occupancy: 300,
        status: "full",
        address: "Temple Road, " + district,
        contact: "+94 11 876 5432",
        facilities: ["Clean Water", "Medical Camp", "Food Kits"],
        distance_km: 0,
      },
      {
        id: "sh-3",
        name: `${district} Community Center`,
        district: district,
        lat: baseLat + 0.005,
        lon: baseLon - 0.008,
        capacity: 250,
        current_occupancy: 45,
        status: "open",
        address: "Community Hall Compound, " + district,
        contact: "+94 11 444 8888",
        facilities: ["Clean Water", "Restrooms"],
        distance_km: 0,
      }
    ]
  }

  // ============================================================
  // USE GEOCODED SHELTERS OR FALLBACK
  // ============================================================
  const rawShelters = geocodedShelters.length > 0
    ? geocodedShelters
    : (data?.shelters ? data.shelters.map(normalizeShelter) : getDemoShelters(selectedDistrict))

  // Process shelters with distance
  const shelters = processSheltersWithDistance(rawShelters)

  // Map configuration
  const districtCoords = SRI_LANKA_DISTRICTS.find(d => d.name === selectedDistrict) ?? { lat: 6.9271, lng: 79.8612 }
  const mapCenter: [number, number] = [
    userLocation?.lat ?? districtCoords.lat,
    userLocation?.lon ?? districtCoords.lng
  ]

  // ============================================================
  // STATUS HELPERS
  // ============================================================
  const getStatusColor = (status?: string) => {
    switch (status) {
      case "open": return "#16a34a"
      case "full": return "#ea580c"
      case "closed": return "#dc2626"
      default: return "#4b5563"
    }
  }

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case "open":
        return <Badge className="bg-green-600 text-white hover:bg-green-700">Open — Spaces Available</Badge>
      case "full":
        return <Badge className="bg-orange-500 text-white hover:bg-orange-600">Full</Badge>
      case "closed":
        return <Badge variant="destructive">Closed</Badge>
      default:
        return <Badge variant="secondary">Unknown</Badge>
    }
  }

  const selectedShelter = shelters.find(s => s.id === selectedShelterId)

  // ============================================================
  // RENDER
  // ============================================================
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Evacuation Shelters Hub</h2>
          <p className="text-muted-foreground">
            Monitor active safe houses, capacity thresholds, and resource levels across the island.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={getUserLocation}
            disabled={isLocating}
            className="flex items-center gap-1"
          >
            <Crosshair className="h-4 w-4" />
            {isLocating ? "Getting Location..." : "My Location"}
          </Button>
          <Select
            value={selectedDistrict}
            onValueChange={(value) => value && setSelectedDistrict(value)}
          >
            <SelectTrigger className="w-56">
              <SelectValue placeholder="Select district" />
            </SelectTrigger>
            <SelectContent>
              {SRI_LANKA_DISTRICTS.map((d) => (
                <SelectItem key={d.name} value={d.name}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            onClick={() => { void refetch() }}
            disabled={isFetching || isGeocoding}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isFetching || isGeocoding ? "animate-spin" : ""}`} />
            {isGeocoding ? "Geocoding..." : "Refresh"}
          </Button>
        </div>
      </div>

      {/* Geocoding Status */}
      {isGeocoding && (
        <div className="text-xs text-blue-600 flex items-center gap-2">
          <RefreshCw className="h-3 w-3 animate-spin" />
          <span>Getting accurate locations for shelters...</span>
        </div>
      )}

      {/* User Location Status */}
      {userLocation && (
        <div className="text-xs text-muted-foreground flex items-center gap-2">
          <MapPin className="h-3 w-3" />
          <span>Your location: {userLocation.lat.toFixed(4)}, {userLocation.lon.toFixed(4)}</span>
          <span className="text-green-600">✓</span>
        </div>
      )}

      {/* Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Interactive Map */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <MapPin className="h-5 w-5 text-primary" />
              Interactive Safe-Zone Map ({selectedDistrict})
              {userLocation && (
                <Badge variant="outline" className="text-xs font-normal">
                  📍 Your Location
                </Badge>
              )}
            </CardTitle>
            <CardDescription>
              Click on a marker to inspect details, directions, and contact information.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[480px]">
            <MapContainer
              center={mapCenter}
              zoom={13}
              scrollWheelZoom
              style={{ height: "100%", width: "100%" }}
              key={`${selectedDistrict}-${districtCoords.lat}-${districtCoords.lng}`}
            >
              <MapResizer />
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              {/* User Location Marker */}
              {userLocation && (
                <CircleMarker
                  center={[userLocation.lat, userLocation.lon]}
                  radius={8}
                  pathOptions={{ color: "#3b82f6", fillColor: "#3b82f6", fillOpacity: 1 }}
                >
                  <Popup>
                    <div className="font-semibold text-xs">📍 Your Location</div>
                  </Popup>
                </CircleMarker>
              )}

              {/* Shelter Markers */}
              {shelters.map((shelter) => {
                const color = getStatusColor(shelter.status)
                const isGeocoded = (shelter as any).geocoded === true;

                return (
                  <CircleMarker
                    key={shelter.id ?? shelter.name}
                    center={[shelter.lat, shelter.lon]}
                    radius={isGeocoded ? 14 : 12}
                    pathOptions={{
                      color: color,
                      fillColor: color,
                      fillOpacity: 0.8,
                      weight: isGeocoded ? 4 : 3,
                    }}
                    eventHandlers={{
                      click: () => {
                        setSelectedShelterId(shelter.id ?? null)
                      }
                    }}
                  >
                    <Popup>
                      <div className="p-1 space-y-1">
                        <p className="font-semibold text-sm">{shelter.name}</p>
                        {isGeocoded && (
                          <p className="text-xs text-green-600">✅ Verified Location</p>
                        )}
                        <p className="text-xs text-muted-foreground">{shelter.address}</p>
                        <p className="text-xs font-medium">
                          Occupancy: {shelter.current_occupancy} / {shelter.capacity}
                        </p>
                        {shelter.distance_km && (
                          <p className="text-xs text-primary">
                            📍 {shelter.distance_km.toFixed(1)} km away
                          </p>
                        )}
                      </div>
                    </Popup>
                  </CircleMarker>
                )
              })}
            </MapContainer>
          </CardContent>
        </Card>

        {/* Shelter Inspector / Sidebar */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Home className="h-5 w-5 text-primary" />
                Safehouse Directory
              </CardTitle>
              <CardDescription>
                {shelters.length} shelter hubs identified in {selectedDistrict} district.
                {userLocation && <span className="block text-xs text-green-600">📍 Showing distances from your location</span>}
                {isGeocoding && <span className="block text-xs text-blue-600">🔄 Geocoding locations...</span>}
              </CardDescription>
            </CardHeader>
            <CardContent className="max-h-[360px] overflow-y-auto space-y-2 pr-1">
              {shelters.map((s) => {
                const occupancyRate = s.capacity ? Math.round((s.current_occupancy ?? 0) / s.capacity * 100) : 0
                const distance = s.distance_km ?? 0
                const isGeocoded = (s as any).geocoded === true;

                return (
                  <button
                    key={s.id ?? s.name}
                    type="button"
                    onClick={() => setSelectedShelterId(s.id ?? null)}
                    className={`w-full text-left p-3 rounded-lg border transition-all hover:bg-accent/10 ${
                      selectedShelterId === s.id ? "bg-accent/25 border-primary" : "bg-card"
                    }`}
                  >
                    <div className="flex justify-between items-start gap-2 mb-1">
                      <span className="font-medium text-sm leading-tight">{s.name}</span>
                      <span className="shrink-0 text-xs font-semibold" style={{ color: getStatusColor(s.status) }}>
                        {s.status?.toUpperCase()}
                      </span>
                    </div>
                    {isGeocoded && (
                      <div className="text-[10px] text-green-600 mb-1">✅ Verified Location</div>
                    )}
                    <div className="flex items-center gap-1 text-xs text-muted-foreground mb-2">
                      <Navigation className="h-3 w-3" />
                      <span>
                        {distance > 0
                          ? `${distance.toFixed(1)} km away`
                          : userLocation ? "Calculating..." : "— km away"}
                      </span>
                    </div>
                    <Progress value={occupancyRate} className="h-1.5" />
                    <div className="flex justify-between text-[11px] text-muted-foreground mt-1">
                      <span>{occupancyRate}% Full</span>
                      <span>{s.current_occupancy} / {s.capacity} spots</span>
                    </div>
                  </button>
                )
              })}
            </CardContent>
          </Card>

          {selectedShelter && (
            <Card className="border-green-600/20 bg-green-500/5 dark:bg-green-500/10">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base font-semibold">{selectedShelter.name}</CardTitle>
                </div>
                {getStatusBadge(selectedShelter.status)}
                {(selectedShelter as any).geocoded && (
                  <div className="text-xs text-green-600 mt-1">✅ Location Verified by Google Maps</div>
                )}
              </CardHeader>
              <CardContent className="text-sm space-y-3">
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground font-medium block">ADDRESS</span>
                  <p className="text-xs font-mono">{selectedShelter.address}</p>
                </div>

                {selectedShelter.distance_km && (
                  <div className="space-y-1">
                    <span className="text-xs text-muted-foreground font-medium block">DISTANCE FROM YOU</span>
                    <p className="text-sm font-semibold text-primary">
                      {selectedShelter.distance_km.toFixed(1)} km
                      <span className="text-xs font-normal text-muted-foreground ml-2">
                        ~{Math.round(selectedShelter.distance_km / 5 * 60)} mins drive
                      </span>
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center gap-1.5 text-xs">
                    <Users className="h-3.5 w-3.5 text-primary" />
                    <span>Cap: {selectedShelter.capacity}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    <Phone className="h-3.5 w-3.5 text-primary" />
                    <span className="font-mono">{selectedShelter.contact ?? "N/A"}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground font-medium block">FACILITIES AVAILABLE</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {selectedShelter.facilities?.map((f, i) => (
                      <Badge key={i} variant="outline" className="text-[10px] font-normal py-0">
                        {f}
                      </Badge>
                    )) ?? <span className="text-xs text-muted-foreground">None specified</span>}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

export default SheltersPage