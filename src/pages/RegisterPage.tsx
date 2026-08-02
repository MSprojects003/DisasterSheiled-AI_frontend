import { Navigate } from "react-router-dom"
import { RegisterForm } from "@/components/auth/RegisterForm"

export function RegisterPage() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-gradient-to-br from-primary/5 via-background to-primary/10 p-4">
      <RegisterForm />
    </div>
  )
}

export default function RegisterPageWrapper() {
  const token = localStorage.getItem("token")
  if (token) return <Navigate to="/dashboard" replace />
  return <RegisterPage />
}
