import apiClient from "./client"
import type {
  DistrictRisk,
  DistrictsResponse,
  HighRiskResponse,
  PredictAllResponse,
} from "@/types/risk"

export const riskApi = {
  getDistricts: async (): Promise<DistrictsResponse> => {
    const { data } = await apiClient.get<DistrictsResponse>("/risk/districts")
    return data
  },

  predictDistrict: async (district: string): Promise<DistrictRisk> => {
    const { data } = await apiClient.get<DistrictRisk>(
      `/risk/predict/${encodeURIComponent(district)}`
    )
    return data
  },

  predictAll: async (): Promise<PredictAllResponse> => {
    const { data } = await apiClient.get<PredictAllResponse>("/risk/predict-all")
    return data
  },

  getHighRisk: async (): Promise<HighRiskResponse> => {
    try {
      const { data } = await apiClient.get<HighRiskResponse>("/risk/high-risk")
      return data
    } catch {
      const all = await riskApi.predictAll()
      const districts = all.predictions.filter((p) => {
        const level = p.prediction?.risk_level ?? p.risk_level
        const score = p.prediction?.risk_score ?? p.risk_score ?? 0
        return (
          level === "Critical" ||
          level === "High" ||
          score >= 70
        )
      })
      return { districts, count: districts.length }
    }
  },

  getStatus: async () => {
    const { data } = await apiClient.get("/risk/status")
    return data
  },
}
