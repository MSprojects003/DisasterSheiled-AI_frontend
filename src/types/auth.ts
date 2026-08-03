import type { User } from "./user"

export interface LoginCredentials {
  email: string
  password: string
}

export interface RegisterData {
  name?: string
  username?: string
  full_name?: string
  email: string
  password: string
  phone?: string
  phone_number?: string
  district?: string
  latitude?: number
  longitude?: number
}

export interface AuthResponse {
  token: string
  user: User
  message?: string
}