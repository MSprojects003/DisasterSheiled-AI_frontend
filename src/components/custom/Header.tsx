import { Cloud, CloudRain, CloudSnow, Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useTheme } from "@/components/theme-provider"
import { useAlertStore } from "@/store/alertStore"
import * as React from "react"

interface HeaderProps {
  title: string
}

interface WeatherInfo {
  temperature: number
  condition: string
  icon: React.ReactNode
}

function getWeatherCondition(weatherCode: number, isDay: number): WeatherInfo {
  const isNight = isDay === 0

  switch (weatherCode) {
    case 0:
      return {
        temperature: 0,
        condition: isNight ? "Clear night" : "Sunny",
        icon: isNight ? <Moon className="size-4 text-amber-400" /> : <Sun className="size-4 text-amber-400" />,
      }
    case 1:
    case 2:
    case 3:
      return {
        temperature: 0,
        condition: isNight ? "Mostly clear" : "Partly sunny",
        icon: <Cloud className="size-4 text-slate-500" />,
      }
    case 45:
    case 48:
      return {
        temperature: 0,
        condition: "Foggy",
        icon: <Cloud className="size-4 text-slate-400" />,
      }
    case 51:
    case 53:
    case 55:
    case 56:
    case 57:
    case 61:
    case 63:
    case 65:
    case 66:
    case 67:
    case 80:
    case 81:
    case 82:
      return {
        temperature: 0,
        condition: "Rainy",
        icon: <CloudRain className="size-4 text-sky-500" />,
      }
    case 71:
    case 73:
    case 75:
    case 77:
    case 85:
    case 86:
      return {
        temperature: 0,
        condition: "Snowy",
        icon: <CloudSnow className="size-4 text-sky-300" />,
      }
    default:
      return {
        temperature: 0,
        condition: isNight ? "Night" : "Clear",
        icon: isNight ? <Moon className="size-4 text-amber-400" /> : <Sun className="size-4 text-amber-400" />,
      }
  }
}

export function Header({ title }: HeaderProps) {
  const { theme, setTheme } = useTheme()
  const unreadCount = useAlertStore((s) => s.unreadCount)
  const [weather, setWeather] = React.useState<WeatherInfo | null>(null)
  const [weatherLoading, setWeatherLoading] = React.useState(true)
  const [weatherError, setWeatherError] = React.useState<string | null>(null)

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark")
  }

  React.useEffect(() => {
    const defaultCoords = { latitude: 6.9271, longitude: 79.8612 }

    const fetchWeather = async (latitude: number, longitude: number) => {
      try {
        setWeatherLoading(true)
        setWeatherError(null)

        const response = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true&timezone=auto`
        )

        if (!response.ok) {
          throw new Error("Failed to load weather")
        }

        const data = await response.json()
        const current = data.current_weather

        if (!current) {
          throw new Error("Weather data unavailable")
        }

        const baseInfo = getWeatherCondition(current.weathercode, current.is_day)

        setWeather({
          temperature: current.temperature,
          condition: baseInfo.condition,
          icon: baseInfo.icon,
        })
      } catch (error) {
        setWeatherError("Weather unavailable")
      } finally {
        setWeatherLoading(false)
      }
    }

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          fetchWeather(position.coords.latitude, position.coords.longitude)
        },
        () => {
          fetchWeather(defaultCoords.latitude, defaultCoords.longitude)
        },
        { timeout: 10000 }
      )
    } else {
      fetchWeather(defaultCoords.latitude, defaultCoords.longitude)
    }
  }, [])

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
      <div className="flex items-center gap-3">
        <div className="hidden items-center gap-2 rounded-full border border-border bg-muted/5 px-3 py-1 text-sm text-muted-foreground shadow-sm sm:flex">
          {weatherLoading ? (
            <span className="text-xs">Loading weather…</span>
          ) : weatherError ? (
            <span className="text-xs text-destructive">{weatherError}</span>
          ) : (
            <>
              <span className="flex items-center">{weather?.icon}</span>
              <span className="font-semibold">{weather?.temperature.toFixed(0)}°C</span>
              <span className="text-xs text-muted-foreground">{weather?.condition}</span>
            </>
          )}
        </div>
        <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
          {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </Button>
      </div>
    </div>
  )
}
