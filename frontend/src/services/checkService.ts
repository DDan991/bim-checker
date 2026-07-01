import api from './api';
import { CheckRunRequest, CheckRunResponse, CheckResult } from '../types/check';

export const checkService = {
  // 执行校核
  runCheck: (data: CheckRunRequest): Promise<CheckRunResponse> => {
    return api.post('/checks/run', data);
  },

  // 获取校核结果
  getCheckResult: (id: number): Promise<{ code: number; data: CheckResult }> => {
    return api.get(`/checks/${id}`);
  },

  // 获取模型的校核历史
  getModelChecks: (modelId: number): Promise<{ code: number; data: CheckResult[] }> => {
    return api.get(`/checks/model/${modelId}`);
  }
};
