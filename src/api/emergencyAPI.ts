// src/services/api/emergencyApi.ts
// Handles all API calls to the backend

import type {
  SendAlertsResponse,
  AlertStatusResponse,
  AlertSummary,
  AllRisksResponse,
  UsersNearbyResponse,
} from '@/types/alert.types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export class EmergencyApi {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  /**
   * Send alerts to all users in risk areas
   */
  async sendAlerts(threshold: number = 60, dryRun: boolean = false): Promise<SendAlertsResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/emergency/send-to-risk-areas`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          threshold,
          dry_run: dryRun,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to send alerts');
      }

      return await response.json();
    } catch (error) {
      console.error('Error sending alerts:', error);
      throw error;
    }
  }

  /**
   * Check alert status (preview)
   */
  async getAlertStatus(threshold: number = 60): Promise<AlertStatusResponse> {
    try {
      const response = await fetch(
        `${this.baseUrl}/emergency/auto-alert-status?threshold=${threshold}`
      );

      if (!response.ok) {
        throw new Error('Failed to get alert status');
      }

      return await response.json();
    } catch (error) {
      console.error('Error getting alert status:', error);
      throw error;
    }
  }

  /**
   * Get alert summary
   */
  async getAlertSummary(district: string | null = null): Promise<AlertSummary> {
    try {
      const url = district
        ? `${this.baseUrl}/emergency/summary?district=${district}`
        : `${this.baseUrl}/emergency/summary`;

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error('Failed to get alert summary');
      }

      return await response.json();
    } catch (error) {
      console.error('Error getting alert summary:', error);
      throw error;
    }
  }

  /**
   * Get all districts risk
   */
  async getAllRisks(threshold: number = 60): Promise<AllRisksResponse> {
    try {
      const response = await fetch(
        `${this.baseUrl}/emergency/check-all?threshold=${threshold}`
      );

      if (!response.ok) {
        throw new Error('Failed to get all risks');
      }

      return await response.json();
    } catch (error) {
      console.error('Error getting all risks:', error);
      throw error;
    }
  }

  /**
   * Force trigger emergency (admin)
   */
  async forceTrigger(district: string, riskScore: number = 85): Promise<any> {
    try {
      const response = await fetch(
        `${this.baseUrl}/emergency/force-trigger/${district}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ risk_score: riskScore }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to force trigger');
      }

      return await response.json();
    } catch (error) {
      console.error('Error force triggering:', error);
      throw error;
    }
  }

  /**
   * Get users nearby
   */
  async getUsersNearby(district: string): Promise<UsersNearbyResponse> {
    try {
      const response = await fetch(
        `${this.baseUrl}/emergency/users-nearby/${district}`
      );

      if (!response.ok) {
        throw new Error('Failed to get users nearby');
      }

      return await response.json();
    } catch (error) {
      console.error('Error getting users nearby:', error);
      throw error;
    }
  }
}

// Create singleton instance
export const emergencyApi = new EmergencyApi();