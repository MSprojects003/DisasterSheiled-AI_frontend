import { create } from "zustand"
import type { DistrictRisk } from "@/types/risk"

interface RiskState {
  predictions: DistrictRisk[]
  selectedDistrict: string | null
  isLoading: boolean
  setPredictions: (predictions: DistrictRisk[]) => void
  setSelectedDistrict: (district: string | null) => void
  setLoading: (loading: boolean) => void
  getDistrictRisk: (district: string) => DistrictRisk | undefined
}

export const useRiskStore = create<RiskState>((set, get) => ({
  predictions: [],
  selectedDistrict: null,
  isLoading: false,

  setPredictions: (predictions) => set({ predictions }),
  setSelectedDistrict: (district) => set({ selectedDistrict: district }),
  setLoading: (loading) => set({ isLoading: loading }),

  getDistrictRisk: (district) =>
    get().predictions.find(
      (p) => p.district?.toLowerCase() === district.toLowerCase()
    ),
}))
