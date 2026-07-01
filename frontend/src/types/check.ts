// 校核结果相关类型定义

export interface CheckResult {
  id?: number;
  model_id: number;
  rule_id: number;
  status: 'pass' | 'fail';
  violated_elements?: ViolatedElement[];
  violation_details?: string;
  checked_at?: string;
}

export interface ViolatedElement {
  global_id: string;
  element_name: string;
  actual_value: number;
  required_value: number;
  violation_reason: string;
}

export interface CheckRunRequest {
  model_id: number;
  rule_ids: number[];
}

export interface CheckRunResponse {
  code: number;
  data: {
    check_id?: number;
    total_rules: number;
    passed_rules: number;
    failed_rules: number;
    results: CheckResultDetail[];
  };
}

export interface CheckResultDetail {
  rule_id: number;
  rule_name: string;
  status: 'pass' | 'fail';
  violated_elements: ViolatedElement[];
}
