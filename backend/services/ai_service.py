import json
import os
from langchain_openai import ChatOpenAI
from langchain.prompts import PromptTemplate
from config import Config

class AIService:
    """AI 规范提取服务"""
    
    def __init__(self):
        # 检查是否使用通义千问
        self.use_qwen = os.getenv('USE_QWEN', 'false').lower() == 'true'
        
        if self.use_qwen:
            # 使用通义千问（通过 OpenAI 兼容接口）
            qwen_api_key = os.getenv('QWEN_API_KEY', '')
            qwen_base_url = os.getenv('QWEN_BASE_URL', 'https://dashscope.aliyuncs.com/compatible-mode/v1')
            
            self.llm = ChatOpenAI(
                model="qwen-plus",  # 或 qwen-max, qwen-turbo
                temperature=0.1,
                openai_api_key=qwen_api_key,
                openai_api_base=qwen_base_url
            )
        else:
            # 使用 OpenAI
            self.llm = ChatOpenAI(
                model="gpt-4",
                temperature=0.1,
                openai_api_key=Config.OPENAI_API_KEY
            )
    
    def extract_rule(self, text: str) -> dict:
        """
        从规范文本中提取规则
        
        Args:
            text: 规范文本
            
        Returns:
            结构化的规则 JSON
        """
        prompt = PromptTemplate.from_template("""
        你是一位电力行业规范专家。请从以下规范文本中提取机器可读的规则：
        
        规范文本：{text}
        
        请以 JSON 格式返回，包含以下字段：
        - target_element: 目标构件类型（如 Wall, Column, Beam）
        - target_attribute: 目标属性（如 fire_resistance_rating, height）
        - constraint: 约束条件（包含 operator, value, unit）
        - material_requirement: 材质要求（可选）
        
        示例输出：
        {{
          "target_element": "Wall",
          "target_attribute": "fire_resistance_rating",
          "constraint": {{
            "operator": ">=",
            "value": 3.0,
            "unit": "hour"
          }},
          "material_requirement": "non_combustible"
        }}
        
        只返回一个 JSON 对象，不要包含其他文字、注释或 Markdown 标记。
        """)
        
        try:
            response = self.llm.predict(prompt.format(text=text))
            print(f"DEBUG: AI 原始响应:\n{response}")
            
            # 清理响应，提取 JSON
            response = response.strip()
            
            # 尝试多种清理方式
            # 1. 移除 Markdown 代码块标记
            if "```json" in response:
                response = response.split("```json")[1]
            elif "```" in response:
                response = response.split("```")[1] if response.startswith("```") else response
            
            # 2. 移除末尾的代码块结束标记
            if response.endswith("```"):
                response = response[:-3].strip()
            
            # 3. 找到第一个 { 和最后一个 }
            start_idx = response.find('{')
            end_idx = response.rfind('}')
            
            if start_idx != -1 and end_idx != -1:
                response = response[start_idx:end_idx+1]
            
            print(f"DEBUG: 清理后的 JSON:\n{response}")
            
            # 4. 解析 JSON
            rule_data = json.loads(response)
            return rule_data
            
        except json.JSONDecodeError as e:
            print(f"ERROR: JSON 解析失败 - {str(e)}")
            raise Exception(f"AI 返回的 JSON 格式错误: {str(e)}。请检查输入文本是否清晰明确。")
        except Exception as e:
            print(f"ERROR: AI 调用失败 - {str(e)}")
            import traceback
            traceback.print_exc()
            raise Exception(f"AI 规则提取失败: {str(e)}")
