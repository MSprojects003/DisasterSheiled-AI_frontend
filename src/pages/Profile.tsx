import { useState } from "react"
import { useAuthStore } from "@/store/authStore"
import { useToast } from "@/hooks/useToast"
import { SRI_LANKA_DISTRICTS } from "@/lib/districts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { User, Shield, Bell, Languages, Save, KeyRound, LogOut, CheckCircle2, Moon, Sun } from "lucide-react"

export function ProfilePage() {
  const toast = useToast()
  const { user, setUser, logout } = useAuthStore()

  // Local form states
  const [name, setName] = useState(user?.name ?? "Operator")
  const [email, setEmail] = useState(user?.email ?? "operator@shield.ai")
  const [phone, setPhone] = useState(user?.phone ?? "+94 77 123 4567")
  const [district, setDistrict] = useState(user?.district ?? "Colombo")
  const [langPref, setLangPref] = useState("en")
  const [notifications, setNotifications] = useState(true)

  // Save handler
  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name || !email) {
      toast.warning("Validation Error", "Name and email cannot be blank.")
      return
    }

    // Save updated profile to store
    setUser({
      ...user!,
      name,
      email,
      phone,
      district,
      avatar: user?.avatar,
      role: user?.role ?? "operator",
    })

    toast.success("Profile Updated!", "Operator profile saved successfully.")
  }

  const getUserInitials = (nameStr: string): string => {
    return nameStr
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Operator Profile Settings</h2>
        <p className="text-muted-foreground">
          Manage your command center profile, notification settings, and preferences.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Left Column: Avatar & Summary */}
        <Card className="md:col-span-1 border-primary/10">
          <CardContent className="pt-6 text-center space-y-4">
            <div className="flex justify-center">
              <Avatar className="h-24 w-24 border-4 border-primary/10 shadow-lg">
                <AvatarImage src={user?.avatar} alt={name} />
                <AvatarFallback className="bg-primary text-primary-foreground text-2xl font-bold">
                  {getUserInitials(name)}
                </AvatarFallback>
              </Avatar>
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-bold">{name}</h3>
              <p className="text-sm text-muted-foreground">{email}</p>
            </div>
            <div className="flex justify-center gap-2">
              <Badge variant="outline" className="text-xs">
                Role: {user?.role?.toUpperCase() ?? "OPERATOR"}
              </Badge>
              <Badge className="bg-primary/20 text-primary border-primary/25 text-xs font-normal">
                District: {district}
              </Badge>
            </div>

            <div className="pt-4 border-t text-left space-y-2 text-xs text-muted-foreground">
              <div className="flex justify-between">
                <span>Account Status:</span>
                <span className="font-semibold text-green-600 dark:text-green-400">Active</span>
              </div>
              <div className="flex justify-between">
                <span>Workspace URL:</span>
                <span className="font-mono">d:/ams-projects/...</span>
              </div>
            </div>
          </CardContent>
          <CardFooter className="bg-muted/10 border-t p-3 justify-center">
            <Button
              variant="ghost"
              onClick={logout}
              className="text-red-600 hover:text-red-700 hover:bg-red-500/5 text-sm w-full flex items-center justify-center gap-2"
            >
              <LogOut className="h-4 w-4" />
              Sign Out of Session
            </Button>
          </CardFooter>
        </Card>

        {/* Right Column: Settings Form */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <User className="h-5 w-5 text-primary" />
              Profile Details & Preferences
            </CardTitle>
            <CardDescription>Update your operator credentials and system settings.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-6">
              {/* Profile Details */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="profile-name">Display Name</Label>
                  <Input
                    id="profile-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="profile-email">Email Address</Label>
                  <Input
                    id="profile-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="profile-phone">Mobile Number</Label>
                  <Input
                    id="profile-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="profile-district">Assigned District</Label>
                  <Select value={district} onValueChange={setDistrict}>
                    <SelectTrigger id="profile-district">
                      <SelectValue placeholder="Select District" />
                    </SelectTrigger>
                    <SelectContent>
                      {SRI_LANKA_DISTRICTS.map((d) => (
                        <SelectItem key={d.name} value={d.name}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Preferences */}
              <div className="border-t pt-4 space-y-4">
                <h4 className="text-sm font-semibold flex items-center gap-1.5 text-muted-foreground">
                  <Languages className="h-4 w-4" /> System Preferences
                </h4>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="pref-lang">Primary Language</Label>
                    <Select value={langPref} onValueChange={setLangPref}>
                      <SelectTrigger id="pref-lang">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="en">English (US/UK)</SelectItem>
                        <SelectItem value="si">Sinhala (සිංහල)</SelectItem>
                        <SelectItem value="ta">Tamil (தமிழ்)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="pref-notif">Command Alerts Broadcasts</Label>
                    <Select
                      value={notifications ? "yes" : "no"}
                      onValueChange={(val) => setNotifications(val === "yes")}
                    >
                      <SelectTrigger id="pref-notif">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="yes">Enabled (SMS Broadcasts)</SelectItem>
                        <SelectItem value="no">Disabled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Buttons */}
              <div className="border-t pt-4 flex justify-end gap-2">
                <Button type="submit" className="flex items-center gap-1.5">
                  <Save className="h-4 w-4" /> Save Profile Settings
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default ProfilePage
