import api from './api';
import { Rule, RuleExtractionRequest, RuleExtractionResponse } from '../types/rule';

export const ruleService = {
  // AI 规范提取
  extractRule: (data: RuleExtractionRequest): Promise<RuleExtractionResponse> => {
    return api.post('/rules/extract', data);
  },

  // 创建规则
  createRule: (rule: Partial<Rule>): Promise<{ code: number; data: Rule }> => {
    return api.post('/rules', rule);
  },

  // 获取规则列表
  getRules: (params?: { category?: string; status?: string }): Promise<{ code: number; data: Rule[] }> => {
    return api.get('/rules', { params });
  },

  // 获取单个规则
  getRule: (id: number): Promise<{ code: number; data: Rule }> => {
    return api.get(`/rules/${id}`);
  },

  // 更新规则状态
  updateRuleStatus: (id: number, status: 'active' | 'inactive'): Promise<{ code: number; data: Rule }> => {
    return api.patch(`/rules/${id}/status`, { status });
  },

  // 删除规则
  deleteRule: (id: number): Promise<{ code: number; message: string }> => {
    return api.delete(`/rules/${id}`);
  }
};
