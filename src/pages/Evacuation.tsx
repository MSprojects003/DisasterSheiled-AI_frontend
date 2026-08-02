import { useState, useEffect, type ComponentType, type HTMLAttributes } from "react"
import { useQuery } from "@tanstack/react-query"
import { evacuationApi } from "@/api/evacuation"
import { infrastructureApi } from "@/api/infrastructure"
import { SRI_LANKA_DISTRICTS } from "@/lib/districts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent as TabsContentBase, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { MapContainer, TileLayer, CircleMarker, Polyline, Popup, useMap } from "react-leaflet"
import { Route, Building, ShieldAlert, CheckCircle, RefreshCw, MapPin, AlertCircle } from "lucide-react"

const TabsContent = TabsContentBase as ComponentType<HTMLAttributes<HTMLDivElement> & { value: string }>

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
export function EvacuationPage() {
  const [selectedDistrict, setSelectedDistrict] = useState<string>("Colombo")

  // Evacuation Plan Query
  const { data: planData, isLoading: isPlanLoading, refetch: refetchPlan, error: planError } = useQuery({
    queryKey: ["evac-plan", selectedDistrict],
    queryFn: () => evacuationApi.plan(selectedDistrict),
    retry: 1,
  })

  // Road Status Query
  useQuery({
    queryKey: ["road-status", selectedDistrict],
    queryFn: () => infrastructureApi.getRoadStatus(selectedDistrict),
    retry: 1,
  })

  // Infrastructure Analysis Query
  const { data: infraData } = useQuery({
    queryKey: ["infra-analysis", selectedDistrict],
    queryFn: () => infrastructureApi.analyze(selectedDistrict),
    retry: 1,
  })

  const handleRefreshAll = () => {
    void refetchPlan()
  }

  // ============================================================
  // MAP DATA TO API RESPONSE STRUCTURE (FIXED)
  // ============================================================
  const plan = planData?.nearest_shelter ? planData : null
  const shelters = planData?.shelters_in_district || []
  const route = planData?.route?.waypoints || []
  const roadConditions = planData?.road_conditions || []

  // ============================================================
  // CHECK IF DATA IS AVAILABLE
  // ============================================================
  const hasPlanData = plan && plan.nearest_shelter
  const hasRoadData = roadConditions && roadConditions.length > 0
  const hasShelters = shelters && shelters.length > 0

  // Map settings
  const districtCoords = SRI_LANKA_DISTRICTS.find(d => d.name === selectedDistrict) ?? { lat: 6.9271, lng: 79.8612 }
  const mapCenter: [number, number] = [districtCoords.lat, districtCoords.lng]

  // ============================================================
  // BUILD WAYPOINTS FOR ROUTE
  // ============================================================
  const getWaypoints = () => {
    if (route && route.length > 1) {
      return route
    }
    if (plan?.nearest_shelter) {
      return [
        [districtCoords.lat, districtCoords.lng],
        [plan.nearest_shelter.lat, plan.nearest_shelter.lon]
      ]
    }
    return []
  }

  const waypoints = getWaypoints()

  // ============================================================
  // GET ROAD STATUS SUMMARY
  // ============================================================
  const getRoadSummary = () => {
    if (!roadConditions || roadConditions.length === 0) return { safe: 0, blocked: 0, total: 0 }
    
    const total = roadConditions.length
    const blocked = roadConditions.filter((r: any) => r.status === 'Impassable' || r.status === 'Blocked').length
    const safe = total - blocked
    
    return { safe, blocked, total }
  }

  const roadSummary = getRoadSummary()

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Evacuation Planner & Infrastructure Integrity</h2>
          <p className="text-muted-foreground">
            Compute emergency evacuation routes, detect road blockages, and audit infrastructure safety.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={selectedDistrict} onValueChange={(value) => setSelectedDistrict(value ?? "")}>
            <SelectTrigger className="w-56">
              <SelectValue placeholder="Select District" />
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
            onClick={handleRefreshAll}
            disabled={isPlanLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isPlanLoading ? "animate-spin" : ""}`} />
            Re-calculate Routes
          </Button>
        </div>
      </div>

      {/* ============================================================
          DATA AVAILABILITY STATUS
          ============================================================ */}
      {!isPlanLoading && !hasPlanData && !hasShelters && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>No Evacuation Data Available</AlertTitle>
          <AlertDescription>
            {planError ? `Error: ${(planError as Error).message}` : `No evacuation plan data found for ${selectedDistrict}. Please try another district or check your data sources.`}
          </AlertDescription>
        </Alert>
      )}

      {hasPlanData && (
        <Alert className="border-green-500 bg-green-50 dark:bg-green-950/20">
          <CheckCircle className="h-4 w-4 text-green-500" />
          <AlertTitle className="text-green-700 dark:text-green-400">Evacuation Data Available</AlertTitle>
          <AlertDescription className="text-green-600 dark:text-green-300">
            Found {shelters.length} shelter(s) in {selectedDistrict}. Nearest shelter: {plan?.nearest_shelter?.name} ({plan?.nearest_shelter?.distance_km}km away)
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* ============================================================
            MAP CONTAINER
            ============================================================ */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Route className="h-5 w-5 text-primary" />
              Evacuation Route Map — {selectedDistrict}
            </CardTitle>
            <CardDescription>
              {hasPlanData ? (
                `Blue line indicates recommended route to shelter. ${roadSummary.total > 0 ? `${roadSummary.blocked} road blockages detected.` : ''}`
              ) : (
                <span className="text-red-500">⚠️ No evacuation route data available for this district</span>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[450px]">
            <MapContainer
              center={mapCenter}
              zoom={13}
              scrollWheelZoom
              style={{ height: "100%", width: "100%" }}
              key={`${selectedDistrict}-${districtCoords.lat}-${districtCoords.lng}`}
            >
              <MapResizer />
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              {/* District Center Marker */}
              <CircleMarker
                center={[districtCoords.lat, districtCoords.lng]}
                radius={8}
                pathOptions={{ color: "#3b82f6", fillColor: "#3b82f6", fillOpacity: 0.9 }}
              >
                <Popup>
                  <div className="font-semibold text-xs">{selectedDistrict} Command Center</div>
                </Popup>
              </CircleMarker>

              {/* Recommended Shelter Marker */}
              {hasPlanData && plan.nearest_shelter && (
                <CircleMarker
                  center={[plan.nearest_shelter.lat, plan.nearest_shelter.lon]}
                  radius={10}
                  pathOptions={{ color: "#22c55e", fillColor: "#22c55e", fillOpacity: 0.9 }}
                >
                  <Popup>
                    <div className="font-semibold text-xs">
                      [SAFEHOUSE] {plan.nearest_shelter.name}
                    </div>
                  </Popup>
                </CircleMarker>
              )}

              {/* All Shelters in District */}
              {hasShelters && shelters.map((shelter: any, idx: number) => (
                <CircleMarker
                  key={idx}
                  center={[shelter.lat, shelter.lon]}
                  radius={6}
                  pathOptions={{ color: "#f59e0b", fillColor: "#f59e0b", fillOpacity: 0.7 }}
                >
                  <Popup>
                    <div className="text-xs font-semibold">{shelter.name}</div>
                    <div className="text-xs">Capacity: {shelter.capacity}</div>
                    <div className="text-xs">Available: {shelter.available}</div>
                  </Popup>
                </CircleMarker>
              ))}

              {/* Route Polyline */}
              {waypoints.length > 1 && (
                <Polyline
                  positions={waypoints as Array<[number, number]>}
                  pathOptions={{ color: "#3b82f6", weight: 5, opacity: 0.75, dashArray: "5, 10" }}
                />
              )}
            </MapContainer>
          </CardContent>
        </Card>

        {/* ============================================================
            SIDE PANEL
            ============================================================ */}
        <div>
          <Tabs defaultValue="route" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="route" className="text-xs">Routes</TabsTrigger>
              <TabsTrigger value="roads" className="text-xs">Roads</TabsTrigger>
              <TabsTrigger value="infra" className="text-xs">Integrity</TabsTrigger>
            </TabsList>

            {/* ============================================================
                ROUTE TAB
                ============================================================ */}
            <TabsContent value="route" className="space-y-4 mt-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                    <CheckCircle className="h-4 w-4 text-green-600" /> Recommended Plan
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {hasPlanData && plan.nearest_shelter ? (
                    <>
                      <div className="bg-green-500/5 border border-green-500/10 rounded-lg p-3 space-y-1.5">
                        <span className="text-xs font-semibold text-green-600 tracking-wider block">RECOMMENDED SHELTER</span>
                        <p className="font-semibold text-sm leading-snug">{plan.nearest_shelter.name}</p>
                        <p className="text-xs text-muted-foreground">Type: {plan.nearest_shelter.type || "N/A"}</p>
                        <p className="text-xs text-muted-foreground">Distance: {plan.nearest_shelter.distance_km || "N/A"} km</p>
                        <p className="text-xs text-muted-foreground">Capacity: {plan.nearest_shelter.capacity || "N/A"} people</p>
                        <p className="text-xs text-muted-foreground">Available: {plan.nearest_shelter.available_capacity || "N/A"} spots</p>
                      </div>

                      {shelters.length > 1 && (
                        <div className="space-y-1">
                          <span className="text-xs font-medium text-muted-foreground">Other Shelters in District:</span>
                          {shelters.filter((s: any) => s.name !== plan.nearest_shelter?.name).map((s: any, idx: number) => (
                            <div key={idx} className="text-xs text-muted-foreground">
                              • {s.name} (Capacity: {s.capacity})
                            </div>
                          ))}
                        </div>
                      )}

                      {planData?.risk_level && (
                        <div className="flex justify-between items-center border-t pt-2">
                          <span className="text-xs font-medium">Risk Level</span>
                          <Badge variant={planData.risk_level === 'High' ? 'destructive' : 'default'}>
                            {planData.risk_level}
                          </Badge>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <AlertCircle className="h-8 w-8 mx-auto mb-2 text-red-500" />
                      <p className="text-sm">No evacuation plan data available</p>
                      <p className="text-xs">Please try another district or check data sources</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* ============================================================
                ROADS TAB
                ============================================================ */}
            <TabsContent value="roads" className="space-y-4 mt-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                    <ShieldAlert className="h-4 w-4 text-red-500" /> Road Conditions
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {hasRoadData ? (
                    <>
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

                      {roadConditions.filter((r: any) => r.status === 'Impassable' || r.status === 'Blocked').length > 0 && (
                        <div className="space-y-2">
                          <span className="text-xs font-semibold text-red-600">⚠️ Affected Roads:</span>
                          {roadConditions.filter((r: any) => r.status === 'Impassable' || r.status === 'Blocked').slice(0, 5).map((r: any, idx: number) => (
                            <div key={idx} className="text-xs text-muted-foreground border-l-2 border-red-500 pl-2">
                              {r.road_name} - {r.status} ({r.confidence}% confidence)
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <CheckCircle className="h-8 w-8 mx-auto mb-2 text-green-500" />
                      <p className="text-sm">No road data available</p>
                      <p className="text-xs">Road conditions for this district are not available</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* ============================================================
                INTEGRITY TAB
                ============================================================ */}
            <TabsContent value="infra" className="space-y-4 mt-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                    <Building className="h-4 w-4 text-primary" /> Structural Safety Audit
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {infraData?.vulnerability_score !== undefined ? (
                    <>
                      <div className="flex justify-between items-center border-b pb-2">
                        <span className="text-xs font-semibold">Integrity Vulnerability Score</span>
                        <Badge variant={infraData.vulnerability_score > 60 ? "destructive" : "warning"} className="font-mono text-sm py-0.5">
                          {infraData.vulnerability_score}% Vulnerability
                        </Badge>
                      </div>

                      {infraData.summary && (
                        <p className="text-xs text-muted-foreground italic leading-relaxed">
                          {infraData.summary}
                        </p>
                      )}

                      {infraData.critical_facilities && infraData.critical_facilities.length > 0 && (
                        <div className="space-y-2">
                          <span className="text-xs font-semibold block text-muted-foreground">Critical Utilities Assessment:</span>
                          {infraData.critical_facilities.map((fac: any, idx: number) => {
                            const rating = parseInt(fac.safety_rating)
                            return (
                              <div key={idx} className="bg-muted/40 border p-2.5 rounded-lg space-y-1.5">
                                <div className="flex justify-between text-xs font-medium">
                                  <span>{fac.name}</span>
                                  <span style={{ color: rating > 80 ? "#16a34a" : rating > 50 ? "#eab308" : "#dc2626" }}>
                                    {fac.safety_rating} Safe
                                  </span>
                                </div>
                                <div className="h-1.5 w-full bg-border rounded-full overflow-hidden">
                                  <div
                                    className="h-full rounded-full"
                                    style={{
                                      width: fac.safety_rating,
                                      backgroundColor: rating > 80 ? "#16a34a" : rating > 50 ? "#eab308" : "#dc2626"
                                    }}
                                  />
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <Building className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                      <p className="text-sm">No infrastructure data available</p>
                      <p className="text-xs">Please try another district or check data sources</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  )
}

export default EvacuationPage