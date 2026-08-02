// src/pages/dashboard/DashboardPage.tsx

import { useQuery } from "@tanstack/react-query"
import { StatsCards } from "@/components/dashboard/StatsCards"
import { DashboardMap } from "@/components/dashboard/DashboardMap"
import { AlertFeed } from "@/components/dashboard/AlertFeed"
import { QuickActions } from "@/components/dashboard/QuickActions"
import { AgentStatusCard } from "@/components/agents/AgentStatusCard"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { riskApi } from "@/api/risk"
import { evacuationApi } from "@/api/evacuation"
import { citizenApi } from "@/api/citizen"
import { useAlertStore } from "@/store/alertStore"
import { useSocket } from "@/hooks/useSocket"
import { useRiskStore } from "@/store/riskStore"
import { useEffect } from "react"

export function DashboardPage() {
  useSocket()
  const alerts = useAlertStore((s) => s.alerts)
  const setPredictions = useRiskStore((s) => s.setPredictions)

  // ============================================================
  // QUERIES
  // ============================================================

  const { data: predictions, isLoading: riskLoading } = useQuery({
    queryKey: ["risk-predict-all"],
    queryFn: () => riskApi.predictAll(),
    refetchInterval: 60000,
    retry: 1,
  })

  const { data: shelters } = useQuery({
    queryKey: ["shelters-colombo"],
    queryFn: () => evacuationApi.getShelters("Colombo"),
    retry: 1,
  })

  const { data: reports } = useQuery({
    queryKey: ["citizen-reports"],
    queryFn: () => citizenApi.getReports(),
    retry: 1,
  })

  // ============================================================
  // AGENT STATUSES
  // ============================================================

  const { data: agentStatuses, isLoading: agentsLoading } = useQuery({
    queryKey: ["agent-statuses"],
    queryFn: async () => {
      try {
        const [risk, infra, evac, resource, citizen] = await Promise.allSettled([
          riskApi.getStatus(),
          fetch(`${import.meta.env.VITE_API_BASE_URL}/infrastructure/status`)
            .then((r) => {
              if (!r.ok) throw new Error("Infrastructure API error")
              return r.json()
            })
            .catch(() => ({ status: "offline", agent: "Infrastructure Agent" })),
          evacuationApi.getStatus(),
          fetch(`${import.meta.env.VITE_API_BASE_URL}/resource/summary`)
            .then((r) => {
              if (!r.ok) throw new Error("Resource API error")
              return r.json()
            })
            .catch(() => ({ status: "offline", agent: "Resource Agent" })),
          citizenApi.getStatus(),
        ])

        return {
          risk: risk.status === "fulfilled" ? risk.value : { status: "offline", agent: "Risk Agent" },
          infrastructure: infra.status === "fulfilled" ? infra.value : { status: "offline", agent: "Infrastructure Agent" },
          evacuation: evac.status === "fulfilled" ? evac.value : { status: "offline", agent: "Evacuation Agent" },
          resource: resource.status === "fulfilled" ? resource.value : { status: "offline", agent: "Resource Agent" },
          citizen: citizen.status === "fulfilled" ? citizen.value : { status: "offline", agent: "Citizen Agent" },
        }
      } catch (error) {
        console.error("Error fetching agent statuses:", error)
        return {
          risk: { status: "offline", agent: "Risk Agent" },
          infrastructure: { status: "offline", agent: "Infrastructure Agent" },
          evacuation: { status: "offline", agent: "Evacuation Agent" },
          resource: { status: "offline", agent: "Resource Agent" },
          citizen: { status: "offline", agent: "Citizen Agent" },
        }
      }
    },
    retry: 1,
    refetchInterval: 30000,
  })

  // ============================================================
  // EFFECTS
  // ============================================================

  useEffect(() => {
    if (predictions?.predictions) {
      setPredictions(predictions.predictions)
    }
  }, [predictions, setPredictions])

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Command Center</h2>
        <p className="text-muted-foreground">
          Real-time disaster monitoring powered by 5 AI agents
        </p>
      </div>

      {/* Stats Cards */}
      <StatsCards
        predictions={predictions?.predictions}
        alertCount={alerts?.length ?? 0}
        shelterCount={shelters?.total_shelters ?? 0}
        reportCount={reports?.total ?? 0}
        isLoading={riskLoading}
      />

      {/* Map and Alerts */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Sri Lanka Risk Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <DashboardMap
              predictions={predictions?.predictions}
              height="420px"
            />
          </CardContent>
        </Card>
        <AlertFeed alerts={alerts || []} isLoading={riskLoading} />
      </div>

      {/* Quick Actions and Agent Status */}
      <div className="grid gap-6 lg:grid-cols-2">
        <QuickActions />
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Backend Agent Status</CardTitle>
          </CardHeader>
          <CardContent>
            <AgentStatusCard statuses={agentStatuses} isLoading={agentsLoading} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}