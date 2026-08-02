// src/components/dashboard/StatsCards.tsx

import {
  AlertTriangle,
  Bell,
  Home,
  FileText,
  TrendingUp,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import type { DistrictRisk } from "@/types/risk"

interface StatsCardsProps {
  predictions?: DistrictRisk[]
  alertCount?: number
  shelterCount?: number
  reportCount?: number
  isLoading?: boolean
}

// ============================================================
// STRICT SAFE VALUE HELPER
// ============================================================
function safeValue(value: any): string {
  // Handle null/undefined
  if (value === null || value === undefined) return "0"
  
  // Handle objects - THIS IS THE KEY FIX
  if (typeof value === "object") {
    // If it's a number object, convert it
    if (value.valueOf && typeof value.valueOf() === "number") {
      return String(value.valueOf())
    }
    // Otherwise return "0" to prevent the error
    return "0"
  }
  
  // Convert to string
  return String(value)
}

// ============================================================
// SAFE NUMBER EXTRACTOR
// ============================================================
function safeNumber(value: any): number {
  if (value === null || value === undefined) return 0
  if (typeof value === "object") {
    if (value.valueOf && typeof value.valueOf() === "number") {
      return value.valueOf()
    }
    return 0
  }
  const num = Number(value)
  return isNaN(num) ? 0 : num
}

export function StatsCards({
  predictions = [],
  alertCount = 0,
  shelterCount = 0,
  reportCount = 0,
  isLoading,
}: StatsCardsProps) {
  // Safely calculate values
  const avgRisk = (() => {
    if (!predictions || predictions.length === 0) return 0
    const sum = predictions.reduce((total, p) => {
      const score = p.prediction?.risk_score ?? p.risk_score ?? 0
      return total + safeNumber(score)
    }, 0)
    return Math.round(sum / predictions.length)
  })()

  const highRiskCount = (() => {
    if (!predictions) return 0
    return predictions.filter((p) => {
      const level = p.prediction?.risk_level ?? p.risk_level
      return level === "Critical" || level === "High"
    }).length
  })()

  // Ensure all values are strings
  const stats = [
    {
      title: "Avg Risk Score",
      value: `${safeValue(avgRisk)}%`,
      subtitle: `${safeValue(highRiskCount)} high-risk districts`,
      icon: TrendingUp,
      color: "text-primary",
      bg: "bg-primary/10",
    },
    {
      title: "Active Alerts",
      value: safeValue(alertCount),
      subtitle: "From risk monitoring",
      icon: Bell,
      color: "text-red-600 dark:text-red-400",
      bg: "bg-red-500/10",
    },
    {
      title: "Shelters",
      value: safeValue(shelterCount),
      subtitle: "Evacuation centers",
      icon: Home,
      color: "text-green-600 dark:text-green-400",
      bg: "bg-green-500/10",
    },
    {
      title: "Citizen Reports",
      value: safeValue(reportCount),
      subtitle: "Submitted today",
      icon: FileText,
      color: "text-amber-600 dark:text-amber-400",
      bg: "bg-amber-500/10",
    },
  ]

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card
            key={stat.title}
            className="overflow-hidden transition-shadow hover:shadow-md"
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.title}
              </CardTitle>
              <div className={`rounded-lg p-2 ${stat.bg}`}>
                <stat.icon className={`size-4 ${stat.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              {/* ============================================================
                  CRITICAL FIX: safeValue() ensures we never render an object
                  ============================================================ */}
              <div className="text-3xl font-bold tracking-tight">
                {safeValue(stat.value)}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{safeValue(stat.subtitle)}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      
      {safeNumber(highRiskCount) > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/5 px-4 py-3 text-sm text-red-700 dark:text-red-400">
          <AlertTriangle className="size-4 shrink-0" />
          <span>
            {safeValue(highRiskCount)} district{safeNumber(highRiskCount) > 1 ? "s" : ""} require immediate
            attention. Review the Risk Map for details.
          </span>
        </div>
      )}
    </div>
  )
}