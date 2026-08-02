import apiClient from "./client"

export const infrastructureApi = {
  analyze: async (district: string) => {
    const { data } = await apiClient.get(
      `/infrastructure/analyze/${encodeURIComponent(district)}`
    )
    return data
  },

  getRoadStatus: async (district: string) => {
    const { data } = await apiClient.get(
      `/infrastructure/road-status/${encodeURIComponent(district)}`
    )
    return data
  },

  getStatus: async () => {
    const { data } = await apiClient.get("/infrastructure/status")
    return data
  },
}
