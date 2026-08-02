import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { DashboardMap } from "@/components/dashboard/DashboardMap"
import { RiskLegend } from "@/components/risk/RiskLegend"
import { riskApi } from "@/api/risk"
import { getRiskColor } from "@/lib/districts"

export function RiskMapPage() {
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null)

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["risk-predict-all"],
    queryFn: () => riskApi.predictAll(),
  })

  const selected = data?.predictions.find((p) => p.district === selectedDistrict)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Risk Map</h2>
          <p className="text-muted-foreground">
            District-level flood risk predictions from the Risk Prediction Agent
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          <RefreshCw className={`mr-2 size-4 ${isFetching ? "animate-spin" : ""}`} />
          Refresh Predictions
        </Button>
      </div>

      <RiskLegend />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Interactive District Map</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[500px] rounded-xl" />
            ) : (
              <DashboardMap
                predictions={data?.predictions}
                height="500px"
                onDistrictClick={setSelectedDistrict}
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {selectedDistrict ? `${selectedDistrict} Details` : "Select a District"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!selected ? (
              <p className="text-sm text-muted-foreground">
                Click a district marker on the map to view risk details.
              </p>
            ) : (
              <div className="space-y-4">
                <Badge
                  style={{
                    backgroundColor: getRiskColor(
                      selected.prediction?.risk_level ?? selected.risk_level
                    ),
                    color: "white",
                  }}
                >
                  {selected.prediction?.risk_level ?? selected.risk_level}
                </Badge>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Risk Score</span>
                    <span className="font-semibold">
                      {Math.round(
                        selected.prediction?.risk_score ?? selected.risk_score ?? 0
                      )}
                      %
                    </span>
                  </div>
                  {selected.prediction?.action_required && (
                    <p className="rounded-lg bg-muted p-3 text-sm">
                      {selected.prediction.action_required}
                    </p>
                  )}
                  {selected.alert && (
                    <p className="rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-700 dark:text-red-400">
                      {selected.alert.message}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="mt-6 space-y-2">
              <p className="text-sm font-medium">All Districts</p>
              <div className="max-h-64 space-y-1 overflow-y-auto">
                {data?.predictions.map((p) => {
                  const level = p.prediction?.risk_level ?? p.risk_level ?? "Low"
                  const score = p.prediction?.risk_score ?? p.risk_score ?? 0
                  return (
                    <button
                      key={p.district}
                      type="button"
                      onClick={() => setSelectedDistrict(p.district ?? null)}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors hover:bg-muted ${
                        selectedDistrict === p.district ? "bg-muted" : ""
                      }`}
                    >
                      <span>{p.district}</span>
                      <span
                        className="font-medium"
                        style={{ color: getRiskColor(level) }}
                      >
                        {level} ({Math.round(score)}%)
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
