import apiClient from "./client"

export interface TextReportPayload {
  text: string
  language?: string
  location?: string
  user_id?: string
}

export interface ChatPayload {
  query: string
  language?: string
  user_id?: string
}

export interface TranslatePayload {
  text: string
  source_language?: string
  target_language?: string
}

export const citizenApi = {
  submitTextReport: async (payload: TextReportPayload) => {
    const { data } = await apiClient.post("/citizen/report/text", payload)
    return data
  },

  chat: async (payload: ChatPayload) => {
    const { data } = await apiClient.post("/citizen/chat", payload)
    return data
  },

  translate: async (payload: TranslatePayload) => {
    const { data } = await apiClient.post("/citizen/translate", payload)
    return data
  },

  getReports: async (severity?: string) => {
    const { data } = await apiClient.get("/citizen/reports", {
      params: severity ? { severity } : undefined,
    })
    return data
  },

  getStatus: async () => {
    const { data } = await apiClient.get("/citizen/status")
    return data
  },
}
