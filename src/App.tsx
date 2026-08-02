import { Routes, Route, Navigate, Outlet } from "react-router-dom"
import { useAuthStore } from "@/store/authStore"
import { AppLayout } from "@/components/custom/AppLayout"
import { ProtectedRoute } from "@/components/custom/ProtectedRoute"

// Pages
import LoginPageWrapper from "@/pages/LoginPage"
import RegisterPageWrapper from "@/pages/RegisterPage"
import { DashboardPage } from "@/pages/DashboardPage"
import { RiskMapPage } from "@/pages/RiskMapPage"
import { AlertsPage } from "@/pages/Alerts"
import { SheltersPage } from "@/pages/Shelters"
import { ReportsPage } from "@/pages/Reports"
import { EvacuationPage } from "@/pages/Evacuation"
import { ResourcesPage } from "@/pages/Resources"
import { ChatPage } from "@/pages/Chat"
import { ProfilePage } from "@/pages/Profile"
import UserResourcesPage from "./pages/UserResourcePage"
import UserDashboard from "./pages/UserDashbaord"

function App() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/login" element={<LoginPageWrapper />} />
      <Route path="/register" element={<RegisterPageWrapper />} />

      {/* Protected Routes - with AppLayout */}
      <Route
        element={
          <ProtectedRoute>
            <AppLayout>
              <Outlet />
            </AppLayout>
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<UserDashboard />} />
        <Route path="/risk-map" element={<RiskMapPage />} />
        <Route path="/admin-dashbaord" element={<DashboardPage />} />
        <Route path="/user-resources" element={<UserResourcesPage />} />
        <Route path="/alerts" element={<AlertsPage />} />
        <Route path="/shelters" element={<SheltersPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/evacuation" element={<EvacuationPage />} />
        <Route path="/resources" element={<ResourcesPage />} />
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/profile" element={<ProfilePage />} />
      </Route>

      {/* Catch all - redirect to dashboard */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}

export default App