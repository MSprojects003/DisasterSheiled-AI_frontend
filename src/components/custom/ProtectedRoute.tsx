import { Navigate, useLocation } from "react-router-dom"
import { useAuthStore } from "@/store/authStore"
import type { ReactNode } from "react"

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const location = useLocation()

  if (!isAuthenticated && !localStorage.getItem("token")) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return <>{children}</>
}