
export interface User {
  id: string
  name: string
  email: string
  role?: string
  phone?: string
  avatar?: string
  district?: string
  created_at?: string
}

export interface UserProfile extends User {
  preferences?: {
    language: string
    theme: "light" | "dark" | "system"
    notifications: boolean
  }
}
