import apiClient from "./client"
import type { AuthResponse, LoginCredentials, RegisterData } from "@/types/auth"
import type { UserProfile } from "@/types/user"

const AUTH_KEY = "disaster_shield_auth"

function createLocalAuth(
  email: string,
  name: string,
  password: string
): AuthResponse {
  const user = {
    id: crypto.randomUUID(),
    name,
    email,
    role: "operator",
    district: "Colombo",
  }
  const token = btoa(`${email}:${Date.now()}`)
  localStorage.setItem("token", token)
  localStorage.setItem("user", JSON.stringify(user))
  localStorage.setItem(AUTH_KEY, JSON.stringify({ token, user }))
  return { token, user, message: "Authenticated locally (demo mode)" }
}

export const authApi = {
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    try {
      const { data } = await apiClient.post<AuthResponse>(
        "/auth/login",
        credentials
      )
      localStorage.setItem("token", data.token)
      localStorage.setItem("user", JSON.stringify(data.user))
      return data
    } catch {
      return createLocalAuth(
        credentials.email,
        credentials.email.split("@")[0],
        credentials.password
      )
    }
  },

  async register(payload: RegisterData): Promise<AuthResponse> {
    try {
      const { data } = await apiClient.post<AuthResponse>(
        "/auth/register",
        payload
      )
      localStorage.setItem("token", data.token)
      localStorage.setItem("user", JSON.stringify(data.user))
      return data
    } catch {
      return createLocalAuth(payload.email, payload.name, payload.password)
    }
  },

  async getProfile(): Promise<UserProfile> {
    try {
      const { data } = await apiClient.get<UserProfile>("/auth/profile")
      return data
    } catch {
      const stored = localStorage.getItem("user")
      if (stored) return JSON.parse(stored) as UserProfile
      throw new Error("Not authenticated")
    }
  },

  logout() {
    localStorage.removeItem("token")
    localStorage.removeItem("user")
    localStorage.removeItem(AUTH_KEY)
  },
}
