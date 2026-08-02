// src/components/dashboard/DashboardMap.tsx

import { useEffect } from "react"
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet"
import { SRI_LANKA_CENTER, SRI_LANKA_DISTRICTS, getRiskColor } from "@/lib/districts"
import type { DistrictRisk } from "@/types/risk"
import { Badge } from "@/components/ui/badge"

interface DashboardMapProps {
  predictions?: DistrictRisk[]
  height?: string
  onDistrictClick?: (district: string) => void
}

function MapResizer() {
  const map = useMap()
  useEffect(() => {
    const timer = setTimeout(() => map.invalidateSize(), 200)
    return () => clearTimeout(timer)
  }, [map])
  return null
}

function getDistrictRisk(
  district: string,
  predictions: DistrictRisk[]
): { level: string; score: number } {
  const found = predictions?.find(
    (p) => p.district?.toLowerCase() === district.toLowerCase()
  )
  return {
    level: found?.prediction?.risk_level ?? found?.risk_level ?? "Low",
    score: found?.prediction?.risk_score ?? found?.risk_score ?? 0,
  }
}

export function DashboardMap({
  predictions = [],
  height = "400px",
  onDistrictClick,
}: DashboardMapProps) {
  return (
    <div className="overflow-hidden rounded-xl ring-1 ring-border" style={{ height }}>
      <MapContainer
        center={SRI_LANKA_CENTER}
        zoom={7}
        scrollWheelZoom
        style={{ height: "100%", width: "100%" }}
      >
        <MapResizer />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {SRI_LANKA_DISTRICTS.map((district) => {
          const risk = getDistrictRisk(district.name, predictions)
          const radius = 8 + (risk.score / 100) * 12
          
          return (
            <CircleMarker
              key={district.name}
              center={[district.lat, district.lng]}
              radius={radius}
              pathOptions={{
                color: getRiskColor(risk.level),
                fillColor: getRiskColor(risk.level),
                fillOpacity: 0.7,
                weight: 2,
              }}
              eventHandlers={{
                click: () => onDistrictClick?.(district.name),
              }}
            >
              <Popup>
                <div className="space-y-1 p-1">
                  <p className="font-semibold">{district.name}</p>
                  <p className="text-sm text-muted-foreground">{district.province || "Sri Lanka"}</p>
                  <Badge
                    variant={
                      risk.level === "Critical" ? "destructive" :
                      risk.level === "High" ? "default" :
                      risk.level === "Medium" ? "secondary" :
                      "outline"
                    }
                  >
                    {risk.level} — {Math.round(risk.score)}%
                  </Badge>
                </div>
              </Popup>
            </CircleMarker>
          )
        })}
      </MapContainer>
    </div>
  )
}