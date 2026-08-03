// src/components/resources/ResourcesPage.tsx

import { useState, useEffect } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { resourceApi } from "@/api/resource"
import { riskApi } from "@/api/risk"
import type { 
  ResourceItem, 
  AllocationPlanItem, 
  AllocationHistoryItem,
  AllocationResponse 
} from "@/api/resource"
import { SRI_LANKA_DISTRICTS } from "@/lib/districts"
import { useToast } from "@/hooks/useToast"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
  Package, 
  Truck, 
  Activity, 
  RotateCcw, 
  Send, 
  CheckCircle2, 
  History, 
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Clock,
  MapPin,
  Droplets,
  Users,
  Heart,
  Utensils,
  Shield,
  Database,
  HardDrive,
  Sparkles,
  Globe,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Building2,
  Road,
  Home,
  AlertCircle,
  RefreshCw,
  FileText,
  BarChart3,
  PieChart,
  Layers,
  Target,
  Compass,
  Navigation,
  CloudRain,
  Waves,
  Mountain,
  TreePine,
  Factory,
  School,
  Church,
  Hospital,
  Ambulance,
  Flame,
  Wind,
  Thermometer,
  Gauge,
  Timer,
  Zap
} from "lucide-react"
import { cn } from "@/lib/utils"

// ============================================================
// TYPES
// ============================================================

interface RiskPrediction {
  district: string
  risk_score: number
  risk_level: string
  action_required: string
  features?: {
    rainfall_mm: number
    river_level_m: number
    flood_extent: number
    temperature_c: number
    humidity_percent: number
  }
}

interface InfrastructureStatus {
  district: string
  road_status: Array<{
    road_id: string
    road_name: string
    status: string
    recommendation: string
  }>
  total_roads: number
  blocked_roads: number
  impassable_roads: number
  safe_roads: number
}

interface EvacuationStatus {
  district: string
  shelters: Array<{
    name: string
    capacity: number
    available: number
    lat: number
    lon: number
  }>
  total_capacity: number
  available_capacity: number
  shelter_count: number
}

// ============================================================
// PAGINATION COMPONENT
// ============================================================

interface PaginationProps {
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
}

function Pagination({ currentPage, totalPages, onPageChange }: PaginationProps) {
  if (totalPages <= 1) return null

  const getPageNumbers = () => {
    const pages: (number | string)[] = []
    const maxVisible = 5
    
    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i)
      }
    } else {
      if (currentPage <= 3) {
        for (let i = 1; i <= 5; i++) {
          pages.push(i)
        }
        pages.push('...')
        pages.push(totalPages)
      } else if (currentPage >= totalPages - 2) {
        pages.push(1)
        pages.push('...')
        for (let i = totalPages - 4; i <= totalPages; i++) {
          pages.push(i)
        }
      } else {
        pages.push(1)
        pages.push('...')
        for (let i = currentPage - 1; i <= currentPage + 1; i++) {
          pages.push(i)
        }
        pages.push('...')
        pages.push(totalPages)
      }
    }
    return pages
  }

  return (
    <div className="flex items-center justify-center gap-1 mt-4">
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(1)}
        disabled={currentPage === 1}
        className="h-8 w-8 p-0"
      >
        <ChevronsLeft className="h-4 w-4" />
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        className="h-8 w-8 p-0"
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      
      {getPageNumbers().map((page, index) => (
        typeof page === 'number' ? (
          <Button
            key={index}
            variant={currentPage === page ? "default" : "outline"}
            size="sm"
            onClick={() => onPageChange(page)}
            className="h-8 w-8 p-0 text-sm"
          >
            {page}
          </Button>
        ) : (
          <span key={index} className="px-1 text-muted-foreground">...</span>
        )
      ))}
      
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        className="h-8 w-8 p-0"
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(totalPages)}
        disabled={currentPage === totalPages}
        className="h-8 w-8 p-0"
      >
        <ChevronsRight className="h-4 w-4" />
      </Button>
    </div>
  )
}

// ============================================================
// RESOURCE ICONS
// ============================================================

const resourceIcons: Record<string, { icon: any; color: string; bgColor: string }> = {
  "rescue_teams": { 
    icon: Users, 
    color: "text-purple-500", 
    bgColor: "bg-purple-50 dark:bg-purple-950/20" 
  },
  "ambulances": { 
    icon: Ambulance, 
    color: "text-red-500", 
    bgColor: "bg-red-50 dark:bg-red-950/20" 
  },
  "boats": { 
    icon: Waves, 
    color: "text-cyan-500", 
    bgColor: "bg-cyan-50 dark:bg-cyan-950/20" 
  },
  "food_packs": { 
    icon: Utensils, 
    color: "text-orange-500", 
    bgColor: "bg-orange-50 dark:bg-orange-950/20" 
  },
  "medical_kits": { 
    icon: Heart, 
    color: "text-pink-500", 
    bgColor: "bg-pink-50 dark:bg-pink-950/20" 
  },
  "water_tanks": { 
    icon: Droplets, 
    color: "text-blue-500", 
    bgColor: "bg-blue-50 dark:bg-blue-950/20" 
  }
}

const getResourceIcon = (name: string) => {
  return resourceIcons[name] || { 
    icon: Package, 
    color: "text-gray-500", 
    bgColor: "bg-gray-50 dark:bg-gray-950/20" 
  }
}

// ============================================================
// RISK LEVEL HELPERS
// ============================================================

const getRiskLevelColor = (level: string) => {
  switch (level?.toLowerCase()) {
    case 'critical': return 'text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-950/30 border-red-300'
    case 'high': return 'text-orange-600 dark:text-orange-400 bg-orange-100 dark:bg-orange-950/30 border-orange-300'
    case 'medium': return 'text-yellow-600 dark:text-yellow-400 bg-yellow-100 dark:bg-yellow-950/30 border-yellow-300'
    default: return 'text-green-600 dark:text-green-400 bg-green-100 dark:bg-green-950/30 border-green-300'
  }
}

const getRiskLevelIcon = (level: string) => {
  switch (level?.toLowerCase()) {
    case 'critical': return AlertTriangle
    case 'high': return AlertCircle
    case 'medium': return Clock
    default: return CheckCircle2
  }
}

// ============================================================
// MAIN COMPONENT
// ============================================================

export function ResourcesPage() {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [selectedDistrict, setSelectedDistrict] = useState("Colombo")
  const [currentPage, setCurrentPage] = useState(1)
  const [isAutoAllocating, setIsAutoAllocating] = useState(false)
  const [viewMode, setViewMode] = useState<'overview' | 'districts' | 'history'>('overview')
  const ITEMS_PER_PAGE = 10

  // ============================================================
  // QUERIES
  // ============================================================

  // Resource Status
  const { 
    data: statusData, 
    isLoading: isStatusLoading, 
    refetch: refetchStatus 
  } = useQuery({
    queryKey: ["resource-status"],
    queryFn: () => resourceApi.getStatus(),
    refetchInterval: 30000,
    retry: 1,
  })

  // Allocation History
  const { 
    data: historyData, 
    isLoading: isHistoryLoading, 
    refetch: refetchHistory 
  } = useQuery({
    queryKey: ["resource-history"],
    queryFn: () => resourceApi.getAllocationHistory(),
    refetchInterval: 60000,
    retry: 1,
  })

  // Risk Data for all districts
  const { 
    data: riskData, 
    isLoading: isRiskLoading,
    refetch: refetchRisk
  } = useQuery({
    queryKey: ["risk-all"],
    queryFn: () => riskApi.predictAll(),
    refetchInterval: 60000,
    retry: 1,
  })

  // ============================================================
  // MUTATIONS
  // ============================================================

  const autoAllocateMutation = useMutation({
    mutationFn: () => resourceApi.allocate(),
    onSuccess: (data: AllocationResponse) => {
      const totalAllocated = data.allocation_plan.reduce(
        (sum, plan) => sum + plan.total_allocated, 0
      )
      
      toast.success(
        "✅ Auto-Allocation Complete!",
        `Dispatched ${totalAllocated} units across ${data.total_districts} districts.`
      )
      
      queryClient.invalidateQueries({ queryKey: ["resource-status"] })
      queryClient.invalidateQueries({ queryKey: ["resource-history"] })
      queryClient.invalidateQueries({ queryKey: ["risk-all"] })
      setIsAutoAllocating(false)
      setCurrentPage(1)
    },
    onError: (err: any) => {
      toast.error(
        "❌ Auto-Allocation Failed",
        err.message || "Failed to allocate resources. Please try again."
      )
      setIsAutoAllocating(false)
    }
  })

  // ============================================================
  // HANDLERS
  // ============================================================

  const handleAutoAllocate = () => {
    setIsAutoAllocating(true)
    autoAllocateMutation.mutate()
  }

  const handleRefresh = () => {
    refetchStatus()
    refetchHistory()
    refetchRisk()
    toast.info("🔄 Refreshing Data", "All data is being updated...")
  }

  // ============================================================
  // DATA EXTRACTION
  // ============================================================

  const resources = statusData?.resources || []
  const history = historyData?.allocations || []
  const worldbankData = (statusData as any)?.worldbank_data || {}
  
  // Summary statistics
  const totalResources = resources.reduce((sum: number, r: ResourceItem) => sum + r.total, 0)
  const totalAvailable = resources.reduce((sum: number, r: ResourceItem) => sum + r.available, 0)
  const totalDeployed = resources.reduce((sum: number, r: ResourceItem) => sum + r.deployed, 0)
  const utilizationRate = totalResources > 0 ? Math.round((totalDeployed / totalResources) * 100) : 0

  // Risk data
  const riskPredictions = riskData?.predictions || []
  const highRiskDistricts = riskPredictions
    .filter((r: any) => r.prediction?.risk_level === 'Critical' || r.prediction?.risk_level === 'High')
    .sort((a: any, b: any) => (b.prediction?.risk_score || 0) - (a.prediction?.risk_score || 0))

  // Get latest allocation plan for display
  const latestAllocation = history.length > 0 ? history[0] : null

  // Pagination
  const totalPages = Math.ceil(history.length / ITEMS_PER_PAGE)
  const paginatedHistory = history.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  )

  // Get latest World Bank score
  const latestYear = Math.max(...Object.keys(worldbankData).map(Number).filter(y => !isNaN(y)), 0)
  const latestScore = latestYear ? worldbankData[latestYear]?.score || 0 : 0

  // ============================================================
  // HELPERS
  // ============================================================

  const getTierBadge = (tier: string) => {
    switch (tier) {
      case "critical":
        return <Badge variant="destructive" className="animate-pulse">🚨 Critical</Badge>
      case "high":
        return <Badge className="bg-orange-500 text-white">⚠️ High</Badge>
      case "medium":
        return <Badge className="bg-yellow-500 text-white">📋 Medium</Badge>
      default:
        return <Badge variant="outline">✅ Low</Badge>
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed": return "border-green-500/30 bg-green-50 dark:bg-green-950/20"
      case "deployed": return "border-blue-500/30 bg-blue-50 dark:bg-blue-950/20"
      case "transit": return "border-orange-500/30 bg-orange-50 dark:bg-orange-950/20"
      default: return ""
    }
  }

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <div className="space-y-8">
      {/* ============================================================
          HEADER
          ============================================================ */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Resource Allocation Dashboard</h2>
          <p className="text-muted-foreground">
            AI-powered resource allocation using Risk, Infrastructure, and Evacuation data.
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <Badge variant="outline" className="px-4 py-2 text-sm flex items-center gap-2">
            <Globe className="h-4 w-4 text-blue-500" />
            <span>World Bank Score: {latestScore?.toFixed(2) || 'N/A'}</span>
            <span className="text-muted-foreground">({latestYear || 'N/A'})</span>
          </Badge>
          <Badge variant="outline" className="px-4 py-2 text-sm flex items-center gap-2">
            <Users className="h-4 w-4 text-purple-500" />
            <span>{highRiskDistricts.length} High Risk Districts</span>
          </Badge>
          <Badge variant="outline" className="px-4 py-2 text-sm">
            <span className="text-muted-foreground">Utilization:</span>
            <span className={cn(
              "ml-2 font-bold",
              utilizationRate > 70 ? "text-red-500" : 
              utilizationRate > 40 ? "text-yellow-500" : 
              "text-green-500"
            )}>
              {utilizationRate}%
            </span>
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isStatusLoading || isHistoryLoading || isRiskLoading}
          >
            <RotateCcw className={cn("h-4 w-4 mr-2", (isStatusLoading || isHistoryLoading || isRiskLoading) && "animate-spin")} />
            Refresh
          </Button>
        </div>
      </div>

      {/* ============================================================
          STATS CARDS
          ============================================================ */}
      <div className="grid gap-4 md:grid-cols-5">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Resources</p>
                <p className="text-2xl font-bold">{totalResources.toLocaleString()}</p>
              </div>
              <div className="rounded-full bg-blue-100 p-3 dark:bg-blue-900/30">
                <Package className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Available</p>
                <p className="text-2xl font-bold text-green-600">{totalAvailable.toLocaleString()}</p>
              </div>
              <div className="rounded-full bg-green-100 p-3 dark:bg-green-900/30">
                <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Deployed</p>
                <p className="text-2xl font-bold text-orange-600">{totalDeployed.toLocaleString()}</p>
              </div>
              <div className="rounded-full bg-orange-100 p-3 dark:bg-orange-900/30">
                <Truck className="h-5 w-5 text-orange-600 dark:text-orange-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Allocations</p>
                <p className="text-2xl font-bold text-purple-600">{history.length}</p>
              </div>
              <div className="rounded-full bg-purple-100 p-3 dark:bg-purple-900/30">
                <History className="h-5 w-5 text-purple-600 dark:text-purple-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">High Risk</p>
                <p className="text-2xl font-bold text-red-600">{highRiskDistricts.length}</p>
              </div>
              <div className="rounded-full bg-red-100 p-3 dark:bg-red-900/30">
                <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ============================================================
          AUTO-ALLOCATE BUTTON
          ============================================================ */}
      <Card className="border-primary/20 bg-gradient-to-r from-primary/5 to-primary/10">
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Zap className="h-5 w-5 text-primary" />
                AI-Powered Auto-Allocation
              </h3>
              <p className="text-sm text-muted-foreground">
                Automatically allocate resources based on real-time risk predictions, infrastructure status, and evacuation needs.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant="outline" className="text-xs flex items-center gap-1">
                <Database className="h-3 w-3 text-green-500" />
                Persistent
              </Badge>
              <Button
                onClick={handleAutoAllocate}
                disabled={isAutoAllocating || autoAllocateMutation.isPending}
                className="bg-primary text-primary-foreground font-semibold hover:bg-primary/90"
              >
                {isAutoAllocating || autoAllocateMutation.isPending ? (
                  <>
                    <Activity className="mr-2 h-4 w-4 animate-spin" />
                    Allocating...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Auto-Allocate Resources
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ============================================================
          TABS VIEW
          ============================================================ */}
      <Tabs defaultValue="overview" className="space-y-6" onValueChange={(v) => setViewMode(v as any)}>
        <TabsList className="grid w-full max-w-md grid-cols-3">
          <TabsTrigger value="overview" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="districts" className="flex items-center gap-2">
            <MapPin className="h-4 w-4" />
            Districts
          </TabsTrigger>
          <TabsTrigger value="history" className="flex items-center gap-2">
            <History className="h-4 w-4" />
            History
          </TabsTrigger>
        </TabsList>

        {/* ============================================================
            TAB 1: OVERVIEW
            ============================================================ */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            {/* ============================================================
                INVENTORY GAUGES
                ============================================================ */}
            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Package className="h-5 w-5 text-primary" />
                    Resource Inventory
                  </CardTitle>
                  <CardDescription>Current stock levels by resource type.</CardDescription>
                </div>
                <Badge variant="outline" className="text-xs">
                  {resources.filter(r => !r.resource_type.includes('irai_score')).length} Types
                </Badge>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 sm:grid-cols-2">
                  {resources.filter((item: ResourceItem) => !item.resource_type.includes('irai_score')).length === 0 ? (
                    <div className="col-span-2 text-center py-8 text-muted-foreground">
                      <Package className="h-8 w-8 mx-auto mb-2 text-muted-foreground/40" />
                      <p>No inventory data available</p>
                    </div>
                  ) : (
                    resources.filter((item: ResourceItem) => !item.resource_type.includes('irai_score')).map((item: ResourceItem) => {
                      const availabilityRate = Math.round((item.available / item.total) * 100)
                      const { icon: Icon, color, bgColor } = getResourceIcon(item.resource_type)
                      
                      return (
                        <div 
                          key={item.resource_type} 
                          className={cn(
                            "rounded-xl border p-4 transition-all hover:shadow-md",
                            availabilityRate < 30 ? "border-red-200 dark:border-red-800" : "border-border"
                          )}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-2">
                              <div className={cn("rounded-lg p-2", bgColor)}>
                                <Icon className={cn("h-4 w-4", color)} />
                              </div>
                              <span className="font-semibold text-sm leading-tight">
                                {item.resource_type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                              </span>
                            </div>
                            <Badge 
                              variant={availabilityRate < 30 ? "destructive" : "secondary"} 
                              className="text-xs"
                            >
                              {item.available} {item.unit}
                            </Badge>
                          </div>

                          <div className="mt-3">
                            <Progress 
                              value={availabilityRate} 
                              className="h-2"
                            />
                            <div className="mt-1.5 flex justify-between text-xs text-muted-foreground">
                              <span className="font-medium">{availabilityRate}% Remaining</span>
                              <span>Deployed: {item.deployed}</span>
                            </div>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </CardContent>
            </Card>

            {/* ============================================================
                HIGH RISK DISTRICTS
                ============================================================ */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <AlertTriangle className="h-5 w-5 text-red-500" />
                  High Risk Districts
                </CardTitle>
                <CardDescription>Districts requiring immediate attention.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {highRiskDistricts.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-green-500" />
                      <p>No high risk districts</p>
                      <p className="text-sm">All districts are currently safe.</p>
                    </div>
                  ) : (
                    highRiskDistricts.slice(0, 5).map((risk: any, index: number) => {
                      const district = risk.district
                      const prediction = risk.prediction || {}
                      const score = prediction.risk_score || 0
                      const level = prediction.risk_level || 'Low'
                      const Icon = getRiskLevelIcon(level)
                      const colorClass = getRiskLevelColor(level)
                      
                      return (
                        <div 
                          key={index}
                          className={cn(
                            "flex items-center justify-between p-3 rounded-lg border",
                            colorClass
                          )}
                        >
                          <div className="flex items-center gap-2">
                            <Icon className="h-4 w-4" />
                            <span className="font-medium">{district}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant={level === 'Critical' ? 'destructive' : 'default'} className="text-xs">
                              {score}%
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              {level}
                            </Badge>
                          </div>
                        </div>
                      )
                    })
                  )}
                  {highRiskDistricts.length > 5 && (
                    <div className="text-center text-xs text-muted-foreground">
                      +{highRiskDistricts.length - 5} more high risk districts
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ============================================================
              DATA SOURCES FOOTER
              ============================================================ */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="flex items-center gap-1">
                    <Database className="h-3 w-3 text-green-500" />
                    PostgreSQL: {history.length} records
                  </span>
                  <span className="flex items-center gap-1">
                    <HardDrive className="h-3 w-3 text-purple-500" />
                    ChromaDB: Historical context synced
                  </span>
                  <span className="flex items-center gap-1">
                    <Globe className="h-3 w-3 text-blue-500" />
                    World Bank: {Object.keys(worldbankData).length} years
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="h-3 w-3 text-red-500" />
                    Risk Data: {riskPredictions.length} districts
                  </span>
                </div>
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3 text-green-500" />
                  Data persists across refreshes
                </span>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============================================================
            TAB 2: DISTRICTS
            ============================================================ */}
        <TabsContent value="districts" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* District Selector */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <MapPin className="h-5 w-5 text-primary" />
                  Select District
                </CardTitle>
                <CardDescription>View detailed risk, infrastructure, and resource data for any district.</CardDescription>
              </CardHeader>
              <CardContent>
                <Select value={selectedDistrict} onValueChange={setSelectedDistrict}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a district" />
                  </SelectTrigger>
                  <SelectContent>
                    {SRI_LANKA_DISTRICTS.map((d) => (
                      <SelectItem key={d.name} value={d.name}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>

            {/* Quick Stats */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <BarChart3 className="h-5 w-5 text-primary" />
                  Quick Statistics
                </CardTitle>
                <CardDescription>Overall resource utilization summary.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Total Resources</p>
                    <p className="text-2xl font-bold">{totalResources.toLocaleString()}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Available</p>
                    <p className="text-2xl font-bold text-green-600">{totalAvailable.toLocaleString()}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Deployed</p>
                    <p className="text-2xl font-bold text-orange-600">{totalDeployed.toLocaleString()}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Utilization</p>
                    <p className={cn(
                      "text-2xl font-bold",
                      utilizationRate > 70 ? "text-red-600" : 
                      utilizationRate > 40 ? "text-yellow-600" : 
                      "text-green-600"
                    )}>
                      {utilizationRate}%
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ============================================================
              ALLOCATION PLAN TABLE
              ============================================================ */}
          {/* ============================================================
    ALLOCATION PLAN TABLE
    ============================================================ */}
<Card>
  <CardHeader>
    <CardTitle className="flex items-center gap-2 text-lg">
      <Layers className="h-5 w-5 text-primary" />
      Current Allocation Plan — {selectedDistrict}
    </CardTitle>
    <CardDescription>Recent resource allocations for {selectedDistrict}.</CardDescription>
  </CardHeader>
  <CardContent>
    {(() => {
      const districtHistory = history.filter(
        (item: AllocationHistoryItem) => item.district === selectedDistrict
      )

      if (districtHistory.length === 0) {
        return (
          <div className="text-center py-8 text-muted-foreground">
            <Layers className="h-8 w-8 mx-auto mb-2 text-muted-foreground/40" />
            <p>No allocation plan available for {selectedDistrict}</p>
            <p className="text-sm">Run auto-allocation to generate a plan.</p>
          </div>
        )
      }

      return (
        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="font-semibold">Priority</TableHead>
                <TableHead className="font-semibold">Risk Level</TableHead>
                <TableHead className="font-semibold">Allocated</TableHead>
                <TableHead className="text-right font-semibold">Total</TableHead>
                <TableHead className="font-semibold">Urgency</TableHead>
                <TableHead className="text-right font-semibold">Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {districtHistory.slice(0, 10).map((item: AllocationHistoryItem, index: number) => (
                <TableRow key={item.id ?? index} className="hover:bg-muted/50">
                  <TableCell>
                    {getTierBadge(item.allocation_plan?.priority_tier || "low")}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        item.risk_level === "Critical"
                          ? "destructive"
                          : item.risk_level === "High"
                          ? "default"
                          : "secondary"
                      }
                      className="text-xs"
                    >
                      {item.risk_level || "N/A"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {item.allocation_plan?.allocated_resources &&
                        Object.entries(item.allocation_plan.allocated_resources)
                          .filter(([, qty]) => (qty as number) > 0)
                          .slice(0, 3)
                          .map(([key, qty]) => (
                            <Badge key={key} variant="outline" className="text-xs">
                              {key.replace(/_/g, " ").slice(0, 8)}: {qty as number}
                            </Badge>
                          ))}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono font-semibold">
                    {item.allocation_plan?.total_allocated || 0}
                  </TableCell>
                  <TableCell className="text-xs">
                    {item.urgency?.split(" ").slice(0, 3).join(" ") || "Monitor"}
                  </TableCell>
                  <TableCell className="text-right text-xs text-muted-foreground">
                    {new Date(item.created_at).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )
    })()}
  </CardContent>
</Card>
        </TabsContent>

        {/* ============================================================
            TAB 3: HISTORY
            ============================================================ */}
        <TabsContent value="history" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <History className="h-5 w-5 text-primary" />
                  Allocation History
                  <Badge className="ml-2 text-xs bg-green-500/20 text-green-600 border-green-500/30">
                    Persistent
                  </Badge>
                </CardTitle>
                <CardDescription>
                  Complete audit trail of all resource allocations. Data is stored in PostgreSQL and ChromaDB.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">
                  {history.length} Records
                </Badge>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => refetchHistory()}
                  disabled={isHistoryLoading}
                  className="h-8"
                >
                  <RotateCcw className={cn("h-3.5 w-3.5 mr-1", isHistoryLoading && "animate-spin")} />
                  Refresh
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead className="font-semibold">#</TableHead>
                      <TableHead className="font-semibold">District</TableHead>
                      <TableHead className="font-semibold">Priority</TableHead>
                      <TableHead className="font-semibold">Risk Level</TableHead>
                      <TableHead className="font-semibold">Allocated Items</TableHead>
                      <TableHead className="text-right font-semibold">Total</TableHead>
                      <TableHead className="font-semibold">Urgency</TableHead>
                      <TableHead className="text-right font-semibold">Timestamp</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedHistory.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                          <History className="h-8 w-8 mx-auto mb-2 text-muted-foreground/40" />
                          <p>No allocation records found</p>
                          <p className="text-sm">Run auto-allocation to see history here.</p>
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedHistory.map((item: AllocationHistoryItem, index: number) => (
                        <TableRow 
                          key={item.id} 
                          className={cn("transition-colors hover:bg-muted/50", getStatusColor(item.urgency))}
                        >
                          <TableCell className="text-xs text-muted-foreground">
                            {(currentPage - 1) * ITEMS_PER_PAGE + index + 1}
                          </TableCell>
                          <TableCell className="font-semibold flex items-center gap-1.5">
                            <MapPin className="h-3 w-3 text-muted-foreground" />
                            {item.district}
                          </TableCell>
                          <TableCell>
                            {getTierBadge(
                              item.allocation_plan?.priority_tier || 'low'
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge 
                              variant={item.risk_level === 'Critical' ? 'destructive' : 
                                      item.risk_level === 'High' ? 'default' : 'secondary'}
                              className="text-xs"
                            >
                              {item.risk_level || 'N/A'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs">
                            {item.allocation_plan?.allocated_resources ? (
                              Object.entries(item.allocation_plan.allocated_resources)
                                .filter(([, qty]) => qty > 0)
                                .slice(0, 3)
                                .map(([key, qty]) => (
                                  <span key={key} className="inline-block mr-1">
                                    {key.replace(/_/g, ' ').slice(0, 10)}: {qty}
                                  </span>
                                ))
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-mono font-semibold">
                            {item.allocation_plan?.total_allocated || 0}
                          </TableCell>
                          <TableCell className="text-xs">
                            {item.urgency?.split(' ').slice(0, 3).join(' ') || 'Monitor'}
                          </TableCell>
                          <TableCell className="text-right text-xs text-muted-foreground">
                            {new Date(item.created_at).toLocaleString()}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              
              {/* Pagination */}
              {totalPages > 1 && (
                <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="text-sm text-muted-foreground">
                    Showing {paginatedHistory.length > 0 ? (currentPage - 1) * ITEMS_PER_PAGE + 1 : 0} - {Math.min(currentPage * ITEMS_PER_PAGE, history.length)} of {history.length} records
                  </div>
                  <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={setCurrentPage}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

export default ResourcesPage