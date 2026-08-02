import { useCallback, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { useAuthStore } from "@/store/authStore"

export function useAuth() {
  const navigate = useNavigate()
  const {
    user,
    token,
    isAuthenticated,
    isLoading,
    login,
    register,
    logout,
    loadUser,
    setUser,
  } = useAuthStore()

  useEffect(() => {
    if (token && !user) {
      void loadUser()
    }
  }, [token, user, loadUser])

  const handleLogout = useCallback(() => {
    logout()
    navigate("/login")
  }, [logout, navigate])

  return {
    user,
    token,
    isAuthenticated,
    isLoading,
    login,
    register,
    logout: handleLogout,
    loadUser,
    setUser,
  }
}
