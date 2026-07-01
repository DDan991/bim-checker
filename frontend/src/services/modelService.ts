import api from './api';
import { Model, ParsedData } from '../types/model';

export const modelService = {
  // 上传模型
  uploadModel: (file: File, projectName?: string): Promise<{ code: number; data: Model }> => {
    const formData = new FormData();
    formData.append('file', file);
    if (projectName) {
      formData.append('project_name', projectName);
    }
    
    return api.post('/models/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
  },

  // 获取模型列表
  getModels: (params?: { project_name?: string; status?: string }): Promise<{ code: number; data: Model[] }> => {
    return api.get('/models', { params });
  },

  // 获取单个模型
  getModel: (id: number): Promise<{ code: number; data: Model }> => {
    return api.get(`/models/${id}`);
  },

  // 获取模型解析数据
  getParsedData: (id: number): Promise<{ code: number; data: ParsedData }> => {
    return api.get(`/models/${id}/parsed-data`);
  },

  // 删除模型
  deleteModel: (id: number): Promise<{ code: number; message: string }> => {
    return api.delete(`/models/${id}`);
  },

  // 获取模型文件 URL
  getFileUrl: (id: number): Promise<{ code: number; url: string }> => {
    return api.get(`/models/${id}/file-url`);
  }
};
