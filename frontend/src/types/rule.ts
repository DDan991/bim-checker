// 规则相关类型定义

export interface Rule {
  id?: number;
  rule_name: string;
  description?: string;
  category?: string;
  json_content: RuleContent;
  status?: 'active' | 'inactive';
  created_by?: number;
  created_at?: string;
  updated_at?: string;
}

export interface RuleContent {
  target_element: string;
  target_attribute: string;
  constraint: Constraint;
  material_requirement?: string;
}

export interface Constraint {
  operator: '>=' | '<=' | '==' | '>' | '<';
  value: number;
  unit?: string;
}

export interface RuleExtractionRequest {
  text: string;
}

export interface RuleExtractionResponse {
  code: number;
  data: RuleContent;
}
