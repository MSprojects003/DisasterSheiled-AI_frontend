// src/hooks/useAutoAlert.ts
// Handles the auto-alert logic

import { useState, useCallback } from 'react';
import { emergencyApi } from '@/api/emergencyAPI';
import type {
  SendAlertsResponse,
  AlertStatusResponse,
  AlertSummary,
  AllRisksResponse,
  UsersNearbyResponse,
  HighRiskDistrict,
} from '../types/alert.types';

interface UseAutoAlertReturn {
  loading: boolean;
  result: SendAlertsResponse | null;
  error: string | null;
  sendAlerts: (threshold?: number, dryRun?: boolean) => Promise<SendAlertsResponse>;
  checkStatus: (threshold?: number) => Promise<AlertStatusResponse>;
  getSummary: (district?: string | null) => Promise<AlertSummary>;
  getAllRisks: (threshold?: number) => Promise<AllRisksResponse>;
  forceTrigger: (district: string, riskScore?: number) => Promise<any>;
  getUsersNearby: (district: string) => Promise<UsersNearbyResponse>;
  clearResults: () => void;
}

export const useAutoAlert = (): UseAutoAlertReturn => {
  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<SendAlertsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sendAlerts = useCallback(
    async (threshold: number = 60, dryRun: boolean = false): Promise<SendAlertsResponse> => {
      setLoading(true);
      setError(null);

      try {
        const data = await emergencyApi.sendAlerts(threshold, dryRun);
        setResult(data);
        return data;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to send alerts';
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const checkStatus = useCallback(
    async (threshold: number = 60): Promise<AlertStatusResponse> => {
      try {
        return await emergencyApi.getAlertStatus(threshold);
      } catch (err) {
        console.error('Status check failed:', err);
        throw err;
      }
    },
    []
  );

  const getSummary = useCallback(
    async (district: string | null = null): Promise<AlertSummary> => {
      try {
        return await emergencyApi.getAlertSummary(district);
      } catch (err) {
        console.error('Summary fetch failed:', err);
        throw err;
      }
    },
    []
  );

  const getAllRisks = useCallback(
    async (threshold: number = 60): Promise<AllRisksResponse> => {
      try {
        return await emergencyApi.getAllRisks(threshold);
      } catch (err) {
        console.error('All risks fetch failed:', err);
        throw err;
      }
    },
    []
  );

  const forceTrigger = useCallback(
    async (district: string, riskScore: number = 85): Promise<any> => {
      setLoading(true);
      setError(null);

      try {
        const data = await emergencyApi.forceTrigger(district, riskScore);
        setResult(data);
        return data;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to force trigger';
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const getUsersNearby = useCallback(
    async (district: string): Promise<UsersNearbyResponse> => {
      try {
        return await emergencyApi.getUsersNearby(district);
      } catch (err) {
        console.error('Users nearby fetch failed:', err);
        throw err;
      }
    },
    []
  );

  const clearResults = useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  return {
    loading,
    result,
    error,
    sendAlerts,
    checkStatus,
    getSummary,
    getAllRisks,
    forceTrigger,
    getUsersNearby,
    clearResults,
  };
};