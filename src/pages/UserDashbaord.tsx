// src/pages/user/UserDashboard.tsx

import { useState, useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import { riskApi } from "@/api/risk"
import { evacuationApi } from "@/api/evacuation"
import { resourceApi } from "@/api/resource"
import { useAlertStore } from "@/store/alertStore"
import { useSocket } from "@/hooks/useSocket"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { SRI_LANKA_DISTRICTS } from "@/lib/districts"
import { 
  MapPin, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  Phone,
  Shield,
  Home,
  Users,
  Navigation,
  RefreshCw,
  Bell,
  BellOff,
  LocateFixed,
  AlertCircle,
  Heart,
  Utensils,
  Droplets,
  Truck,
  Crosshair,
  ExternalLink
} from "lucide-react"
import { cn } from "@/lib/utils"
import { AlertStatus } from "@/components/custom/AlertStatus"
import type { SheltersResponse } from "@/types/shelter"
import type { PredictAllResponse } from "@/types/risk"

// ============================================================
// TYPES
// ============================================================

interface UserLocation {
  lat: number
  lon: number
  district: string
  accuracy: number
}

interface RiskPrediction {
  district: string
  risk_score: number
  risk_level: string
  action_required: string
}

interface Shelter {
  id: string
  name: string
  district: string
  address: string
  lat: number
  lon: number
  capacity: number
  available: number
  distance_km: number
  contact: string
}

// ============================================================
// MAIN COMPONENT
// ============================================================

export function UserDashboard() {
  useSocket()
  const alerts = useAlertStore((s) => s.alerts || [])
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null)
  const [userDistrict, setUserDistrict] = useState<string | null>(null)
  const [isDetectingLocation, setIsDetectingLocation] = useState(false)
  const [notificationsEnabled, setNotificationsEnabled] = useState(true)
  const [shelters, setShelters] = useState<Shelter[]>([])
  const [refreshing, setRefreshing] = useState(false)

  // ============================================================
  // QUERIES
  // ============================================================

  const { data: riskData, isLoading: riskLoading, refetch: refetchRisk } = useQuery<PredictAllResponse>({
    queryKey: ["user-risk-all"],
    queryFn: () => riskApi.predictAll(),
    refetchInterval: 30000,
    retry: 1,
  })

  const { data: shelterData, isLoading: shelterLoading, refetch: refetchShelters } = useQuery<SheltersResponse>({
    queryKey: ["user-shelters", userDistrict],
    queryFn: () => {
      if (!userDistrict) {
        return Promise.resolve({ district: "Colombo", total_shelters: 0, shelters: [] } as SheltersResponse)
      }
      return evacuationApi.getShelters(userDistrict)
    },
    enabled: !!userDistrict,
    retry: 1,
  })

  const { data: resourceData, isLoading: resourceLoading } = useQuery({
    queryKey: ["user-resource-status"],
    queryFn: () => resourceApi.getStatus(),
    refetchInterval: 30000,
    retry: 1,
  })

  // ============================================================
  // EFFECTS
  // ============================================================

  // Auto-detect location on load
  useEffect(() => {
    detectLocation()
  }, [])

  // Process shelters
  useEffect(() => {
    if (shelterData?.shelters && userLocation) {
      const processed = shelterData.shelters.map((s: any) => {
        const distance = calculateDistance(
          userLocation.lat, 
          userLocation.lon, 
          s.lat || 0, 
          s.lon || 0
        )
        return {
          ...s,
          id: s.id || s.shelter_id || `shelter-${Date.now()}`,
          distance_km: Math.round(distance * 100) / 100,
          available: s.available || 0,
          capacity: s.capacity || 0,
          contact: s.contact || s.phone || "",
        }
      })
      setShelters(processed.sort((a, b) => (a.distance_km || 0) - (b.distance_km || 0)))
    }
  }, [shelterData, userLocation])

  // ============================================================
  // LOCATION DETECTION
  // ============================================================

  const detectLocation = () => {
    setIsDetectingLocation(true)

    if (!navigator.geolocation) {
      setIsDetectingLocation(false)
      setUserDistrict("Colombo")
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords
        const district = findNearestDistrict(latitude, longitude)

        setUserLocation({
          lat: latitude,
          lon: longitude,
          district,
          accuracy
        })
        setUserDistrict(district)
        setIsDetectingLocation(false)
      },
      () => {
        setIsDetectingLocation(false)
        setUserDistrict("Colombo")
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const findNearestDistrict = (lat: number, lon: number): string => {
    let nearest = "Colombo"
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

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371
    const dLat = (lat2 - lat1) * Math.PI / 180
    const dLon = (lon2 - lon1) * Math.PI / 180
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon/2) * Math.sin(dLon/2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
    return R * c
  }

  // ============================================================
  // HELPERS
  // ============================================================

  const getRiskLevel = (): RiskPrediction | null => {
    if (!userDistrict || !riskData?.predictions) return null
    const found = riskData.predictions.find((r) => r.district === userDistrict)

    if (!found?.prediction) return null

    return {
      district: userDistrict,
      risk_score: found.prediction.risk_score ?? 0,
      risk_level: found.prediction.risk_level ?? "Low",
      action_required: found.prediction.action_required ?? "Monitor situation",
    }
  }

  const getRiskBadge = (level: string) => {
    switch (level?.toLowerCase()) {
      case "critical": return <Badge variant="destructive" className="animate-pulse">🚨 CRITICAL</Badge>
      case "high": return <Badge className="bg-orange-500 text-white">⚠️ HIGH</Badge>
      case "medium": return <Badge className="bg-yellow-500 text-white">📋 MEDIUM</Badge>
      default: return <Badge className="bg-green-500 text-white">✅ LOW</Badge>
    }
  }

  const getGoogleMapsLink = (lat: number, lon: number) => {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=driving`
  }

  // ============================================================
  // HANDLERS
  // ============================================================

  const handleRefresh = async () => {
    setRefreshing(true)
    await Promise.all([refetchRisk(), refetchShelters()])
    setRefreshing(false)
  }

  const userRisk = getRiskLevel()
  const resources = resourceData?.resources || []
  const totalAvailable = resources.reduce((sum: number, r: any) => sum + (r.available || 0), 0)
  const totalDeployed = resources.reduce((sum: number, r: any) => sum + (r.deployed || 0), 0)

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white dark:from-slate-950 dark:to-slate-900">
      <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-6">

        {/* ============================================================
            HEADER
            ============================================================ */}
        <div className="flex flex-wrap items-center justify-between gap-4">
            
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Shield className="h-8 w-8 text-red-500" />
              My Emergency Dashboard
            </h1>
            <p className="text-sm text-muted-foreground">
              Real-time safety information for your area
            </p>
          </div>
          <div className="flex items-center gap-2">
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
              onClick={handleRefresh}
              disabled={refreshing || riskLoading || shelterLoading}
              className="flex items-center gap-1"
            >
              <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          </div>
        </div>

        {/* ============================================================
            LOCATION STATUS
            ============================================================ */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-blue-50 dark:bg-blue-950/30 rounded-xl border border-blue-200 dark:border-blue-800">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-blue-100 p-2 dark:bg-blue-900/30">
              {isDetectingLocation ? (
                <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
              ) : userLocation ? (
                <MapPin className="h-5 w-5 text-green-600" />
              ) : (
                <Crosshair className="h-5 w-5 text-yellow-500" />
              )}
            </div>
            <div>
              <p className="text-sm font-medium">
                {userLocation ? (
                  <>
                    📍 <span className="font-bold text-primary">{userDistrict}</span>
                    {userLocation.accuracy && (
                      <span className="text-xs text-muted-foreground ml-2">
                        (~{Math.round(userLocation.accuracy)}m accuracy)
                      </span>
                    )}
                  </>
                ) : (
                  "Detecting your location..."
                )}
              </p>
              {userLocation && userRisk && (
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs text-muted-foreground">Risk Status:</span>
                  {getRiskBadge(userRisk.risk_level)}
                </div>
              )}
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={detectLocation}
            disabled={isDetectingLocation}
            className="flex items-center gap-1"
          >
            <LocateFixed className={cn("h-4 w-4", isDetectingLocation && "animate-pulse")} />
            {isDetectingLocation ? "Detecting..." : "Update Location"}
          </Button>
        </div>

        {/* ============================================================
            CRITICAL ALERT
            ============================================================ */}
        {userRisk?.risk_level === "Critical" && (
          <div className="bg-red-100 dark:bg-red-950/50 border-2 border-red-500 rounded-xl p-4 animate-pulse">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-6 w-6 text-red-600 mt-1 flex-shrink-0" />
              <div>
                <h3 className="font-bold text-red-700 dark:text-red-400">🚨 CRITICAL ALERT</h3>
                <p className="text-red-700 dark:text-red-400/80 text-sm">
                  {userRisk.action_required || "Immediate evacuation may be required!"}
                </p>
                <div className="flex flex-wrap gap-3 mt-3">
                  <Button variant="destructive" size="sm" className="gap-2" asChild>
                    <a href="tel:119">
                      <Phone className="h-4 w-4" /> Call Emergency 119
                    </a>
                  </Button>
                  <Button variant="destructive" size="sm" className="gap-2" asChild>
                    <a href="#shelters">
                      <Home className="h-4 w-4" /> Find Shelter
                    </a>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            HIGH RISK WARNING
            ============================================================ */}
        {userRisk?.risk_level === "High" && (
          <div className="bg-orange-100 dark:bg-orange-950/50 border-2 border-orange-500 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-6 w-6 text-orange-600 mt-1 flex-shrink-0" />
              <div>
                <h3 className="font-bold text-orange-700 dark:text-orange-400">⚠️ High Risk Alert</h3>
                <p className="text-orange-700 dark:text-orange-400/80 text-sm">
                  {userRisk.action_required || "Prepare for possible evacuation. Stay alert."}
                </p>
                <div className="flex flex-wrap gap-3 mt-3">
                  <Button variant="default" size="sm" className="gap-2 bg-orange-600 hover:bg-orange-700" asChild>
                    <a href="#shelters">
                      <Home className="h-4 w-4" /> Find Shelter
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
        <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
          <Card>
            <CardContent className="pt-6 text-center">
              <div className="rounded-full bg-blue-100 p-2 w-10 h-10 mx-auto flex items-center justify-center dark:bg-blue-900/30">
                <MapPin className="h-5 w-5 text-blue-600" />
              </div>
              <p className="text-2xl font-bold mt-2">{userDistrict || "—"}</p>
              <p className="text-xs text-muted-foreground">Your District</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6 text-center">
              <div className={cn(
                "rounded-full p-2 w-10 h-10 mx-auto flex items-center justify-center",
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
              <p className="text-2xl font-bold mt-2">{userRisk?.risk_level || "Unknown"}</p>
              <p className="text-xs text-muted-foreground">Risk Level</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6 text-center">
              <div className="rounded-full bg-green-100 p-2 w-10 h-10 mx-auto flex items-center justify-center dark:bg-green-900/30">
                <Home className="h-5 w-5 text-green-600" />
              </div>
              <p className="text-2xl font-bold mt-2">{shelters.length}</p>
              <p className="text-xs text-muted-foreground">Nearby Shelters</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6 text-center">
              <div className="rounded-full bg-primary/10 p-2 w-10 h-10 mx-auto flex items-center justify-center">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <p className="text-2xl font-bold mt-2">
                {shelters.reduce((sum, s) => sum + (s.available || 0), 0)}
              </p>
              <p className="text-xs text-muted-foreground">Available Spots</p>
            </CardContent>
          </Card>
        </div>

        {/* ============================================================
            NEARBY SHELTERS
            ============================================================ */}
        <div id="shelters">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Home className="h-5 w-5 text-primary" />
                Nearby Shelters
              </CardTitle>
              <CardDescription>
                {shelterLoading ? "Loading shelters..." : 
                 shelters.length > 0 ? `${shelters.length} shelters found near you` : 
                 "No shelters found in your area"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {shelterLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-32 rounded-xl" />
                  ))}
                </div>
              ) : shelters.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Home className="h-12 w-12 mx-auto mb-3 text-muted-foreground/40" />
                  <p>No shelters found nearby</p>
                  <p className="text-sm">Try updating your location or check emergency contacts.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {shelters.slice(0, 5).map((shelter) => {
                    const occupancy = shelter.capacity > 0 
                      ? Math.round(((shelter.capacity - shelter.available) / shelter.capacity) * 100) 
                      : 0
                    const isOpen = shelter.available > 0

                    return (
                      <div key={shelter.id} className="border rounded-xl p-4 hover:shadow-md transition-all">
                        <div className="flex items-start justify-between">
                          <div className="space-y-1">
                            <h4 className="font-semibold flex items-center gap-2">
                              {shelter.name}
                              {isOpen ? (
                                <Badge className="bg-green-600 text-white">🟢 Open</Badge>
                              ) : (
                                <Badge variant="destructive">🔴 Full</Badge>
                              )}
                            </h4>
                            <p className="text-sm text-muted-foreground flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {shelter.address || "Address not available"}
                            </p>
                          </div>
                          {shelter.distance_km > 0 && (
                            <div className="flex items-center gap-1 text-sm text-primary font-medium">
                              <Navigation className="h-4 w-4" />
                              <a
                                href={getGoogleMapsLink(shelter.lat, shelter.lon)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:underline flex items-center gap-1"
                              >
                                {shelter.distance_km.toFixed(1)} km
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                          )}
                        </div>

                        <div className="mt-3 grid grid-cols-3 gap-2">
                          <div className="bg-muted/50 rounded-lg p-2 text-center">
                            <p className="text-xs text-muted-foreground">Capacity</p>
                            <p className="font-semibold">{shelter.capacity}</p>
                          </div>
                          <div className="bg-muted/50 rounded-lg p-2 text-center">
                            <p className="text-xs text-muted-foreground">Available</p>
                            <p className="font-semibold text-green-600">{shelter.available}</p>
                          </div>
                          <div className="bg-muted/50 rounded-lg p-2 text-center">
                            <p className="text-xs text-muted-foreground">Occupancy</p>
                            <p className="font-semibold">{occupancy}%</p>
                          </div>
                        </div>

                        <div className="mt-2">
                          <Progress value={occupancy} className="h-1.5" />
                        </div>

                        {shelter.contact && (
                          <div className="mt-3">
                            <Button variant="outline" size="sm" className="gap-1" asChild>
                              <a href={`tel:${shelter.contact}`}>
                                <Phone className="h-3 w-3" /> Call: {shelter.contact}
                              </a>
                            </Button>
                          </div>
                        )}
                      </div>
                    )
                  })}
                  {shelters.length > 5 && (
                    <p className="text-center text-sm text-muted-foreground">
                      +{shelters.length - 5} more shelters nearby
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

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
            <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
              <Button variant="outline" className="h-auto py-4 flex flex-col items-center gap-1 border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-800" asChild>
                <a href="tel:119">
                  <Phone className="h-5 w-5" />
                  <span className="font-bold text-lg">119</span>
                  <span className="text-xs">Rescue</span>
                </a>
              </Button>
              <Button variant="outline" className="h-auto py-4 flex flex-col items-center gap-1 border-pink-200 bg-pink-50 dark:bg-pink-950/20 dark:border-pink-800" asChild>
                <a href="tel:110">
                  <Phone className="h-5 w-5" />
                  <span className="font-bold text-lg">110</span>
                  <span className="text-xs">Ambulance</span>
                </a>
              </Button>
              <Button variant="outline" className="h-auto py-4 flex flex-col items-center gap-1 border-blue-200 bg-blue-50 dark:bg-blue-950/20 dark:border-blue-800" asChild>
                <a href="tel:118">
                  <Phone className="h-5 w-5" />
                  <span className="font-bold text-lg">118</span>
                  <span className="text-xs">Police</span>
                </a>
              </Button>
              <Button variant="outline" className="h-auto py-4 flex flex-col items-center gap-1 border-yellow-200 bg-yellow-50 dark:bg-yellow-950/20 dark:border-yellow-800" asChild>
                <a href="tel:1990">
                  <Phone className="h-5 w-5" />
                  <span className="font-bold text-lg">1990</span>
                  <span className="text-xs">Helpline</span>
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* ============================================================
            SAFETY TIPS
            ============================================================ */}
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

        {/* ============================================================
            STATUS FOOTER
            ============================================================ */}
        <div className="text-xs text-muted-foreground text-center border-t pt-4">
          <p>System Active • Updates every 30 seconds • {new Date().toLocaleString()}</p>
          <p className="mt-1">Data from PostgreSQL &amp; ChromaDB • Powered by Disaster-ShieldAI</p>
        </div>

      </div>
    </div>
  )
}

// ============================================================
// CONSTANTS
// ============================================================

const DISTRICT_COORDINATES: Record<string, { lat: number; lon: number }> = {
  'Colombo': { lat: 6.9271, lon: 79.8612 },
  'Gampaha': { lat: 7.0889, lon: 79.9967 },
  'Kalutara': { lat: 6.5833, lon: 79.9667 },
  'Galle': { lat: 6.0535, lon: 80.2210 },
  'Matara': { lat: 5.9484, lon: 80.5410 },
  'Hambantota': { lat: 6.1241, lon: 81.1185 },
  'Kandy': { lat: 7.2906, lon: 80.6337 },
  'Matale': { lat: 7.4667, lon: 80.6167 },
  'Nuwara Eliya': { lat: 6.9667, lon: 80.7667 },
  'Kurunegala': { lat: 7.4833, lon: 80.3667 },
  'Puttalam': { lat: 8.0333, lon: 79.8333 },
  'Anuradhapura': { lat: 8.3114, lon: 80.4037 },
  'Polonnaruwa': { lat: 7.9333, lon: 81.0000 },
  'Badulla': { lat: 6.9833, lon: 81.0500 },
  'Monaragala': { lat: 6.8667, lon: 81.3500 },
  'Ratnapura': { lat: 6.6833, lon: 80.4000 },
  'Kegalle': { lat: 7.2500, lon: 80.3333 }
}

// ============================================================
// LOADER COMPONENT
// ============================================================

function Loader2(props: any) {
  return <div className="animate-spin rounded-full border-2 border-current border-t-transparent h-5 w-5" {...props} />
}

export default UserDashboard