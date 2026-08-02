import { Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useTheme } from "@/components/theme-provider"
import { useAlertStore } from "@/store/alertStore"

interface HeaderProps {
  title: string
}

export function Header({ title }: HeaderProps) {
  const { theme, setTheme } = useTheme()
  const unreadCount = useAlertStore((s) => s.unreadCount)

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark")
  }

  return (
    <div className="flex items-center justify-between border-b bg-background/80 px-4 py-3 backdrop-blur-sm md:px-6">
      <div className="flex items-center gap-3">
        <h1 className="text-lg font-semibold tracking-tight md:text-xl">{title}</h1>
        {unreadCount > 0 && (
          <Badge variant="danger" className="hidden sm:inline-flex">
            {unreadCount} active alerts
          </Badge>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
          {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </Button>
      </div>
    </div>
  )
}
