export type AlertSeverity = "Critical" | "High" | "Medium" | "Low"

export interface AlertItem {
  id?: string | number
  district: string
  risk_score: number
  risk_level: AlertSeverity
  message: string
  sent?: boolean
  sent_at?: string
  created_at?: string
  channel?: "sms" | "whatsapp" | "both"
  recipient?: string
  recipients?: string[]
  type?: "single" | "bulk"
}

export interface AlertStatus {
  twilio_status?: {
    enabled: boolean
    configured: boolean
    client_ready: boolean
    phone_number?: string
    whatsapp_number?: string
  }
  timestamp?: string
}

export interface SendAlertPayload {
  to: string
  district: string
  risk_level: string
  risk_score: number
  channel?: "sms" | "whatsapp" | "both"
  custom_message?: string
}

export interface SendBulkAlertPayload {
  recipients: string[]
  district: string
  risk_level: string
  risk_score?: number
  channel?: string
  custom_message?: string
}