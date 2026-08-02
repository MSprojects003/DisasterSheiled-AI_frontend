import { create } from "zustand"
import type { AlertItem } from "@/types/alert"

interface AlertState {
  alerts: AlertItem[]
  unreadCount: number
  addAlert: (alert: AlertItem) => void
  setAlerts: (alerts: AlertItem[]) => void
  markAllRead: () => void
  clearAlerts: () => void
}

export const useAlertStore = create<AlertState>((set) => ({
  alerts: [],
  unreadCount: 0,

  addAlert: (alert) =>
    set((state) => ({
      alerts: [alert, ...state.alerts].slice(0, 50),
      unreadCount: state.unreadCount + 1,
    })),

  setAlerts: (alerts) =>
    set({
      alerts,
      unreadCount: alerts.filter((a) => !a.sent).length,
    }),

  markAllRead: () => set({ unreadCount: 0 }),

  clearAlerts: () => set({ alerts: [], unreadCount: 0 }),
}))
