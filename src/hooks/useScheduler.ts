// src/hooks/useScheduler.ts
// Handles the scheduling logic for auto-alerts - Runs every 6 hours from app start

import { useState, useEffect, useCallback, useRef } from 'react';

interface UseSchedulerReturn {
  isActive: boolean;
  isRunning: boolean;
  lastRun: Date | null;
  nextRun: Date | null;
  startScheduler: () => void;
  stopScheduler: () => void;
  runNow: () => Promise<void>;
  timeUntilNextRun: string | null;
}

export const useScheduler = (
  callback: () => Promise<void>,
  checkIntervalMinutes: number = 1
): UseSchedulerReturn => {
  const [isActive, setIsActive] = useState<boolean>(true);
  const [lastRun, setLastRun] = useState<Date | null>(null);
  const [nextRun, setNextRun] = useState<Date | null>(null);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [timeUntilNextRun, setTimeUntilNextRun] = useState<string | null>(null);
  
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const callbackRef = useRef(callback);
  const lastRunRef = useRef<Date | null>(null);

  // Update callback ref when it changes
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  // ============================================================
  // CORE: Calculate next run time (6 hours from now)
  // ============================================================
  const getNextScheduledTime = useCallback((): Date => {
    const now = new Date();
    // If we have a last run, add 6 hours to it
    if (lastRunRef.current) {
      const next = new Date(lastRunRef.current);
      next.setHours(next.getHours() + 6);
      // If next is in the past, start from now
      if (next <= now) {
        const newNext = new Date(now);
        newNext.setHours(now.getHours() + 6);
        newNext.setMinutes(0, 0, 0);
        return newNext;
      }
      return next;
    }
    
    // First run: schedule 6 hours from now
    const firstRun = new Date(now);
    firstRun.setHours(now.getHours() + 6);
    firstRun.setMinutes(0, 0, 0);
    return firstRun;
  }, []);

  // ============================================================
  // UPDATE COUNTDOWN DISPLAY
  // ============================================================
  const updateCountdown = useCallback(() => {
    if (!nextRun) {
      setTimeUntilNextRun(null);
      return;
    }
    
    const now = new Date();
    const diffMs = nextRun.getTime() - now.getTime();
    
    if (diffMs <= 0) {
      setTimeUntilNextRun("Now!");
      return;
    }
    
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    const diffSeconds = Math.floor((diffMs % (1000 * 60)) / 1000);
    
    if (diffHours > 0) {
      setTimeUntilNextRun(`${diffHours}h ${diffMinutes}m`);
    } else if (diffMinutes > 0) {
      setTimeUntilNextRun(`${diffMinutes}m ${diffSeconds}s`);
    } else {
      setTimeUntilNextRun(`${diffSeconds}s`);
    }
  }, [nextRun]);

  // ============================================================
  // RUN THE AUTO-ALERT
  // ============================================================
  const runAutoAlert = useCallback(async (): Promise<void> => {
    if (isRunning || !isMountedRef.current) return;

    setIsRunning(true);
    const startTime = new Date();
    
    try {
      console.log(`🔔 Auto-alert triggered at ${startTime.toLocaleString()}`);
      await callbackRef.current();
      
      if (isMountedRef.current) {
        const now = new Date();
        lastRunRef.current = now;
        setLastRun(now);
        
        // Schedule next run: 6 hours from now
        const next = new Date(now);
        next.setHours(now.getHours() + 6);
        setNextRun(next);
        
        console.log(`✅ Auto-alert completed. Next run: ${next.toLocaleString()}`);
      }
    } catch (error) {
      console.error('❌ Auto-alert failed:', error);
      // Retry in 1 hour if failed
      if (isMountedRef.current) {
        const retry = new Date();
        retry.setHours(retry.getHours() + 1);
        setNextRun(retry);
      }
    } finally {
      if (isMountedRef.current) {
        setIsRunning(false);
      }
    }
  }, [isRunning]);

  // ============================================================
  // CHECK AND RUN IF SCHEDULED
  // ============================================================
  const checkAndRun = useCallback(async (): Promise<void> => {
    if (!isActive || !isMountedRef.current || isRunning) return;

    const now = new Date();
    
    // If no next run scheduled, set it up
    if (!nextRun) {
      const next = getNextScheduledTime();
      setNextRun(next);
      console.log(`📅 First schedule set: ${next.toLocaleString()}`);
      return;
    }

    // Check if it's time to run
    if (now >= nextRun) {
      console.log(`⏰ Time to run auto-alert!`);
      await runAutoAlert();
    }
  }, [isActive, nextRun, isRunning, getNextScheduledTime, runAutoAlert]);

  // ============================================================
  // START / STOP SCHEDULER
  // ============================================================
  const startScheduler = useCallback(() => {
    if (!isMountedRef.current) return;
    setIsActive(true);
    if (!nextRun) {
      const next = getNextScheduledTime();
      setNextRun(next);
    }
    console.log('▶️ Scheduler started');
  }, [getNextScheduledTime]);

  const stopScheduler = useCallback(() => {
    if (!isMountedRef.current) return;
    setIsActive(false);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    console.log('⏹️ Scheduler stopped');
  }, []);

  // ============================================================
  // RUN NOW (Manual Trigger)
  // ============================================================
  const runNow = useCallback(async (): Promise<void> => {
    console.log('🔨 Manual trigger requested');
    await runAutoAlert();
    // After manual run, schedule next
    if (isMountedRef.current) {
      const next = new Date();
      next.setHours(next.getHours() + 6);
      setNextRun(next);
    }
  }, [runAutoAlert]);

  // ============================================================
  // SET UP SCHEDULER ON MOUNT
  // ============================================================
  useEffect(() => {
    isMountedRef.current = true;
    
    // Initial setup: schedule first run 6 hours from now
    const initialNext = getNextScheduledTime();
    setNextRun(initialNext);
    console.log(`📅 Initial schedule: ${initialNext.toLocaleString()}`);

    // Check every minute
    intervalRef.current = setInterval(() => {
      checkAndRun();
      updateCountdown();
    }, 60000); // Check every minute

    // Update countdown every second
    const countdownInterval = setInterval(() => {
      updateCountdown();
    }, 1000);

    // Cleanup
    return () => {
      isMountedRef.current = false;
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (countdownInterval) {
        clearInterval(countdownInterval);
      }
    };
  }, [checkAndRun, getNextScheduledTime, updateCountdown]);

  return {
    isActive,
    isRunning,
    lastRun,
    nextRun,
    timeUntilNextRun,
    startScheduler,
    stopScheduler,
    runNow,
  };
};