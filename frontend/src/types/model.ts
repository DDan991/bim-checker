// 模型相关类型定义

export interface Model {
  id?: number;
  model_name: string;
  file_path?: string;
  file_size?: number;
  upload_user_id?: number;
  project_name?: string;
  status?: 'pending' | 'parsed' | 'failed';
  parsed_data?: ParsedData;
  created_at?: string;
  parsed_at?: string;
}

export interface ParsedData {
  elements: IFCElement[];
  total_count: number;
}

export interface IFCElement {
  global_id: string;
  type: string;
  name: string;
  attributes: ElementAttributes;
}

export interface ElementAttributes {
  height?: number;
  width?: number;
  length?: number;
  volume?: number;
  material?: string;
  fire_resistance_rating?: number;
  [key: string]: any;
}
