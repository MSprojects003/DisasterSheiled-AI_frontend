import { useState, type ReactNode } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Link, useNavigate } from "react-router-dom"
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  LocateFixed,
  MapPin,
  Radar,
  ShieldCheck,
} from "lucide-react"
import PhoneInputModule from "react-phone-input-2"
import "react-phone-input-2/lib/style.css"

// react-phone-input-2 ships as CommonJS; under Vite's ESM interop the
// default import can resolve to the module object instead of the
// component itself. This normalizes it either way.
const PhoneInput = (PhoneInputModule as any).default ?? PhoneInputModule

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"

import { SRI_LANKA_DISTRICTS } from "@/lib/districts"
import { useAuth } from "@/hooks/useAuth"
import { useTheme } from "@/components/theme-provider"
import { useToast } from "@/hooks/useToast"
import whiteLogo from "@/assets/logo/white_logo.png"
import blackLogo from "@/assets/logo/black_logo.png"

const registerSchema = z
  .object({
    full_name: z.string().trim().min(2, "Full name is required"),

    email: z.string().trim().email("Enter a valid email address"),

    phone_number: z.string().trim().min(9, "Enter a valid mobile number"),

    district: z.string().min(1, "Select your district"),

    latitude: z.number({
      required_error: "Verify your location to continue",
      invalid_type_error: "Invalid latitude",
    }),

    longitude: z.number({
      required_error: "Verify your location to continue",
      invalid_type_error: "Invalid longitude",
    }),

    password: z.string().min(6, "Use at least 6 characters"),

    confirmPassword: z.string().min(1, "Confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })

type RegisterFormValues = z.infer<typeof registerSchema>

const STEPS = [
  { id: "identity", label: "Identity" },
  { id: "location", label: "Location" },
  { id: "security", label: "Security" },
] as const

type StepId = (typeof STEPS)[number]["id"]

const STEP_FIELDS: Record<StepId, (keyof RegisterFormValues)[]> = {
  identity: ["full_name", "email", "phone_number"],
  location: ["district", "latitude", "longitude"],
  security: ["password", "confirmPassword"],
}

function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180

  const earthRadiusKm = 6371

  const latitudeDifference = toRadians(lat2 - lat1)
  const longitudeDifference = toRadians(lon2 - lon1)

  const value =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(longitudeDifference / 2) ** 2

  return (
    earthRadiusKm * (2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value)))
  )
}

function findNearestDistrict(
  latitude: number,
  longitude: number
): string | null {
  let nearestDistrict: string | null = null
  let shortestDistance = Number.POSITIVE_INFINITY

  for (const district of SRI_LANKA_DISTRICTS) {
    if (
      typeof district.latitude !== "number" ||
      typeof district.longitude !== "number"
    ) {
      continue
    }

    const distance = haversineDistanceKm(
      latitude,
      longitude,
      district.latitude,
      district.longitude
    )

    if (distance < shortestDistance) {
      shortestDistance = distance
      nearestDistrict = district.name
    }
  }

  return nearestDistrict
}

function createUsername(fullName: string, email: string): string {
  const emailUsername = email
    .split("@")[0]
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")

  if (emailUsername.length >= 3) {
    return `${emailUsername}_${Date.now().toString().slice(-6)}`
  }

  const nameUsername = fullName
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_]/g, "")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")

  return `${nameUsername || "user"}_${Date.now().toString().slice(-6)}`
}

// react-phone-input-2 returns digits only, no "+", e.g. "94771234567"
function normalizePhoneNumber(phoneNumber: string): string {
  return phoneNumber.replace(/[^\d]/g, "")
}

function StepIndicator({
  currentIndex,
  maxUnlockedIndex,
  onSelect,
}: {
  currentIndex: number
  maxUnlockedIndex: number
  onSelect: (stepId: StepId) => void
}) {
  return (
    <TabsList className="grid h-auto w-full grid-cols-3 gap-2 bg-transparent p-0">
      {STEPS.map((step, index) => {
        const isCompleted = index < maxUnlockedIndex
        const isCurrent = index === currentIndex
        const isLocked = index > maxUnlockedIndex

        return (
          <TabsTrigger
            key={step.id}
            active={isCurrent}
            disabled={isLocked}
            onClick={() => !isLocked && onSelect(step.id)}
            className={cn(
              "flex h-auto flex-col items-center gap-2 rounded-lg border bg-transparent px-2 py-3 text-xs font-medium text-muted-foreground shadow-none transition-colors",
              "data-[state=active]:border-primary data-[state=active]:bg-primary/5 data-[state=active]:text-primary data-[state=active]:shadow-none",
              isCompleted && !isCurrent && "border-emerald-500/40 text-emerald-600",
              isLocked && "cursor-not-allowed opacity-50"
            )}
          >
            <span
              className={cn(
                "flex size-6 items-center justify-center rounded-full border text-[11px] font-semibold",
                isCurrent && "border-primary bg-primary text-primary-foreground",
                isCompleted && !isCurrent &&
                  "border-emerald-500 bg-emerald-500 text-white",
                isLocked && "border-border text-muted-foreground"
              )}
            >
              {isCompleted && !isCurrent ? <Check className="size-3.5" /> : index + 1}
            </span>
            <span className="hidden sm:inline">{step.label}</span>
          </TabsTrigger>
        )
      })}
    </TabsList>
  )
}

export function RegisterForm() {
  const navigate = useNavigate()
  const toast = useToast()
  const { theme } = useTheme()

  const { register: registerUser, isLoading } = useAuth()

  const resolvedTheme =
    theme === "system"
      ? typeof window !== "undefined" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : theme

  const logoSrc = resolvedTheme === "dark" ? whiteLogo : blackLogo

  const [activeStep, setActiveStep] = useState<StepId>("identity")
  const [maxUnlockedIndex, setMaxUnlockedIndex] = useState(0)

  const [isGettingLocation, setIsGettingLocation] = useState(false)
  const [locationCaptured, setLocationCaptured] = useState(false)
  const [detectedDistrict, setDetectedDistrict] = useState<string | null>(
    null
  )
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const {
    register,
    control,
    handleSubmit,
    trigger,
    setValue,
    watch,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),

    defaultValues: {
      full_name: "",
      email: "",
      phone_number: "",
      district: "",
      password: "",
      confirmPassword: "",
    },
  })

  const latitude = watch("latitude")
  const longitude = watch("longitude")
  const selectedDistrict = watch("district")

  const currentIndex = STEPS.findIndex((step) => step.id === activeStep)

  const goToStep = (stepId: StepId) => {
    const targetIndex = STEPS.findIndex((step) => step.id === stepId)
    // Only allow navigating to a step that's been unlocked — prevents
    // skipping ahead by clicking a tab trigger directly.
    if (targetIndex <= maxUnlockedIndex) {
      setActiveStep(stepId)
    }
  }

  const handleNext = async () => {
    const fieldsToValidate = STEP_FIELDS[activeStep]
    const isValid = await trigger(fieldsToValidate)

    if (!isValid) return

    const nextIndex = currentIndex + 1

    if (nextIndex < STEPS.length) {
      setMaxUnlockedIndex((prev) => Math.max(prev, nextIndex))
      setActiveStep(STEPS[nextIndex].id)
    }
  }

  const handleBack = () => {
    const prevIndex = currentIndex - 1
    if (prevIndex >= 0) {
      setActiveStep(STEPS[prevIndex].id)
    }
  }

  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error(
        "Location unavailable",
        "Your browser does not support location services."
      )
      return
    }

    setIsGettingLocation(true)
    setLocationCaptured(false)
    setDetectedDistrict(null)

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const currentLatitude = position.coords.latitude
        const currentLongitude = position.coords.longitude

        setValue("latitude", currentLatitude, {
          shouldValidate: true,
          shouldDirty: true,
        })

        setValue("longitude", currentLongitude, {
          shouldValidate: true,
          shouldDirty: true,
        })

        const nearestDistrict = findNearestDistrict(
          currentLatitude,
          currentLongitude
        )

        if (nearestDistrict) {
          setValue("district", nearestDistrict, {
            shouldValidate: true,
            shouldDirty: true,
          })

          setDetectedDistrict(nearestDistrict)
        }

        setLocationCaptured(true)
        setIsGettingLocation(false)

        toast.success(
          "Location verified",
          nearestDistrict
            ? `Nearest district detected: ${nearestDistrict}. Please confirm it is correct.`
            : "Coordinates captured. Please select your district."
        )
      },

      (error) => {
        setIsGettingLocation(false)
        setLocationCaptured(false)

        let message = "Unable to retrieve your current location."

        if (error.code === error.PERMISSION_DENIED) {
          message =
            "Location permission was denied. Please allow location access."
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          message = "Your current location is unavailable."
        } else if (error.code === error.TIMEOUT) {
          message = "Location request timed out. Please try again."
        }

        toast.error("Location error", message)
      },

      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    )
  }

  const onSubmit = async (values: RegisterFormValues) => {
    try {
      const fullName = values.full_name.trim()
      const email = values.email.trim().toLowerCase()

      await registerUser({
        username: createUsername(fullName, email),
        full_name: fullName,
        email,
        password: values.password,
        phone_number: normalizePhoneNumber(values.phone_number),
        district: values.district,
        latitude: values.latitude,
        longitude: values.longitude,
      })

      toast.success(
        "Account created",
        "Your account was registered successfully."
      )

      navigate("/dashboard")
    } catch (error) {
      console.error("Registration error:", error)

      const message =
        error instanceof Error
          ? error.message
          : "Check your details and try again."

      toast.error("Registration failed", message)
    }
  }

  const isLastStep = currentIndex === STEPS.length - 1

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background p-4">
      <Card className="w-full max-w-lg overflow-hidden border-0 shadow-xl ring-1 ring-border/50">
        <CardHeader className="space-y-5 pb-2 pt-8 text-center">
          <div className="relative mx-auto flex size-16 items-center justify-center">
            <span className="absolute inset-0 rounded-full bg-primary/15 motion-safe:animate-ping motion-reduce:hidden" />
            <span className="absolute inset-[6px] rounded-none bg-transparent" />
            <div className="relative flex size-16 items-center justify-center">
              <img
                src={logoSrc}
                alt="Disaster Shield AI logo"
                className="h-auto w-auto scale-200  "
              />
            </div>
          </div>

          <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75 motion-reduce:hidden" />
              <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
            </span>
            Live district monitoring network
          </div>

          <div className="space-y-1.5">
            <CardTitle className="text-2xl font-semibold tracking-tight">
              Create account
            </CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Register for Disaster-Shield AI emergency alerts
            </CardDescription>
          </div>
        </CardHeader>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          {/*
            NOTE: This project's <Tabs> primitive (components/ui/tabs.tsx)
            is a plain styling shell — it has no internal state/context and
            doesn't compare a `value` prop to decide what's active. So we
            don't pass value/onValueChange to <Tabs> here (they'd just leak
            onto the DOM node as invalid attributes). Instead, StepIndicator
            drives TabsTrigger's `active`/`onClick` directly from React
            state, and each TabsContent panel below is manually gated by
            `activeStep === "..."` so only one ever renders at a time.
          */}
          <Tabs>
            <CardContent className="space-y-6 px-8 pt-6">
              <StepIndicator
                currentIndex={currentIndex}
                maxUnlockedIndex={maxUnlockedIndex}
                onSelect={goToStep}
              />

              {/* Step 1 — Identity */}
              {activeStep === "identity" && (
                <TabsContent className="mt-0 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="full_name" className="text-sm font-medium">
                      Full name
                    </Label>
                    <Input
                      id="full_name"
                      placeholder="Enter your full name"
                      autoComplete="name"
                      className="h-11"
                      {...register("full_name")}
                    />
                    {errors.full_name && (
                      <p className="text-sm text-destructive">
                        {errors.full_name.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-sm font-medium">
                      Email address
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="name@example.com"
                      autoComplete="email"
                      className="h-11"
                      {...register("email")}
                    />
                    {errors.email && (
                      <p className="text-sm text-destructive">
                        {errors.email.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone_number" className="text-sm font-medium">
                      Mobile number
                    </Label>
                    <Controller
                      name="phone_number"
                      control={control}
                      render={({ field: { onChange, value } }) => (
                        <PhoneInput
                          country={"lk"}
                          onlyCountries={["lk"]}
                          value={value}
                          onChange={(phone: string) => onChange(phone)}
                          disableDropdown
                          placeholder="77 123 4567"
                          inputProps={{
                            id: "phone_number",
                            autoComplete: "tel",
                          }}
                          containerClass="w-full"
                          inputClass="!h-11 !w-full !rounded-md !border !border-input !bg-transparent !pl-14 !pr-3 !text-sm !shadow-sm focus:!border-ring focus:!ring-3 focus:!ring-ring/50"
                          buttonClass="!border !border-input !rounded-l-md !bg-transparent !px-2"
                          dropdownClass="!bg-popover !text-popover-foreground"
                        />
                      )}
                    />
                    <p className="text-xs text-muted-foreground">
                      This number will receive emergency SMS alerts.
                    </p>
                    {errors.phone_number && (
                      <p className="text-sm text-destructive">
                        {errors.phone_number.message}
                      </p>
                    )}
                  </div>
                </TabsContent>
              )}

              {/* Step 2 — Location */}
              {activeStep === "location" && (
                <TabsContent className="mt-0 space-y-4">
                  <div className="space-y-3 rounded-xl border bg-muted/20 p-4">
                    <div className="flex items-start gap-3">
                      <MapPin className="mt-0.5 size-5 shrink-0 text-primary" />
                      <div>
                        <p className="text-sm font-medium">Current location</p>
                        <p className="text-xs text-muted-foreground">
                          Your coordinates help identify whether you are close
                          to a high-risk district.
                        </p>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      className="h-11 w-full"
                      disabled={isGettingLocation}
                      onClick={handleGetCurrentLocation}
                    >
                      {isGettingLocation ? (
                        <>
                          <Loader2 className="mr-2 size-4 animate-spin" />
                          Getting location...
                        </>
                      ) : locationCaptured ? (
                        <>
                          <CheckCircle2 className="mr-2 size-4 text-emerald-600" />
                          Location verified
                        </>
                      ) : (
                        <>
                          <LocateFixed className="mr-2 size-4" />
                          Verify current location
                        </>
                      )}
                    </Button>

                    {locationCaptured &&
                      latitude !== undefined &&
                      longitude !== undefined && (
                        <div className="rounded-lg border bg-background p-3">
                          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-600">
                            <Radar className="size-3.5" />
                            Coordinates captured
                          </div>

                          <div className="grid grid-cols-2 gap-3 font-mono text-xs">
                            <div>
                              <span className="text-muted-foreground">
                                Latitude
                              </span>
                              <p className="font-medium">
                                {latitude.toFixed(6)}
                              </p>
                            </div>

                            <div>
                              <span className="text-muted-foreground">
                                Longitude
                              </span>
                              <p className="font-medium">
                                {longitude.toFixed(6)}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                    {(errors.latitude || errors.longitude) && (
                      <p className="text-sm text-destructive">
                        Click "Verify current location" to continue.
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="district" className="text-sm font-medium">
                      District
                    </Label>

                    <Controller
                      name="district"
                      control={control}
                      render={({ field }) => (
                        <Select
                          value={field.value}
                          onValueChange={(value) => {
                            field.onChange(value)

                            if (value !== detectedDistrict) {
                              setDetectedDistrict(null)
                            }
                          }}
                        >
                          <SelectTrigger id="district" className="h-11">
                            <SelectValue placeholder="Select your district" />
                          </SelectTrigger>

                          <SelectContent>
                            {SRI_LANKA_DISTRICTS.map((district) => (
                              <SelectItem
                                key={district.name}
                                value={district.name}
                              >
                                {district.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />

                    {detectedDistrict &&
                      selectedDistrict === detectedDistrict && (
                        <p className="flex items-center gap-1 text-xs text-emerald-600">
                          <ShieldCheck className="size-3.5" />
                          Nearest district selected automatically. Please
                          confirm it is correct.
                        </p>
                      )}

                    {errors.district && (
                      <p className="text-sm text-destructive">
                        {errors.district.message}
                      </p>
                    )}
                  </div>
                </TabsContent>
              )}

              {/* Step 3 — Security */}
              {activeStep === "security" && (
                <TabsContent className="mt-0 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="password" className="text-sm font-medium">
                      Password
                    </Label>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        className="h-11 pr-10"
                        {...register("password")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((current) => !current)}
                        className="absolute right-0 top-0 flex h-11 w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
                        tabIndex={-1}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                      >
                        {showPassword ? (
                          <EyeOff className="size-4" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                      </button>
                    </div>
                    {errors.password && (
                      <p className="text-sm text-destructive">
                        {errors.password.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="confirmPassword"
                      className="text-sm font-medium"
                    >
                      Confirm password
                    </Label>
                    <div className="relative">
                      <Input
                        id="confirmPassword"
                        type={showConfirmPassword ? "text" : "password"}
                        autoComplete="new-password"
                        className="h-11 pr-10"
                        {...register("confirmPassword")}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setShowConfirmPassword((current) => !current)
                        }
                        className="absolute right-0 top-0 flex h-11 w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
                        tabIndex={-1}
                        aria-label={
                          showConfirmPassword ? "Hide password" : "Show password"
                        }
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="size-4" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                      </button>
                    </div>
                    {errors.confirmPassword && (
                      <p className="text-sm text-destructive">
                        {errors.confirmPassword.message}
                      </p>
                    )}
                  </div>
                </TabsContent>
              )}
            </CardContent>
          </Tabs>

          <CardFooter className="flex flex-col gap-5 border-t bg-muted/10 px-8 pb-8 pt-6">
            <div className="flex w-full gap-3">
              {currentIndex > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 flex-1"
                  onClick={handleBack}
                >
                  <ChevronLeft className="mr-1 size-4" />
                  Back
                </Button>
              )}

              {!isLastStep ? (
                <Button
                  type="button"
                  className="h-11 flex-1 text-sm font-medium"
                  onClick={handleNext}
                >
                  Next
                  <ChevronRight className="ml-1 size-4" />
                </Button>
              ) : (
                <Button
                  type="submit"
                  className="h-11 flex-1 text-sm font-medium"
                  disabled={isLoading || isGettingLocation}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 size-4 animate-spin" />
                      Creating account...
                    </>
                  ) : (
                    "Create account"
                  )}
                </Button>
              )}
            </div>

            <p className="text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-medium text-primary hover:underline"
              >
                Sign in
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}

export default RegisterForm