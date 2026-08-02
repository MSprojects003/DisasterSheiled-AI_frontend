// src/api/resource.ts

import apiClient from "./client"

export interface ResourceItem {
  resource_type: string
  total: number
  available: number
  deployed: number
  unit: string
  description: string
  district: string
}

export interface WorldBankData {
  [year: string]: {
    score: number
    available: number
    deployed: number
    description: string
  }
}

export interface ResourceStatusResponse {
  agent: string
  status: string
  resources: ResourceItem[]
  worldbank_data?: WorldBankData
  summary: {
    total_resources: number
    available_resources: number
    deployed_resources: number
    utilization_percentage: number
  }
}

export interface AllocatedResource {
  rescue_teams?: number
  ambulances?: number
  boats?: number
  food_packs?: number
  medical_kits?: number
  water_tanks?: number
}

export interface AllocationPlanItem {
  district: string
  priority_tier: 'critical' | 'high' | 'medium' | 'low'
  priority_score: number
  risk_level: string
  risk_score: number
  historical_risk: number
  worldbank_score?: number
  total_historical_events: number
  primary_risk_type: string
  urgency: string
  allocation_source: string
  allocated_resources: AllocatedResource
  total_allocated: number
}

export interface AllocationResponse {
  agent: string
  timestamp: string
  total_districts: number
  allocation_plan: AllocationPlanItem[]
  resources_used: AllocatedResource
  resources_remaining: AllocatedResource
  data_source: string
  gemini_available: boolean
  rag_available: boolean
  worldbank_data_used?: boolean
  saved_to_db?: boolean
  saved_to_chromadb?: boolean
}

export interface AllocationHistoryItem {
  id: number
  district: string
  allocation_plan: AllocationPlanItem
  resources_used: AllocatedResource
  resources_remaining: AllocatedResource
  priority_score: number
  risk_level: string
  risk_score: number
  urgency: string
  created_at: string
}

export interface AllocationHistoryResponse {
  success: boolean
  total: number
  allocations: AllocationHistoryItem[]
  timestamp: string
}

export interface HistoricalSummaryResponse {
  total_historical_events: number
  districts_with_data: number
  data_source: string
  most_affected_districts: Array<{
    district: string
    total_events: number
  }>
}

export const resourceApi = {
  /**
   * Allocate resources to districts
   * Now saves to database and ChromaDB
   */
  allocate: async (district?: string, allocations?: any): Promise<AllocationResponse> => {
    const payload: any = {}
    if (district) payload.district = district
    if (allocations) payload.allocations = allocations
    
    const { data } = await apiClient.post<AllocationResponse>("/resource/allocate", payload)
    return data
  },

  /**
   * Get current resource status from inventory
   */
  getStatus: async (): Promise<ResourceStatusResponse> => {
    const { data } = await apiClient.get<ResourceStatusResponse>("/resource/status")
    return data
  },

  /**
   * Get allocation history from database (PERSISTENT)
   */
  getAllocationHistory: async (): Promise<AllocationHistoryResponse> => {
    const { data } = await apiClient.get<AllocationHistoryResponse>("/resource/history")
    return data
  },

  /**
   * Get allocation history for a specific district (PERSISTENT)
   */
  getDistrictHistory: async (district: string): Promise<AllocationHistoryResponse> => {
    const { data } = await apiClient.get<AllocationHistoryResponse>(
      `/resource/history/${encodeURIComponent(district)}`
    )
    return data
  },

  /**
   * Get historical summary from DesInventar data
   */
  getHistoricalSummary: async (): Promise<HistoricalSummaryResponse> => {
    const { data } = await apiClient.get<HistoricalSummaryResponse>("/resource/historical-summary")
    return data
  },

  /**
   * Get deployment plan for a specific district
   */
  getDeploymentPlan: async (district: string): Promise<any> => {
    const { data } = await apiClient.get(
      `/resource/deployment/${encodeURIComponent(district)}`
    )
    return data
  },

  /**
   * Get summary of all resource allocations
   */
  getSummary: async (): Promise<any> => {
    const { data } = await apiClient.get("/resource/summary")
    return data
  },

  /**
   * Update resource levels (admin)
   */
  updateResources: async (resources: Record<string, number>, district: string = "National"): Promise<any> => {
    const { data } = await apiClient.post("/resource/update", {
      resources,
      district
    })
    return data
  },

  /**
   * Gemini analysis for a district
   */
  geminiAnalyze: async (district: string, riskScore: number = 50, riskLevel: string = "Medium"): Promise<any> => {
    const { data } = await apiClient.post("/resource/gemini-analyze", {
      district,
      risk_score: riskScore,
      risk_level: riskLevel
    })
    return data
  },

  /**
   * Get World Bank data
   */
  getWorldBankData: async (): Promise<any> => {
    const { data } = await apiClient.get("/resource/worldbank")
    return data
  }
}