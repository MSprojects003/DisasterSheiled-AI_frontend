// src/contexts/AlertContext.tsx
// Global state for alerts

import React, { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import { useAutoAlert } from '../hooks/useAutoAlert';
import { useScheduler } from '../hooks/useScheduler';
import type {
  HighRiskDistrict,
  RecentAlert,
  SendAlertsResponse,
} from '../types/alert.types';

interface AlertContextType {
  // State
  loading: boolean;
  result: SendAlertsResponse | null;
  error: string | null;
  status: 'idle' | 'checking' | 'sending' | 'completed' | 'error';
  alertHistory: RecentAlert[];
  highRiskDistricts: HighRiskDistrict[];
  lastAlertResult: SendAlertsResponse | null;

  // Scheduler state
  isSchedulerActive: boolean;
  isSchedulerRunning: boolean;
  lastRun: Date | null;
  nextRun: Date | null;
  timeUntilNextRun: string | null;

  // Functions
  sendAlerts: (threshold?: number, dryRun?: boolean) => Promise<SendAlertsResponse>;
  checkStatus: (threshold?: number) => Promise<any>;
  getSummary: (district?: string | null) => Promise<any>;
  getAllRisks: (threshold?: number) => Promise<any>;
  forceTrigger: (district: string, riskScore?: number) => Promise<any>;
  getUsersNearby: (district: string) => Promise<any>;
  clearResults: () => void;
  refreshData: () => Promise<void>;

  // Scheduler controls
  startScheduler: () => void;
  stopScheduler: () => void;
  runNow: () => Promise<void>;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

interface AlertProviderProps {
  children: ReactNode;
}

export const AlertProvider: React.FC<AlertProviderProps> = ({ children }) => {
  const {
    loading,
    result,
    error,
    sendAlerts: sendAlertsHook,
    checkStatus,
    getSummary,
    getAllRisks,
    forceTrigger,
    getUsersNearby,
    clearResults,
  } = useAutoAlert();

  const [alertHistory, setAlertHistory] = useState<RecentAlert[]>([]);
  const [highRiskDistricts, setHighRiskDistricts] = useState<HighRiskDistrict[]>([]);
  const [lastAlertResult, setLastAlertResult] = useState<SendAlertsResponse | null>(null);
  const [status, setStatus] = useState<'idle' | 'checking' | 'sending' | 'completed' | 'error'>('idle');

  // ============================================================
  // AUTO-ALERT CALLBACK FOR SCHEDULER
  // ============================================================
  const autoAlertCallback = useCallback(async (): Promise<void> => {
    setStatus('checking');
    console.log('🔍 Checking for high-risk districts...');
    
    try {
      // First, check if there are high-risk districts
      const risks = await getAllRisks(60);
      
      if (!risks.results || Object.keys(risks.results).length === 0) {
        console.log('ℹ️ No districts found. Skipping alert.');
        setStatus('idle');
        return;
      }
      
      // Filter high-risk districts (score >= 60)
      const highRisk = Object.entries(risks.results)
        .filter(([, value]: [string, any]) => value.risk_score >= 60)
        .map(([district, value]: [string, any]) => ({
          district,
          risk_score: value.risk_score,
          risk_level: value.risk_level as 'Low' | 'Medium' | 'High' | 'Critical',
        }));
      
      if (highRisk.length === 0) {
        console.log('✅ No high-risk districts found. No alerts needed.');
        setStatus('idle');
        setHighRiskDistricts([]);
        return;
      }
      
      console.log(`🚨 Found ${highRisk.length} high-risk districts. Sending alerts...`);
      setHighRiskDistricts(highRisk);
      
      // Send alerts
      const result = await sendAlertsHook(60, false);
      setLastAlertResult(result);
      setStatus(result.status === 'completed' ? 'completed' : 'idle');
      
      console.log(`✅ Alerts sent successfully! ${result.total_affected || 0} users notified.`);
      
      // Update summary
      const summary = await getSummary();
      if (summary.recent_emergencies) {
        setAlertHistory(summary.recent_emergencies);
      }
      
    } catch (error) {
      console.error('❌ Auto-alert failed:', error);
      setStatus('error');
      throw error;
    }
  }, [sendAlertsHook, getAllRisks, getSummary]);

  // ============================================================
  // INITIALIZE SCHEDULER (Runs every 6 hours from app start)
  // ============================================================
  const scheduler = useScheduler(autoAlertCallback, 1);

  // ============================================================
  // FETCH INITIAL DATA ON MOUNT
  // ============================================================
  const fetchAllRisks = useCallback(async (): Promise<void> => {
    try {
      const data = await getAllRisks(60);
      if (data.results) {
        const highRisk = Object.entries(data.results)
          .filter(([, value]: [string, any]) => value.risk_score >= 60)
          .map(([district, value]: [string, any]) => ({
            district,
            risk_score: value.risk_score,
            risk_level: value.risk_level as 'Low' | 'Medium' | 'High' | 'Critical',
          }));
        setHighRiskDistricts(highRisk);
      }
    } catch (error) {
      console.error('Failed to fetch risks:', error);
    }
  }, [getAllRisks]);

  const fetchSummary = useCallback(async (): Promise<void> => {
    try {
      const data = await getSummary();
      if (data.recent_emergencies) {
        setAlertHistory(data.recent_emergencies);
      }
    } catch (error) {
      console.error('Failed to fetch summary:', error);
    }
  }, [getSummary]);

  useEffect(() => {
    fetchAllRisks();
    fetchSummary();
  }, [fetchAllRisks, fetchSummary]);

  // ============================================================
  // REFRESH DATA
  // ============================================================
  const refreshData = useCallback(async (): Promise<void> => {
    try {
      await Promise.all([fetchAllRisks(), fetchSummary()]);
      console.log('🔄 Data refreshed');
    } catch (error) {
      console.error('Failed to refresh data:', error);
    }
  }, [fetchAllRisks, fetchSummary]);

  // ============================================================
  // MANUAL SEND ALERTS
  // ============================================================
  const sendAlerts = useCallback(
    async (threshold: number = 60, dryRun: boolean = false): Promise<SendAlertsResponse> => {
      setStatus('sending');
      try {
        const result = await sendAlertsHook(threshold, dryRun);
        setLastAlertResult(result);
        setStatus(result.status === 'completed' ? 'completed' : 'idle');

        if (result.high_risk_districts) {
          setHighRiskDistricts(result.high_risk_districts);
        }

        await refreshData();
        return result;
      } catch (error) {
        setStatus('error');
        throw error;
      }
    },
    [sendAlertsHook, refreshData]
  );

  // ============================================================
  // CONTEXT VALUE
  // ============================================================
  const value: AlertContextType = {
    // State
    loading,
    result,
    error,
    status,
    alertHistory,
    highRiskDistricts,
    lastAlertResult,

    // Scheduler state
    isSchedulerActive: scheduler.isActive,
    isSchedulerRunning: scheduler.isRunning,
    lastRun: scheduler.lastRun,
    nextRun: scheduler.nextRun,
    timeUntilNextRun: scheduler.timeUntilNextRun,

    // Functions
    sendAlerts,
    checkStatus,
    getSummary,
    getAllRisks,
    forceTrigger,
    getUsersNearby,
    clearResults,
    refreshData,

    // Scheduler controls
    startScheduler: scheduler.startScheduler,
    stopScheduler: scheduler.stopScheduler,
    runNow: scheduler.runNow,
  };

  return React.createElement(AlertContext.Provider, { value }, children);
};

export const useAlert = (): AlertContextType => {
  const context = useContext(AlertContext);
  if (!context) {
    throw new Error('useAlert must be used within an AlertProvider');
  }
  return context;
};