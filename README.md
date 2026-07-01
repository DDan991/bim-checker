# BIM Checker 智能校核平台

面向变电站土建/结构 IFC 模型的自动化合规校核与 3D 可视化审查工具。

## 📋 项目简介

BIM Checker 是一个基于 AI 和 BIM 技术的智能校核平台，用于自动化检查变电站土建结构的合规性。通过引入大语言模型提取电力行业规范，结合 IFC 模型解析引擎，实现从"标准数字化"到"模型自动化解析"再到"三维可视化高亮"的完整业务闭环。

### 核心功能

- ✅ **AI 规范数字化**：自动提取规范文本中的约束条件，生成机器可读的 JSON 规则
- ✅ **IFC 模型解析**：快速解析 IFC 文件，提取墙体、柱子等构件参数
- ✅ **智能规则匹配**：自动校核模型构件是否符合规范要求
- ✅ **3D 可视化审查**：Web 端渲染模型，违规构件标红高亮显示

## 🛠️ 技术栈

### 后端

- **框架**: Python 3.11 + Flask
- **IFC 解析**: IfcOpenShell 0.8+
- **AI 集成**: LangChain + OpenAI API
- **数据库**: PostgreSQL 15
- **文件存储**: MinIO (S3 兼容)
- **认证**: JWT

### 前端

- **框架**: React 18 + TypeScript
- **UI 组件**: Ant Design 5
- **3D 引擎**: Three.js + That Open Company Engine
- **状态管理**: Zustand
- **构建工具**: Vite 5

## 📦 快速开始

### 前置要求

- Docker & Docker Compose
- Node.js 18+ (本地开发)
- Python 3.11+ (本地开发)
- OpenAI API Key

### 本地开发

#### 需要的容器

```
# 启动容器，需要一个minio、一个postgresql镜像，最好下载的镜像和docker-compose里面的一样
docker-compose up -d
```

#### 后端

```bash
cd backend

# 创建虚拟环境
python -m venv venv
source venv/bin/activate  # Linux/Mac
# 或
venv\Scripts\activate  # Windows

# 安装依赖
pip install -r requirements.txt

# 配置环境变量
cp .env.example .env
# 编辑 .env 文件, 加入自己的qwen api key

# 运行应用
python app.py
```

后端服务将在 http://localhost:5000 启动。

#### 前端

```bash
cd frontend

# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

前端应用将在 http://localhost:3000 启动。

## 📁 项目结构

```
bim_checker/
├── backend/                 # 后端服务
│   ├── models/             # 数据模型
│   ├── routes/             # API 路由
│   ├── services/           # 业务逻辑
│   │   ├── ai_service.py      # AI 规范提取
│   │   ├── ifc_parser.py      # IFC 文件解析
│   │   ├── check_engine.py    # 校核引擎
│   │   └── storage_service.py # 文件存储
│   ├── tests/              # 测试文件
│   ├── app.py              # 应用入口
│   └── config.py           # 配置文件
├── frontend/               # 前端应用
│   ├── src/
│   │   ├── pages/          # 页面组件
│   │   ├── components/     # 可复用组件
│   │   ├── stores/         # 状态管理
│   │   ├── services/       # API 服务
│   │   ├── types/          # TypeScript 类型
│   │   └── App.tsx         # 应用入口
│   └── package.json
├── docker-compose.yml      # Docker 编排
├── TECHNICAL_SPEC.md       # 技术规格说明书
└── README.md
```

## 🔌 API 接口

### 智能规则库

- `POST /api/rules/extract` - AI 规范提取
- `POST /api/rules` - 创建规则
- `GET /api/rules` - 获取规则列表
- `PATCH /api/rules/{id}/status` - 更新规则状态
- `DELETE /api/rules/{id}` - 删除规则

### 模型管理

- `POST /api/models/upload` - 上传 IFC 模型
- `GET /api/models` - 获取模型列表
- `GET /api/models/{id}` - 获取单个模型
- `GET /api/models/{id}/parsed-data` - 获取解析数据
- `DELETE /api/models/{id}` - 删除模型

### 自动校核

- `POST /api/checks/run` - 执行校核
- `GET /api/checks/{id}` - 获取校核结果
- `GET /api/checks/model/{model_id}` - 获取模型校核历史

### 用户认证

- `POST /api/auth/register` - 用户注册
- `POST /api/auth/login` - 用户登录

## 📊 数据库设计

主要数据表：

- `rules` - 校核规则
- `models` - IFC 模型文件
- `check_results` - 校核结果
- `users` - 用户信息

详见 [TECHNICAL_SPEC.md](TECHNICAL_SPEC.md)

## 🧪 测试

### 后端测试

```bash
cd backend
pytest --cov=.
```

### 前端测试

```bash
cd frontend
npm test
```

## 🚀 部署

### 生产环境部署

1. 修改 `docker-compose.yml` 中的环境变量为生产配置
2. 设置强密码和安全的 JWT Secret
3. 配置 HTTPS（使用 Nginx 反向代理）
4. 启动服务：`docker-compose up -d`

### 扩展建议

- 使用 Celery + Redis 处理异步任务（大规模模型解析）
- 配置 CDN 加速静态资源
- 启用数据库连接池
- 添加监控和日志收集（ELK Stack）

## 📝 开发指南

### 添加新规则类型

1. 在 `backend/services/ai_service.py` 中更新 AI 提示词
2. 在 `frontend/src/types/rule.ts` 中更新类型定义
3. 在 `backend/services/check_engine.py` 中添加校核逻辑

### 支持新的 IFC 构件类型

1. 在 `backend/services/ifc_parser.py` 中添加构件提取逻辑
2. 更新 `ElementAttributes` 类型定义

### 自定义 3D 渲染

参考 `frontend/src/pages/Viewer3D.tsx`，集成 Three.js 或 That Open Company Engine 进行高级渲染。

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

## 📄 许可证

MIT License

## 📞 联系方式

如有问题或建议，请提交 Issue 或联系开发团队。

---

**注意**: 此为 MVP 版本，部分功能（如完整的 3D 渲染引擎）需要后续迭代完善。
