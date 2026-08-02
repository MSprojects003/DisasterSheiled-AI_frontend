import apiClient from "./client"
import type { EvacuationPlan, SheltersResponse } from "@/types/shelter"

export const evacuationApi = {
  plan: async (
    district: string,
    lat?: number,
    lon?: number
  ): Promise<EvacuationPlan> => {
    const params: Record<string, number> = {}
    if (lat !== undefined) params.lat = lat
    if (lon !== undefined) params.lon = lon
    const { data } = await apiClient.get<EvacuationPlan>(
      `/evacuation/plan/${encodeURIComponent(district)}`,
      { params }
    )
    return data
  },

  getShelters: async (district: string): Promise<SheltersResponse> => {
    const { data } = await apiClient.get<SheltersResponse>(
      `/evacuation/shelters/${encodeURIComponent(district)}`
    )
    return data
  },

  getMapData: async (district: string) => {
    const { data } = await apiClient.get(
      `/evacuation/map-data/${encodeURIComponent(district)}`
    )
    return data
  },

  getStatus: async () => {
    const { data } = await apiClient.get("/evacuation/status")
    return data
  },
}
