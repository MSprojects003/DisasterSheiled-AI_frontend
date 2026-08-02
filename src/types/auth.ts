import type { User } from "./user"

export interface LoginCredentials {
  email: string
  password: string
}

export interface RegisterData {
  name: string
  email: string
  password: string
  phone?: string
  district?: string
}

export interface AuthResponse {
  token: string
  user: User
  message?: string
}
