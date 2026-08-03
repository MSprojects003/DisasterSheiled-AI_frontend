// src/components/user/UserResourcesPage.tsx

import { useState, useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import { resourceApi } from "@/api/resource"
import { riskApi } from "@/api/risk"
import { evacuationApi } from "@/api/evacuation"
import { SRI_LANKA_DISTRICTS } from "@/lib/districts"
import { useToast } from "@/hooks/useToast"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { MapContainer, TileLayer, CircleMarker, Polyline, Popup, useMap } from "react-leaflet"
import {
  MapPin,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Phone,
  Shield,
  Home,
  Users,
  Heart,
  Droplets,
  Truck,
  Navigation,
  RefreshCw,
  Bell,
  BellOff,
  Info,
  LocateFixed,
  AlertCircle,
  Globe,
  Database,
  HardDrive,
  Loader2,
  HelpCircle,
  ExternalLink,
  Bed,
  Route,
  ShieldAlert,
  Crosshair
} from "lucide-react"
import { cn } from "@/lib/utils"
import { geocodeShelters, calculateDistance } from "@/services/geocoding"
import type { EvacuationPlan, SheltersResponse, Shelter as ShelterType } from "@/types/shelter"
import type { PredictAllResponse } from "@/types/risk"
import "leaflet/dist/leaflet.css"

// ============================================================
// TYPES
// ============================================================

interface UserLocation {
  lat: number
  lon: number
  district: string
  accuracy: number
}

interface RoutePoint {
  lat: number
  lon: number
}


interface RiskPrediction {
  district: string
  risk_score: number
  risk_level: string
  action_required: string
}

// ============================================================
// MAP RESIZER
// ============================================================
function MapResizer() {
  const map = useMap()
  useEffect(() => {
    const timer = setTimeout(() => map.invalidateSize(), 200)
    return () => clearTimeout(timer)
  }, [map])
  return null
}

// ============================================================
// NORMALIZE SHELTER DATA
// ============================================================
function normalizeShelter(raw: any): ShelterType {
  const capacity = raw.capacity ?? 0
  const hasOccupancy = typeof raw.current_occupancy === "number"
  const hasAvailable = typeof raw.available === "number"

  return {
    ...raw,
    id: raw.id ?? raw.shelter_id ?? raw.name ?? `shelter-${Date.now()}-${Math.random()}`,
    current_occupancy: hasOccupancy
      ? raw.current_occupancy
      : hasAvailable
        ? Math.max(capacity - raw.available, 0)
        : 0,
    lat: typeof raw.lat === "number" ? raw.lat : 0,
    lon: typeof raw.lon === "number" ? raw.lon : 0,
    is_verified: raw.is_verified ?? raw.source === "ChromaDB RAG",
    source: raw.source || "Unknown",
    facilities: raw.facilities || raw.amenities || [],
    contact: raw.contact || raw.phone || "",
    status: raw.status || (raw.available > 0 ? "open" : "full"),
    distance_km: 0,
    type: raw.type || "Evacuation Center",
    available_capacity: raw.available_capacity ?? raw.available ?? 0
  } as ShelterType
}

// ============================================================
// MAIN COMPONENT
// ============================================================
export function UserResourcesPage() {
  const toast = useToast()

  // ============================================================
  // STATE
  // ============================================================

  const [userLocation, setUserLocation] = useState<UserLocation | null>(null)
  const [userDistrict, setUserDistrict] = useState<string | null>(null)
  const [isDetectingLocation, setIsDetectingLocation] = useState(false)
  const [notificationsEnabled, setNotificationsEnabled] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [shelters, setShelters] = useState<ShelterType[]>([])
  const [geocodedShelters, setGeocodedShelters] = useState<ShelterType[]>([])
  const [isGeocoding, setIsGeocoding] = useState(false)
  const [mapKey, setMapKey] = useState(0)
  const [evacuationRoute, setEvacuationRoute] = useState<RoutePoint[]>([])
  const [roadConditions, setRoadConditions] = useState<any[]>([])

  // ============================================================
  // QUERIES
  // ============================================================

  const {
    data: statusData,
    isLoading: isStatusLoading,
    refetch: refetchStatus
  } = useQuery({
    queryKey: ["resource-status"],
    queryFn: () => resourceApi.getStatus(),
    refetchInterval: 15000,
    retry: 1,
  })

  const {
    data: riskData,
    isLoading: isRiskLoading,
    refetch: refetchRisk
  } = useQuery<PredictAllResponse>({
    queryKey: ["risk-all"],
    queryFn: () => riskApi.predictAll(),
    refetchInterval: 30000,
    retry: 1,
  })

  // ============================================================
  // FETCH EVACUATION PLAN (for route and nearest shelter)
  // ============================================================
  const {
    data: evacData,
    isLoading: isEvacLoading,
    refetch: refetchEvac
  } = useQuery<EvacuationPlan>({
    queryKey: ["evac-plan", userDistrict],
    queryFn: () => {
      if (!userDistrict) {
        return Promise.resolve({
          district: "Colombo",
          risk_level: "Low",
          route: { distance_km: 0, duration_minutes: 0, waypoints: [] },
          road_conditions: [],
        } as EvacuationPlan)
      }
      return evacuationApi.plan(userDistrict)
    },
    enabled: !!userDistrict,
    retry: 1,
  })

  // ============================================================
  // FETCH SHELTERS FOR USER'S DISTRICT
  // ============================================================
  const {
    data: shelterData,
    isLoading: isShelterLoading,
    refetch: refetchShelters
  } = useQuery<SheltersResponse>({
    queryKey: ["shelters", userDistrict],
    queryFn: () => {
      if (!userDistrict) {
        return Promise.resolve({ district: "Colombo", total_shelters: 0, shelters: [] } as SheltersResponse)
      }
      return evacuationApi.getShelters(userDistrict)
    },
    enabled: !!userDistrict,
    retry: 1,
  })

  // ============================================================
  // EFFECTS
  // ============================================================

  // Auto-detect location on load
  useEffect(() => {
    detectLocation()
  }, [])

  // ============================================================
  // NORMALIZE + GEOCODE SHELTERS WHEN DATA ARRIVES
  // ============================================================
  useEffect(() => {
    const processShelters = async () => {
      if (shelterData?.shelters && shelterData.shelters.length > 0) {
        const normalized = shelterData.shelters.map(normalizeShelter)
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

    processShelters()
  }, [shelterData])

  // ============================================================
  // PROCESS SHELTERS WITH DISTANCE
  // ============================================================
  useEffect(() => {
    if (!geocodedShelters || geocodedShelters.length === 0) {
      setShelters([])
      return
    }

    const refLat = userLocation?.lat ?? SRI_LANKA_DISTRICTS.find(d => d.name === userDistrict)?.lat ?? 6.9271
    const refLon = userLocation?.lon ?? SRI_LANKA_DISTRICTS.find(d => d.name === userDistrict)?.lng ?? 79.8612

    const processed = geocodedShelters.map((shelter) => {
      const distance = calculateDistance(refLat, refLon, shelter.lat, shelter.lon)
      return {
        ...shelter,
        distance_km: Math.round(distance * 100) / 100,
      }
    })

    // Sort by distance (closest first)
    const sorted = processed.sort((a, b) => (a.distance_km ?? 0) - (b.distance_km ?? 0))
    setShelters(sorted)
    setMapKey(prev => prev + 1)
  }, [geocodedShelters, userLocation, userDistrict])

  // ============================================================
  // PROCESS EVACUATION DATA
  // ============================================================
  useEffect(() => {
    if (evacData?.nearest_shelter) {
      // Set evacuation route
      if (evacData.route?.waypoints && evacData.route.waypoints.length > 1) {
        const routePoints: RoutePoint[] = evacData.route.waypoints.map((p: any) => ({
          lat: p.lat ?? p[0] ?? 0,
          lon: p.lon ?? p[1] ?? 0
        }))
        setEvacuationRoute(routePoints)
      } else {
        // Fallback: create route from user location to nearest shelter
        const refLat = userLocation?.lat ?? SRI_LANKA_DISTRICTS.find(d => d.name === userDistrict)?.lat ?? 6.9271
        const refLon = userLocation?.lon ?? SRI_LANKA_DISTRICTS.find(d => d.name === userDistrict)?.lng ?? 79.8612
        setEvacuationRoute([
          { lat: refLat, lon: refLon },
          { lat: evacData.nearest_shelter.lat, lon: evacData.nearest_shelter.lon }
        ])
      }

      // Set road conditions
      if (evacData.road_conditions) {
        setRoadConditions(evacData.road_conditions)
      }
    }
  }, [evacData, userLocation, userDistrict])

  // ============================================================
  // LOCATION DETECTION
  // ============================================================

  const detectLocation = () => {
    setIsDetectingLocation(true)

    if (!navigator.geolocation) {
      toast.error("Location Not Available", "Please enable location services or select your district manually.")
      setIsDetectingLocation(false)
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords

        // Find nearest district
        const district = findNearestDistrict(latitude, longitude)

        setUserLocation({
          lat: latitude,
          lon: longitude,
          district: district,
          accuracy: accuracy
        })

        setUserDistrict(district)

        toast.success(
          "📍 Location Detected",
          `You are in ${district}. Showing resources for your area.`
        )

        setIsDetectingLocation(false)

        // Refetch data for the detected district
        refetchStatus()
        refetchRisk()
        refetchShelters()
        refetchEvac()
      },
      (error) => {
        console.error("Location error:", error)
        toast.error(
          "Location Error",
          "Unable to detect location. Please select your district manually."
        )
        setIsDetectingLocation(false)
        // Fallback: prompt to select district
        if (!userDistrict) {
          setUserDistrict("Colombo")
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000
      }
    )
  }

  // ============================================================
  // HELPER FUNCTIONS
  // ============================================================

  // Find nearest district based on coordinates
  function findNearestDistrict(lat: number, lon: number): string {
    let nearest = ""
    let minDistance = Infinity

    for (const [district, coords] of Object.entries(DISTRICT_COORDINATES)) {
      const distance = calculateDistance(lat, lon, coords.lat, coords.lon)
      if (distance < minDistance) {
        minDistance = distance
        nearest = district
      }
    }

    return nearest
  }

  // ============================================================
  // GOOGLE MAPS LINK
  // ============================================================
  const getGoogleMapsLink = (lat: number, lon: number, name: string) => {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&destination_place_id=&travelmode=driving`
  }

  // ============================================================
  // DATA PROCESSING
  // ============================================================

  const resources = statusData?.resources || []
  const riskPredictions = riskData?.predictions || []

  // Get risk for user's district
  const getUserRisk = (): RiskPrediction | null => {
    if (!userDistrict) return null
    const risk = riskPredictions.find((r: any) => r.district === userDistrict)
    if (!risk?.prediction) return null
    return {
      district: userDistrict,
      risk_score: risk.prediction.risk_score ?? 0,
      risk_level: risk.prediction.risk_level ?? "Low",
      action_required: risk.prediction.action_required ?? "Monitor situation"
    }
  }

  // Get all high risk districts (excluding user's district)
  const getHighRiskDistricts = (): RiskPrediction[] => {
    const allRisks = riskPredictions.map((r: any) => ({
      district: r.district,
      risk_score: r.prediction?.risk_score ?? 0,
      risk_level: r.prediction?.risk_level ?? "Low",
      action_required: r.prediction?.action_required ?? "Monitor situation"
    }))

    return allRisks
      .filter((r: RiskPrediction) =>
        r.district !== userDistrict &&
        (r.risk_level === "Critical" || r.risk_level === "High")
      )
      .sort((a, b) => b.risk_score - a.risk_score)
  }

  // ============================================================
  // DATA EXTRACTION
  // ============================================================

  const userRisk = getUserRisk()
  const highRiskDistricts = getHighRiskDistricts()

  // Get nearest shelter from evacuation data
  const nearestShelter = evacData?.nearest_shelter || null

  // Get total resources
  const totalResources = resources.reduce((sum: number, r: any) => sum + (r.total || 0), 0)
  const totalAvailable = resources.reduce((sum: number, r: any) => sum + (r.available || 0), 0)
  const totalDeployed = resources.reduce((sum: number, r: any) => sum + (r.deployed || 0), 0)

  // Road summary
  const getRoadSummary = () => {
    if (!roadConditions || roadConditions.length === 0) return { safe: 0, blocked: 0, total: 0 }
    const total = roadConditions.length
    const blocked = roadConditions.filter((r: any) => r.status === "Impassable" || r.status === "Blocked").length
    const safe = total - blocked
    return { safe, blocked, total }
  }

  const roadSummary = getRoadSummary()

  // ============================================================
  // RENDER HELPERS
  // ============================================================

  const getRiskBadge = (level: string) => {
    switch (level?.toLowerCase()) {
      case "critical":
        return <Badge variant="destructive" className="animate-pulse">🚨 CRITICAL</Badge>
      case "high":
        return <Badge className="bg-orange-500 text-white">⚠️ HIGH</Badge>
      case "medium":
        return <Badge className="bg-yellow-500 text-white">📋 MEDIUM</Badge>
      default:
        return <Badge className="bg-green-500 text-white">✅ LOW</Badge>
    }
  }

  const getRiskColor = (level: string) => {
    switch (level?.toLowerCase()) {
      case "critical": return "border-red-500 bg-red-50 dark:bg-red-950/20"
      case "high": return "border-orange-500 bg-orange-50 dark:bg-orange-950/20"
      case "medium": return "border-yellow-500 bg-yellow-50 dark:bg-yellow-950/20"
      default: return "border-green-500 bg-green-50 dark:bg-green-950/20"
    }
  }

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case "open":
        return <Badge className="bg-green-600 text-white hover:bg-green-700">🟢 Open — Spaces Available</Badge>
      case "full":
        return <Badge className="bg-orange-500 text-white hover:bg-orange-600">🟡 Full</Badge>
      case "closed":
        return <Badge variant="destructive">🔴 Closed</Badge>
      default:
        return <Badge variant="secondary">⚪ Unknown</Badge>
    }
  }

  // ============================================================
  // HANDLERS
  // ============================================================

  const handleRefresh = async () => {
    setIsRefreshing(true)
    await Promise.all([refetchStatus(), refetchRisk(), refetchShelters(), refetchEvac()])
    setIsRefreshing(false)
    toast.info("🔄 Refreshed", "All data has been updated.")
  }

  // ============================================================
  // MAP CONFIG
  // ============================================================
  const districtCoords = SRI_LANKA_DISTRICTS.find(d => d.name === userDistrict || "") ?? { lat: 6.9271, lng: 79.8612 }
  const mapCenter: [number, number] = [
    userLocation?.lat ?? districtCoords.lat,
    userLocation?.lon ?? districtCoords.lng
  ]

  // Build waypoints for route
  const getWaypoints = (): [number, number][] => {
    if (evacuationRoute && evacuationRoute.length > 1) {
      return evacuationRoute.map(p => [p.lat, p.lon] as [number, number])
    }
    if (nearestShelter) {
      const refLat = userLocation?.lat ?? districtCoords.lat
      const refLon = userLocation?.lon ?? districtCoords.lng
      return [
        [refLat, refLon],
        [nearestShelter.lat, nearestShelter.lon]
      ]
    }
    return []
  }

  const waypoints = getWaypoints()

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900">
      <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">

        {/* ============================================================
            HEADER
            ============================================================ */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <Shield className="h-8 w-8 text-red-500" />
              Emergency Resource Center
            </h1>
            <p className="text-muted-foreground">
              Real-time disaster alerts, evacuation routes, and emergency resources for your area
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setNotificationsEnabled(!notificationsEnabled)}
              className="flex items-center gap-1"
            >
              {notificationsEnabled ? (
                <Bell className="h-4 w-4" />
              ) : (
                <BellOff className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">
                {notificationsEnabled ? "Alerts On" : "Alerts Off"}
              </span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={detectLocation}
              disabled={isDetectingLocation}
              className="flex items-center gap-1"
            >
              <LocateFixed className={cn("h-4 w-4", isDetectingLocation && "animate-pulse")} />
              <span className="hidden sm:inline">
                {isDetectingLocation ? "Detecting..." : "Update Location"}
              </span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={isRefreshing || isStatusLoading || isRiskLoading || isShelterLoading || isEvacLoading}
              className="flex items-center gap-1"
            >
              <RefreshCw className={cn("h-4 w-4", (isRefreshing || isStatusLoading || isRiskLoading || isShelterLoading || isEvacLoading) && "animate-spin")} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          </div>
        </div>

        {/* ============================================================
            LOCATION STATUS
            ============================================================ */}
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="pt-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className={cn(
                  "rounded-full p-2",
                  userLocation ? "bg-green-100 dark:bg-green-900/30" : "bg-yellow-100 dark:bg-yellow-900/30"
                )}>
                  {userLocation ? (
                    <MapPin className="h-5 w-5 text-green-600 dark:text-green-400" />
                  ) : (
                    <Loader2 className="h-5 w-5 text-yellow-600 dark:text-yellow-400 animate-spin" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-medium">
                    {userLocation ? (
                      <>
                        📍 Located in: <span className="font-bold text-primary">{userDistrict}</span>
                        {userLocation.accuracy && (
                          <span className="text-xs text-muted-foreground ml-2">
                            (Accuracy: ~{Math.round(userLocation.accuracy)}m)
                          </span>
                        )}
                      </>
                    ) : (
                      "Detecting your location..."
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {userLocation
                      ? `Showing ${shelters.length} shelters and evacuation routes for ${userDistrict}`
                      : "Please wait or click 'Update Location'"}
                  </p>
                </div>
              </div>
              {userDistrict && (
                <Badge variant="outline" className="flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3 text-green-500" />
                  Location Verified
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>

        {/* ============================================================
            MY AREA - CRITICAL ALERT
            ============================================================ */}
        {userDistrict && userRisk && userRisk.risk_level === "Critical" && (
          <div className="bg-red-100 dark:bg-red-950/50 border-2 border-red-500 rounded-xl p-4 animate-pulse">
            <div className="flex items-start gap-3">
              <div className="mt-1">
                <div className="h-10 w-10 rounded-full bg-red-500 flex items-center justify-center">
                  <AlertTriangle className="h-6 w-6 text-white" />
                </div>
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-red-700 dark:text-red-400 text-lg">
                  🚨 CRITICAL ALERT: Your Area is at High Risk!
                </h3>
                <p className="text-red-700 dark:text-red-400/80 text-sm">
                  {userRisk.action_required || "Immediate action required! Please follow evacuation orders."}
                </p>
                <div className="flex flex-wrap gap-3 mt-3">
                  <Button variant="destructive" size="sm" className="gap-2" >
                    <a href="tel:119">
                      <Phone className="h-4 w-4" />
                      Call Emergency: 119
                    </a>
                  </Button>
                  <Button variant="destructive" size="sm" className="gap-2" >
                    <a href="#evacuation-map">
                      <Route className="h-4 w-4" />
                      View Evacuation Route
                    </a>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            MY AREA - RISK WARNING
            ============================================================ */}
        {userDistrict && userRisk && userRisk.risk_level === "High" && (
          <div className="bg-orange-100 dark:bg-orange-950/50 border-2 border-orange-500 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <div className="mt-1">
                <div className="h-10 w-10 rounded-full bg-orange-500 flex items-center justify-center">
                  <AlertCircle className="h-6 w-6 text-white" />
                </div>
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-orange-700 dark:text-orange-400 text-lg">
                  ⚠️ High Risk Alert for Your Area
                </h3>
                <p className="text-orange-700 dark:text-orange-400/80 text-sm">
                  {userRisk.action_required || "Prepare for possible evacuation. Stay alert."}
                </p>
                <div className="flex flex-wrap gap-3 mt-3">
                  <Button variant="default" size="sm" className="gap-2 bg-orange-600 hover:bg-orange-700" >
                    <a href="#evacuation-map">
                      <Route className="h-4 w-4" />
                      View Evacuation Route
                    </a>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            STATS CARDS
            ============================================================ */}
        {userDistrict && (
          <div className="grid gap-4 md:grid-cols-5">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Your District</p>
                    <p className="text-xl font-bold">{userDistrict}</p>
                  </div>
                  <div className="rounded-full bg-blue-100 p-3 dark:bg-blue-900/30">
                    <MapPin className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Risk Level</p>
                    <div className="mt-1">
                      {userRisk ? getRiskBadge(userRisk.risk_level) : <Badge variant="secondary">Unknown</Badge>}
                    </div>
                  </div>
                  <div className={cn(
                    "rounded-full p-3",
                    userRisk?.risk_level === "Critical" ? "bg-red-100 dark:bg-red-900/30" :
                    userRisk?.risk_level === "High" ? "bg-orange-100 dark:bg-orange-900/30" :
                    userRisk?.risk_level === "Medium" ? "bg-yellow-100 dark:bg-yellow-900/30" :
                    "bg-green-100 dark:bg-green-900/30"
                  )}>
                    {userRisk?.risk_level === "Critical" && <AlertTriangle className="h-5 w-5 text-red-600" />}
                    {userRisk?.risk_level === "High" && <AlertCircle className="h-5 w-5 text-orange-600" />}
                    {userRisk?.risk_level === "Medium" && <Clock className="h-5 w-5 text-yellow-600" />}
                    {userRisk?.risk_level === "Low" && <CheckCircle2 className="h-5 w-5 text-green-600" />}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Nearest Shelter</p>
                    <p className="text-sm font-semibold truncate max-w-[120px]">
                      {nearestShelter?.name || "Not found"}
                    </p>
                  </div>
                  <div className="rounded-full bg-green-100 p-3 dark:bg-green-900/30">
                    <Home className="h-5 w-5 text-green-600 dark:text-green-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Distance</p>
                    <p className="text-xl font-bold text-primary">
                      {nearestShelter?.distance_km ? `${nearestShelter.distance_km} km` : "—"}
                    </p>
                  </div>
                  <div className="rounded-full bg-primary/10 p-3 dark:bg-primary/20">
                    <Navigation className="h-5 w-5 text-primary" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Road Status</p>
                    <p className="text-sm font-semibold">
                      {roadSummary.total > 0 ? (
                        <span className={roadSummary.blocked > 0 ? "text-red-600" : "text-green-600"}>
                          {roadSummary.safe} safe / {roadSummary.blocked} blocked
                        </span>
                      ) : (
                        "No data"
                      )}
                    </p>
                  </div>
                  <div className="rounded-full bg-red-100 p-3 dark:bg-red-900/30">
                    <ShieldAlert className="h-5 w-5 text-red-600 dark:text-red-400" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ============================================================
            MAIN TABS
            ============================================================ */}
        <Tabs defaultValue="my-area" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="my-area" className="flex items-center gap-2">
              <MapPin className="h-4 w-4" />
              My Area
            </TabsTrigger>
            <TabsTrigger value="risk-areas" className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Risk Areas
              {highRiskDistricts.length > 0 && (
                <Badge variant="destructive" className="ml-1 text-xs px-1.5">
                  {highRiskDistricts.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="resources" className="flex items-center gap-2">
              <Info className="h-4 w-4" />
              Resources
            </TabsTrigger>
          </TabsList>

          {/* ============================================================
              TAB 1: MY AREA (With Evacuation Map)
              ============================================================ */}
          <TabsContent value="my-area" className="space-y-6">
            {!userDistrict ? (
              <Card>
                <CardContent className="pt-6">
                  <div className="text-center py-12">
                    <MapPin className="h-12 w-12 mx-auto text-muted-foreground/40 mb-3" />
                    <h3 className="text-lg font-semibold">Location Not Detected</h3>
                    <p className="text-muted-foreground text-sm max-w-md mx-auto">
                      Please enable location services or select your district to see resources for your area.
                    </p>
                    <Button onClick={detectLocation} className="mt-4" disabled={isDetectingLocation}>
                      {isDetectingLocation ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Detecting...
                        </>
                      ) : (
                        <>
                          <LocateFixed className="h-4 w-4 mr-2" />
                          Detect My Location
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <>
                {/* ============================================================
                    EVACUATION MAP (Full Width)
                    ============================================================ */}
                <div id="evacuation-map">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Route className="h-5 w-5 text-primary" />
                        Evacuation Route Map — {userDistrict}
                        {nearestShelter && (
                          <Badge variant="outline" className="text-xs font-normal">
                            🏠 Nearest Shelter: {nearestShelter.name}
                          </Badge>
                        )}
                      </CardTitle>
                      <CardDescription>
                        {nearestShelter ? (
                          `Blue line indicates recommended route to ${nearestShelter.name}. ${roadSummary.total > 0 ? `${roadSummary.blocked} road blockages detected.` : ""}`
                        ) : (
                          <span className="text-red-500">⚠️ No evacuation route data available for this district</span>
                        )}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="h-[450px]">
                      <MapContainer
                        key={mapKey}
                        center={mapCenter}
                        zoom={13}
                        scrollWheelZoom
                        style={{ height: "100%", width: "100%" }}
                        className="rounded-lg"
                      >
                        <MapResizer />
                        <TileLayer
                          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />

                        {/* User Location Marker */}
                        {userLocation && (
                          <CircleMarker
                            center={[userLocation.lat, userLocation.lon]}
                            radius={10}
                            pathOptions={{ color: "#3b82f6", fillColor: "#3b82f6", fillOpacity: 1 }}
                          >
                            <Popup>
                              <div className="font-semibold text-xs">📍 Your Location</div>
                              <div className="text-xs text-muted-foreground">
                                {userLocation.lat.toFixed(4)}, {userLocation.lon.toFixed(4)}
                              </div>
                              <div className="text-xs font-medium text-green-600">{userDistrict}</div>
                            </Popup>
                          </CircleMarker>
                        )}

                        {/* District Center Marker */}
                        <CircleMarker
                          center={[districtCoords.lat, districtCoords.lng]}
                          radius={6}
                          pathOptions={{ color: "#6b7280", fillColor: "#6b7280", fillOpacity: 0.5 }}
                        >
                          <Popup>
                            <div className="font-semibold text-xs">{userDistrict} Center</div>
                          </Popup>
                        </CircleMarker>

                        {/* Nearest Shelter Marker (Highlighted) */}
                        {nearestShelter && (
                          <CircleMarker
                            center={[nearestShelter.lat, nearestShelter.lon]}
                            radius={14}
                            pathOptions={{ color: "#22c55e", fillColor: "#22c55e", fillOpacity: 0.9 }}
                          >
                            <Popup>
                              <div className="p-1 space-y-1 min-w-[200px]">
                                <p className="font-semibold text-sm text-green-600">🏠 RECOMMENDED SHELTER</p>
                                <p className="font-bold">{nearestShelter.name}</p>
                                <p className="text-xs text-muted-foreground">{nearestShelter.address || "Address not available"}</p>
                                <div className="flex items-center gap-2 text-xs">
                                  <Users className="h-3 w-3" />
                                  <span>Capacity: {nearestShelter.capacity ?? 0}</span>
                                </div>
                                <div className="flex items-center gap-2 text-xs">
                                  <Bed className="h-3 w-3" />
                                  <span>{nearestShelter.available ?? 0} spots available</span>
                                </div>
                                {(nearestShelter.distance_km ?? 0) > 0 && (
                                  <div className="flex items-center gap-2 text-xs text-primary">
                                    <Navigation className="h-3 w-3" />
                                    <a
                                      href={getGoogleMapsLink(nearestShelter.lat, nearestShelter.lon, nearestShelter.name)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="hover:underline flex items-center gap-1"
                                    >
                                      {nearestShelter.distance_km} km away
                                      <ExternalLink className="h-3 w-3" />
                                    </a>
                                  </div>
                                )}
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="w-full mt-1 text-xs gap-1"
                                  
                                >
                                  <a
                                    href={getGoogleMapsLink(nearestShelter.lat, nearestShelter.lon, nearestShelter.name)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                    Get Directions
                                  </a>
                                </Button>
                              </div>
                            </Popup>
                          </CircleMarker>
                        )}

                        {/* All Other Shelters */}
                        {shelters
                          .filter(s => s.id !== nearestShelter?.id)
                          .map((shelter) => (
                            <CircleMarker
                              key={shelter.id}
                              center={[shelter.lat, shelter.lon]}
                              radius={8}
                              pathOptions={{ color: "#f59e0b", fillColor: "#f59e0b", fillOpacity: 0.7 }}
                            >
                              <Popup>
                                <div className="p-1 space-y-1 min-w-[180px]">
                                  <p className="font-semibold text-sm">{shelter.name}</p>
                                  <p className="text-xs text-muted-foreground">{shelter.address || "Address not available"}</p>
                                  <div className="flex items-center gap-2 text-xs">
                                    <Users className="h-3 w-3" />
                                    <span>{shelter.current_occupancy ?? 0} / {shelter.capacity ?? 0}</span>
                                  </div>
                                  {(shelter.distance_km ?? 0) > 0 && (
                                    <div className="flex items-center gap-2 text-xs text-primary">
                                      <Navigation className="h-3 w-3" />
                                      <span>{(shelter.distance_km ?? 0).toFixed(1)} km away</span>
                                    </div>
                                  )}
                                </div>
                              </Popup>
                            </CircleMarker>
                          ))}

                        {/* Evacuation Route Polyline */}
                        {waypoints.length > 1 && (
                          <Polyline
                            positions={waypoints}
                            pathOptions={{
                              color: "#3b82f6",
                              weight: 5,
                              opacity: 0.75,
                              dashArray: "5, 10"
                            }}
                          />
                        )}
                      </MapContainer>
                    </CardContent>
                  </Card>
                </div>

                {/* ============================================================
                    ROUTE DETAILS & ROAD CONDITIONS (Bottom)
                    ============================================================ */}
                <div className="grid gap-6 md:grid-cols-2">
                  {/* Nearest Shelter Details */}
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                        Recommended Evacuation Plan
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {nearestShelter ? (
                        <div className="space-y-3">
                          <div className="bg-green-500/5 border border-green-500/10 rounded-lg p-3 space-y-1.5">
                            <span className="text-xs font-semibold text-green-600 tracking-wider block">RECOMMENDED SHELTER</span>
                            <p className="font-semibold text-sm leading-snug">{nearestShelter.name}</p>
                            <p className="text-xs text-muted-foreground">Type: {nearestShelter.type || "Evacuation Center"}</p>
                            <p className="text-xs text-muted-foreground">Distance: {nearestShelter.distance_km || "N/A"} km</p>
                            <p className="text-xs text-muted-foreground">Capacity: {nearestShelter.capacity ?? "N/A"} people</p>
                            <p className="text-xs text-muted-foreground">Available: {nearestShelter.available ?? "N/A"} spots</p>
                            {nearestShelter.contact && (
                              <p className="text-xs text-muted-foreground">Contact: {nearestShelter.contact}</p>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <Button
                              variant="default"
                              size="sm"
                              className="gap-2"
                              
                            >
                              <a
                                href={getGoogleMapsLink(nearestShelter.lat, nearestShelter.lon, nearestShelter.name)}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <ExternalLink className="h-4 w-4" />
                                Get Directions
                              </a>
                            </Button>
                            {nearestShelter.contact && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="gap-2"
                                
                              >
                                <a href={`tel:${nearestShelter.contact}`}>
                                  <Phone className="h-4 w-4" />
                                  Call Shelter
                                </a>
                              </Button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-4 text-muted-foreground">
                          <AlertCircle className="h-8 w-8 mx-auto mb-2 text-red-500" />
                          <p className="text-sm">No evacuation plan available</p>
                          <p className="text-xs">Please try another district or check data sources</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Road Conditions */}
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-2">
                        <ShieldAlert className="h-4 w-4 text-red-500" />
                        Road Conditions
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {roadConditions && roadConditions.length > 0 ? (
                        <div className="space-y-3">
                          <div className="grid grid-cols-2 gap-2 text-center">
                            <div className="bg-green-50 p-2 rounded-lg">
                              <span className="text-xs text-muted-foreground block">Safe Roads</span>
                              <span className="text-lg font-bold text-green-600">{roadSummary.safe}</span>
                            </div>
                            <div className="bg-red-50 p-2 rounded-lg">
                              <span className="text-xs text-muted-foreground block">Affected Roads</span>
                              <span className="text-lg font-bold text-red-600">{roadSummary.blocked}</span>
                            </div>
                          </div>
                          <div className="text-xs text-muted-foreground">Total Roads Analyzed: {roadSummary.total}</div>

                          {roadConditions.filter((r: any) => r.status === "Impassable" || r.status === "Blocked").length > 0 && (
                            <div className="space-y-2">
                              <span className="text-xs font-semibold text-red-600">⚠️ Affected Roads:</span>
                              {roadConditions
                                .filter((r: any) => r.status === "Impassable" || r.status === "Blocked")
                                .slice(0, 3)
                                .map((r: any, idx: number) => (
                                  <div key={idx} className="text-xs text-muted-foreground border-l-2 border-red-500 pl-2">
                                    {r.road_name} - {r.status} ({r.confidence}% confidence)
                                  </div>
                                ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-center py-4 text-muted-foreground">
                          <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-green-500" />
                          <p className="text-sm">No road data available</p>
                          <p className="text-xs">Road conditions for this district are not available</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* ============================================================
                    ALL SHELTERS LIST
                    ============================================================ */}
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-base flex items-center gap-2">
                        <Home className="h-5 w-5 text-primary" />
                        All Shelters in {userDistrict}
                      </CardTitle>
                      <CardDescription>
                        {shelters.length} shelter{shelters.length > 1 ? "s" : ""} found.
                        {userLocation && <span className="block text-xs text-green-600">📍 Sorted by distance from your location</span>}
                      </CardDescription>
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {shelters.filter(s => s.status === "open").length} Open
                    </Badge>
                  </CardHeader>
                  <CardContent>
                    {isShelterLoading ? (
                      <div className="text-center py-8">
                        <Loader2 className="h-8 w-8 mx-auto animate-spin text-primary" />
                        <p className="text-muted-foreground mt-2">Loading shelters...</p>
                      </div>
                    ) : shelters.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <Home className="h-12 w-12 mx-auto mb-3 text-muted-foreground/40" />
                        <p className="text-lg font-semibold">No shelters found</p>
                        <p className="text-sm">No shelters available in {userDistrict}.</p>
                      </div>
                    ) : (
                      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {shelters.map((shelter) => {
                          const capacity = shelter.capacity ?? 0
                          const occupancy = shelter.current_occupancy ?? 0
                          const occupancyRate = capacity > 0
                            ? Math.round((occupancy / capacity) * 100)
                            : 0
                          const isNearest = shelter.id === nearestShelter?.id

                          return (
                            <div
                              key={shelter.id}
                              className={cn(
                                "border rounded-xl p-4 transition-all hover:shadow-md",
                                isNearest ? "border-green-500 bg-green-50 dark:bg-green-950/20" : "border-border hover:border-primary/30"
                              )}
                            >
                              {isNearest && (
                                <Badge className="mb-2 bg-green-600 text-white">⭐ Recommended</Badge>
                              )}

                              <div className="flex items-start justify-between">
                                <div className="space-y-1 flex-1">
                                  <h4 className="font-semibold text-sm">{shelter.name}</h4>
                                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                                    <MapPin className="h-3 w-3" />
                                    {shelter.address || "Address not available"}
                                  </p>
                                </div>
                                <div className="shrink-0 ml-2">
                                  {getStatusBadge(shelter.status)}
                                </div>
                              </div>

                              <div className="mt-2 grid grid-cols-3 gap-1">
                                <div className="bg-muted/50 rounded-lg p-1.5 text-center">
                                  <p className="text-[10px] text-muted-foreground">Capacity</p>
                                  <p className="font-semibold text-xs">{capacity}</p>
                                </div>
                                <div className="bg-muted/50 rounded-lg p-1.5 text-center">
                                  <p className="text-[10px] text-muted-foreground">Available</p>
                                  <p className="font-semibold text-xs text-green-600">{shelter.available ?? 0}</p>
                                </div>
                                <div className="bg-muted/50 rounded-lg p-1.5 text-center">
                                  <p className="text-[10px] text-muted-foreground">Occupancy</p>
                                  <p className="font-semibold text-xs">{occupancyRate}%</p>
                                </div>
                              </div>

                              <div className="mt-2">
                                <Progress value={occupancyRate} className="h-1" />
                              </div>

                              {(shelter.distance_km ?? 0) > 0 && (
                                <div className="mt-2 flex items-center gap-1">
                                  <Navigation className="h-3 w-3 text-primary" />
                                  <a
                                    href={getGoogleMapsLink(shelter.lat, shelter.lon, shelter.name)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs text-primary hover:underline flex items-center gap-1"
                                  >
                                    {(shelter.distance_km ?? 0).toFixed(1)} km away
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* ============================================================
                    EMERGENCY CONTACTS
                    ============================================================ */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Phone className="h-5 w-5 text-primary" />
                      Emergency Contacts
                    </CardTitle>
                    <CardDescription>Call these numbers immediately if you need help</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid gap-3 md:grid-cols-4">
                      {EMERGENCY_CONTACTS.map((contact) => (
                        <Button
                          key={contact.name}
                          variant="outline"
                          className={cn(
                            "h-auto py-4 px-3 flex flex-col items-center gap-1 text-center",
                            contact.type === "rescue" && "border-red-200 bg-red-50 hover:bg-red-100 dark:bg-red-950/20 dark:hover:bg-red-950/40 dark:border-red-800",
                            contact.type === "medical" && "border-pink-200 bg-pink-50 hover:bg-pink-100 dark:bg-pink-950/20 dark:hover:bg-pink-950/40 dark:border-pink-800",
                            contact.type === "police" && "border-blue-200 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/20 dark:hover:bg-blue-950/40 dark:border-blue-800",
                            contact.type === "helpline" && "border-yellow-200 bg-yellow-50 hover:bg-yellow-100 dark:bg-yellow-950/20 dark:hover:bg-yellow-950/40 dark:border-yellow-800"
                          )}
                          
                        >
                          <a href={`tel:${contact.number}`}>
                            <Phone className="h-5 w-5 mb-1" />
                            <span className="font-bold text-lg">{contact.number}</span>
                            <span className="text-xs font-medium">{contact.name}</span>
                            <span className="text-xs text-muted-foreground">{contact.description}</span>
                          </a>
                        </Button>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>

          {/* ============================================================
              TAB 2: RISK AREAS (Other Districts)
              ============================================================ */}
          <TabsContent value="risk-areas" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <AlertTriangle className="h-5 w-5 text-red-500" />
                  High Risk Areas
                </CardTitle>
                <CardDescription>
                  Other districts at risk that are receiving emergency resources
                </CardDescription>
              </CardHeader>
              <CardContent>
                {highRiskDistricts.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <CheckCircle2 className="h-12 w-12 mx-auto mb-3 text-green-500" />
                    <p className="text-lg font-semibold">No other high risk areas</p>
                    <p className="text-sm">All other districts are currently at low or medium risk.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {highRiskDistricts.map((risk: RiskPrediction) => (
                      <div key={risk.district} className={cn(
                        "border-2 rounded-xl p-4",
                        getRiskColor(risk.risk_level)
                      )}>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-lg">{risk.district}</h4>
                              {getRiskBadge(risk.risk_level)}
                            </div>
                            <p className="text-sm text-muted-foreground mt-1">
                              Risk Score: {risk.risk_score}% • {risk.action_required}
                            </p>
                          </div>
                          <Badge variant="outline" className="text-xs">
                            ⚠️ Needs Immediate Attention
                          </Badge>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button variant="outline" size="sm" className="gap-1">
                            <MapPin className="h-3 w-3" />
                            View Details
                          </Button>
                          <Button variant="outline" size="sm" className="gap-1">
                            <Truck className="h-3 w-3" />
                            View Allocations
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ============================================================
              TAB 3: RESOURCES
              ============================================================ */}
          <TabsContent value="resources" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Database className="h-5 w-5 text-primary" />
                    System Resources
                  </CardTitle>
                  <CardDescription>Overall resource availability</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Total Resources</span>
                      <span className="font-semibold">{totalResources.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Available</span>
                      <span className="font-semibold text-green-600">{totalAvailable.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Deployed</span>
                      <span className="font-semibold text-orange-600">{totalDeployed.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Utilization</span>
                      <span className={cn(
                        "font-semibold",
                        totalResources > 0 && (totalDeployed / totalResources) > 0.7 ? "text-red-600" : "text-green-600"
                      )}>
                        {totalResources > 0 ? Math.round((totalDeployed / totalResources) * 100) : 0}%
                      </span>
                    </div>
                    <Progress
                      value={totalResources > 0 ? (totalDeployed / totalResources) * 100 : 0}
                      className="h-2"
                    />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <HelpCircle className="h-5 w-5 text-primary" />
                    How This Helps You
                  </CardTitle>
                  <CardDescription>Understanding the emergency system</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex items-start gap-2">
                    <Shield className="h-4 w-4 text-primary mt-0.5" />
                    <p><span className="font-semibold">Real-time monitoring:</span> AI detects risks and alerts you instantly.</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <Route className="h-4 w-4 text-primary mt-0.5" />
                    <p><span className="font-semibold">Evacuation routes:</span> See the safest route to the nearest shelter.</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <Home className="h-4 w-4 text-primary mt-0.5" />
                    <p><span className="font-semibold">Find shelters:</span> See all open shelters with available capacity near you.</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <Phone className="h-4 w-4 text-primary mt-0.5" />
                    <p><span className="font-semibold">Emergency contacts:</span> One-tap access to all emergency services.</p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Emergency Tips */}
            <Card className="border-yellow-300 dark:border-yellow-800 bg-yellow-50 dark:bg-yellow-950/30">
              <CardContent className="pt-6">
                <div className="flex items-start gap-3">
                  <div className="rounded-full bg-yellow-100 p-2 dark:bg-yellow-900/30">
                    <AlertCircle className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-yellow-700 dark:text-yellow-400">⚠️ Emergency Safety Tips</h4>
                    <ul className="text-sm text-yellow-700 dark:text-yellow-400/80 list-disc list-inside space-y-1 mt-1">
                      <li>Stay calm and follow evacuation orders immediately</li>
                      <li>If trapped, call emergency services and provide your exact location</li>
                      <li>Do not walk or drive through floodwater - it can be dangerous</li>
                      <li>Keep emergency supplies (water, food, medicine) easily accessible</li>
                      <li>Help your neighbors, especially the elderly and disabled</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* ============================================================
            STATUS FOOTER
            ============================================================ */}
        <div className="bg-background border rounded-xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-1">
                <Database className="h-3 w-3 text-green-500" />
                PostgreSQL: Active
              </span>
              <span className="flex items-center gap-1">
                <HardDrive className="h-3 w-3 text-purple-500" />
                ChromaDB: Active
              </span>
              <span className="flex items-center gap-1">
                <Globe className="h-3 w-3 text-blue-500" />
                Real-time updates: 15s
              </span>
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3 text-red-500" />
                Location: {userDistrict || "Not detected"}
              </span>
              <span className="flex items-center gap-1">
                <Route className="h-3 w-3 text-primary" />
                Route: {nearestShelter ? "Available" : "N/A"}
              </span>
            </div>
            <span className="flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3 text-green-500" />
              System Active • {new Date().toLocaleString()}
            </span>
          </div>
        </div>

      </div>
    </div>
  )
}

// ============================================================
// CONSTANTS
// ============================================================

const EMERGENCY_CONTACTS = [
  { name: "National Rescue", number: "119", type: "rescue", description: "Emergency rescue services" },
  { name: "Ambulance Service", number: "110", type: "medical", description: "Medical emergency assistance" },
  { name: "Police Emergency", number: "118", type: "police", description: "Police emergency response" },
  { name: "Disaster Helpline", number: "1990", type: "helpline", description: "Disaster management hotline" },
]

const DISTRICT_COORDINATES: Record<string, { lat: number; lon: number }> = {
  "Colombo": { lat: 6.9271, lon: 79.8612 },
  "Gampaha": { lat: 7.0889, lon: 79.9967 },
  "Kalutara": { lat: 6.5833, lon: 79.9667 },
  "Galle": { lat: 6.0535, lon: 80.2210 },
  "Matara": { lat: 5.9484, lon: 80.5410 },
  "Hambantota": { lat: 6.1241, lon: 81.1185 },
  "Kandy": { lat: 7.2906, lon: 80.6337 },
  "Matale": { lat: 7.4667, lon: 80.6167 },
  "Nuwara Eliya": { lat: 6.9667, lon: 80.7667 },
  "Kurunegala": { lat: 7.4833, lon: 80.3667 },
  "Puttalam": { lat: 8.0333, lon: 79.8333 },
  "Anuradhapura": { lat: 8.3114, lon: 80.4037 },
  "Polonnaruwa": { lat: 7.9333, lon: 81.0000 },
  "Badulla": { lat: 6.9833, lon: 81.0500 },
  "Monaragala": { lat: 6.8667, lon: 81.3500 },
  "Ratnapura": { lat: 6.6833, lon: 80.4000 },
  "Kegalle": { lat: 7.2500, lon: 80.3333 }
}

export default UserResourcesPage