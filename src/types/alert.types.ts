// src/types/alert.types.ts
// Type definitions for the alert system

export interface RiskFeatures {
  rainfall_mm?: number;
  river_level_m?: number;
  soil_moisture?: number;
  temperature_c?: number;
  humidity_percent?: number;
  elevation_m?: number;
}

export interface HighRiskDistrict {
  district: string;
  risk_score: number;
  risk_level: 'Low' | 'Medium' | 'High' | 'Critical';
  features?: RiskFeatures;
  users_affected?: number;
  infrastructure?: any;
  evacuation?: any;
  resources?: any;
}

export interface AlertSummary {
  total_emergencies: number;
  recent_emergencies: RecentAlert[];
  timestamp: string;
}

export interface RecentAlert {
  id: number;
  district: string;
  risk_score: number;
  risk_level: string;
  action_required: string;
  alert_triggered: boolean;
  features: RiskFeatures;
  created_at: string;
  updated_at: string;
}

export interface SendAlertsResponse {
  status: 'completed' | 'monitoring' | 'no_users_in_risk_areas' | 'error';
  timestamp: string;
  threshold: number;
  dry_run: boolean;
  message: string;
  summary?: {
    total_high_risk_districts: number;
    total_users_found_in_db: number;
    users_near_risk_areas: number;
    unique_users_notified: number;
    alerts_sent: number;
    alerts_failed: number;
    success_rate: string;
  };
  high_risk_districts?: HighRiskDistrict[];
  users_notified?: NotifiedUser[];
  alert_results?: AlertResult[];
  total_affected?:number ;
}

export interface NotifiedUser {
  full_name: string;
  phone_number: string;
  affected_district: string;
  distance_km: number;
  match_type: 'exact_district' | 'nearby';
}

export interface AlertResult {
  phone_number: string;
  user_name: string;
  district: string;
  success: boolean;
  message_id: string;
  error?: string;
}

export interface AlertStatusResponse {
  status: string;
  threshold: number;
  high_risk_districts: HighRiskDistrict[];
  total_high_risk_districts: number;
  timestamp: string;
}

export interface AllRisksResponse {
  total_districts_checked: number;
  critical_districts: string[];
  results: Record<string, {
    status: string;
    risk_score: number;
    risk_level: string;
  }>;
  timestamp: string;
}

export interface UserNearby {
  id: number;
  full_name: string;
  phone_number: string;
  district: string;
  latitude: number;
  longitude: number;
  match_type: 'exact_district' | 'nearby';
  distance_km: number;
}

export interface UsersNearbyResponse {
  district: string;
  total_users: number;
  users: UserNearby[];
}