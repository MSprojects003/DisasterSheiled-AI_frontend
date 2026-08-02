// src/pages/ReportsPage.tsx

import { useState } from "react"
import { useQuery, useMutation } from "@tanstack/react-query"
import { citizenApi } from "@/api/citizen"
import { SRI_LANKA_DISTRICTS } from "@/lib/districts"
import { useToast } from "@/hooks/useToast"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { FileText, Send, Languages, Search, RefreshCw, AlertCircle, Calendar, MapPin, Sparkles } from "lucide-react"

// ============================================================
// TYPES - MATCHING YOUR API RESPONSE
// ============================================================
interface ReportItem {
  id: string
  original_text: string
  location: string
  severity: "Critical" | "High" | "Medium" | "Low"
  language: string
  timestamp: string
  source: string
  status: string
  type: string
  user_id: string
  extracted_data?: {
    description?: string
    [key: string]: any
  }
}

interface ReportsResponse {
  reports: ReportItem[]
  total: number
}

// ============================================================
// MAIN COMPONENT
// ============================================================
export function ReportsPage() {
  const toast = useToast()
  const [reportText, setReportText] = useState("")
  const [reportLocation, setReportLocation] = useState("Colombo")
  const [reportLanguage, setReportLanguage] = useState("en")
  const [searchQuery, setSearchQuery] = useState("")
  const [filterSeverity, setFilterSeverity] = useState<string>("all")

  // Translate status
  const [translatingReportId, setTranslatingReportId] = useState<string | null>(null)
  const [translations, setTranslations] = useState<Record<string, string>>({})

  // ============================================================
  // FETCH REPORTS
  // ============================================================
  const { data: reportsData, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["citizen-reports"],
    queryFn: () => citizenApi.getReports(),
    retry: 1,
  })

  // ============================================================
  // SUBMIT REPORT
  // ============================================================
  const submitMutation = useMutation({
    mutationFn: (payload: { text: string; location: string; language: string }) =>
      citizenApi.submitTextReport(payload),
    onSuccess: () => {
      toast.success("Report Submitted!", "The Citizen Intelligence Agent is analyzing your report.")
      setReportText("")
      void refetch()
    },
    onError: (err: any) => {
      toast.error("Submission failed", err?.message || "Failed to submit report.")
      setReportText("")
    }
  })

  // ============================================================
  // HANDLE SUBMIT
  // ============================================================
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!reportText.trim()) {
      toast.warning("Empty Report", "Please describe the incident first.")
      return
    }
    submitMutation.mutate({
      text: reportText,
      location: reportLocation,
      language: reportLanguage,
    })
  }

  // ============================================================
  // SELECT HANDLERS
  // ============================================================
  const handleLocationChange = (value: string | null) => {
    if (value !== null) setReportLocation(value)
  }

  const handleLanguageChange = (value: string | null) => {
    if (value !== null) setReportLanguage(value)
  }

  const handleSeverityChange = (value: string | null) => {
    if (value !== null) setFilterSeverity(value)
  }

  // ============================================================
  // TRANSLATE REPORT
  // ============================================================
  const handleTranslate = async (reportId: string, text: string, lang: string) => {
    if (lang === "en") {
      toast.info("Already in English", "This report is written in English.")
      return
    }
    setTranslatingReportId(reportId)
    try {
      const res = await citizenApi.translate({
        text,
        source_language: lang,
        target_language: "en"
      })
      if (res?.translated_text) {
        setTranslations(prev => ({ ...prev, [reportId]: res.translated_text }))
      }
    } catch {
      setTranslations(prev => ({
        ...prev,
        [reportId]: `[DEMO TRANSLATION] (Translated from ${lang.toUpperCase()})`
      }))
      toast.info("Demo Translation", "Simulated report translation to English.")
    } finally {
      setTranslatingReportId(null)
    }
  }

  // ============================================================
  // SAFELY EXTRACT REPORTS - FIXED
  // ============================================================
  // Your API returns: { reports: [...], total: 2 }
  // So we need to access reportsData.reports
  
  const rawReports: ReportItem[] = (() => {
    // Check if we have data
    if (!reportsData) return []
    
    // Try different possible structures
    if (reportsData.reports && Array.isArray(reportsData.reports)) {
      return reportsData.reports
    }
    if (reportsData.data && Array.isArray(reportsData.data)) {
      return reportsData.data
    }
    if (Array.isArray(reportsData)) {
      return reportsData
    }
    
    return []
  })()

  // ============================================================
  // SAFE FILTERING
  // ============================================================
  const filteredReports = rawReports.filter((rep: ReportItem) => {
    // Severity filter - safely handle undefined
    const severityMatches = filterSeverity === "all" || 
      (rep.severity && rep.severity.toLowerCase() === filterSeverity.toLowerCase())
    
    // Search filter
    const searchLower = searchQuery.toLowerCase()
    const textMatches = rep.original_text?.toLowerCase().includes(searchLower) || false
    const locationMatches = rep.location?.toLowerCase().includes(searchLower) || false
    
    return severityMatches && (textMatches || locationMatches)
  })

  // ============================================================
  // SEVERITY BADGE
  // ============================================================
  const getSeverityBadge = (sev?: string) => {
    if (!sev) {
      return <Badge variant="secondary">Unknown</Badge>
    }
    switch (sev) {
      case "Critical":
        return <Badge className="bg-red-600 hover:bg-red-700 text-white">Critical</Badge>
      case "High":
        return <Badge className="bg-orange-500 hover:bg-orange-600 text-white">High</Badge>
      case "Medium":
        return <Badge className="bg-yellow-500 hover:bg-yellow-600 text-black">Medium</Badge>
      case "Low":
        return <Badge className="bg-green-600 hover:bg-green-700 text-white">Low</Badge>
      default:
        return <Badge variant="secondary">{sev}</Badge>
    }
  }

  // ============================================================
  // FORMAT DATE
  // ============================================================
  const formatDate = (timestamp: string) => {
    try {
      return new Date(timestamp).toLocaleString()
    } catch {
      return "Just now"
    }
  }

  // ============================================================
  // RENDER
  // ============================================================
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Citizen Incident Reports</h2>
          <p className="text-muted-foreground">
            Ingest and analyze disaster reports submitted by public citizens. Multi-lingual analysis powered by Citizen Intelligence Agent.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs">
            {rawReports.length} Reports
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={`h-4 w-4 mr-1 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Submission Form */}
        <Card className="md:col-span-1 border-primary/20 bg-primary/5">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              File Incident Report
            </CardTitle>
            <CardDescription>
              Submit an active report to trigger AI risk analysis and classification.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="location">District / Location</Label>
                <Select value={reportLocation} onValueChange={handleLocationChange}>
                  <SelectTrigger id="location">
                    <SelectValue placeholder="Select location" />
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

              <div className="space-y-2">
                <Label htmlFor="language">Reporting Language</Label>
                <Select value={reportLanguage} onValueChange={handleLanguageChange}>
                  <SelectTrigger id="language">
                    <SelectValue placeholder="Select language" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="si">Sinhala (සිංහල)</SelectItem>
                    <SelectItem value="ta">Tamil (தமிழ்)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="report">Incident Description</Label>
                <Textarea
                  id="report"
                  rows={5}
                  placeholder="Describe the emergency (e.g. rising flood water, blocked roads, storm damage)..."
                  value={reportText}
                  onChange={(e) => setReportText(e.target.value)}
                />
              </div>

              <Button
                type="submit"
                disabled={submitMutation.isPending}
                className="w-full bg-primary text-primary-foreground font-semibold flex items-center justify-center gap-2"
              >
                {submitMutation.isPending ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" /> Submitting...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" /> Submit to AI Agent
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Reports Stream */}
        <Card className="md:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                Reports Ingest Feed
              </CardTitle>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => refetch()}
                disabled={isFetching}
                className="h-8 w-8"
              >
                <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
              </Button>
            </div>
            <CardDescription>
              Live feeds of public incident reporting classified by the Citizen Intelligence Agent.
            </CardDescription>

            {/* Filter controls */}
            <div className="flex flex-col sm:flex-row gap-4 mt-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by keywords or district..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              <div className="w-full sm:w-44">
                <Select value={filterSeverity} onValueChange={handleSeverityChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Severity Filter" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Severities</SelectItem>
                    <SelectItem value="Critical">Critical</SelectItem>
                    <SelectItem value="High">High</SelectItem>
                    <SelectItem value="Medium">Medium</SelectItem>
                    <SelectItem value="Low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
            {isLoading ? (
              <div className="text-center py-12 text-sm text-muted-foreground flex flex-col items-center gap-2">
                <RefreshCw className="h-6 w-6 animate-spin text-primary" />
                Ingesting reports...
              </div>
            ) : filteredReports.length === 0 ? (
              <div className="text-center py-12 text-sm text-muted-foreground">
                {rawReports.length === 0 ? (
                  <>
                    <AlertCircle className="h-8 w-8 mx-auto mb-2 text-muted-foreground/40" />
                    <p>No reports available</p>
                    <p className="text-xs">Submit a report to see it here.</p>
                  </>
                ) : (
                  <>
                    <Search className="h-8 w-8 mx-auto mb-2 text-muted-foreground/40" />
                    <p>No reports match your filters</p>
                    <p className="text-xs">Try adjusting your search or filter criteria.</p>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {filteredReports.map((report: ReportItem) => (
                  <div key={report.id} className="border rounded-lg p-4 bg-background hover:shadow-sm transition-shadow space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                          {report.location || "Unknown"}
                        </span>
                        {getSeverityBadge(report.severity)}
                        <Badge variant="outline" className="text-[10px] font-normal uppercase">
                          {report.language || "en"}
                        </Badge>
                        <Badge variant="outline" className="text-[10px] font-normal">
                          {report.status || "pending"}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        <span>{formatDate(report.timestamp)}</span>
                      </div>
                    </div>

                    <div className="text-sm font-sans bg-muted/20 border p-3 rounded leading-relaxed text-foreground/90">
                      {report.original_text || report.extracted_data?.description || "No description provided"}
                    </div>

                    {translations[report.id] && (
                      <div className="text-xs bg-primary/5 border border-primary/20 p-3 rounded text-primary-foreground/90 leading-relaxed font-mono">
                        <span className="font-bold text-[10px] text-primary flex items-center gap-1 mb-1">
                          <Languages className="h-3 w-3" /> TRANSLATION (ENGLISH)
                        </span>
                        {translations[report.id]}
                      </div>
                    )}

                    <div className="flex justify-end pt-1">
                      {report.language && report.language !== "en" && !translations[report.id] && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleTranslate(report.id, report.original_text, report.language)}
                          disabled={translatingReportId === report.id}
                          className="h-8 text-xs flex items-center gap-1.5"
                        >
                          {translatingReportId === report.id ? (
                            <>
                              <RefreshCw className="h-3 w-3 animate-spin" /> Translating...
                            </>
                          ) : (
                            <>
                              <Languages className="h-3.5 w-3.5" /> Translate to English
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default ReportsPage