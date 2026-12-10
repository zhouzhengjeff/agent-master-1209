import { apiClient } from './client';
import type { UsageStats, CostStats, EvaluationStats } from '../types/analytics';

export interface AnalyticsParams {
  startDate?: string;
  endDate?: string;
  agentId?: string;
  modelId?: string;
}

export const apiAnalyticsService = {
  async getUsageStats(params?: AnalyticsParams): Promise<UsageStats> {
    return apiClient.get('/analytics/usage', { params: params as Record<string, unknown> });
  },

  async getCostStats(params?: AnalyticsParams): Promise<CostStats> {
    return apiClient.get('/analytics/cost', { params: params as Record<string, unknown> });
  },

  async getEvaluationStats(params?: Omit<AnalyticsParams, 'modelId'>): Promise<EvaluationStats> {
    return apiClient.get('/analytics/evaluation', { params: params as Record<string, unknown> });
  },

  async exportReport(type: 'usage' | 'cost' | 'evaluation', format: 'csv' | 'excel'): Promise<Blob> {
    void type;
    void format;
    throw new Error('后端未实现报表导出');
  },
};
