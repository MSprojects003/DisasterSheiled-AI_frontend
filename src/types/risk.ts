export type RiskLevel = "Critical" | "High" | "Medium" | "Low"

export interface RiskPrediction {
  risk_score: number
  risk_level: RiskLevel
  action_required?: string
  success?: boolean
}

export interface DistrictRisk {
  district: string
  timestamp?: string
  prediction?: RiskPrediction
  risk_score?: number
  risk_level?: RiskLevel
  risk_factors?: Record<string, number | string>
  alert?: {
    level: string
    message: string
    triggered_at: string
  }
  alert_triggered?: boolean
  features?: Record<string, number>
  error?: string
}

export interface DistrictsResponse {
  districts: string[]
  count: number
}

export interface PredictAllResponse {
  total: number
  predictions: DistrictRisk[]
  timestamp: string
}

export interface HighRiskResponse {
  districts: DistrictRisk[]
  count: number
}
