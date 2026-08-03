import { Link, useLocation } from "react-router-dom"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  LayoutDashboard,
  Map,
  Bell,
  Home,
  FileText,
  Route,
  Package,
  Bot,
  User,
  Settings,
  LogOut,
} from "lucide-react"
import type { ReactNode } from "react"
import { useAuth } from "@/hooks/useAuth"
import { useTheme } from "@/components/theme-provider"
import whiteLogo from "@/assets/logo/white_logo.png"
import blackLogo from "@/assets/logo/black_logo.png"
import { Header } from "./Header"

interface NavigationItem {
  title: string
  icon: React.ComponentType<{ className?: string }>
  href: string
  agent?: string
}

const navigationItems: NavigationItem[] = [
  { title: "Dashboard", icon: LayoutDashboard, href: "/dashboard" },
  { title: "Risk Map", icon: Map, href: "/risk-map", agent: "Risk Agent" },
  { title: "Alerts", icon: Bell, href: "/alerts", agent: "Alert Service" },
  { title: "Shelters", icon: Home, href: "/shelters", agent: "Evacuation Agent" },
  { title: "Reports", icon: FileText, href: "/reports", agent: "Citizen Agent" },
  { title: "Evacuation", icon: Route, href: "/evacuation", agent: "Evacuation Agent" },
  { title: "Resources", icon: Package, href: "/resources", agent: "Resource Agent" },
  { title: "AI Chat", icon: Bot, href: "/chat", agent: "Citizen Agent" },
  { title: "Profile", icon: User, href: "/profile" },
]

function getUserInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

export function AppLayout({ children }: { children: ReactNode }) {
  const location = useLocation()
  const { user, logout } = useAuth()
  const { theme } = useTheme()

  const resolvedTheme =
    theme === "system"
      ? typeof window !== "undefined" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : theme

  const logoSrc = resolvedTheme === "dark" ? whiteLogo : blackLogo

  const currentPage =
    navigationItems.find((item) => item.href === location.pathname)?.title ??
    "Dashboard"

  return (
    <SidebarProvider>
      <div className="flex min-h-svh w-full">
        <Sidebar className="border-r">
      <SidebarHeader className="border-b px-4 py-6">
  <div className="flex items-center justify-center w-full">
    <img
      src={logoSrc}
      alt="Disaster Shield AI logo"
      className="h-10 w-auto max-w-full "
    />
  </div>
</SidebarHeader>

          <SidebarContent className="px-2 py-3">
            <SidebarMenu>
              {navigationItems.map((item) => {
                const isActive = location.pathname === item.href
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      render={
                        <Link to={item.href} className="flex w-full items-center gap-3" />
                      }
                      className={`w-full ${
                        isActive
                          ? "bg-primary text-primary-foreground hover:bg-primary/90"
                          : "hover:bg-accent"
                      }`}
                    >
                      <item.icon className="size-4 shrink-0" />
                      <span className="truncate">{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarContent>

          <SidebarFooter className="border-t px-2 py-3">
            <DropdownMenu>
              <DropdownMenuTrigger>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-2 hover:bg-accent"
                >
                  <Avatar className="size-8">
                    <AvatarImage src={user?.avatar} alt={user?.name} />
                    <AvatarFallback>
                      {getUserInitials(user?.name ?? "DS")}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex min-w-0 flex-col items-start text-sm">
                    <span className="truncate font-medium">{user?.name ?? "Operator"}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {user?.email ?? "operator@shield.ai"}
                    </span>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>My Account</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link to="/profile" className="flex items-center">
                      <User className="mr-2 size-4" />
                      Profile
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/profile" className="flex items-center">
                      <Settings className="mr-2 size-4" />
                      Settings
                    </Link>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} className="text-destructive">
                  <LogOut className="mr-2 size-4" />
                  Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarFooter>
        </Sidebar>

        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-2 border-b px-4 py-2 md:hidden">
            <SidebarTrigger />
            <span className="font-medium">{currentPage}</span>
          </div>
          <Header title={currentPage} />
          <div className="flex-1 overflow-auto p-4 md:p-6">{children}</div>
        </main>
      </div>
    </SidebarProvider>
  )
}

export default AppLayout