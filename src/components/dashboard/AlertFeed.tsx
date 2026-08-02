// src/components/dashboard/AlertFeed.tsx

import { Bell, Clock } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import type { AlertItem } from "@/types/alert"

interface AlertFeedProps {
  alerts: AlertItem[]
  isLoading?: boolean
}

function getBadgeVariant(level: string) {
  switch (level?.toLowerCase()) {
    case "critical":
      return "destructive" as const
    case "high":
      return "default" as const
    case "medium":
      return "secondary" as const
    default:
      return "outline" as const
  }
}

export function AlertFeed({ alerts, isLoading }: AlertFeedProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Alert Feed</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-lg" />
          ))}
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <Bell className="size-4 text-primary" />
          Alert Feed
        </CardTitle>
        <Badge variant="secondary">{alerts?.length || 0} alerts</Badge>
      </CardHeader>
      <CardContent>
        {!alerts || alerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground">
            <Bell className="mb-2 size-8 opacity-40" />
            <p className="text-sm">No active alerts</p>
            <p className="text-xs">All districts within normal parameters</p>
          </div>
        ) : (
          <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
            {alerts.slice(0, 10).map((alert, i) => {
              const riskLevel = alert.risk_level || "Low"
              const riskScore = alert.risk_score || 0
              
              return (
                <div
                  key={alert.id ?? i}
                  className="flex items-start gap-3 rounded-lg border bg-muted/30 p-3 transition-colors hover:bg-muted/50"
                >
                  <div className="mt-0.5 shrink-0">
                    <Badge variant={getBadgeVariant(riskLevel)}>
                      {riskLevel}
                    </Badge>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{alert.district || "Unknown"}</p>
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {alert.message || "No message"}
                    </p>
                    <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="size-3" />
                      {alert.created_at
                        ? new Date(alert.created_at).toLocaleString()
                        : "Just now"}
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-destructive">
                    {Math.round(riskScore)}%
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}