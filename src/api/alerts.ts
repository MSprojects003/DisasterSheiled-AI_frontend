import apiClient from "./client"
import type { AlertStatus, SendAlertPayload, SendBulkAlertPayload } from "@/types/alert"

export const alertsApi = {
  getStatus: async (): Promise<AlertStatus> => {
    const { data } = await apiClient.get<AlertStatus>("/alerts/status")
    return data
  },

  send: async (payload: SendAlertPayload) => {
    const { data } = await apiClient.post("/alerts/send", payload)
    return data
  },

  sendBulk: async (payload: SendBulkAlertPayload) => {
    const { data } = await apiClient.post("/alerts/send-bulk", payload)
    return data
  },

  // NEW: Check delivery status of a message by SID
  getMessageStatus: async (sid: string) => {
    const { data } = await apiClient.get(`/alerts/message-status/${sid}`)
    return data
  },

  // NEW: Test SMS
  sendTestSms: async (to: string) => {
    const { data } = await apiClient.post("/alerts/test-sms", { to })
    return data
  },

  // NEW: Test WhatsApp
  sendTestWhatsApp: async (to: string) => {
    const { data } = await apiClient.post("/alerts/test-whatsapp", { to })
    return data
  },
}

export default alertsApi