import { apiClient } from './client';
import type { PaginatedResponse } from '../types/common';
import type { Conversation, ConversationTurn, TraceStep } from '../types/conversation';

export interface ConversationQueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
  agentId?: string;
  userId?: string;
  status?: Conversation['status'];
  startDate?: string;
  endDate?: string;
}

export const apiConversationService = {
  async getConversations(params?: ConversationQueryParams): Promise<PaginatedResponse<Conversation>> {
    return apiClient.get('/conversations', { params: params as Record<string, unknown> });
  },

  async getConversation(id: string): Promise<Conversation> {
    return apiClient.get(`/conversations/${id}`);
  },

  async getConversationTurns(conversationId: string): Promise<ConversationTurn[]> {
    return apiClient.get(`/conversations/${conversationId}/turns`);
  },

  async getTraceSteps(turnId: string): Promise<TraceStep[]> {
    return apiClient.get(`/turns/${turnId}/trace`);
  },

  async exportConversation(id: string, format: 'json' | 'txt'): Promise<Blob> {
    void id;
    void format;
    throw new Error('后端未实现对话导出');
  },
};
