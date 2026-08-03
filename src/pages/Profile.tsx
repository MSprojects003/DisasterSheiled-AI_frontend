import { useCallback, useEffect, useState } from "react"
import PhoneInputPackage from "react-phone-input-2"
import "react-phone-input-2/lib/style.css"

import { useAuthStore } from "@/store/authStore"
import { useToast } from "@/hooks/useToast"
import { authApi } from "@/api/auth"
import { SRI_LANKA_DISTRICTS } from "@/lib/districts"

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"

import {
  Bell,
  CheckCircle2,
  Languages,
  Loader2,
  LogOut,
  RefreshCw,
  User,
} from "lucide-react"

/*
 * Fixes the "Element type is invalid" error that can happen
 * with react-phone-input-2 and Vite module imports.
 */
const PhoneInput =
  (
    PhoneInputPackage as unknown as {
      default?: typeof PhoneInputPackage
    }
  ).default ?? PhoneInputPackage

type ProfileUpdatePayload = {
  full_name?: string
  phone_number?: string
  district?: string
  latitude?: number
  longitude?: number
}

type SavingField =
  | "Full name"
  | "Mobile number"
  | "District"

export function ProfilePage() {
  const toast = useToast()

  const { user, setUser, logout } = useAuthStore()

  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [district, setDistrict] = useState("")

  const [language, setLanguage] = useState(
    () => localStorage.getItem("language_preference") || "en"
  )

  const [notifications, setNotifications] = useState(
    () => localStorage.getItem("sms_notifications") !== "false"
  )

  const [savingField, setSavingField] =
    useState<SavingField | null>(null)

  const [savedField, setSavedField] =
    useState<SavingField | null>(null)

  const [loadingProfile, setLoadingProfile] =
    useState(true)

  /*
   * Applies the user returned by authApi to both
   * Zustand and the local form fields.
   */
  const applyUserToPage = useCallback(
    (updatedUser: typeof user) => {
      if (!updatedUser) {
        return
      }

      setUser(updatedUser)

      setName(updatedUser.name || "")
      setEmail(updatedUser.email || "")
      setPhone(updatedUser.phone || "")
      setDistrict(updatedUser.district || "")
    },
    [setUser]
  )

  /*
   * Load the latest profile from PostgreSQL
   * when the page opens.
   */
  useEffect(() => {
    let isMounted = true

    async function loadProfile() {
      try {
        setLoadingProfile(true)

        const profile = await authApi.getProfile()

        if (isMounted) {
          applyUserToPage(profile as typeof user)
        }
      } catch (error) {
        console.error("Profile loading failed:", error)

        /*
         * If backend loading fails, use the currently
         * stored Zustand user.
         */
        if (isMounted && user) {
          setName(user.name || "")
          setEmail(user.email || "")
          setPhone(user.phone || "")
          setDistrict(user.district || "")

          toast.error(
            "Profile loading failed",
            "Showing the locally stored profile."
          )
        }
      } finally {
        if (isMounted) {
          setLoadingProfile(false)
        }
      }
    }

    void loadProfile()

    return () => {
      isMounted = false
    }
  }, [applyUserToPage])

  const showSavedStatus = (fieldName: SavingField) => {
    setSavedField(fieldName)

    window.setTimeout(() => {
      setSavedField((currentField) =>
        currentField === fieldName ? null : currentField
      )
    }, 2000)
  }

  const updateProfile = async (
    payload: ProfileUpdatePayload,
    fieldName: SavingField
  ) => {
    try {
      setSavingField(fieldName)
      setSavedField(null)

      const updatedUser = await authApi.updateProfile(payload)

      applyUserToPage(updatedUser as typeof user)
      showSavedStatus(fieldName)

      toast.success(
        "Profile updated",
        `${fieldName} was saved successfully.`
      )

      return updatedUser
    } catch (error) {
      console.error("Profile update failed:", error)

      toast.error(
        "Update failed",
        `Could not save ${fieldName.toLowerCase()}.`
      )

      throw error
    } finally {
      setSavingField(null)
    }
  }

  /*
   * Save name when the user leaves the input.
   */
  const handleNameBlur = async () => {
    const updatedName = name.trim()
    const previousName = user?.name?.trim() || ""

    if (updatedName.length < 2) {
      toast.warning(
        "Invalid name",
        "Full name must contain at least two characters."
      )

      setName(previousName)
      return
    }

    if (updatedName === previousName) {
      return
    }

    try {
      await updateProfile(
        {
          full_name: updatedName,
        },
        "Full name"
      )
    } catch {
      setName(previousName)
    }
  }

  /*
   * Save phone number when the user leaves the phone input.
   */
  const handlePhoneBlur = async () => {
    const updatedPhone = phone.replace(/\D/g, "")
    const previousPhone = (user?.phone || "").replace(/\D/g, "")

    /*
     * Expected format from react-phone-input-2:
     * 94771234567
     */
    if (!/^94[0-9]{9}$/.test(updatedPhone)) {
      toast.warning(
        "Invalid phone number",
        "Enter a valid Sri Lankan phone number."
      )

      setPhone(previousPhone)
      return
    }

    if (updatedPhone === previousPhone) {
      return
    }

    try {
      await updateProfile(
        {
          phone_number: updatedPhone,
        },
        "Mobile number"
      )
    } catch {
      setPhone(previousPhone)
    }
  }

  /*
   * District saves immediately after selection.
   */
  const handleDistrictChange = async (
    selectedDistrict: string
  ) => {
    const previousDistrict = user?.district || district

    setDistrict(selectedDistrict)

    if (selectedDistrict === previousDistrict) {
      return
    }

    try {
      await updateProfile(
        {
          district: selectedDistrict,
        },
        "District"
      )
    } catch {
      setDistrict(previousDistrict)
    }
  }

  const handleLanguageChange = (
    selectedLanguage: string
  ) => {
    setLanguage(selectedLanguage)

    localStorage.setItem(
      "language_preference",
      selectedLanguage
    )

    toast.success(
      "Preference saved",
      "Language preference updated."
    )
  }

  const handleNotificationChange = (
    selectedValue: string
  ) => {
    const enabled = selectedValue === "yes"

    setNotifications(enabled)

    localStorage.setItem(
      "sms_notifications",
      String(enabled)
    )

    toast.success(
      "Preference saved",
      enabled
        ? "SMS alerts are enabled."
        : "SMS alerts are disabled."
    )
  }

  const handleRefresh = async () => {
    try {
      setLoadingProfile(true)

      const profile = await authApi.getProfile()

      applyUserToPage(profile as typeof user)

      toast.success(
        "Profile refreshed",
        "Latest profile details loaded from PostgreSQL."
      )
    } catch (error) {
      console.error("Profile refresh failed:", error)

      toast.error(
        "Refresh failed",
        "Could not retrieve your profile."
      )
    } finally {
      setLoadingProfile(false)
    }
  }

  const getUserInitials = (value: string) => {
    if (!value.trim()) {
      return "U"
    }

    return value
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
  }

  const renderSavingStatus = (
    fieldName: SavingField
  ) => {
    if (savingField === fieldName) {
      return (
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Loader2 className="size-3 animate-spin" />
          Saving
        </span>
      )
    }

    if (savedField === fieldName) {
      return (
        <span className="flex items-center gap-1 text-xs text-emerald-600">
          <CheckCircle2 className="size-3" />
          Saved
        </span>
      )
    }

    return null
  }

  if (loadingProfile && !user) {
    return (
      <div className="flex min-h-72 items-center justify-center">
        <div className="space-y-3 text-center">
          <Loader2 className="mx-auto size-8 animate-spin text-primary" />

          <p className="text-sm text-muted-foreground">
            Loading your profile...
          </p>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <Card className="mx-auto max-w-md">
        <CardHeader>
          <CardTitle>Profile unavailable</CardTitle>

          <CardDescription>
            Please sign in to view your profile.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            Profile Settings
          </h2>

          <p className="text-muted-foreground">
            Information below is loaded from your PostgreSQL
            user profile.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={handleRefresh}
          disabled={loadingProfile}
        >
          {loadingProfile ? (
            <Loader2 className="mr-2 size-4 animate-spin" />
          ) : (
            <RefreshCw className="mr-2 size-4" />
          )}

          Refresh Profile
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Left profile summary */}
        <Card className="border-primary/10 md:col-span-1">
          <CardContent className="space-y-4 pt-6 text-center">
            <div className="flex justify-center">
              <Avatar className="size-24 border-4 border-primary/10 shadow-lg">
                {user.avatar && (
                  <AvatarImage src={user.avatar} alt={name || "User"} />
                )}

                <AvatarFallback className="bg-primary text-2xl font-bold text-primary-foreground">
                  {getUserInitials(name)}
                </AvatarFallback>
              </Avatar>
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-bold">
                {name || "User"}
              </h3>

              <p className="break-all text-sm text-muted-foreground">
                {email || "No email available"}
              </p>

              <p className="text-sm text-muted-foreground">
                {phone
                  ? `+${phone.replace(/\D/g, "")}`
                  : "No phone number available"}
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              <Badge
                variant="outline"
                className="text-xs"
              >
                Role:{" "}
                {user.role?.toUpperCase() || "CITIZEN"}
              </Badge>

              <Badge className="border-primary/25 bg-primary/20 text-xs font-normal text-primary">
                District: {district || "Not selected"}
              </Badge>
            </div>

            <div className="space-y-2 border-t pt-4 text-left text-xs text-muted-foreground">
              <div className="flex justify-between gap-3">
                <span>Account status:</span>

                <span className="font-semibold text-emerald-600">
                  Active
                </span>
              </div>

              <div className="flex justify-between gap-3">
                <span>Automatic saving:</span>

                <span className="font-semibold text-primary">
                  Enabled
                </span>
              </div>

              <div className="flex justify-between gap-3">
                <span>SMS alerts:</span>

                <span
                  className={
                    notifications
                      ? "font-semibold text-emerald-600"
                      : "font-semibold text-muted-foreground"
                  }
                >
                  {notifications ? "Enabled" : "Disabled"}
                </span>
              </div>
            </div>
          </CardContent>

          <CardFooter className="border-t bg-muted/10 p-3">
            <Button
              type="button"
              variant="ghost"
              onClick={logout}
              className="w-full text-red-600 hover:bg-red-500/5 hover:text-red-700"
            >
              <LogOut className="mr-2 size-4" />
              Sign Out
            </Button>
          </CardFooter>
        </Card>

        {/* Right profile details */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="size-5 text-primary" />
              Profile Details
            </CardTitle>

            <CardDescription>
              Name and mobile number save when you leave the
              field. District saves immediately.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            <div className="grid gap-5 sm:grid-cols-2">
              {/* Full name */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="profile-name">
                    Full Name
                  </Label>

                  {renderSavingStatus("Full name")}
                </div>

                <Input
                  id="profile-name"
                  value={name}
                  onChange={(event) =>
                    setName(event.target.value)
                  }
                  onBlur={handleNameBlur}
                  disabled={savingField === "Full name"}
                  autoComplete="name"
                  placeholder="Enter full name"
                />

                <p className="text-xs text-muted-foreground">
                  Saved when you leave this field.
                </p>
              </div>

              {/* Email */}
              <div className="space-y-2">
                <Label htmlFor="profile-email">
                  Email Address
                </Label>

                <Input
                  id="profile-email"
                  type="email"
                  value={email}
                  readOnly
                  className="cursor-not-allowed bg-muted"
                  placeholder="No email available"
                />

                <p className="text-xs text-muted-foreground">
                  Email cannot be changed.
                </p>
              </div>

              {/* Phone */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="profile-phone">
                    Mobile Number
                  </Label>

                  {renderSavingStatus("Mobile number")}
                </div>

                <PhoneInput
                  country="lk"
                  onlyCountries={["lk"]}
                  countryCodeEditable={false}
                  disableDropdown
                  value={phone}
                  onChange={(value) => setPhone(value)}
                  onBlur={handlePhoneBlur}
                  disabled={savingField === "Mobile number"}
                  inputProps={{
                    id: "profile-phone",
                    name: "phone_number",
                    autoComplete: "tel",
                  }}
                  containerClass="!w-full"
                  inputClass="!h-10 !w-full !rounded-md !border !border-input !bg-background !pl-12 !text-sm !text-foreground"
                  buttonClass="!rounded-l-md !border-input !bg-background"
                />

                <p className="text-xs text-muted-foreground">
                  SMS alerts are sent to this number.
                </p>
              </div>

              {/* District */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="profile-district">
                    District
                  </Label>

                  {renderSavingStatus("District")}
                </div>

                <Select
                  value={district}
                  onValueChange={handleDistrictChange}
                  disabled={savingField === "District"}
                >
                  <SelectTrigger id="profile-district">
                    <SelectValue placeholder="Select district" />
                  </SelectTrigger>

                  <SelectContent>
                    {SRI_LANKA_DISTRICTS.map((item) => (
                      <SelectItem
                        key={item.name}
                        value={item.name}
                      >
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <p className="text-xs text-muted-foreground">
                  District changes save immediately.
                </p>
              </div>
            </div>

            {/* Preferences */}
            <div className="space-y-4 border-t pt-5">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                <Languages className="size-4" />
                System Preferences
              </h4>

              <div className="grid gap-5 sm:grid-cols-2">
                {/* Language */}
                <div className="space-y-2">
                  <Label htmlFor="profile-language">
                    Primary Language
                  </Label>

                  <Select
                    value={language}
                    onValueChange={handleLanguageChange}
                  >
                    <SelectTrigger id="profile-language">
                      <SelectValue />
                    </SelectTrigger>

                    <SelectContent>
                      <SelectItem value="en">
                        English
                      </SelectItem>

                      <SelectItem value="si">
                        Sinhala (සිංහල)
                      </SelectItem>

                      <SelectItem value="ta">
                        Tamil (தமிழ்)
                      </SelectItem>
                    </SelectContent>
                  </Select>

                  <p className="text-xs text-muted-foreground">
                    Currently saved in browser storage.
                  </p>
                </div>

                {/* SMS preference */}
                <div className="space-y-2">
                  <Label htmlFor="profile-notifications">
                    SMS Emergency Alerts
                  </Label>

                  <Select
                    value={notifications ? "yes" : "no"}
                    onValueChange={handleNotificationChange}
                  >
                    <SelectTrigger id="profile-notifications">
                      <SelectValue />
                    </SelectTrigger>

                    <SelectContent>
                      <SelectItem value="yes">
                        <span className="flex items-center gap-2">
                          <Bell className="size-4" />
                          Enabled
                        </span>
                      </SelectItem>

                      <SelectItem value="no">
                        Disabled
                      </SelectItem>
                    </SelectContent>
                  </Select>

                  <p className="text-xs text-muted-foreground">
                    Currently saved in browser storage.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default ProfilePage