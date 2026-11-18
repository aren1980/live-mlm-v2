# MLM 分销系统 · 系统架构设计文档

> 架构师：高见远（Bob）
> 上游输入：产品经理 PRD（合规产品分销系统，二级分销底线，PV/CV 积分制 + 奖金框架，借鉴 CORZ 职级/级差术语）
> 阶段：需求梳理 → 技术方案 + 数据结构设计（代码实现为下一步）
> 技术栈：**NestJS 全 TypeScript 栈**（客户最终拍板，替代原 Python FastAPI 方案）

---

## 一、实现方案与框架选型

### 1.1 核心技术挑战

| # | 挑战 | 说明 | 应对策略 |
|---|------|------|----------|
| 1 | **合规红线** | 传销/资金盘是硬边界，系统须从数据模型与引擎层硬编码约束 | 二级分销阻断、PV 无货币属性、佣金严格绑定销售额、奖金规则可配置但默认关停高风险项 |
| 2 | **佣金计算引擎** | 6 类奖金（4 核心 + 2 可选），涉及比例、级差、层级遍历，须可配置、可追溯、可回滚 | 独立 `CommissionEngine` 纯函数式计算 + 持久化快照，计算与落账分离 |
| 3 | **层级关系维护** | 推荐关系树需快速"找上级 / 判深度 / 超二级阻断" | 邻接表（`referrer_id`）+ 闭包表（`referral_paths` 预存祖先链），SQL 递归 CTE 辅助 |
| 4 | **结算时点** | 订单"完成"后才计入 PV/结算佣金，需可靠触发 | 订单状态机 + 异步结算任务（BullMQ），结算幂等 |
| 5 | **一致性与幂等** | 佣金重复结算、提现并发扣减是资金事故高发点 | 结算任务唯一约束 + 钱包行级锁 + decimal.js 精确金额 |
| 6 | **可扩展性** | P2 需支持课程、多币种、全球分红 | 商品多态（category 区分 product/course）、金额统一 decimal 处理、奖金规则配置化 |

### 1.2 框架选型与理由

| 层 | 选型 | 理由 |
|----|------|------|
| 后端框架 | **NestJS 10（Node.js + TypeScript）** | 模块化/DI/装饰器体系与团队既有 NestJS 项目一致；类型安全、工程化标准、生态成熟，适合复杂业务规则表达 |
| ORM / 迁移 | **TypeORM 0.3（`@nestjs/typeorm`）** | 与 NestJS 生态耦合最紧（Module 级集成、装饰器 Entity、Repository 注入），自带迁移与 DataSource；支持递归 CTE（`getRepository().query`）与事务 |
| 数据库 | **PostgreSQL** | 事务、`WITH RECURSIVE` 查树、JSONB 存灵活配置（奖金规则）、行级锁 |
| 缓存 / 队列 | **Redis + BullMQ（`@nestjs/bullmq`）** | 异步结算任务、幂等锁、热点数据缓存；BullMQ 原生支持重试/延迟/定时，替代 Celery |
| 认证 | **JWT（`@nestjs/jwt` + `@nestjs/passport` + `passport-jwt`）** | 无状态、前后端分离标准方案 |
| 前端框架 | **Vite + React 18 + TypeScript** | 后台管理系统场景，Vite 构建快、React 类型安全，与团队既有 React/Next.js 生态一致 |
| 前端组件库 | **Ant Design 5** | 中文后台管理系统场景更优：表格/表单/权限/状态标签组件齐全，显著降低后台开发成本 |
| 前端状态 / 请求 | **Zustand + TanStack Query** | 轻量状态管理 + 服务端缓存，减少样板代码 |
| 可视化 | **ECharts + echarts-for-react** | 分销网络树图 / 团队业绩图（P1） |
| 测试 | **Jest + ts-jest + `@nestjs/testing`** | NestJS 官方测试方案，单元/集成/e2e 全覆盖 |

> **ORM 选择说明**：选用 **TypeORM** 而非 Prisma。理由：① NestJS 通过 `@nestjs/typeorm` 提供 Module/Provider 级原生集成，Entity 用装饰器声明、Repository 依赖注入，与 Nest 的 DI 体系无缝衔接；② 团队既有 NestJS 项目多沿用 TypeORM，学习与迁移成本更低；③ 对递归 CTE、JSONB、行级锁等 PG 高级特性的原生 SQL 兼容更直接。Prisma 的 schema DSL 与类型生成虽好，但与本项目"装饰器 Entity + Nest 模块"的组织方式契合度略低。

### 1.3 架构模式

- 后端：**NestJS 模块化分层**（`Controller`（API 路由）→ `Service`（业务服务）→ `Entity`/`Repository`（数据访问）），每个业务域一个 Module，核心规则集中在各 Module 的 `*.service.ts`，便于单元测试。
- 前端：**组件化 + 页面路由**（React Router），`pages` 承载页面、`components` 承载复用组件、`api` 封装请求、`types` 复用后端类型。
- 关键设计原则：**佣金计算引擎为纯函数**（输入订单 + 层级 + 配置，输出佣金明细），与数据库写入解耦，天然可测试、可审计。

---

## 二、系统架构图

```mermaid
flowchart TB
    subgraph Client["前端（浏览器）"]
        Web["React + Ant Design 管理后台/用户端"]
        ECharts["ECharts 分销网络可视化"]
    end

    subgraph Gateway["接入层（NestJS）"]
        API["NestJS Controllers /api/*"]
        Auth["JWT 认证（@nestjs/passport Guard）"]
        RateLimit["限流 / 风控校验（@nestjs/throttler）"]
    end

    subgraph Modules["业务模块层（NestJS Modules）"]
        AuthModule["AuthModule 用户/认证"]
        ProductModule["ProductModule 商品管理"]
        OrderModule["OrderModule 订单"]
        ReferralModule["ReferralModule 层级关系"]
        LevelModule["LevelModule 职级管理"]
        CommissionModule["CommissionModule 佣金计算引擎"]
        SettlementModule["SettlementModule 结算"]
        WithdrawalModule["WithdrawalModule 提现"]
        RiskModule["RiskModule 风控(P1)"]
    end

    subgraph Data["数据层"]
        PG[("PostgreSQL 主库")]
        Redis[("Redis 缓存/队列")]
        BullMQ["BullMQ 异步结算任务"]
    end

    Web --> API
    ECharts --> API
    API --> Auth
    API --> RateLimit
    API --> AuthModule
    API --> ProductModule
    API --> OrderModule
    API --> ReferralModule
    API --> LevelModule
    API --> WithdrawalModule
    OrderModule --> SettlementModule
    SettlementModule --> CommissionModule
    SettlementModule --> ReferralModule
    SettlementModule --> LevelModule
    SettlementModule --> BullMQ
    CommissionModule --> ReferralModule
    LevelModule --> ReferralModule
    WithdrawalModule --> RiskModule
    AuthModule --> PG
    ProductModule --> PG
    OrderModule --> PG
    ReferralModule --> PG
    LevelModule --> PG
    SettlementModule --> PG
    WithdrawalModule --> PG
    RiskModule --> PG
    BullMQ --> Redis
    BullMQ --> PG
```

---

## 三、数据模型设计（字段级）

> 金额一律用 `Decimal(12,2)`；PV 一律 `Integer`；比例用 `Decimal(5,4)`（如 0.1000 表示 10%）。详见"共享知识"。

### 3.1 users（用户/会员表）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | bigint | PK, 自增 | 用户ID |
| username | varchar(64) | unique, not null | 登录名 |
| phone | varchar(20) | unique, null | 手机号 |
| email | varchar(128) | unique, null | 邮箱 |
| password_hash | varchar(255) | not null | bcrypt 哈希 |
| role | varchar(16) | not null | member / distributor / admin |
| referral_code | varchar(16) | unique, not null | 个人邀请码 |
| referrer_id | bigint | FK→users.id, null | 直接推荐人（邻接表） |
| level | varchar(8) | not null, default 'V1' | 职级 V1~V5 |
| pv_total | integer | not null, default 0 | 累计有效 PV（仅考核，不可提现） |
| status | varchar(16) | not null | active / frozen / blacklisted |
| created_at / updated_at | timestamptz | | UTC |

### 3.2 referral_paths（层级闭包表，用于快速判深度/阻断）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | bigint | PK | |
| ancestor_id | bigint | FK→users.id | 祖先（推荐链上游） |
| descendant_id | bigint | FK→users.id | 后代（推荐链下游） |
| depth | smallint | not null | 层级深度，1=直接推荐 |
| unique(ancestor_id, descendant_id) | | | 防重复 |

> 说明：`depth <= 2` 的祖先才参与佣金结算；注册时若新用户的直接推荐人已是某链的**第 2 层**，则新用户成为第 3 层，系统自动阻断其产生佣金（但仍保留关系链，用于未来合规展示）。

### 3.3 products（商品表，产品/课程统一）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | bigint | PK | |
| name | varchar(128) | not null | 商品名 |
| category | varchar(16) | not null | product / course |
| price | decimal(12,2) | not null | 零售价（人民币，实际支付） |
| cost_price | decimal(12,2) | not null | 批发/成本价（零售利润基数） |
| pv | integer | not null, >=0 | 业绩积分（整数，仅考核） |
| status | varchar(16) | not null | on_sale / off_sale |
| created_at / updated_at | timestamptz | | |

### 3.4 commission_configs（职级佣金比例配置）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | bigint | PK | |
| level | varchar(8) | not null, unique | V1~V5 |
| name | varchar(32) | not null | 职级名称 |
| direct_rate | decimal(5,4) | not null | 一级佣金比例 |
| indirect_rate | decimal(5,4) | not null | 二级佣金比例 |
| pv_requirement | integer | not null, default 0 | 晋升所需累计 PV |
| enabled | boolean | default true | 启用 |

> 示例默认值（可后台调整）：V1(0%,0%) → V2(10%,5%) → V3(15%,8%) → V4(20%,10%) → V5(25%,12%)；晋升 PV 门槛 V3≥1000、V4≥5000、V5≥20000。

### 3.5 bonus_configs（奖金开关，可选奖金默认关闭）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | bigint | PK | |
| code | varchar(32) | unique | pairing / management |
| enabled | boolean | default false | 对碰/管理奖金默认关闭 |
| params | jsonb | | 规则参数（如对碰比例、封顶） |

### 3.6 orders（订单表）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | bigint | PK | |
| order_no | varchar(32) | unique, not null | 业务单号 |
| user_id | bigint | FK→users.id | 下单人（买家=经销商本人） |
| product_id | bigint | FK→products.id | 商品 |
| quantity | integer | not null | 数量 |
| unit_price | decimal(12,2) | not null | 下单时单价快照 |
| total_amount | decimal(12,2) | not null | 实际销售额 = unit_price × quantity |
| total_pv | integer | not null | PV = product.pv × quantity |
| status | varchar(16) | not null | pending / paid / shipped / completed / cancelled / refunded |
| paid_at / completed_at | timestamptz | null | |

> 一期按"单品单订单"设计，多商品可扩展 `order_items` 明细表（预留）。

### 3.7 commissions（佣金记录表）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | bigint | PK | |
| order_id | bigint | FK→orders.id | 来源订单 |
| beneficiary_id | bigint | FK→users.id | 佣金受益人 |
| payer_id | bigint | FK→users.id | 产生业绩的下单人 |
| type | varchar(16) | not null | retail / direct / indirect / differential / pairing / management |
| amount | decimal(12,2) | not null | 佣金金额（实际销售额 × 比例） |
| rate | decimal(5,4) | not null | 使用的比例 |
| pv | integer | not null | 关联 PV |
| level | smallint | not null | 结算层级（1/2） |
| status | varchar(16) | not null | pending / settled / frozen / withdrawn |
| settled_at | timestamptz | null | |
| unique(order_id, beneficiary_id, type) | | | 幂等关键约束 |

### 3.8 wallets（佣金钱包/余额）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| user_id | bigint | PK, FK→users.id | 一人一钱包 |
| balance | decimal(12,2) | not null, default 0 | 可提现余额 |
| frozen_balance | decimal(12,2) | not null, default 0 | 提现冻结/风控冻结 |
| total_earned | decimal(12,2) | default 0 | 累计已赚佣金 |
| total_withdrawn | decimal(12,2) | default 0 | 累计已提现 |

### 3.9 withdrawals（提现记录）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | bigint | PK | |
| user_id | bigint | FK→users.id | |
| amount | decimal(12,2) | not null | 提现金额 |
| balance_before / after | decimal(12,2) | | 扣减前后余额快照 |
| method | varchar(16) | not null | bank / wechat / alipay |
| account_info | varchar(255) | | 收款账号（脱敏） |
| status | varchar(16) | not null | pending / approved / rejected / paid |
| reviewed_by | bigint | null | 审核人 |
| created_at / reviewed_at | timestamptz | | |

### 3.10 promotion_records（职级晋升记录）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | bigint | PK | |
| user_id | bigint | FK→users.id | |
| from_level / to_level | varchar(8) | not null | 晋升前后职级 |
| reason | varchar(64) | | 触发原因 |
| pv_at_promotion | integer | | 晋升时累计 PV |
| created_at | timestamptz | | |

### 3.11 settlement_tasks（结算任务，幂等凭证）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | bigint | PK | |
| order_id | bigint | unique, FK→orders.id | 每单只结算一次 |
| status | varchar(16) | | pending / running / done / failed |
| payload | jsonb | | 结算快照 |
| created_at / finished_at | timestamptz | | |

### 3.12 risk_blacklist（风控黑名单，P1）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | bigint | PK | |
| user_id | bigint | FK→users.id | |
| reason | varchar(255) | | 拉黑原因 |
| created_by / created_at | | | |

---

## 四、核心模块划分

| 模块 | 职责 | 关键文件（后端 `src/modules/`） |
|------|------|------------------------|
| 用户与认证（AuthModule） | 注册登录、JWT、邀请码生成、角色 | `auth/auth.module.ts`, `auth/auth.service.ts`, `auth/auth.controller.ts`, `auth/strategies/jwt.strategy.ts`, `auth/dto/*.dto.ts` |
| 商品管理（ProductModule） | 产品/课程统一 PV+价格配置 | `product/product.module.ts`, `product/product.service.ts`, `product/product.controller.ts` |
| 订单管理（OrderModule） | 下单、支付、确认完成、状态机 | `order/order.module.ts`, `order/order.service.ts`, `order/order.controller.ts` |
| 层级关系（ReferralModule） | 推荐关系、闭包表维护、超二级阻断 | `referral/referral.module.ts`, `referral/referral.service.ts` |
| 职级管理（LevelModule） | 累计 PV、晋升判定、比例查询 | `level/level.module.ts`, `level/level.service.ts` |
| 佣金计算引擎（CommissionModule） | 6 类奖金纯函数计算、级差 | `commission/commission.module.ts`, `commission/commission.engine.ts`, `commission/dto/commission.dto.ts` |
| 结算调度（SettlementModule） | 异步结算、幂等、落账 | `settlement/settlement.module.ts`, `settlement/settlement.service.ts`, `settlement/settlement.processor.ts` |
| 提现（WithdrawalModule） | 钱包、提现申请/审核/打款 | `withdrawal/withdrawal.module.ts`, `withdrawal/withdrawal.service.ts`, `withdrawal/withdrawal.controller.ts` |
| 风控（RiskModule，P1） | 黑名单、异常拦截 | `risk/risk.module.ts`, `risk/risk.service.ts` |

> 公共数据访问：`src/entities/*.entity.ts`（12 张表）、`src/migrations/`（TypeORM 迁移）、`src/common/`（统一响应拦截器、异常过滤器、守卫、枚举常量）。

---

## 五、程序调用流程（订单 → 佣金结算 → 提现）

见独立文件 `docs/sequence-diagram.mermaid`，主流程如下：

```mermaid
sequenceDiagram
    participant U as 用户/前端
    participant O as OrderService
    participant Pay as 支付渠道
    participant R as ReferralService
    participant E as CommissionEngine
    participant L as LevelService
    participant S as SettlementService
    participant W as WithdrawalService
    participant DB as PostgreSQL

    U->>O: 提交订单(商品,数量)
    O->>DB: 校验商品/价格/PV，创建订单(status=pending)
    U->>Pay: 支付(order_no)
    Pay-->>DB: 回调更新订单(status=paid, paid_at)
    U->>O: 确认收货/课程开通
    O->>DB: 订单 status=completed
    O->>S: settleOrder(orderId)
    S->>S: 幂等校验 settlement_tasks 无记录
    S->>R: getAncestors(buyerId, maxDepth=2)
    R-->>S: 一级/二级上级列表
    S->>E: calculate(order, ancestors, configs)
    E->>E: 零售利润 + 推荐 + 分销 + 级差 (+可选奖金)
    E-->>S: 佣金明细列表
    S->>DB: 事务写入 commissions + wallets
    S->>L: evaluate(受益用户) 累计PV晋升判定
    L-->>DB: 更新 level + promotion_records
    S-->>O: 结算完成
    U->>W: 申请提现(amount)
    W->>DB: 行级锁冻结余额，创建 withdrawals
    W-->>U: 审核通过→打款→已提现
```

---

## 六、任务列表（按实现顺序）

> 硬约束：≤5 个任务；首任务为项目基础设施；每个任务 ≥3 个文件；按功能模块分组。

| 任务 | 名称 | 涉及文件（关键） | 依赖 | 优先级 |
|------|------|------------------|------|--------|
| **T01** | 项目基础设施 | `backend/package.json`、`backend/tsconfig.json`、`backend/nest-cli.json`、`backend/.env.example`、`backend/src/main.ts`、`backend/src/app.module.ts`、`backend/src/config/*.ts`、`backend/src/data-source.ts`、`backend/src/common/*`（响应拦截器/异常过滤器/守卫）、`frontend/package.json`、`frontend/vite.config.ts`、`frontend/tsconfig.json`、`frontend/index.html`、`frontend/src/main.tsx`、`frontend/src/App.tsx` | — | P0 |
| **T02** | 数据层（Entity + 迁移 + 种子 + 前端类型） | `backend/src/entities/{user,referral-path,product,commission-config,bonus-config,order,commission,wallet,withdrawal,promotion-record,settlement-task,risk-blacklist}.entity.ts`、`backend/src/migrations/*`、`backend/src/seeds/`（职级/佣金/奖金配置种子）、`frontend/src/types/`、`frontend/src/api/client.ts` | T01 | P0 |
| **T03** | 核心业务模块（用户 + 商品 + 订单 + 层级关系） | `backend/src/modules/auth/*`（module/service/controller/strategy/dto）、`backend/src/modules/product/*`、`backend/src/modules/order/*`、`backend/src/modules/referral/*` | T02 | P0 |
| **T04** | 佣金引擎 + 职级 + 结算调度 + 提现 | `backend/src/modules/commission/*`（engine/dto）、`backend/src/modules/level/*`、`backend/src/modules/settlement/*`（service/processor）、`backend/src/modules/withdrawal/*` | T03 | P0 |
| **T05** | 前端页面 + 集成（含 P1 风控/可视化预留） | `frontend/src/pages/*`（登录/仪表盘/商品/订单/佣金/提现/团队网络）、`frontend/src/components/*`、`frontend/src/store/*`、`frontend/src/api/*`、`backend/src/modules/risk/*` | T02, T04 | P0 |

---

## 七、依赖包列表

**后端 `backend/package.json`（NestJS 全家桶）**

```json
{
  "dependencies": {
    "@nestjs/common": "^10.3.0",
    "@nestjs/core": "^10.3.0",
    "@nestjs/platform-express": "^10.3.0",
    "@nestjs/config": "^3.2.0",
    "@nestjs/typeorm": "^10.0.1",
    "typeorm": "^0.3.20",
    "pg": "^8.11.3",
    "@nestjs/jwt": "^10.2.0",
    "@nestjs/passport": "^10.0.3",
    "passport": "^0.7.0",
    "passport-jwt": "^4.0.1",
    "@nestjs/bullmq": "^10.1.1",
    "bullmq": "^5.7.8",
    "ioredis": "^5.3.2",
    "@nestjs/throttler": "^5.1.1",
    "bcrypt": "^5.1.1",
    "class-validator": "^0.14.1",
    "class-transformer": "^0.5.1",
    "decimal.js": "^10.4.3",
    "reflect-metadata": "^0.2.1",
    "rxjs": "^7.8.1"
  },
  "devDependencies": {
    "@nestjs/cli": "^10.3.0",
    "@nestjs/schematics": "^10.1.1",
    "@nestjs/testing": "^10.3.0",
    "@types/express": "^4.17.21",
    "@types/node": "^20.11.17",
    "@types/bcrypt": "^5.0.2",
    "@types/passport-jwt": "^4.0.1",
    "@types/jest": "^29.5.12",
    "typescript": "^5.4.2",
    "jest": "^29.7.0",
    "ts-jest": "^29.1.2",
    "ts-node": "^10.9.2",
    "eslint": "^8.57.0",
    "prettier": "^3.2.5"
  }
}
```

**前端 `frontend/package.json`**

```
react@^18.2.0
react-dom@^18.2.0
react-router-dom@^6.22.0
antd@^5.15.0
@ant-design/icons@^5.3.0
axios@^1.6.0
zustand@^4.5.0
@tanstack/react-query@^5.28.0
echarts@^5.5.0
echarts-for-react@^3.0.2
dayjs@^1.11.0
typescript@^5.4.0
vite@^5.2.0
@vitejs/plugin-react@^4.2.0
```

---

## 八、共享知识（跨文件约定）

- **统一 API 响应**：`{ "code": 0, "data": ..., "message": "ok" }`，`code=0` 成功，非 0 为业务错误码；用 NestJS `ResponseInterceptor` 全局包装，`HttpExceptionFilter` 统一捕获异常。
- **认证**：JWT Bearer Token；`Authorization: Bearer <token>`；`@nestjs/passport` 的 `JwtStrategy` + `JwtAuthGuard` 统一校验，`/api/auth/login`、`/api/auth/register` 走白名单（`@Public()` 装饰器）。
- **金额**：一律用 `decimal.js`（`Decimal` 类）运算，禁止原生 `number`/`float`；数据库 `numeric(12,2)`；实体字段用 TypeORM `decimal` 类型 + `string` 映射（配合 `ValueTransformer`）；对外以"分"整数或字符串传输，展示时 `toFixed(2)`。
- **PV**：一律整数（TS `number`），无货币属性，仅用于职级晋升与团队业绩考核；不可提现/转让/交易。
- **比例**：`Decimal(5,4)`，`0.1000` = 10%，用 `decimal.js` 计算 `amount = totalAmount.mul(rate)`，四舍五入到分。
- **时间**：全部 UTC 存储（`timestamptz`），ISO 8601 格式返回；前端用 dayjs 转本地时区。
- **佣金幂等**：`commissions.unique(order_id, beneficiary_id, type)` + `settlement_tasks.order_id` 唯一，结算前先查重，重复触发直接返回已结算结果；BullMQ 任务幂等由 `settlement_tasks` 唯一约束兜底。
- **超二级阻断**：仅 `referral_paths.depth IN (1,2)` 的祖先参与结算；`ReferralService.checkTwoLevel()` 为注册/结算唯一入口。
- **佣金计算引擎为纯函数**：`CommissionEngine.calculate(order, ancestors, configs): CommissionDTO[]`，不直接写库，由 `SettlementService` 负责落账，便于测试与审计。
- **职级晋升**：订单 completed 结算后异步触发 `LevelService.evaluate()`，达门槛自动晋升并写 `promotion_records`。
- **状态机枚举**：订单 `pending → paid → shipped → completed`（可 `cancelled/refunded`）；提现 `pending → approved → paid`（可 `rejected`）；用 TS `enum`（如 `OrderStatus`、`WithdrawalStatus`、`CommissionStatus`）集中定义于 `src/common/enums/`，禁止散落字符串字面量。
- **模块约定**：每个业务域一个 NestJS Module，统一 `*.module.ts`（声明 providers/controllers/exports）+ `*.service.ts`（业务逻辑）+ `*.controller.ts`（路由）+ `dto/*.dto.ts`（class-validator 校验）；全局 `ValidationPipe` + `transform` 开启。
- **队列约定**：BullMQ 队列名 `settlement`；处理器 `SettlementProcessor` 消费任务，失败自动重试，`failed` 态可由后台人工重跑。

---

## 九、待明确事项（Anything UNCLEAR）

1. **支付渠道**：一期接真实微信/支付宝，还是先用"模拟支付/线下打款"占位？影响订单状态机与回调实现。
2. **晋升方式**：V1→V2 升级"经销商"是付费购买、邀请达标，还是人工审核？影响 V2 门槛设计。
3. **多商品订单**：一期是否严格"一单一商品"，还是需支持购物车多商品（影响 `order_items` 是否本期落地）。
4. **对碰/管理奖金规则细节**：P1 若开启，需明确对碰的左/右区定义、封顶值、管理奖金的计提基数（建议后续单独评审）。
5. **多币种（P2）**：汇率精度、结算币种、跨境提现合规，仅预留 `Decimal` + 币种字段，不本期实现。

## 十、已确认的技术决策（客户澄清后更新）

> 以下为 2026-11-17 客户澄清后的最终口径，覆盖原第九节部分待明确事项。

1. **库存**：不做库存模块，按"代发 + 差价结算"实现。零售利润 = 零售价 − 批发价（成本价），无实物库存流转。
2. **佣金结构可配置**：`commission_configs` 与 `bonus_configs` 已支持全部奖金类型（retail/direct/indirect/differential/pairing/management）的后台开关与参数调整，默认模板按"对标系统"预填。
3. **退款追佣 → 冷静期冻结**：`commissions.status` 增加 `frozen` 态流转；`wallets.frozen_balance` 承载冷静期冻结金额。订单完成后佣金先入 `frozen`，过冷静期（`bonus_configs` 或新配置项 `cooldown_days`，默认 7-15 天）后定时任务解冻转入 `settled`/可提现。退款时直接扣减 `frozen` 部分，避免向已提现账户追讨坏账。
4. **职级晋升口径**：默认「个人业绩（直推团队 PV）+ 直推人数」双条件；"团队累计业绩"作为可选配置（`level_configs` 预留 `use_team_volume` 开关），默认关闭。
5. **提现参数可配置**：最低提现额、手续费率、自动/人工审核，均入后台配置项，不由系统写死。
