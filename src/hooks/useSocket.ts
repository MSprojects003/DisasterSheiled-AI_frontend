import { useEffect, useRef, useCallback } from "react"
import { useAlertStore } from "@/store/alertStore"
import { riskApi } from "@/api/risk"
import type { AlertItem } from "@/types/alert"

const POLL_INTERVAL = 30000

export function useSocket() {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const { addAlert, setAlerts } = useAlertStore()

  const pollAlerts = useCallback(async () => {
    try {
      const data = await riskApi.getHighRisk()
      const alerts: AlertItem[] = data.districts.map((d, i) => ({
        id: `${d.district}-${Date.now()}-${i}`,
        district: d.district,
        risk_score: d.prediction?.risk_score ?? d.risk_score ?? 0,
        risk_level: (d.prediction?.risk_level ??
          d.risk_level ??
          "Medium") as AlertItem["risk_level"],
        message:
          d.alert?.message ??
          `${d.district}: ${d.prediction?.risk_level ?? d.risk_level} risk detected`,
        created_at: d.timestamp ?? new Date().toISOString(),
      }))
      setAlerts(alerts)
    } catch {
      // Backend may be offline during development
    }
  }, [setAlerts])

  useEffect(() => {
    void pollAlerts()
    intervalRef.current = setInterval(pollAlerts, POLL_INTERVAL)
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [pollAlerts])

  return { addAlert, pollAlerts }
}
