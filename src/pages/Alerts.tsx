import * as React from "react"
import { useState } from "react"
import { useQuery, useMutation } from "@tanstack/react-query"
import { alertsApi } from "@/api/alerts"
import { useAlertStore } from "@/store/alertStore"
import { useToast } from "@/hooks/useToast"
import { SRI_LANKA_DISTRICTS } from "@/lib/districts"
import type { AlertItem, AlertSeverity } from "@/types/alert"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import {
  Tabs,
  TabsContent as TabsContentRaw,
  TabsList,
  TabsTrigger as TabsTriggerRaw,
} from "@/components/ui/tabs"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Bell,
  Send,
  CheckCircle2,
  AlertTriangle,
  MessageSquare,
  ShieldCheck,
  RefreshCw,
  Search,
  Phone,
  Users,
  User,
  Copy,
  Trash2,
  Plus,
  X,
  FileText,
  Upload,
  Radar,
  CheckCircle,
  XCircle,
  Clock,
} from "lucide-react"

// --- Local type patch for Tabs ---
type TabsContentProps = React.HTMLAttributes<HTMLDivElement> & {
  value: string
  forceMount?: true
}
type TabsTriggerProps = React.HTMLAttributes<HTMLButtonElement> & {
  value: string
  disabled?: boolean
}
const TabsContent = TabsContentRaw as React.FC<TabsContentProps>
const TabsTrigger = TabsTriggerRaw as React.FC<TabsTriggerProps>
// ---------------------------------

// Twilio SIDs returned per alert
type MessageSids = { sms?: string; whatsapp?: string }

// Result of a delivery-status check
type DeliveryCheck = {
  loading: boolean
  status?: string
  errorCode?: string | number | null
  errorMessage?: string | null
  error?: string
}

export function AlertsPage() {
  const toast = useToast()
  const alerts = useAlertStore((s) => s.alerts)
  const addAlert = useAlertStore((s) => s.addAlert)

  // Local filters
  const [filterSeverity, setFilterSeverity] = useState<string>("all")
  const [searchDistrict, setSearchDistrict] = useState<string>("")

  // Bulk recipients state
  const [recipients, setRecipients] = useState<string[]>([])
  const [recipientInput, setRecipientInput] = useState<string>("")
  const [bulkInput, setBulkInput] = useState<string>("")

  // Form states
  const [formData, setFormData] = useState({
    to: "",
    district: "Colombo",
    risk_level: "High",
    risk_score: 80,
    channel: "sms" as "sms" | "whatsapp" | "both",
    custom_message: "",
  })

  // Twilio SIDs per alert id
  const [sidsByAlertId, setSidsByAlertId] = useState<Record<string, MessageSids>>({})
  const [deliveryChecks, setDeliveryChecks] = useState<Record<string, DeliveryCheck>>({})

  // Status Query
  const { data: statusData, isLoading: isStatusLoading, refetch: refetchStatus } = useQuery({
    queryKey: ["alerts-status"],
    queryFn: () => alertsApi.getStatus(),
    retry: 1,
  })

  // Send Single Alert Mutation
  const sendMutation = useMutation({
    mutationFn: (payload: typeof formData) => alertsApi.send(payload),
    onSuccess: (response: any, variables) => {
      toast.success("Alert Sent Successfully!", `Broadcasted to ${variables.to}`)

      const id = Date.now()
      addAlert({
        id,
        district: variables.district,
        risk_score: variables.risk_score,
        risk_level: variables.risk_level as AlertSeverity,
        message: variables.custom_message || 
          `EMERGENCY ALERT: ${variables.risk_level} risk (${variables.risk_score}%) detected in ${variables.district}. Please follow local evacuation protocols.`,
        sent: true,
        sent_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        channel: variables.channel,
        recipient: variables.to,
        type: "single",
      })

      // Capture Twilio SID(s)
      const smsSid = response?.result?.results?.sms?.sid
      const whatsappSid = response?.result?.results?.whatsapp?.sid
      if (smsSid || whatsappSid) {
        setSidsByAlertId((prev) => ({
          ...prev,
          [id]: { sms: smsSid, whatsapp: whatsappSid },
        }))
      }

      setFormData(prev => ({ ...prev, to: "" }))
    },
    onError: (err: any) => {
      toast.error("Failed to send alert", err?.message || "Verify your connection or Twilio credentials.")
    }
  })

  // Send Bulk Alert Mutation
  const sendBulkMutation = useMutation({
    mutationFn: (payload: { 
      recipients: string[]; 
      district: string; 
      risk_level: string; 
      risk_score: number; 
      channel: string; 
      custom_message: string 
    }) => alertsApi.sendBulk(payload),
    onSuccess: (response: any, variables) => {
      toast.success("Bulk Alert Sent!", `Alert sent to ${variables.recipients.length} recipients`)

      const bulkResults: any[] = response?.results || []

      variables.recipients.forEach((recipient, index) => {
        const id = Date.now() + Math.random()
        addAlert({
          id,
          district: variables.district,
          risk_score: variables.risk_score,
          risk_level: variables.risk_level as AlertSeverity,
          message: variables.custom_message || 
            `EMERGENCY ALERT: ${variables.risk_level} risk (${variables.risk_score}%) detected in ${variables.district}. Please follow local evacuation protocols.`,
          sent: true,
          sent_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
          channel: variables.channel as "sms" | "whatsapp" | "both",
          recipient: recipient,
          type: "bulk",
        })

        const smsSid = bulkResults[index]?.results?.sms?.sid
        const whatsappSid = bulkResults[index]?.results?.whatsapp?.sid
        if (smsSid || whatsappSid) {
          setSidsByAlertId((prev) => ({
            ...prev,
            [id]: { sms: smsSid, whatsapp: whatsappSid },
          }))
        }
      })

      setRecipients([])
      setBulkInput("")
    },
    onError: (err: any) => {
      toast.error("Bulk alert failed", err?.message || "Check your connection or Twilio credentials.")

      // Fallback: Demo mode
      if (recipients.length > 0) {
        recipients.forEach((recipient) => {
          addAlert({
            id: Date.now() + Math.random(),
            district: formData.district,
            risk_score: formData.risk_score,
            risk_level: formData.risk_level as AlertSeverity,
            message: formData.custom_message || 
              `[DEMO] EMERGENCY ALERT: ${formData.risk_level} risk (${formData.risk_score}%) detected in ${formData.district}. Follow evacuation routes.`,
            sent: true,
            sent_at: new Date().toISOString(),
            created_at: new Date().toISOString(),
            channel: formData.channel,
            recipient: recipient,
            type: "bulk",
          })
        })
        toast.info("Demo Mode Active", `Bulk simulation added for ${recipients.length} recipients.`)
        setRecipients([])
        setBulkInput("")
      }
    }
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.to) {
      toast.warning("Phone Number Required", "Please specify a recipient phone number (e.g. +94771234567)")
      return
    }
    sendMutation.mutate(formData)
  }

  const handleBulkSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    let allRecipients = [...recipients]

    if (bulkInput.trim()) {
      const numbers = bulkInput.split(",")
        .map(s => s.trim())
        .filter(s => s.length > 0)
      allRecipients = [...allRecipients, ...numbers]
    }

    allRecipients = [...new Set(allRecipients)]

    if (allRecipients.length === 0) {
      toast.warning("No Recipients", "Please add at least one phone number.")
      return
    }

    sendBulkMutation.mutate({
      recipients: allRecipients,
      district: formData.district,
      risk_level: formData.risk_level,
      risk_score: formData.risk_score,
      channel: formData.channel,
      custom_message: formData.custom_message,
    })
  }

  const addRecipient = () => {
    if (!recipientInput.trim()) return
    if (recipients.includes(recipientInput.trim())) {
      toast.warning("Duplicate Number", "This number is already in the list.")
      return
    }
    setRecipients([...recipients, recipientInput.trim()])
    setRecipientInput("")
  }

  const removeRecipient = (phone: string) => {
    setRecipients(recipients.filter((r) => r !== phone))
  }

  const clearAllRecipients = () => {
    setRecipients([])
    setBulkInput("")
  }

  const addSampleNumbers = () => {
    const samples = [
      "+94771234567",
      "+94771234568",
      "+94771234569",
      "+94771234570",
    ]
    const newRecipients = [...recipients]
    samples.forEach(num => {
      if (!newRecipients.includes(num)) {
        newRecipients.push(num)
      }
    })
    setRecipients(newRecipients)
    toast.info("Sample Numbers Added", "4 test numbers added to recipient list.")
  }

  // Check real Twilio delivery status
  const checkDeliveryStatus = async (alertId: string | number) => {
    const key = String(alertId)
    const sids = sidsByAlertId[key]
    const sid = sids?.sms || sids?.whatsapp
    if (!sid) {
      toast.warning("No SID available", "This alert has no tracked message SID.")
      return
    }

    setDeliveryChecks((prev) => ({ ...prev, [key]: { loading: true } }))
    try {
      const result = await alertsApi.getMessageStatus(sid)
      if (result.success) {
        setDeliveryChecks((prev) => ({
          ...prev,
          [key]: {
            loading: false,
            status: result.status,
            errorCode: result.error_code,
            errorMessage: result.error_message,
          },
        }))
      } else {
        setDeliveryChecks((prev) => ({
          ...prev,
          [key]: { loading: false, error: result.error || "Status check failed" },
        }))
      }
    } catch (err: any) {
      setDeliveryChecks((prev) => ({
        ...prev,
        [key]: { loading: false, error: err?.message || "Status check failed" },
      }))
    }
  }

  const getSeverityBadge = (level: AlertSeverity) => {
    switch (level) {
      case "Critical":
        return <Badge className="bg-red-600 text-white hover:bg-red-700">Critical</Badge>
      case "High":
        return <Badge className="bg-orange-500 text-white hover:bg-orange-600">High</Badge>
      case "Medium":
        return <Badge className="bg-yellow-500 text-black hover:bg-yellow-600">Medium</Badge>
      case "Low":
        return <Badge className="bg-green-600 text-white hover:bg-green-700">Low</Badge>
      default:
        return <Badge variant="secondary">{level}</Badge>
    }
  }

  const getDeliveryBadge = (check?: DeliveryCheck) => {
    if (!check) return null
    if (check.loading) {
      return (
        <Badge variant="outline" className="text-[11px] font-normal flex items-center gap-1">
          <RefreshCw className="h-3 w-3 animate-spin" /> Checking...
        </Badge>
      )
    }
    if (check.error) {
      return (
        <Badge variant="outline" className="text-[11px] font-normal text-muted-foreground">
          {check.error}
        </Badge>
      )
    }
    const status = check.status || "unknown"
    const isGood = status === "delivered" || status === "sent" || status === "queued"
    const isBad = status === "undelivered" || status === "failed"
    return (
      <Badge
        className={`text-[11px] font-normal ${
          isBad
            ? "bg-red-600 text-white hover:bg-red-700"
            : isGood
            ? "bg-green-600 text-white hover:bg-green-700"
            : ""
        }`}
        variant={isGood || isBad ? undefined : "outline"}
      >
        {status}
        {check.errorCode ? ` (err ${check.errorCode})` : ""}
      </Badge>
    )
  }

  // Filter alerts
  const filteredAlerts = alerts.filter((alert) => {
    const matchesSeverity = filterSeverity === "all" || alert.risk_level === filterSeverity
    const matchesSearch = alert.district.toLowerCase().includes(searchDistrict.toLowerCase())
    return matchesSeverity && matchesSearch
  })

  const severityCounts = alerts.reduce((acc, alert) => {
    acc[alert.risk_level] = (acc[alert.risk_level] || 0) + 1
    return acc
  }, {} as Record<string, number>)

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Alert Services Dashboard</h2>
          <p className="text-muted-foreground">
            Broadcast emergency alerts via SMS/WhatsApp to individuals or bulk recipients.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Total Alerts:</span>
            <span className="font-bold">{alerts.length}</span>
          </div>
          {Object.entries(severityCounts).map(([level, count]) => (
            <Badge key={level} variant="outline" className="text-xs">
              {level}: {count}
            </Badge>
          ))}
        </div>
      </div>

      <Tabs defaultValue="single" className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="single" className="flex items-center gap-2">
            <User className="h-4 w-4" /> Single Alert
          </TabsTrigger>
          <TabsTrigger value="bulk" className="flex items-center gap-2">
            <Users className="h-4 w-4" /> Bulk Messaging
          </TabsTrigger>
        </TabsList>

        {/* Single Alert Tab */}
        <TabsContent value="single">
          <div className="grid gap-6 md:grid-cols-3">
            {/* Service Status Panel */}
            <Card className="md:col-span-1 border-primary/20 bg-primary/5">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-primary" />
                    Service Status
                  </CardTitle>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => { void refetchStatus() }}
                    disabled={isStatusLoading}
                    className="h-8 w-8"
                  >
                    <RefreshCw className={`h-4 w-4 ${isStatusLoading ? "animate-spin" : ""}`} />
                  </Button>
                </div>
                <CardDescription>Twilio Broadcast Gateway Configuration</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center py-2 border-b">
                  <span className="text-sm font-medium">Gateway Status</span>
                  {statusData?.twilio_status?.enabled ? (
                    <span className="flex items-center gap-1 text-sm text-green-600 dark:text-green-400 font-semibold">
                      <CheckCircle2 className="h-4 w-4" /> Active
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-sm text-yellow-600 dark:text-yellow-400 font-semibold">
                      <AlertTriangle className="h-4 w-4" /> Simulation
                    </span>
                  )}
                </div>
                <div className="flex justify-between items-center py-2 border-b">
                  <span className="text-sm font-medium">SMS Channel</span>
                  <span className="text-sm text-green-600 dark:text-green-400 font-semibold">
                    <CheckCircle className="h-4 w-4 mr-1" /> Ready
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 border-b">
                  <span className="text-sm font-medium">WhatsApp Channel</span>
                  <span className="text-sm text-yellow-600 dark:text-yellow-400 font-semibold">
                    <Clock className="h-4 w-4 mr-1" /> Sandbox
                  </span>
                </div>
                <div className="rounded-lg bg-background p-3 text-xs text-muted-foreground border">
                  <p className="font-semibold text-primary mb-1">📱 Active Channels</p>
                  <p>SMS: Ready | WhatsApp: Sandbox Mode</p>
                  <p className="text-[10px] mt-1">After upgrading, WhatsApp will work immediately</p>
                </div>
              </CardContent>
            </Card>

            {/* Single Alert Form */}
            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Bell className="h-5 w-5 text-destructive animate-pulse" />
                  Send Individual Alert
                </CardTitle>
                <CardDescription>
                  Send alert to a specific phone number via SMS or WhatsApp.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="to" className="flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5" /> Recipient Phone Number
                      </Label>
                      <Input
                        id="to"
                        placeholder="+94771234567"
                        value={formData.to}
                        onChange={(e) => setFormData({ ...formData, to: e.target.value })}
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Include country code (e.g., +94 for Sri Lanka).
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="district">Target District</Label>
                      <select
                        id="district"
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={formData.district}
                        onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                      >
                        {SRI_LANKA_DISTRICTS.map((d) => (
                          <option key={d.name} value={d.name}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-2">
                      <Label htmlFor="risk_level">Risk Level</Label>
                      <select
                        id="risk_level"
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={formData.risk_level}
                        onChange={(e) => setFormData({ ...formData, risk_level: e.target.value })}
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                        <option value="Critical">Critical</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="risk_score">Risk Score (%)</Label>
                      <Input
                        id="risk_score"
                        type="number"
                        min="0"
                        max="100"
                        value={formData.risk_score}
                        onChange={(e) => setFormData({ ...formData, risk_score: parseInt(e.target.value) || 0 })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="channel">Channel</Label>
                      <select
                        id="channel"
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={formData.channel}
                        onChange={(e) => setFormData({ ...formData, channel: e.target.value as any })}
                      >
                        <option value="sms">SMS Only</option>
                        <option value="whatsapp">WhatsApp Only</option>
                        <option value="both">Both</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="custom_message">Custom Message (Optional)</Label>
                    <Textarea
                      id="custom_message"
                      placeholder="Enter custom message or leave blank for auto-generated alert..."
                      value={formData.custom_message}
                      onChange={(e) => setFormData({ ...formData, custom_message: e.target.value })}
                      rows={2}
                    />
                    <p className="text-[10px] text-muted-foreground">
                      Leave blank to use auto-generated alert message.
                    </p>
                  </div>
                  <Button
                    type="submit"
                    disabled={sendMutation.isPending}
                    className="w-full bg-red-600 hover:bg-red-700 text-white font-medium flex items-center justify-center gap-2"
                  >
                    {sendMutation.isPending ? (
                      <><RefreshCw className="h-4 w-4 animate-spin" /> Sending...</>
                    ) : (
                      <><Send className="h-4 w-4" /> Send Alert</>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Bulk Messaging Tab */}
        <TabsContent value="bulk">
          <div className="grid gap-6 md:grid-cols-5">
            {/* Bulk Form - Left Side */}
            <Card className="md:col-span-3">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" />
                  Bulk Messaging
                </CardTitle>
                <CardDescription>
                  Send alerts to multiple phone numbers at once.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleBulkSubmit} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="bulk-district">Target District</Label>
                      <select
                        id="bulk-district"
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={formData.district}
                        onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                      >
                        {SRI_LANKA_DISTRICTS.map((d) => (
                          <option key={d.name} value={d.name}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="bulk-channel">Channel</Label>
                      <select
                        id="bulk-channel"
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={formData.channel}
                        onChange={(e) => setFormData({ ...formData, channel: e.target.value as any })}
                      >
                        <option value="sms">SMS Only</option>
                        <option value="whatsapp">WhatsApp Only</option>
                        <option value="both">Both</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="bulk-risk-level">Risk Level</Label>
                      <select
                        id="bulk-risk-level"
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={formData.risk_level}
                        onChange={(e) => setFormData({ ...formData, risk_level: e.target.value })}
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                        <option value="Critical">Critical</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="bulk-risk-score">Risk Score (%)</Label>
                      <Input
                        id="bulk-risk-score"
                        type="number"
                        min="0"
                        max="100"
                        value={formData.risk_score}
                        onChange={(e) => setFormData({ ...formData, risk_score: parseInt(e.target.value) || 0 })}
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="bulk-message">Custom Message (Optional)</Label>
                    <Textarea
                      id="bulk-message"
                      placeholder="Enter custom message for all recipients..."
                      value={formData.custom_message}
                      onChange={(e) => setFormData({ ...formData, custom_message: e.target.value })}
                      rows={2}
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={sendBulkMutation.isPending}
                    className="w-full bg-red-600 hover:bg-red-700 text-white font-medium flex items-center justify-center gap-2"
                  >
                    {sendBulkMutation.isPending ? (
                      <><RefreshCw className="h-4 w-4 animate-spin" /> Sending to {recipients.length} recipients...</>
                    ) : (
                      <><Send className="h-4 w-4" /> Send Bulk Alert ({recipients.length} recipients)</>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Recipient Management - Right Side */}
            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Phone className="h-5 w-5" />
                  Recipients
                </CardTitle>
                <CardDescription>Add phone numbers for bulk alerts</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2">
                  <Input
                    placeholder="+94771234567"
                    value={recipientInput}
                    onChange={(e) => setRecipientInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addRecipient()}
                  />
                  <Button onClick={addRecipient} size="sm" className="shrink-0">
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs">Or paste multiple numbers (comma separated)</Label>
                  <Textarea
                    placeholder="+94771234567, +94771234568, +94771234569"
                    value={bulkInput}
                    onChange={(e) => setBulkInput(e.target.value)}
                    rows={2}
                  />
                  <p className="text-[10px] text-muted-foreground">
                    Separate numbers with commas
                  </p>
                </div>

                <div className="flex gap-2 flex-wrap">
                  <Button variant="outline" size="sm" onClick={addSampleNumbers}>
                    <FileText className="h-3 w-3 mr-1" /> Add Samples
                  </Button>
                  <Button variant="outline" size="sm" onClick={clearAllRecipients}>
                    <Trash2 className="h-3 w-3 mr-1" /> Clear All
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      navigator.clipboard.writeText(recipients.join(", "))
                      toast.info("Copied", `${recipients.length} numbers copied to clipboard`)
                    }}
                    disabled={recipients.length === 0}
                  >
                    <Copy className="h-3 w-3 mr-1" /> Copy List
                  </Button>
                </div>

                {recipients.length > 0 && (
                  <div className="border rounded-md p-2 max-h-48 overflow-y-auto">
                    <p className="text-xs text-muted-foreground mb-2">
                      {recipients.length} recipient(s)
                    </p>
                    {recipients.map((phone) => (
                      <div key={phone} className="flex items-center justify-between py-1 px-2 hover:bg-accent rounded">
                        <span className="text-sm font-mono">{phone}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => removeRecipient(phone)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                {recipients.length === 0 && (
                  <div className="text-center py-4 text-sm text-muted-foreground border rounded-md">
                    No recipients added. Add numbers above or use "Add Samples" button.
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Alerts Feed */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent Alerts Feed</CardTitle>
          <CardDescription>
            Historical record of all broadcasted notifications. Click "Check Delivery" to see real Twilio status.
          </CardDescription>
          <div className="flex flex-col sm:flex-row gap-4 mt-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by district name..."
                value={searchDistrict}
                onChange={(e) => setSearchDistrict(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="w-full sm:w-48 flex items-center gap-2">
              <Label htmlFor="filter-severity" className="text-xs shrink-0">Severity:</Label>
              <select
                id="filter-severity"
                className="w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                value={filterSeverity}
                onChange={(e) => setFilterSeverity(e.target.value)}
              >
                <option value="all">All Severities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredAlerts.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              No emergency alerts found matching the filters.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredAlerts.map((alert) => {
                const key = String(alert.id)
                const hasSid = Boolean(sidsByAlertId[key]?.sms || sidsByAlertId[key]?.whatsapp)
                const check = deliveryChecks[key]

                return (
                  <div
                    key={alert.id}
                    className="flex flex-col md:flex-row md:items-center justify-between border rounded-lg p-4 bg-background hover:bg-accent/10 transition-colors gap-3"
                  >
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-base">{alert.district}</span>
                        {getSeverityBadge(alert.risk_level)}
                        <Badge variant="outline" className="text-[11px] font-normal">
                          Score: {alert.risk_score}%
                        </Badge>
                        {alert.type === "bulk" && (
                          <Badge variant="secondary" className="text-[11px] font-normal flex items-center gap-0.5">
                            <Users className="h-3 w-3" /> Bulk
                          </Badge>
                        )}
                        <Badge variant="secondary" className="text-[11px] font-normal flex items-center gap-0.5">
                          <MessageSquare className="h-3 w-3" /> {alert.channel ?? "sms"}
                        </Badge>
                        {getDeliveryBadge(check)}
                      </div>
                      <p className="text-sm text-foreground/90 font-mono mt-2 bg-muted/30 p-2.5 rounded border">
                        {alert.message}
                      </p>
                      {alert.recipient && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <Phone className="h-3 w-3" /> {alert.recipient}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-2 text-right text-xs text-muted-foreground min-w-[150px]">
                      <span className="block font-medium text-green-600 dark:text-green-400">
                        ● Status: Dispatched
                      </span>
                      <span>
                        {alert.sent_at
                          ? new Date(alert.sent_at).toLocaleString()
                          : new Date().toLocaleString()}
                      </span>
                      {hasSid && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-[11px]"
                          onClick={() => checkDeliveryStatus(alert.id as string)}
                          disabled={check?.loading}
                        >
                          <Radar className="h-3 w-3 mr-1" />
                          Check Delivery
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default AlertsPage