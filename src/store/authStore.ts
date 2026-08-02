import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { User } from "@/types/user"
import { authApi } from "@/api/auth"
import type { LoginCredentials, RegisterData } from "@/types/auth"

interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (credentials: LoginCredentials) => Promise<void>
  register: (data: RegisterData) => Promise<void>
  logout: () => void
  loadUser: () => Promise<void>
  setUser: (user: User) => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: localStorage.getItem("token"),
      isAuthenticated: !!localStorage.getItem("token"),
      isLoading: false,

      login: async (credentials) => {
        set({ isLoading: true })
        try {
          const response = await authApi.login(credentials)
          set({
            user: response.user,
            token: response.token,
            isAuthenticated: true,
            isLoading: false,
          })
        } catch {
          set({ isLoading: false })
          throw new Error("Login failed")
        }
      },

      register: async (data) => {
        set({ isLoading: true })
        try {
          const response = await authApi.register(data)
          set({
            user: response.user,
            token: response.token,
            isAuthenticated: true,
            isLoading: false,
          })
        } catch {
          set({ isLoading: false })
          throw new Error("Registration failed")
        }
      },

      logout: () => {
        authApi.logout()
        set({ user: null, token: null, isAuthenticated: false })
      },

      loadUser: async () => {
        const token = localStorage.getItem("token")
        if (!token) {
          set({ isAuthenticated: false, user: null, token: null })
          return
        }
        set({ isLoading: true })
        try {
          const user = await authApi.getProfile()
          set({ user, isAuthenticated: true, token, isLoading: false })
        } catch {
          set({ user: null, token: null, isAuthenticated: false, isLoading: false })
        }
      },

      setUser: (user) => set({ user }),
    }),
    {
      name: "auth-storage",
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)
