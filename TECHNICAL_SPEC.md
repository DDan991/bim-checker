# BIM Checker 智能校核平台 - 技术规格说明书 (Technical Specification)

| 项目名称 | BIM Checker 智能校核平台 |
| :--- | :--- |
| **文档版本** | v1.0 |
| **撰写日期** | 2026-06-30 |
| **目标读者** | 开发团队、测试团队、运维团队 |

---

## 1. 系统架构设计 (System Architecture)

### 1.1 整体架构图

```
┌─────────────────────────────────────────────────────────────┐
│                      前端层 (Frontend)                       │
│  React + TypeScript + Three.js + That Open Company Engine   │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTP / WebSocket
┌──────────────────────────▼──────────────────────────────────┐
│                    API 网关层 (API Gateway)                   │
│                     Nginx / Express                          │
└──────────┬──────────────────────┬───────────────────────────┘
           │                      │
┌──────────▼──────────┐  ┌───────▼──────────────────────────┐
│   业务服务层         │  │      AI 服务层                    │
│  (Python Flask)     │  │   (LLM API Integration)          │
│                     │  │                                  │
│ - 规则管理接口       │  │ - 规范文本解析                   │
│ - 模型上传接口       │  │ - JSON 规则生成                  │
│ - 校核引擎接口       │  │                                  │
│ - 结果查询接口       │  │                                  │
└──────────┬──────────┘  └──────────────────────────────────┘
           │
┌──────────▼──────────────────────────────────────────────────┐
│                    数据处理层                                 │
│              Python + IfcOpenShell                          │
│         (IFC 解析、构件参数提取)                              │
└──────────┬──────────────────────────────────────────────────┘
           │
┌──────────▼──────────────────────────────────────────────────┐
│                      存储层                                   │
│  PostgreSQL (规则/结果) + MinIO (IFC 文件)                   │
└─────────────────────────────────────────────────────────────┘
```

### 1.2 技术栈选型

| 层级 | 技术选型 | 说明 |
| :--- | :--- | :--- |
| **前端框架** | React 18 + TypeScript | 组件化开发，类型安全 |
| **3D 引擎** | Three.js + @that-open-company/engine | WebGPU 加速的 BIM 渲染 |
| **状态管理** | Zustand | 轻量级全局状态管理 |
| **UI 组件库** | Ant Design | 企业级 UI 组件 |
| **后端框架** | Python 3.11 + Flask | 快速开发，生态丰富 |
| **IFC 解析** | IfcOpenShell 0.8+ | 开源 IFC 解析库 |
| **AI 集成** | LangChain + OpenAI API | 规范文本结构化提取 |
| **数据库** | PostgreSQL 15 | 关系型数据存储 |
| **文件存储** | MinIO | 对象存储，兼容 S3 |
| **部署** | Docker + Docker Compose | 容器化部署 |

---

## 2. 数据库设计 (Database Schema)

### 2.1 规则表 (rules)

```sql
CREATE TABLE rules (
    id SERIAL PRIMARY KEY,
    rule_name VARCHAR(255) NOT NULL,          -- 规则名称
    description TEXT,                          -- 规则描述
    category VARCHAR(100),                     -- 规则分类（如：防火墙、结构荷载）
    json_content JSONB NOT NULL,               -- JSON 规则内容
    status VARCHAR(20) DEFAULT 'active',       -- 状态：active/inactive
    created_by INTEGER,                        -- 创建人 ID
    created_at TIMESTAMP DEFAULT NOW(),        -- 创建时间
    updated_at TIMESTAMP DEFAULT NOW()         -- 更新时间
);

CREATE INDEX idx_rules_category ON rules(category);
CREATE INDEX idx_rules_status ON rules(status);
```

### 2.2 模型表 (models)

```sql
CREATE TABLE models (
    id SERIAL PRIMARY KEY,
    model_name VARCHAR(255) NOT NULL,          -- 模型名称
    file_path VARCHAR(500) NOT NULL,           -- IFC 文件存储路径
    file_size BIGINT,                          -- 文件大小（字节）
    upload_user_id INTEGER,                    -- 上传用户 ID
    project_name VARCHAR(255),                 -- 所属项目名称
    status VARCHAR(20) DEFAULT 'pending',      -- 状态：pending/parsed/failed
    parsed_data JSONB,                         -- 解析后的结构化数据
    created_at TIMESTAMP DEFAULT NOW(),        -- 上传时间
    parsed_at TIMESTAMP                        -- 解析完成时间
);

CREATE INDEX idx_models_project ON models(project_name);
CREATE INDEX idx_models_status ON models(status);
```

### 2.3 校核结果表 (check_results)

```sql
CREATE TABLE check_results (
    id SERIAL PRIMARY KEY,
    model_id INTEGER REFERENCES models(id),    -- 关联模型 ID
    rule_id INTEGER REFERENCES rules(id),      -- 关联规则 ID
    status VARCHAR(20) NOT NULL,               -- 状态：pass/fail
    violated_elements JSONB,                   -- 违规构件列表
    violation_details TEXT,                    -- 违规详情描述
    checked_at TIMESTAMP DEFAULT NOW(),        -- 校核时间
    UNIQUE(model_id, rule_id)
);

CREATE INDEX idx_check_results_model ON check_results(model_id);
CREATE INDEX idx_check_results_status ON check_results(status);
```

### 2.4 用户表 (users)

```sql
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,     -- 用户名
    email VARCHAR(255) UNIQUE NOT NULL,        -- 邮箱
    role VARCHAR(20) DEFAULT 'designer',       -- 角色：expert/designer/admin
    password_hash VARCHAR(255) NOT NULL,       -- 密码哈希
    created_at TIMESTAMP DEFAULT NOW()         -- 创建时间
);
```

---

## 3. API 接口定义 (API Specification)

### 3.1 智能规则库接口

#### 3.1.1 AI 规范提取

- **接口路径**: `POST /api/rules/extract`
- **请求体**:
```json
{
  "text": "防火墙应采用不燃烧材料建造，耐火极限不应低于3.00h。"
}
```
- **响应体**:
```json
{
  "code": 200,
  "data": {
    "target_element": "Wall",
    "target_attribute": "fire_resistance_rating",
    "constraint": {
      "operator": ">=",
      "value": 3.0,
      "unit": "hour"
    },
    "material_requirement": "non_combustible"
  }
}
```

#### 3.1.2 创建规则

- **接口路径**: `POST /api/rules`
- **请求体**:
```json
{
  "rule_name": "防火墙耐火极限检查",
  "description": "检查防火墙是否满足3小时耐火极限要求",
  "category": "防火",
  "json_content": {
    "target_element": "Wall",
    "target_attribute": "fire_resistance_rating",
    "constraint": {
      "operator": ">=",
      "value": 3.0
    }
  }
}
```
- **响应体**:
```json
{
  "code": 200,
  "data": {
    "id": 1,
    "rule_name": "防火墙耐火极限检查",
    "status": "active"
  }
}
```

#### 3.1.3 获取规则列表

- **接口路径**: `GET /api/rules?category=防火&status=active`
- **响应体**:
```json
{
  "code": 200,
  "data": [
    {
      "id": 1,
      "rule_name": "防火墙耐火极限检查",
      "category": "防火",
      "status": "active",
      "created_at": "2026-06-30T10:00:00Z"
    }
  ]
}
```

#### 3.1.4 更新规则状态

- **接口路径**: `PATCH /api/rules/{id}/status`
- **请求体**:
```json
{
  "status": "inactive"
}
```

### 3.2 模型管理接口

#### 3.2.1 上传 IFC 模型

- **接口路径**: `POST /api/models/upload`
- **Content-Type**: `multipart/form-data`
- **请求参数**:
  - `file`: IFC 文件
  - `project_name`: 项目名称
- **响应体**:
```json
{
  "code": 200,
  "data": {
    "id": 1,
    "model_name": "220kV_substation_structure.ifc",
    "file_size": 15728640,
    "status": "pending"
  }
}
```

#### 3.2.2 获取模型列表

- **接口路径**: `GET /api/models?project_name=XX变电站`
- **响应体**:
```json
{
  "code": 200,
  "data": [
    {
      "id": 1,
      "model_name": "220kV_substation_structure.ifc",
      "file_size": 15728640,
      "status": "parsed",
      "created_at": "2026-06-30T10:00:00Z",
      "parsed_at": "2026-06-30T10:00:01Z"
    }
  ]
}
```

#### 3.2.3 获取模型解析数据

- **接口路径**: `GET /api/models/{id}/parsed-data`
- **响应体**:
```json
{
  "code": 200,
  "data": {
    "elements": [
      {
        "global_id": "2O2Fr$t4X7Zf8NOew3FLOH",
        "type": "IfcWall",
        "name": "防火墙_01",
        "attributes": {
          "height": 4.5,
          "width": 0.3,
          "length": 12.0,
          "volume": 16.2,
          "material": "Concrete",
          "fire_resistance_rating": 2.5
        }
      }
    ]
  }
}
```

### 3.3 自动校核接口

#### 3.3.1 执行校核

- **接口路径**: `POST /api/checks/run`
- **请求体**:
```json
{
  "model_id": 1,
  "rule_ids": [1, 2, 3]
}
```
- **响应体**:
```json
{
  "code": 200,
  "data": {
    "check_id": 1,
    "total_rules": 3,
    "passed_rules": 2,
    "failed_rules": 1,
    "results": [
      {
        "rule_id": 1,
        "rule_name": "防火墙耐火极限检查",
        "status": "fail",
        "violated_elements": [
          {
            "global_id": "2O2Fr$t4X7Zf8NOew3FLOH",
            "element_name": "防火墙_01",
            "actual_value": 2.5,
            "required_value": 3.0,
            "violation_reason": "耐火极限 2.5h < 要求值 3.0h"
          }
        ]
      }
    ]
  }
}
```

#### 3.3.2 获取校核结果

- **接口路径**: `GET /api/checks/{check_id}`
- **响应体**: 同上

### 3.4 用户认证接口

#### 3.4.1 用户登录

- **接口路径**: `POST /api/auth/login`
- **请求体**:
```json
{
  "username": "expert01",
  "password": "encrypted_password"
}
```
- **响应体**:
```json
{
  "code": 200,
  "data": {
    "token": "jwt_token_here",
    "user": {
      "id": 1,
      "username": "expert01",
      "role": "expert"
    }
  }
}
```

---

## 4. 前端组件设计 (Frontend Components)

### 4.1 页面结构

```
src/
├── pages/
│   ├── Login.tsx                    # 登录页
│   ├── Dashboard.tsx                # 仪表盘
│   ├── RuleManager.tsx              # 规则管理页
│   ├── ModelUploader.tsx            # 模型上传页
│   ├── CheckResult.tsx              # 校核结果页
│   └── Viewer3D.tsx                 # 3D 可视化页
├── components/
│   ├── RuleEditor.tsx               # 规则编辑器
│   ├── ModelList.tsx                # 模型列表组件
│   ├── CheckReport.tsx              # 校核报告组件
│   ├── ViolationPanel.tsx           # 违规信息面板
│   └── PropertyPanel.tsx            # 构件属性面板
├── stores/
│   ├── useModelStore.ts             # 模型状态管理
│   ├── useRuleStore.ts              # 规则状态管理
│   └── useViewerStore.ts            # 3D 查看器状态管理
├── services/
│   ├── api.ts                       # API 请求封装
│   ├── ruleService.ts               # 规则相关接口
│   ├── modelService.ts              # 模型相关接口
│   └── checkService.ts              # 校核相关接口
├── utils/
│   ├── ifcParser.ts                 # IFC 数据解析工具
│   └── threeHelpers.ts              # Three.js 辅助函数
└── types/
    ├── rule.ts                      # 规则类型定义
    ├── model.ts                     # 模型类型定义
    └── check.ts                     # 校核结果类型定义
```

### 4.2 核心组件说明

#### 4.2.1 RuleEditor (规则编辑器)

- **功能**: 提供规范文本输入框，调用 AI 接口提取规则，展示并允许专家编辑生成的 JSON
- **Props**:
  ```typescript
  interface RuleEditorProps {
    onRuleCreated: (rule: Rule) => void;
    initialText?: string;
  }
  ```

#### 4.2.2 ModelUploader (模型上传器)

- **功能**: 支持拖拽上传 IFC 文件，显示上传进度，解析完成后跳转到查看器
- **Props**:
  ```typescript
  interface ModelUploaderProps {
    projectName: string;
    onUploadComplete: (modelId: number) => void;
  }
  ```

#### 4.2.3 Viewer3D (3D 查看器)

- **功能**: 加载 IFC 模型，支持旋转、缩放、平移，点击构件显示属性，高亮违规构件
- **Props**:
  ```typescript
  interface Viewer3DProps {
    modelId: number;
    violations?: ViolationElement[];
    onElementClick: (element: IFCElement) => void;
  }
  ```

#### 4.2.4 ViolationPanel (违规信息面板)

- **功能**: 展示校核结果中的违规构件列表，点击可定位到 3D 视图中的对应构件
- **Props**:
  ```typescript
  interface ViolationPanelProps {
    violations: ViolationResult[];
    onViolationClick: (globalId: string) => void;
  }
  ```

---

## 5. 后端服务设计 (Backend Services)

### 5.1 项目结构

```
backend/
├── app.py                           # Flask 应用入口
├── config.py                        # 配置文件
├── requirements.txt                 # Python 依赖
├── models/
│   ├── __init__.py
│   ├── rule.py                      # 规则数据模型
│   ├── model.py                     # 模型数据模型
│   └── check_result.py              # 校核结果数据模型
├── routes/
│   ├── __init__.py
│   ├── rules.py                     # 规则相关路由
│   ├── models.py                    # 模型相关路由
│   ├── checks.py                    # 校核相关路由
│   └── auth.py                      # 认证相关路由
├── services/
│   ├── __init__.py
│   ├── ai_service.py                # AI 规范提取服务
│   ├── ifc_parser.py                # IFC 解析服务
│   ├── check_engine.py              # 校核引擎服务
│   └── storage_service.py           # 文件存储服务
├── utils/
│   ├── __init__.py
│   ├── validators.py                # 数据验证工具
│   └── response.py                  # 统一响应格式
└── tests/
    ├── test_rules.py
    ├── test_models.py
    └── test_checks.py
```

### 5.2 核心服务实现要点

#### 5.2.1 AI 规范提取服务 (ai_service.py)

```python
from langchain.chat_models import ChatOpenAI
from langchain.prompts import PromptTemplate

class AIService:
    def __init__(self):
        self.llm = ChatOpenAI(model="gpt-4", temperature=0.1)
    
    def extract_rule(self, text: str) -> dict:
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
        """)
        
        response = self.llm.predict(prompt.format(text=text))
        return json.loads(response)
```

#### 5.2.2 IFC 解析服务 (ifc_parser.py)

```python
import ifcopenshell

class IFCParser:
    def parse_file(self, file_path: str) -> dict:
        ifc_file = ifcopenshell.open(file_path)
        elements = []
        
        # 提取墙体
        walls = ifc_file.by_type('IfcWall')
        for wall in walls:
            element = self._extract_element_properties(wall)
            elements.append(element)
        
        # 提取柱子
        columns = ifc_file.by_type('IfcColumn')
        for column in columns:
            element = self._extract_element_properties(column)
            elements.append(element)
        
        return {"elements": elements}
    
    def _extract_element_properties(self, element) -> dict:
        return {
            "global_id": element.GlobalId,
            "type": element.is_a(),
            "name": element.Name or "",
            "attributes": {
                "height": self._get_property(element, 'Height'),
                "width": self._get_property(element, 'Width'),
                "length": self._get_property(element, 'Length'),
                "material": self._get_material(element),
                "fire_resistance_rating": self._get_property(element, 'FireResistanceRating')
            }
        }
```

#### 5.2.3 校核引擎服务 (check_engine.py)

```python
class CheckEngine:
    def run_check(self, model_data: dict, rules: list) -> list:
        results = []
        
        for rule in rules:
            violated_elements = []
            
            for element in model_data['elements']:
                if element['type'] != f"Ifc{rule['target_element']}":
                    continue
                
                # 检查约束条件
                actual_value = element['attributes'].get(rule['target_attribute'])
                if actual_value is None:
                    continue
                
                constraint = rule['constraint']
                is_violated = self._evaluate_constraint(
                    actual_value, 
                    constraint['operator'], 
                    constraint['value']
                )
                
                if is_violated:
                    violated_elements.append({
                        "global_id": element['global_id'],
                        "element_name": element['name'],
                        "actual_value": actual_value,
                        "required_value": constraint['value'],
                        "violation_reason": f"{rule['target_attribute']} {actual_value} {self._get_operator_symbol(constraint['operator'])} {constraint['value']}"
                    })
            
            results.append({
                "rule_id": rule['id'],
                "rule_name": rule['rule_name'],
                "status": "fail" if violated_elements else "pass",
                "violated_elements": violated_elements
            })
        
        return results
    
    def _evaluate_constraint(self, actual, operator, required) -> bool:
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
```

---

## 6. 部署方案 (Deployment)

### 6.1 Docker Compose 配置

```yaml
version: '3.8'

services:
  frontend:
    build: ./frontend
    ports:
      - "3000:80"
    depends_on:
      - backend
  
  backend:
    build: ./backend
    ports:
      - "5000:5000"
    environment:
      - DATABASE_URL=postgresql://user:password@db:5432/bimchecker
      - MINIO_ENDPOINT=minio:9000
      - OPENAI_API_KEY=${OPENAI_API_KEY}
    depends_on:
      - db
      - minio
  
  db:
    image: postgres:15
    environment:
      - POSTGRES_DB=bimchecker
      - POSTGRES_USER=user
      - POSTGRES_PASSWORD=password
    volumes:
      - pgdata:/var/lib/postgresql/data
  
  minio:
    image: minio/minio
    command: server /data
    environment:
      - MINIO_ROOT_USER=minioadmin
      - MINIO_ROOT_PASSWORD=minioadmin123
    volumes:
      - miniodata:/data
    ports:
      - "9000:9000"

volumes:
  pgdata:
  miniodata:
```

### 6.2 环境变量配置

```bash
# .env 文件
DATABASE_URL=postgresql://user:password@localhost:5432/bimchecker
MINIO_ENDPOINT=localhost:9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin123
OPENAI_API_KEY=sk-your-api-key
JWT_SECRET_KEY=your-secret-key
```

---

## 7. 性能优化策略 (Performance Optimization)

### 7.1 前端优化

- **模型轻量化**: 使用 glTF 格式替代原始 IFC，减少 60% 以上体积
- **懒加载**: 按需加载 Three.js 模块，首屏加载时间 < 3s
- **Web Workers**: 将 IFC 解析逻辑移至 Worker 线程，避免阻塞主线程
- **缓存策略**: 使用 IndexedDB 缓存已加载模型，二次访问秒开

### 7.2 后端优化

- **异步处理**: 使用 Celery 异步任务队列处理耗时解析任务
- **数据库索引**: 为常用查询字段添加索引，查询响应时间 < 100ms
- **连接池**: 配置 PostgreSQL 连接池，最大连接数 50
- **CDN 加速**: 静态资源通过 CDN 分发

### 7.3 监控与日志

- **性能监控**: 集成 Sentry 进行错误追踪
- **日志收集**: 使用 ELK Stack 收集应用日志
- **健康检查**: 每 30 秒检查服务健康状态

---

## 8. 安全策略 (Security)

### 8.1 数据安全

- **传输加密**: 全站 HTTPS，TLS 1.3
- **存储加密**: 敏感数据（密码、API Key）使用 AES-256 加密
- **SQL 注入防护**: 使用 ORM 参数化查询
- **XSS 防护**: 前端启用 CSP 策略，后端对所有输出进行转义

### 8.2 访问控制

- **JWT 认证**: Token 有效期 24 小时，支持刷新
- **RBAC 权限**: 基于角色的访问控制（专家/设计师/管理员）
- **速率限制**: API 限流 100 次/分钟/IP

### 8.3 文件安全

- **病毒扫描**: 上传文件自动进行 ClamAV 扫描
- **文件类型校验**: 仅允许 .ifc 格式，MIME 类型白名单
- **大小限制**: 单文件最大 200MB

---

## 9. 测试计划 (Testing Plan)

### 9.1 单元测试

- **覆盖率目标**: 后端 > 80%，前端 > 70%
- **测试框架**: pytest (Python), Jest (TypeScript)
- **Mock 策略**: Mock 外部 API 调用（LLM、MinIO）

### 9.2 集成测试

- **API 测试**: 使用 Postman/Newman 自动化测试所有接口
- **E2E 测试**: Cypress 模拟用户完整操作流程

### 9.3 性能测试

- **负载测试**: JMeter 模拟 100 并发用户上传模型
- **压力测试**: 验证系统在在 500MB IFC 文件下的表现

---

## 10. 后续迭代规划 (Roadmap)

### v1.1 (预计 2026 Q3)

- 支持电气 GIM 模型解析
- 增加批量校核功能
- 优化 3D 渲染性能（WebGPU）

### v1.2 (预计 2026 Q4)

- 引入知识图谱，实现规范条文智能关联
- 增加移动端适配
- 支持多人协作审图

### v2.0 (预计 2027 Q1)

- 开放插件接口，支持与 Revit/Archicad 联动
- 增加 AI 辅助设计建议
- 支持自定义规则脚本（Python DSL）

---

**文档结束**
