class CheckEngine:
    """自动校核引擎"""
    
    def run_check(self, model_data: dict, rules: list) -> list:
        """
        执行规则校核
        
        Args:
            model_data: 模型解析数据
            rules: 规则列表
            
        Returns:
            校核结果列表
        """
        results = []
        
        for rule in rules:
            violated_elements = []
            rule_config = rule.json_content if hasattr(rule, 'json_content') else rule
            
            # 遍历所有构件进行校核
            for element in model_data.get('elements', []):
                # 检查构件类型是否匹配
                target_element_type = f"Ifc{rule_config.get('target_element', '')}"
                if element['type'] != target_element_type:
                    continue
                
                # 获取目标属性值
                target_attribute = rule_config.get('target_attribute', '')
                actual_value = element['attributes'].get(target_attribute)
                
                if actual_value is None:
                    continue
                
                # 评估约束条件
                constraint = rule_config.get('constraint', {})
                operator = constraint.get('operator', '>=')
                required_value = constraint.get('value', 0)
                
                is_violated = self._evaluate_constraint(
                    actual_value, 
                    operator, 
                    required_value
                )
                
                if is_violated:
                    violated_elements.append({
                        "global_id": element['global_id'],
                        "element_name": element['name'],
                        "actual_value": actual_value,
                        "required_value": required_value,
                        "violation_reason": f"{target_attribute} {actual_value} {self._get_operator_symbol(operator)} {required_value}"
                    })
            
            # 构建校核结果
            rule_name = rule.rule_name if hasattr(rule, 'rule_name') else rule.get('rule_name', '')
            rule_id = rule.id if hasattr(rule, 'id') else rule.get('id', 0)
            
            results.append({
                "rule_id": rule_id,
                "rule_name": rule_name,
                "status": "fail" if violated_elements else "pass",
                "violated_elements": violated_elements
            })
        
        return results
    
    def _evaluate_constraint(self, actual, operator: str, required) -> bool:
        """
        评估约束条件
        
        Args:
            actual: 实际值
            operator: 操作符 (>=, <=, ==, >, <)
            required: 要求值
            
        Returns:
            是否违规（True 表示违规）
        """
        try:
            actual = float(actual)
            required = float(required)
        except (ValueError, TypeError):
            return False
        
        if operator == ">=":
            return actual < required
        elif operator == "<=":
            return actual > required
        elif operator == "==":
            return actual != required
        elif operator == ">":
            return actual <= required
        elif operator == "<":
            return actual >= required
        
        return False
    
    def _get_operator_symbol(self, operator: str) -> str:
        """
        获取操作符的显示符号
        
        Args:
            operator: 操作符
            
        Returns:
            显示符号
        """
        symbols = {
            ">=": "<",
            "<=": ">",
            "==": "!=",
            ">": "<=",
            "<": ">="
        }
        return symbols.get(operator, operator)
