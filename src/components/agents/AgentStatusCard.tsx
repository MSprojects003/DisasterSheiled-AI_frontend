// src/components/agents/AgentStatusCard.tsx

import { Bot, Shield, Route, Package, Building2, Users } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"

const AGENTS = [
  {
    name: "Risk Prediction Agent",
    icon: Shield,
    key: "risk",
    endpoint: "/api/risk",
    color: "text-red-500",
  },
  {
    name: "Infrastructure Agent",
    icon: Building2,
    key: "infrastructure",
    endpoint: "/api/infrastructure",
    color: "text-blue-500",
  },
  {
    name: "Evacuation Agent",
    icon: Route,
    key: "evacuation",
    endpoint: "/api/evacuation",
    color: "text-green-500",
  },
  {
    name: "Resource Agent",
    icon: Package,
    key: "resource",
    endpoint: "/api/resource",
    color: "text-amber-500",
  },
  {
    name: "Citizen Intelligence Agent",
    icon: Users,
    key: "citizen",
    endpoint: "/api/citizen",
    color: "text-purple-500",
  },
  {
    name: "Orchestrator",
    icon: Bot,
    key: "orchestrator",
    endpoint: "/api/orchestrator",
    color: "text-primary",
  },
]

interface AgentStatusCardProps {
  statuses?: Record<string, { status?: string; agent?: string; error?: string }>
  isLoading?: boolean
}

// ============================================================
// SAFE VALUE HELPER - Prevents object rendering
// ============================================================
function safeValue(value: any): string {
  if (value === null || value === undefined) return "unknown"
  if (typeof value === "object") return "unknown"
  return String(value)
}

export function AgentStatusCard({ statuses, isLoading }: AgentStatusCardProps) {
  if (isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
    )
  }

  // Helper to get status string safely
  const getStatus = (agentKey: string): string => {
    if (!statuses) return "unknown"
    const agentStatus = statuses[agentKey]
    if (!agentStatus) return "unknown"
    // IMPORTANT: status MUST be a string, not an object
    return safeValue(agentStatus.status)
  }

  const isOperational = (agentKey: string): boolean => {
    const status = getStatus(agentKey)
    return status === "operational" || status === "idle" || status === "ready" || status === "online"
  }

  const getStatusDisplay = (agentKey: string): string => {
    const status = getStatus(agentKey)
    // Capitalize first letter
    return status.charAt(0).toUpperCase() + status.slice(1)
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {AGENTS.map((agent) => {
        const statusText = getStatusDisplay(agent.key)
        const isOnline = isOperational(agent.key)

        return (
          <Card key={agent.name} className="transition-shadow hover:shadow-md">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div className="flex items-center gap-2">
                <agent.icon className={`size-4 ${agent.color}`} />
                <CardTitle className="text-sm font-medium">{agent.name}</CardTitle>
              </div>
              {/* ============================================================
                  FIX: Ensure statusText is ALWAYS a string
                  ============================================================ */}
              <Badge variant={isOnline ? "default" : "destructive"}>
                {safeValue(statusText)}
              </Badge>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">{agent.endpoint}</p>
                <span className={`text-xs font-medium ${isOnline ? "text-green-600" : "text-red-600"}`}>
                  {isOnline ? "🟢 Online" : "🔴 Offline"}
                </span>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}