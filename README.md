# Aetherius AI 员工托管平台 (AI Employee Platform)

Aetherius AI 员工托管平台是一个专为实体行业（**制造业**、**长照康养业**、**民宿饭店业**）设计的下一代多智能体托管与实时审计平台。

平台借鉴了分布式竞标与可信结算机制，实现了从**工单摄入 ➔ 语义特征提取 ➔ 智能体并发竞标 ➔ 队列平衡调度 ➔ 沙盒工具执行（可审计日志）➔ 稳健支付解锁交付**的完整自主执行闭环。

---

## 🚀 核心架构与功能特性

### 1. 多智能体并发竞标机制 (Multi-Agent Bidding & Queue Dispatcher)
*   **并发评估**：当外部任务被摄入系统后，系统内的所有 AI 雇员（采购员、排班员、民宿管家）会对比自身的专业领域与当前工单的语义特征，独立运行评估并给出**置信度竞标分（Confidence Score）**及动作意向。
*   **智能指派**：平台调度器（Queue Balancer）会自动将任务指派给竞标分最高的适配雇员。同时会校验该员工的最大在编队列容量（Max Queue Capacity），防止智能体由于突发请求过载而产生延迟。

### 2. 多维度特征提取 (Semantic Signal Extraction)
*   通过大模型或本地启发式算法，对传入的原始工单提取标准特征：
    *   `urgency_score`：紧急度系数（0.0 ~ 1.0）
    *   `customer_anxiety`：客户焦虑度（长照和民宿行业住客的情绪分）
    *   `device_criticality`：设备/水位致命度（制造业报警的级别）
*   提取出的指标及 LLM 分析理由将作为 AI 雇员后续执行和决定动作偏好的核心依据。

### 3. 可审计的沙盒工具执行 (Auditable Sandbox API Tools)
*   **动作日志留痕**：AI 员工在履行职责（例如：查 ERP、发邮件、改 PMS 房态）时，调用的所有 API 工具都会在数据库表 `EmployeeActionLog` 中自动记录。
*   **透明化参数**：记录每一次外部调用的**入参 JSON** 与**返回值 JSON** 以及成功状态，完全消除 AI 执行的黑盒隐患，方便企业主进行合规审计。

### 4. 可插拔支付结算与交付物解密 (Pluggable Payments Unlock)
*   **风控拦截偏好**：对于设置为稳健型（Conservative）的 AI 雇员，其生成的涉及资金或重要外发的交付物（如：采购单草案）会被系统拦截并加密。
*   **Stripe/链上支付解锁**：集成了可插拔支付注册表服务（`PaymentRegistry`），支持模拟 Stripe 支付或 TRON 链上 USDT 核销。用户支付/人工确认后，系统自动解密交付物并正式外发，同时将任务归档为 `COMPLETED`。

---

## 🛠️ 技术栈

*   **单体仓库管理 (Monorepo)**: Nx
*   **后端 API 服务**: NestJS v11 + Swagger API 文档
*   **关系型数据库 ORM**: PostgreSQL + Prisma Client
*   **前端交互界面**: Next.js 15 (React 19) + Vanilla CSS (高端玻璃态设计 & 软边缘 mask 遮罩)
*   **大模型集成**: OpenAI SDK 兼容格式 (如 DeepSeek, GPT-4o 等)

---

## 📦 项目结构目录

```text
ai-employee/
├── api/                   # NestJS 后端源码
│   └── src/
│       ├── app/
│       │   ├── controllers/   # API 控制器 (配置更新、任务审计、支付解锁)
│       │   ├── prisma/        # 数据库模块连接
│       │   └── services/      # 智能体引擎、支付注册表、LLM 服务
│       └── main.ts            # NestJS 入口
├── prisma/                # 数据库定义与迁移文件
│   ├── schema.prisma      # 关系数据库增强版 Schema
│   └── seed.ts            # 3 大行业 AI 雇员初始数据回填脚本
├── scripts/               # 自动化脚本
│   └── run-pipeline.ts    # 一键跑通全流程闭环的工作流脚本
├── web/                   # Next.js 前端源码
│   └── src/
│       └── app/
│           ├── global.css # 玻璃态与霓虹暗黑主题样式系统
│           ├── layout.tsx
│           └── page.tsx   # React 客户端交互管理面板
├── package.json           # 并发启动及依赖配置文件
└── tsconfig.base.json     # 全局 TS 路径别名配置
```

---

## 🏁 快速开始

### 1. 配置环境变量

在项目根目录下创建 `.env` 文件，根据本地 PostgreSQL 和大模型密钥进行配置：

```env
PORT=3002
DATABASE_URL="postgresql://username:password@localhost:5432/ai_employee?schema=public"

# 大模型接口配置（用于特征分析与交付执行）
DEEPSEEK_API_KEY="sk-xxxx"
DEEPSEEK_BASE_URL="https://api.deepseek.com/v1"
# 也可使用您指定的其它兼容端点：
# DEEPSEEK_BASE_URL="https://blockbeats.sanmude.com/v1"
# DEEPSEEK_API_KEY="sk-blockbeats"

# Stripe 支付密钥 (留空则默认回滚至 Mock 清算验证)
STRIPE_API_KEY=""

# TRON 支付配置 (选填)
TRON_PRIVATE_KEY=""
TRON_USDT_CONTRACT="TR7NHqjiE2Dg17F8UEXgA2vPRAM4z5ParM"
TRON_RECEIVER_ADDRESS="Txxxx..."
```

### 2. 初始化数据库

通过 Prisma 将关系模型同步到 PostgreSQL 数据库，并自动回填 3 大行业雇员种子数据：

```bash
npm run setup
```

输出正常应包含：
*   Prisma 客户端自动生成。
*   PostgreSQL 关系表结构同步完毕。
*   完成回填 `AI 采购与备件协调员`、`AI 护工排班与值班调度员`和`AI 全天候民宿预订管家`。

### 3. 运行本地开发服务器

同时并发启动后端 NestJS (`http://localhost:3002`) 和前端 Next.js (`http://localhost:3000`)：

```bash
npm run dev
```

---

## ⚙️ 核心 API 端点与接口说明

后端配置了完整的 **Swagger OpenAPI 文档**，可在服务启动后访问 `http://localhost:3002/docs` 查阅。

### AI 员工配置
*   `GET /api/employees` - 检索所有在编雇员、关联的雇佣收费计划与当前活跃分配任务。
*   `POST /api/employees/:slug/config` - 动态修改员工的自定义风控参数 JSON (`customAttributes`) 和提示词人设 (`systemPrompt`)。

### 审计日志与交付
*   `GET /api/employees/tasks/all` - 返回系统中所有被摄入的任务。每条记录中都带有计算出的特征分、雇员并发竞标诊断、交付成果内容、以及**沙盒工具 API 调用 Trace 日志**。
*   `POST /api/employees/deliverables/:id/unlock` - 传入支付验证 Hash，校验通过后对加密拦截的交付物进行解密公开发送。

### 内部自动化流触发
*   `POST /api/internal/pipeline` - 手动强制触发一键闭环工作流流程。

---

## ⚡ 命令行工作流跑通测试

除了在前端点击按钮，您也可以在命令行一键运行 Pipeline 脚本测试全流程的决策表现：

```bash
npm run pipeline
```

该脚本会自动完成：
1.  **Ingestion**：写入两个设备报警和住客咨询的新工单。
2.  **Signals**：提取焦虑度与致命水位分。
3.  **Bidding**：匹配最合适员工并建立竞标打分。
4.  **Dispatcher**：分发任务进入员工执行队列。
5.  **Execution**：调用 LLM 在沙盒中执行 API 并输出结果（对于稳健型的采购员自动执行风控加密）。
