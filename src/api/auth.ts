import apiClient from "./client"

import type {
  AuthResponse,
  LoginCredentials,
  RegisterData,
} from "@/types/auth"

import type {
  User,
  UserProfile,
} from "@/types/user"

type BackendUser = {
  id: number | string
  username?: string
  email: string
  full_name?: string | null
  phone_number?: string | null
  district?: string | null
  address?: string | null
  city?: string | null
  latitude?: number | null
  longitude?: number | null
  role?: string | null
  is_verified?: boolean
  is_active?: boolean
  created_at?: string | null
  updated_at?: string | null
  avatar?: string | null
}

type BackendAuthResponse = {
  success?: boolean
  message?: string
  token: string
  user: BackendUser
}

type BackendProfileResponse = {
  success?: boolean
  message?: string
  user: BackendUser
}

export type ProfileUpdateData = {
  full_name?: string
  phone_number?: string
  district?: string
  latitude?: number
  longitude?: number
  address?: string
  city?: string
}

/*
 * Convert Flask user fields into the field names
 * used by your React application.
 */
function mapBackendUser(
  backendUser: BackendUser
): User {
  return {
    id: String(backendUser.id),
    name:
      backendUser.full_name ||
      backendUser.username ||
      "User",
    email: backendUser.email || "",
    phone: backendUser.phone_number || "",
    district: backendUser.district || "",
    role: backendUser.role || "citizen",
    avatar: backendUser.avatar || undefined,

    /*
     * Keep these values if your User type supports them.
     * If TypeScript reports errors for these properties,
     * add them to src/types/user.ts.
     */
    username: backendUser.username,
    address: backendUser.address || "",
    city: backendUser.city || "",
    latitude: backendUser.latitude ?? undefined,
    longitude: backendUser.longitude ?? undefined,
    isVerified: backendUser.is_verified ?? false,
    isActive: backendUser.is_active ?? true,
  } as User
}

function saveAuthentication(
  token: string,
  user: User
) {
  localStorage.setItem("token", token)
  localStorage.setItem(
    "user",
    JSON.stringify(user)
  )
}

export const authApi = {
  async login(
    credentials: LoginCredentials
  ): Promise<AuthResponse> {
    const { data } =
      await apiClient.post<BackendAuthResponse>(
        "/auth/login",
        credentials
      )

    const user = mapBackendUser(data.user)

    saveAuthentication(
      data.token,
      user
    )

    return {
      token: data.token,
      user,
      message: data.message,
    }
  },

  async register(
    payload: RegisterData
  ): Promise<AuthResponse> {
    const { data } =
      await apiClient.post<BackendAuthResponse>(
        "/auth/register",
        payload
      )

    const user = mapBackendUser(data.user)

    saveAuthentication(
      data.token,
      user
    )

    return {
      token: data.token,
      user,
      message: data.message,
    }
  },

  async getProfile(): Promise<UserProfile> {
    const { data } =
      await apiClient.get<BackendProfileResponse>(
        "/auth/profile"
      )

    const user = mapBackendUser(data.user)

    localStorage.setItem(
      "user",
      JSON.stringify(user)
    )

    return user as UserProfile
  },

  async updateProfile(
    payload: ProfileUpdateData
  ): Promise<User> {
    const { data } =
      await apiClient.put<BackendProfileResponse>(
        "/auth/profile",
        payload
      )

    const user = mapBackendUser(data.user)

    localStorage.setItem(
      "user",
      JSON.stringify(user)
    )

    return user
  },

  async logout() {
    try {
      await apiClient.post("/auth/logout")
    } catch (error) {
      console.warn(
        "Backend logout failed:",
        error
      )
    } finally {
      localStorage.removeItem("token")
      localStorage.removeItem("user")
      localStorage.removeItem(
        "disaster_shield_auth"
      )
      localStorage.removeItem(
        "auth-storage"
      )
    }
  },
}