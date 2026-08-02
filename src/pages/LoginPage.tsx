import { Navigate } from "react-router-dom"
import { LoginForm } from "@/components/auth/LoginForm"

export function LoginPage() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-gradient-to-br from-primary/5 via-background to-primary/10 p-4">
      <LoginForm />
    </div>
  )
}

export default function LoginPageWrapper() {
  const token = localStorage.getItem("token")
  if (token) return <Navigate to="/dashboard" replace />
  return <LoginPage />
}
