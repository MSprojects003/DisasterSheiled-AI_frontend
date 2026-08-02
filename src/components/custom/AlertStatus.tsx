// src/components/AlertStatus.tsx

import { useAlert } from '@/context/AlertContext';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Clock, CheckCircle2, AlertCircle, Loader2, RefreshCw, Bell, BellOff } from 'lucide-react';
import { cn } from '@/lib/utils';

export function AlertStatus() {
  const {
    status,
    isSchedulerActive,
    isSchedulerRunning,
    lastRun,
    nextRun,
    timeUntilNextRun,
    highRiskDistricts,
    lastAlertResult,
    sendAlerts,
    runNow,
    startScheduler,
    stopScheduler,
    refreshData,
    loading,
  } = useAlert();

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <Bell className="h-4 w-4 text-primary" />
            Auto-Alert System
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={refreshData}
              disabled={loading}
              className="h-7 px-2"
            >
              <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />
            </Button>
            <Button
              variant={isSchedulerActive ? "outline" : "default"}
              size="sm"
              onClick={isSchedulerActive ? stopScheduler : startScheduler}
              className="h-7 px-2 text-xs"
            >
              {isSchedulerActive ? (
                <><BellOff className="h-3 w-3 mr-1" /> Stop</>
              ) : (
                <><Bell className="h-3 w-3 mr-1" /> Start</>
              )}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {/* Status Row */}
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Status</span>
          <div className="flex items-center gap-2">
            {isSchedulerRunning ? (
              <Badge className="bg-yellow-500">
                <Loader2 className="h-3 w-3 mr-1 animate-spin" /> Running
              </Badge>
            ) : (
              <Badge variant={isSchedulerActive ? "default" : "secondary"}>
                {isSchedulerActive ? "🟢 Active" : "⏸️ Paused"}
              </Badge>
            )}
            {status === 'checking' && (
              <Badge className="bg-blue-500">🔍 Checking</Badge>
            )}
            {status === 'sending' && (
              <Badge className="bg-orange-500">📤 Sending</Badge>
            )}
            {status === 'completed' && (
              <Badge className="bg-green-600">✅ Completed</Badge>
            )}
            {status === 'error' && (
              <Badge variant="destructive">❌ Error</Badge>
            )}
          </div>
        </div>

        {/* Last Run */}
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Last Run</span>
          <span className="text-xs font-mono">
            {lastRun ? lastRun.toLocaleString() : 'Never'}
          </span>
        </div>

        {/* Next Run */}
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Next Run</span>
          <span className="text-xs font-mono flex items-center gap-2">
            {nextRun ? nextRun.toLocaleString() : 'Calculating...'}
            {timeUntilNextRun && (
              <Badge variant="outline" className="text-xs">
                {timeUntilNextRun}
              </Badge>
            )}
          </span>
        </div>

        {/* Schedule Type */}
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Schedule</span>
          <Badge variant="outline" className="text-xs font-normal">
            Every 6 hours from app start
          </Badge>
        </div>

        {/* High Risk Districts */}
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">High Risk</span>
          <Badge variant={highRiskDistricts.length > 0 ? 'destructive' : 'secondary'}>
            {highRiskDistricts.length} districts
          </Badge>
        </div>

        {/* Last Alert Result */}
        {lastAlertResult && (
          <div className="mt-2 pt-2 border-t">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Last Alert</span>
              <span className="font-medium">
                {lastAlertResult.status === 'completed' ? (
                  <span className="text-green-600 flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" /> Success
                  </span>
                ) : (
                  <span className="text-red-600 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" /> Failed
                  </span>
                )}
              </span>
            </div>
            {lastAlertResult.total_affected && (
              <div className="text-xs text-muted-foreground mt-1">
                {lastAlertResult.total_affected} users notified
              </div>
            )}
            {lastAlertResult.high_risk_districts && (
              <div className="text-xs text-muted-foreground mt-1">
                {lastAlertResult.high_risk_districts.length} high-risk districts
              </div>
            )}
          </div>
        )}

        {/* Manual Trigger Button */}
        <div className="mt-3 pt-3 border-t">
          <Button
            variant="default"
            size="sm"
            onClick={runNow}
            disabled={isSchedulerRunning}
            className="w-full text-xs"
          >
            {isSchedulerRunning ? (
              <><Loader2 className="h-3 w-3 mr-1 animate-spin" /> Running...</>
            ) : (
              <><Bell className="h-3 w-3 mr-1" /> Run Now (Manual Trigger)</>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}