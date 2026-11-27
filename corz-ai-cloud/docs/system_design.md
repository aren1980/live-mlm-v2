# corz-ai-cloud 系统架构设计文档

> AI 算力池 + 混合制 MLM 平台 · 技术架构与核心引擎设计
> 版本：v1.0 · 架构师：高见远 · 参数基准：精算说明书 v3.0.0 生产定稿版

---

> ## ⚠️ 这份文档描述的是 **V1 设计**，不是当前实现
>
> 定稿于 2026-11-18。此后 Phase 0 → Phase 2-G 的改造**删掉了本文相当一部分核心机制**。
> 保留它是因为：架构分层、迁移体系、金额精度、鉴权、时区这些部分的判断今天依然成立，
> 而删掉的历史能解释「现在的代码为什么长这样」。
>
> **在把本文任何一句话当事实之前，先查下面这张表。**
>
> | 想了解什么 | 去看哪里（真源） |
> |---|---|
> | 当前表结构与字段 | `backend/src/entities/` + `backend/src/migrations/` |
> | 当前端到端时序 | `docs/sequence-diagram.mermaid`（已按当前实现重画） |
> | 当前实体关系 | `backend/src/entities/` |
> | 为什么某条设计被推翻 | `backend/docs/技术债.md`、`docs/复盘改造方案.md` |
> | 佣金到底有哪几类 | `backend/src/common/enums/index.ts` 的 `CommissionType` |
> | 钱包到底有几个桶 | `backend/src/wallets/bucket-ledger.service.ts` 的 `BucketSnapshot` |
>
> ### 本文已失效的部分（清单）
>
> 判定方式：逐条对照 `backend/src/` 的实际符号，不是凭标题猜。**标 ✗ 的不要照着做。**
>
> | 文中位置 | 文档说 | 当前真相 |
> |---|---|---|
> | §3.2 单套餐升级引擎（Top-Up Upgrade，delta 佣金） | 建**新** position（档位快照写当前 `packages` 行），旧 position 置 `REDEEMED`；佣金按 `delta` 触发 | ✗ **整层删除**。`POST /investments/upgrade` 与 `/redeem` 两个端点、`UpgradeInvestmentDto` / `RedeemInvestmentDto`、`positions.delta_amount` / `upgrade_from_id` 全部消失 |
> | §3.5 300% 封顶 + 熔断机制 | 累计收益达本金 300% 时 `status=CAPPED` 强制出局；`risk.service.ts` 在拨出率超阈值时熔断、冻结发放 | ✗ **机制删除，但服务类还在**。`CAPPED` 已从 `PositionStatus` 移除；`cap_limit` / `accumulated_static` / `accumulated_dynamic` / `capped_at` 四列已删；`risk_state` 表不存在。`RiskService` **仍然存在**，但只剩人工冻结 `writeFreeze()`（落 `risk_freeze_records`，类型 `MANUAL`）—— 熔断方法 `checkPayoutRatio()` / `isCircuitOpen()` / `clearCircuit()` 已删除。替代方案是**周结算系数**（`commission-calculator.ts` 的 `computeWeeklyCoefficient` / `applyCoefficient`）：按上周拨出率对整周佣金等比缩小，不停发、不冻结、不需人工恢复。`admin.service.ts` 看板仍显示 `payoutRatio` 指标，那只是除法，无任何副作用 |
> | §4 充值余额制流程 | 充值进 `deposit_balance`，购买时从该列扣，收益进 `income_balance` | ✗ **整节失效**。四列（`deposit_balance` / `income_balance` / `frozen_balance` / `withdraw_frozen`）已由 `1795003879086-DropDeadColumns` 删除。现在是三桶模型 `balance_n`（不计奖）/ `balance_c`（可计奖）/ `observe_pool`（提现观察池），一切变动走 `BucketLedgerService`，扣款恒「先 N 后 C」 |
> | §2.2 `positions` 表 | `is_master` 标记主仓；一人只能一笔 | ✗ `is_master` 与唯一索引 `uq_positions_one_master` 已在 `1795003879078-ContractRewrite` 删除。现在**一人可多笔**，无主仓概念 |
> | §2.2 `users.placement_preference` | 注册时选左/右放置偏好 | ✗ 列已由 `1795003879080-UserPathColumnsAndDeadFields` 删除。现在注册即自动滑落（按「较小侧、相等取左」逐层），落位点在 `auth.service.ts` 的注册事务内 |
> | §2.2 `packages` 表 | `min_amount` / `max_amount` 决定档位区间；四个费率列 `direct_rate` / `indirect_rate` / `match_rate` / `weekly_cap_rate` 存在 | ✗ 费率四列已删（先由 `1795003879084` 放开 NOT NULL，再由 `1795003879086` 删列）。档位区间的唯一源是 `common/constants/tier-bounds.ts` 的 `TIER_BOUNDS`，数据库列只是镜像 |
> | §2.2 `position_snapshots` 表 | 记录升级/赎回时的状态快照 | ✗ 表已由 `1795003879078` 删除（升级机制消失后没有快照对象） |
> | §2.2 `observation_records` / 观察期 | T5 观察期机制 | ✗ 已由 `1795003879078` 删除。**注意区分**：`wallets.observe_pool`（提现观察池）仍然存在，两者不是一回事 |
> | §3.4 佣金引擎 | 9 类佣金（含级差 `RANK_DIFF`、全球池 `GLOBAL_POOL`、代数 `GENERATION`、快速激活 `QUICK_ACTIVATE`、排位赛、车房大奖） | ✗ **只实现 3 类**：`DIRECT` / `INDIRECT` / `BINARY_MATCH`。真源是 `CommissionType` 枚举。其余六类是一期产品设计，代码里没有 |
> | §3.4 对碰的时机 | 每日结算时算对碰 | ✗ 对碰是**周机制**：`biz_date` = 周一，一人一周一条（唯一键 `uq_binary_match_records_user_biz_date`），小区不跨周。由 `WeeklySettlementService.accrueCommissions` 在周结里算 |
> | §1.3 NestJS Module 划分 | 列出 `src/rank`（排位赛）、`src/global-pool`（全球池）、`src/marketing`（车房大奖）三个模块 | ✗ 三个目录已整体删除 |
> | §1.1 技术选型表 | BullMQ 承担「每日结算 / 对碰 / 排位赛定时任务」 | 部分失效：调度确实是 BullMQ repeat job，但**只有两个**——日结 `'10 0 * * *'`（00:10，结前一天，T+1）与周结 `'0 0 * * 1'`（周一 00:00，三段：日息回放 / 结算上周 / 存新周快照）。没有排位赛 |
> | §5 任务分解 / §6 待确认事项 | 待办任务表、待拍板参数 | 已全部完成或作废，不要再照它排期 |
>
> ### 本文仍然有效的部分
>
> 这些不是「大概还对」，是逐条核过、可以直接信的：§1.1 的技术选型（框架/ORM/主库/精度/前端栈）、§1.2 分层架构（Controller → Service → Repository，禁跨层）、迁移体系与命名规范（时间戳前缀 + 幂等 DDL）、统一响应封装与全局异常过滤、金额 string + decimal.js + 6 位精度、JWT 双令牌、OSS 与前端构建规范、**所有时间以数据库 `Asia/Shanghai` 为准**。
>
> 一句话：**这份文档的「怎么搭一个这样的系统」还有用，「这个系统现在怎么算钱」已经全部作废。**

---

## 目录

1. [系统架构](#1-系统架构)
2. [数据模型设计](#2-数据模型设计)
3. [核心引擎设计](#3-核心引擎设计)
4. [充值余额制流程](#4-充值余额制流程)
5. [任务分解](#5-任务分解)
6. [待确认事项](#6-待确认事项)

---

## 1. 系统架构

### 1.1 技术选型与难点分析

| 维度 | 选型 | 理由 |
|------|------|------|
| 后端框架 | NestJS 10 + TypeScript | 模块化依赖注入，契合"多引擎、多模块"的 MLM 领域拆分；装饰器 + DTO 校验成熟 |
| ORM | TypeORM | 与 Nest 深度集成，迁移管理（Migration）适合金融级字段演进 |
| 主库 | PostgreSQL 15+ | 事务（ACID）+ 行级锁，满足钱包/结算强一致；jsonb 存收益矩阵、条件快照 |
| 缓存/队列 | Redis 7 + BullMQ | 幂等、延迟任务、每日结算/对碰/排位赛定时任务；分布式锁防重结算 |
| 金额计算 | decimal.js | 避免浮点误差，USDT 精度 6 位（TRC20） |
| 前端 | Vite + React 18 + TS | 快启动；TS 与后端共享类型 |
| UI | AntD 5 | 后台/用户端组件完备 |
| 状态/请求 | Zustand + TanStack Query | 轻量全局态 + 服务端状态缓存/轮询（收益、余额实时刷新） |
| 图表 | ECharts | 团队树、收益曲线、排位赛看板 |
| 支付 | Udun 托管钱包 API | TRC20 USDT 地址生成 + 回调确认 |
| 鉴权 | JWT (access + refresh) | 无状态横向扩展 |

**核心难点与应对：**

1. **金额精度与审计**：全部金额用 `numeric(30,6)`，应用层 decimal.js；所有余额变动必须落 `wallet_transactions` 账本，可追溯。
2. **二元树高并发落位**：落位为写热点 → 采用"偏好读取 + 最外侧线滑落"，用 PostgreSQL 行锁（`SELECT ... FOR UPDATE`）串行化同一父节点下的落位，避免双写同一空位。
3. **佣金/结算幂等**：所有结算任务带 `biz_date + 业务键` 唯一约束，BullMQ 任务幂等重试，防止重复发钱。
4. **升级制 delta 佣金**：升级以 `delta_amount`（补差）为唯一基数触发一次动态佣金，杜绝重复按全额发放。
5. **风控拨比熔断**：全局拨比实时聚合，超红线进入熔断态，收益降档/暂停，需人工确认恢复。

### 1.2 分层架构

```mermaid
flowchart TB
    subgraph Client["表现层 Frontend"]
        WEB["React Web 用户端"]
        ADMIN["React 管理后台"]
    end

    subgraph Gateway["接入层"]
        API["NestJS REST API + JWT"]
        WS["WebSocket 收益/余额推送(可选)"]
    end

    subgraph App["应用层 NestJS Modules"]
        AUTH["AuthModule"]
        USER["UserModule"]
        PKG["PackageModule"]
        DEP["DepositModule"]
        WALLET["WalletModule"]
        INVEST["InvestmentModule"]
        TREE["BinaryTreeModule"]
        ROICOM["Settlement/Commission/Rank/GlobalPool/Marketing"]
        RISK["RiskModule"]
        WD["WithdrawalModule"]
        ADMINM["AdminModule"]
    end

    subgraph Domain["领域引擎层"]
        PLACEMENT["落位引擎"]
        UPGRADE["单套餐升级引擎"]
        ROI["ROI 结算引擎"]
        COMMISSION["佣金引擎"]
        CAP["封顶/熔断风控"]
    end

    subgraph Infra["基础设施层"]
        PG[("PostgreSQL")]
        REDIS[("Redis")]
        QUEUE["BullMQ Worker"]
        UDUN["Udun 托管钱包"]
        CRON["调度器 Cron/Scheduler"]
    end

    WEB --> API
    ADMIN --> API
    API --> App
    App --> Domain
    Domain --> PG
    App --> PG
    App --> REDIS
    QUEUE --> Domain
    CRON --> QUEUE
    DEP --> UDUN
    WD --> UDUN
```

### 1.3 NestJS Module 划分

| Module | 职责 | 关键服务 |
|--------|------|----------|
| AuthModule | 注册/登录/JWT/刷新 | AuthService, JwtStrategy |
| UserModule | 用户资料、placement 偏好、KYC、推荐关系 | UserService, KYCService |
| WalletModule | USDT 钱包余额、账本流水、token_wallets(预留) | WalletService, LedgerService |
| DepositModule | 充值地址、Udun 回调验签、到账确认 | DepositService, UdunService |
| PackageModule | T1-T5 套餐、5×5 收益矩阵 | PackageService, RoiMatrixService |
| InvestmentModule | positions 持仓、investments 流水、升级/复投 | InvestmentService, UpgradeService |
| BinaryTreeModule | 二元树结构、落位/滑落 | BinaryTreeService, PlacementService |
| SettlementModule | 每日 ROI 静态结算 | RoiSettlementService |
| CommissionModule | 直推/间推/对碰/级差/代数/烧伤 | CommissionService, BinaryMatchService |
| RankModule | 职级晋升、级差计算 | RankService |
| GlobalPoolModule | 星级分红 | GlobalPoolService |
| MarketingModule | 快速激活/排位赛/车房大奖 | MarketingService |
| RiskModule | 300% 封顶、拨比熔断、观察期、罚金 | RiskService |
| WithdrawalModule | 提现、5% 手续费、Udun 打款 | WithdrawalService |
| AdminModule | 参数配置、用户/订单管理、对账看板 | AdminService |

---

## 2. 数据模型设计

> 约定：金额统一 `numeric(30,6)`；时间统一 `timestamptz`；主键 `uuid`（业务表）/ `bigserial`（高频流水表）；所有含"钱"的表保留 `version` 乐观锁或行锁。

### 2.1 实体关系总览

```mermaid
erDiagram
    users ||--o| wallets : "1:1"
    users ||--o{ positions : "持有"
    users ||--o| binary_tree : "1:1 落位"
    users ||--o{ deposits : "充值"
    users ||--o{ withdrawals : "提现"
    users ||--o{ commissions : "获得"
    users ||--o{ daily_roi_records : "获得"
    users ||--o| ranks : "1:1 当前职级"
    users ||--o{ investments : "投资流水"

    packages ||--o{ positions : "套餐"
    roi_rate_matrix }o--|| packages : "5x5 利率"

    positions ||--o{ daily_roi_records : "结算"
    positions ||--o{ investments : "产生"
    binary_tree ||--o{ binary_tree : "父子"
```

### 2.2 核心表字段级设计

> ⚠️ **本节是 V1 表结构快照，与 `backend/src/entities/` 已有实质差异。**
> 字段级真源永远是 `backend/src/entities/` 与 `backend/src/migrations/`。
> 已知失效的最小清单（完整版见本文开头那张表）：
> `wallets` 的四个余额列、`positions` 的 `is_master` / `cap_limit` / `accumulated_*` /
> `capped_at` / `delta_amount` / `upgrade_from_id` / `end_date`、
> `users.placement_preference`、`packages` 的四个费率列、`position_snapshots` 表、
> `observation_records` 表、`risk_state` 表。
> 下文其余字段多数仍成立，但**不要据本节写迁移**——先开实体文件核一遍。

#### users — 用户表

| 字段 | 类型 | 说明 |
|------|------|------|
| id | uuid PK | |
| username | varchar(32) UNIQUE | 登录名 |
| password_hash | varchar(128) | bcrypt |
| phone | varchar(20) NULL | |
| email | varchar(120) NULL | |
| inviter_id | uuid FK→users | 直推人（referrer） |
| ancestor_path | text | 推荐链，如 `/a/b/c/`，用于代数计算 |
| depth | int | 推荐深度 |
| placement_preference | enum('LEFT','RIGHT','WEAK','BALANCE') | 落位偏好，默认 `WEAK` |
| node_id | uuid FK→binary_tree | 反向引用所在树节点 |
| kyc_status | enum('PENDING','VERIFIED','REJECTED') | 默认 PENDING |
| tron_address | varchar(64) | 提现 TRC20 地址 |
| rank_level | smallint | 当前职级 0-5（0=无） |
| star_level | smallint | 星级 0-3 |
| status | enum('ACTIVE','FROZEN','BANNED') | |
| created_at / updated_at | timestamptz | |

#### packages — 套餐配置

> **本表不含任何费率列。** 曾有四列 `direct_rate` / `indirect_rate` / `match_rate` /
> `weekly_cap_rate`，2026-11-26 由迁移 `1795003879086-DropDeadColumns` 删除
> （它们从未被佣金计算读过）。**佣金费率的唯一真源是 settings 表的 `commission.params`**，
> 读它的是 `src/commission/commission-params.service.ts`，不是本表。
> 这里原先写着「五档递增梯度 0.05/0.06/0.08/0.10/0.12」——
> 那是**一套已被放弃的产品设计**，且与真源的全局单一值 `0.08` 形状都不同：
> 最危险的不是差几个百分点，是它看起来完全合理。详见 `backend/docs/技术债.md` §4。

| 字段 | 类型 | 说明 |
|------|------|------|
| id | uuid PK | |
| tier | enum('T1','T2','T3','T4','T5') UNIQUE | 梯队 |
| name | varchar(32) | 磷虾/螃蟹/章鱼/海豚/巨鲸 |
| min_amount | numeric(30,6) | 投资门槛下限 |
| max_amount | numeric(30,6) | 门槛上限（T5 为 NULL 表示无上限） |
| status | enum('ACTIVE','DISABLED') | |
| created_at / updated_at | timestamptz | |

#### roi_rate_matrix — 双因子收益矩阵

| 字段 | 类型 | 说明 |
|------|------|------|
| id | bigserial PK | |
| tier | enum('T1'..'T5') | 行 |
| lock_days | smallint | 列：90/120/180/250/360 |
| daily_roi_rate | numeric(12,6) | 日利率（%/天，存小数如 0.0030） |
| UNIQUE(tier, lock_days) | | |

**矩阵数据（%/天 → 存小数）：**

| 梯队 | 90 | 120 | 180 | 250 | 360 |
|------|----|----|----|----|----|
| T1 | 0.30 | 0.35 | 0.40 | 0.45 | 0.50 |
| T2 | 0.35 | 0.40 | 0.50 | 0.55 | 0.60 |
| T3 | 0.45 | 0.50 | 0.60 | 0.70 | 0.75 |
| T4 | 0.55 | 0.60 | 0.70 | 0.80 | 0.90 |
| T5 | 0.70 | 0.80 | 0.90 | 1.00 | 1.20 |

#### positions — 投资持仓（单主套餐）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | uuid PK | |
| user_id | uuid FK→users | |
| package_id | uuid FK→packages | 当前档位 |
| principal | numeric(30,6) | 本金（升级后为累计总本金） |
| lock_days | smallint | 锁仓天数 |
| daily_roi_rate | numeric(12,6) | 激活/升级瞬间锁定的日利率 |
| start_date | date | 激活日 |
| end_date | date | 锁仓到期日 = start + lock_days |
| accumulated_static | numeric(30,6) | 累计静态 ROI |
| accumulated_dynamic | numeric(30,6) | 累计动态佣金（计入 300% 封顶） |
| cap_limit | numeric(30,6) | 封顶线 = principal × 3 |
| status | enum('ACTIVE','CAPPED','REDEEMED','EXPIRED') | |
| is_master | boolean | 是否当前主套餐（单账号 true 唯一） |
| upgrade_from_id | uuid FK→positions NULL | 升级来源持仓 |
| delta_amount | numeric(30,6) | 本次新增补差金额（升级时记录） |
| capped_at | timestamptz NULL | 300% 出局时间 |
| version | int | 乐观锁 |
| created_at / updated_at | timestamptz | |

#### investments — 投资流水

| 字段 | 类型 | 说明 |
|------|------|------|
| id | uuid PK | |
| user_id | uuid FK→users | |
| position_id | uuid FK→positions | |
| type | enum('INITIAL','UPGRADE','REINVEST') | 首次/补差升级/300%后复投 |
| amount | numeric(30,6) | 本次变动总金额 |
| delta_amount | numeric(30,6) | 升级补差（= 新门槛 − 原本金） |
| old_package_id | uuid NULL | |
| new_package_id | uuid NULL | |
| source | enum('DEPOSIT_BALANCE') | 一期仅余额扣款 |
| created_at | timestamptz | |

#### binary_tree — 二元树

| 字段 | 类型 | 说明 |
|------|------|------|
| id | uuid PK | 节点 id（即落位位置） |
| user_id | uuid FK→users NULL | 空则为虚拟/占位节点 |
| parent_id | uuid FK→binary_tree NULL | 父节点 |
| leg | enum('LEFT','RIGHT') NULL | 相对父节点的方向 |
| left_child_id | uuid NULL | 左子节点 |
| right_child_id | uuid NULL | 右子节点 |
| depth | int | 深度 |
| is_virtual | boolean | 公排虚拟节点 |
| left_carry_volume | numeric(30,6) | 左区未对碰结转业绩 |
| right_carry_volume | numeric(30,6) | 右区未对碰结转业绩 |
| left_total_volume | numeric(30,6) | 左区累计业绩 |
| right_total_volume | numeric(30,6) | 右区累计业绩 |
| created_at | timestamptz | |

#### daily_roi_records — 每日静态收益

| 字段 | 类型 | 说明 |
|------|------|------|
| id | bigserial PK | |
| user_id | uuid | |
| position_id | uuid | |
| biz_date | date | 结算日 |
| daily_rate | numeric(12,6) | 当日利率 |
| principal | numeric(30,6) | 结算基数 |
| roi_amount | numeric(30,6) | 当日收益 |
| status | enum('PENDING','PAID','CAPPED') | |
| UNIQUE(position_id, biz_date) | | 幂等 |
| created_at | timestamptz | |

#### deposits — 充值记录

| 字段 | 类型 | 说明 |
|------|------|------|
| id | uuid PK | |
| user_id | uuid FK→users | |
| udun_order_id | varchar(64) UNIQUE | Udun 订单号 |
| tx_hash | varchar(128) | 链上交易哈希 |
| coin | varchar(16) | 'USDT' |
| network | varchar(16) | 'TRC20' |
| address | varchar(64) | 充值地址 |
| amount | numeric(30,6) | 实际到账 |
| status | enum('PENDING','CONFIRMED','FAILED') | |
| raw_callback | jsonb | 回调原文 |
| confirmed_at | timestamptz NULL | |
| created_at | timestamptz | |

#### withdrawals — 提现

| 字段 | 类型 | 说明 |
|------|------|------|
| id | uuid PK | |
| user_id | uuid | |
| amount | numeric(30,6) | 提现金额 |
| fee | numeric(30,6) | 5% 手续费 |
| net_amount | numeric(30,6) | 到账 = amount × 95% |
| tron_address | varchar(64) | |
| udun_tx_hash | varchar(128) NULL | 打款回执 |
| status | enum('PENDING','PROCESSING','SUCCESS','FAILED','REJECTED') | |
| created_at / processed_at | timestamptz | |

#### commissions — 佣金

| 字段 | 类型 | 说明 |
|------|------|------|
| id | bigserial PK | |
| user_id | uuid | 受益人 |
| from_user_id | uuid | 业绩贡献者 |
| type | enum('DIRECT','INDIRECT','BINARY_MATCH','RANK_DIFF','GLOBAL_POOL','GENERATION','QUICK_ACTIVATE','COMPETITION','CAR_HOUSE') | |
| rate | numeric(12,6) | 适用比例 |
| amount_usdt | numeric(30,6) | USDT 部分（70%，一期100%） |
| amount_token | numeric(30,6) | Token 部分（30%，二期） |
| ref_id | uuid | 关联 investment/position |
| biz_date | date | 归属日 |
| status | enum('PENDING','SETTLED','REVERSED','CAPPED') | |
| UNIQUE 幂等键 | | (type, user_id, ref_id, biz_date) |
| created_at | timestamptz | |

#### ranks / promotion_records — 职级

| 表 | 字段 | 说明 |
|----|------|------|
| ranks | user_id PK, level smallint, status, achieved_at | 当前职级 V0-V5 |
| promotion_records | id, user_id, from_level, to_level, condition_snapshot jsonb, created_at | 晋升流水 |

#### wallets — USDT 钱包（三桶模型）

> **余额是三个桶，不是一个「总额 + 若干用途」的字段组。**
> 早期设计的 `deposit_balance` / `income_balance` / `frozen_balance` / `withdraw_frozen`
> 四列从 Phase 2-A 起就没有写入方（只在注册与种子时初始化成 `'0'`），
> 导致会员端四个页面的「余额」恒为 0 而接口依然 200 ——
> 已于 2026-11-26 由迁移 `1795003879086-DropDeadColumns` 从库里删除，**不要再加回来**。
> 需要新科目就加一个桶并在 `BucketLedgerService` 给它一条不变量，
> 而不是加一个没人写的列。

| 字段 | 类型 | 说明 |
|------|------|------|
| id | uuid PK | |
| user_id | uuid UNIQUE | |
| balance_n | numeric(30,6) | **不计奖余额 N**。日息、直推/间推/对碰、到期退回本金、划转收款、管理员加款、提现拒绝退回，**全部只进 N**。N 不产生任何团队奖与对碰业绩 |
| balance_c | numeric(30,6) | **可计奖余额 C**。唯一来源：通道验签通过净额 − 该会员观察池吸收部分。「购买的计奖金额 = 从 C 扣」，是团队奖与对碰业绩的**唯一基数** |
| observe_pool | numeric(30,6) | **提现观察池 R**。提现打款成功时把该笔「从 N 扣」累加进 R；之后每次外部到账先吸收 R 进 N，超出部分才进 C。用于阻断「提现 → 外部回充 → 当新资金再计奖」 |
| total_recharged | numeric(30,6) | 累计充值（**累计值不是余额**，语义不同，故与桶并列保留） |
| total_withdrawn | numeric(30,6) | 累计提现（同上） |
| version | int | 乐观锁 |
| updated_at | timestamptz | |

**扣款顺序恒为「先 N 后 C」**，由 `BucketLedgerService` 统一执行（会员级行锁）。
不要在业务代码里手写两个 `UPDATE`。

#### wallet_transactions — 账本流水（审计必备）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | bigserial PK | |
| user_id | uuid | |
| type | enum('DEPOSIT','PURCHASE','ROI','COMMISSION','WITHDRAW','WITHDRAW_FEE','ADJUST') | |
| amount | numeric(30,6) | 正负号表示增减 |
| balance_after | numeric(30,6) | 变动后余额快照 |
| ref_type / ref_id | varchar / uuid | 关联来源 |
| created_at | timestamptz | |

#### token_wallets — 预留（一期不实现）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | uuid PK | |
| user_id | uuid UNIQUE | |
| token_balance | numeric(30,6) | 平台代币余额 |
| updated_at | timestamptz | |

#### 其他支持表

| 表 | 用途 |
|----|------|
| binary_match_records | 对碰结算流水（**周机制**：一人一周一条，`biz_date` 存周一；弱区额、对碰额、封顶。`carry_volume` 列保留但恒 0、不参与运算） |
| global_pool_records | 全球池每期分配 |
| quick_activation_records | 快速激活奖 $100 |
| competitions / competition_rankings | 冲刺排位赛（14 天、前5名） |
| car_house_awards / award_releases | 车房大奖 + 12 月分期释放 |
| observation_records | T5 大单 7 天观察期 |
| risk_freeze_records | 熔断/风控冻结记录 |
| settings | 系统参数（拨比红线 35%/40%、费率 5%、最低提现 20 等） |
| udun_address_pool | 充值地址池映射（udun address ↔ user） |

---

## 3. 核心引擎设计

### 3.1 二元落位引擎（Placement & Spillover）

**规则**：注册不手动选位，系统自动落位。

```mermaid
flowchart TD
    A[新用户激活套餐] --> B[取推荐人 R 的 placement_preference]
    B --> C{偏好类型}
    C -->|LEFT| D[目标腿 = 左]
    C -->|RIGHT| E[目标腿 = 右]
    C -->|WEAK| F[比较 R 左右区业绩, 选弱区]
    C -->|BALANCE| G[交替 / 选当前子节点较少的一侧]
    D & E & F & G --> H{目标腿第一层是否为空}
    H -->|空| I[直接落位为目标腿子节点]
    H -->|满| J[沿该腿最外侧公排线向下滑落]
    J --> K[深度优先找第一个空位]
    I & K --> L[创建节点, 回填 parent.child, 更新 user.node_id]
    L --> M[累加祖先链该腿业绩 volume]
```

**关键实现点：**
- 根节点为**公司虚拟根节点**，首两位用户落左右。
- 落位写入使用 `SELECT ... FOR UPDATE` 锁父节点，避免并发抢同一空位。
- `left_total_volume / right_total_volume` 在每次落位后沿祖先链递增，供"弱区优先"判断。

### 3.2 单套餐升级引擎（Top-Up Upgrade，delta 佣金）

> 🚫 **本节已整层删除，下面的规则不要实现。**
> `POST /investments/upgrade` 与 `/redeem`、`positions.delta_amount` / `upgrade_from_id`、
> `position_snapshots` 表全部不存在；`REDEEMED` 状态已并入 `EXPIRED`。
> 现在一人可持多笔合同，合同到期退本走 `MATURITY_REFUND`，没有「补差升级」这条路。
> 保留原文只为解释历史设计意图。

**规则**：一个账号同一时间只跑一个主套餐；未封顶前可补差升级；升级只对 `delta` 触发一次动态佣金。

```mermaid
flowchart TD
    A[用户请求升级到 T_new] --> B{当前主持仓 status=ACTIVE 且未 300% 封顶}
    B -->|否| X[拒绝]
    B -->|是| C[delta = T_new.min - current.principal]
    C --> D{delta > 0 且充值余额充足}
    D -->|否| X2[提示补差金额/余额不足]
    D -->|是| E[冻结/扣减 deposit_balance 增加 delta]
    E --> F[创建新 position, 锁定新档位日利率]
    F --> G[旧 position 状态置 REDEEMED, 新 position 设为 is_master]
    G --> H[写 investments type=UPGRADE, delta_amount=delta]
    H --> I[以 delta 为基数触发一次动态佣金]
    I --> J[直推/间推/对碰/级差/代数 仅按 delta 计算]
```

**要点：**
- 静态日利率升级瞬间切换为新档位（`daily_roi_rate = 矩阵[T_new][lock_days]`）。
- 动态佣金**只对 delta 触发一次**，历史已发全额部分不再重复计佣。
- 累计收益（静+动）跨升级累计，封顶线按**当前累计本金**重算。

### 3.3 每日 ROI 结算引擎

```mermaid
flowchart TD
    A[每日 00:10 Cron 入队 BullMQ] --> B[遍历 status=ACTIVE 且未到期持仓]
    B --> C[roi = principal x daily_roi_rate]
    C --> D{累计静态+动态 >= principal x 3}
    D -->|是| E[触发 300% 封顶: position=CAPPED]
    E --> F[停发后续 ROI 与相关佣金]
    D -->|否| G[写 daily_roi_records]
    G --> H[income_balance += roi, 写 wallet_transactions]
    H --> I[静态 ROI 100% USDT 入账]
```

- **幂等**：`UNIQUE(position_id, biz_date)`，重复执行跳过。
- **静态 ROI 100% USDT**；动态佣金一期 100% USDT，二期拆分 70/30。

### 3.4 佣金引擎

> **⚠️ 本节的「实现状态」列是判据，不是装饰。**
> 判据是 `src/common/enums/index.ts` 的 `CommissionType` 枚举 —— 里面**只有三个值**
> （`DIRECT` / `INDIRECT` / `BINARY_MATCH`）。下表其余六种是产品设计，一期未实现。
> 任何「佣金都发了吗」的问题，先看这一列，别按整张表推。
>
> 费率**不在 `packages` 表**（那四列已于 2026-11-26 删除，见上）。
> 唯一真源是 settings 的 `commission.params`，读它的是
> `src/commission/commission-params.service.ts`，初值全部落在 `DEFAULT_COMMISSION_PARAMS`。

| 佣金类型 | 规则（**按代码实际公式**） | 基数 | 触发时机 | 实现状态 |
|----------|------|------|----------|----------|
| 直推 DIRECT | `基数 = min(B0, S × 2.5)`；`应发 = 向下取整到分(基数 × 8%)`。**B0=0 或 S=0 → 整笔 0，且不向上级传递** | `B0` = 该合同计奖金额；`S` = 推荐人购买瞬间在投本金合计 | 购买/升级/复投 | **已实现**（`computeDirect`） |
| 间推 INDIRECT | `应发 = 向下取整到分(直推应发 × 25%)`。**按缩小后的直推应发算，不是按购买金额**；接收人购买瞬间须有一张在投合同，否则 0 且不向上 | 直推应发 | 同上 | **已实现**（`computeIndirect`） |
| 对碰 BINARY_MATCH | **周机制**（Phase 2-D 起）。`应发 = min(左区, 右区) × 6.5%`；业绩**只认计奖金额**；**小区不跨周**（周日结束作废、不结转）；封顶 = **周一快照整周在投 × 100%**；左右区各须 ≥1 名「本人亲自推荐 + 有一张整周在投且计奖金额>0 的合同」的会员 | 该周内左右区子树全部购买的 `commissionable_amount` 之和 | 每周（`biz_date = 周一`，一人一周一条） | **已实现**（`computeBinaryMatch`） |
| 级差 RANK_DIFF | 极差提成（上位−下位），平级截断 0% | 团队业绩 | 晋升/结算 | 一期未实现 |
| 全球池 GLOBAL_POOL | 星级1/2/3 = 1/2/3% 加权平分 | 全网营业额 | 每期结算 | 一期未实现 |
| 代数 GENERATION | 直推 1/3/5/10 解锁 2/6/10/20 代；比例递减 5%/3%/2%/1% | 下层佣金 | 实时 | 一期未实现 |
| 快速激活 QUICK_ACTIVATE | 14 天直推≥2 且弱区对碰≥$1000 → $100 | 固定 | 达标判定 | 一期未实现 |
| 排位赛 COMPETITION | 奖金池=新增 1.0%，前5名 40/25/15/10/10% | 排名 | 14 天结算 | 一期未实现 |
| 车房大奖 CAR_HOUSE | V4 $60k / V5 $200k，12 月释放 | 固定 | 达标 | 一期未实现 |

> **团队奖周上限（不是一种佣金类型）**：`weeklyTeamCapRatio = 0.35`，占当周计奖购买额，
> 在 `settlement/weekly-settlement.service.ts:343` 生效。它只截断、不产生佣金，
> 所以上面表里没有它。

**二元对碰（Binary Match）细节 —— 注意是「周」不是「日」**

```mermaid
flowchart TD
    A[每周对碰任务 biz_date = 周一] --> B[只统计 周一~周日 内左右区子树购买的 计奖金额]
    B --> C{左右区各 >=1 名合格会员?<br/>本人亲自推荐 + 整周在投 + 计奖金额>0}
    C -->|否| D[本期对碰 = 0]
    C -->|是| E[matched = min 左区, 右区]
    E --> F[gross = matched x 6.5%]
    F --> G{周封顶 = 周一快照整周在投 x 100%}
    G -->|超| H[截断, 超出部分留平台 不结转]
    G -->|未超| I[足额]
    D & H & I --> J[只记 PENDING 待发<br/>一人一周一条 撞 23505 跳过]
    J --> K[小区周日结束作废, 不跨周]
```

**三条与旧实现不同、最容易记错的地方：**

1. **业绩只认 `commissionable_amount`**。`investment.amount` / `position.principal`
   一律**不再参与业绩** —— 所以「划转/加款买成的在投」加不出业绩（这条堵的是 ARB-14）。
2. **小区不跨周**。旧的 `binary_tree.left_carry_volume` / `right_carry_volume`
   **不再被读取**（列还在表里，但没人读）。周日结束小区作废，没有「大象腿结转次日」这回事 ——
   旧图里画的那一步已经不存在了。
3. **封顶用周一快照**，不是结算时实时读 `principal`。周中新买、周中到期都不计入
   （堵的是 ARB-13「周日临时加大在投抬封顶」）。

**幂等**：`uq_binary_match_records_user_biz_date` 锁 `(user_id, 周一)`，一人一周一条，
同周重复结算撞 `23505` 直接跳过。`weekUsed` 参数因此恒为 0、不参与运算（已标 `@deprecated`）。

**烧伤规则（防寄生虫）—— 机制是「封基数」，不是「降比例」**

原文档按「推荐人档位比例 5% → 12% 的差额沉淀平台」描述，这是**被放弃的按档位费率设计**。
实际机制的落点在**基数**上：

- A（在投 $100）直推 B 投 $100,000：`基数 = min(100000, 100 × 2.5) = 250`，
  `应发 = 250 × 8% = $20`。**比例始终是 8%，一分不减；被截断的是基数。**
- 所以「A 拿得少」的原因不是 A 的档位低，而是 A 的在投规模小 ——
  `S × 2.5` 就是「小单撬大单」上限，与 A 是 T1 还是 T5 无关（`packages.tier` 不参与佣金计算）。
- 连带后果：`S = 0`（推荐人没有任何在投）时直推为 **0，且这一笔不再向上级传递** ——
  这是「不产生悬空佣金」的设计，不是漏发。


**级差（Rank Differential）**：
- 团队按深度提取，佣金 = 团队业绩 × (自身职级比例 − 下级职级比例)。
- 平级（下级职级 ≥ 自身）时该层级截断为 0%。
- 职级比例：V1 3% / V2 5% / V3 7% / V4 9% / V5 10%。

### 3.5 300% 封顶 + 熔断机制

> 🚫 **本节已整层删除，下面的机制不要实现。**
> `cap_limit` / `accumulated_static` / `accumulated_dynamic` / `capped_at` 四列已删；
> `CAPPED` 从 `PositionStatus` 移除；`risk_state` 表不存在。
> `RiskService` 类**仍然存在**，但只剩人工冻结 `writeFreeze()`（落 `risk_freeze_records`）——
> 熔断方法 `checkPayoutRatio()` / `isCircuitOpen()` / `clearCircuit()` 已删除。
> 替代方案是**周结算系数**：`commission-calculator.ts` 的 `computeWeeklyCoefficient` /
> `applyCoefficient`，按上周拨出率对整周佣金统一打折，**不降比例、不停发、不冻结**。
> 保留原文只为解释历史设计意图。

| 卡扣 | 规则 | 实现 |
|------|------|------|
| 1. 300% 强制出局 | 累计静+动 ≥ 本金×3 → 停发 | position.status=CAPPED；再投需 100% 新资金 |
| 2. 提前解约罚金 | 锁仓期赎回扣 25% + 全额扣回已发收益 | 赎回事务内回滚收益 + 罚金入平台 |
| 3. 提现 | 5% 手续费，最低 20 USDT | withdrawals 校验 |
| 4. 熔断 | 拨比 ≥ 常规 35% / 促销 40% | 全局拨比实时聚合，超线冻结发放 |
| 5. 防寄生虫烧伤 | 差额沉淀平台 | 佣金基数裁剪 |
| 6. 大单观察期 | T5 订单 7 天观察 | observation_records 定时释放 |

---

## 4. 充值余额制流程

> 🚫 **本节整节失效，下面的流程不要照着实现。**
> 四列钱包模型（`deposit_balance` / `income_balance` / `frozen_balance` / `withdraw_frozen`）
> 已由迁移 `1795003879086-DropDeadColumns` 从库里删除。现在是**三桶模型**：
> `balance_n`（不计奖）/ `balance_c`（可计奖）/ `observe_pool`（提现观察池），
> 一切余额变动只走 `BucketLedgerService`，扣款恒「先 N 后 C」、`N + C` 不足则整笔拒绝。
> 充值到账不是「直接加余额」，而是先由 `classifyDepositSource()` 定来源、
> 再由 `creditSplitToBuckets()` 决定拆进 N 还是 C。
> 保留原文只为解释历史设计意图。

> 充值 ≠ 买套餐：外部转账（充值）与内部调账（买套餐）为两条独立线；多笔转账/金额不符只影响余额，不影响套餐。

```mermaid
sequenceDiagram
    autonumber
    participant U as 用户
    participant F as React 前端
    participant API as NestJS API
    participant UDUN as Udun 托管钱包
    participant Q as BullMQ Worker
    participant DB as PostgreSQL

    Note over U,DB: ① 注册与充值地址生成
    U->>F: 注册/登录
    F->>API: POST /auth/register
    API->>DB: 创建 users (默认 placement=WEAK)
    API->>UDUN: 申请 TRC20 USDT 充值地址
    UDUN-->>API: 返回地址
    API->>DB: 写入 udun_address_pool

    Note over U,DB: ② 外部转账到账回调
    U->>UDUN: 链上转 USDT 到地址
    UDUN->>API: POST /deposits/callback (签名)
    API->>API: 验签 + 幂等(udun_order_id)
    API->>DB: deposits.status=CONFIRMED
    API->>DB: wallets.deposit_balance += amount
    API->>DB: wallet_transactions(DEPOSIT)
    API-->>UDUN: 200 OK
    API-->>F: WebSocket 余额推送

    Note over U,DB: ③ 选套餐扣余额(内部调账)
    U->>F: 选择套餐 T2 / 锁仓 180 天
    F->>API: POST /investments/purchase
    API->>DB: 校验 deposit_balance >= 套餐金额
    API->>DB: 扣 deposit_balance, 写 PURCHASE 流水
    API->>DB: 创建 position(is_master, 锁定日利率)
    API->>Q: 入队 落位 + 佣金任务
    Q->>DB: 二元落位 + 触发直推/间推佣金
    API-->>F: 返回套餐激活结果

    Note over U,DB: ④ 升级(补差 delta)
    U->>F: 升级到 T3
    F->>API: POST /investments/upgrade
    API->>DB: delta = T3.min - 当前本金
    API->>DB: 扣 delta, 建新 position, 旧 position 置 REDEEMED
    API->>Q: 以 delta 为基数触发一次佣金
    Q->>DB: 写 commissions(type=DIRECT/INDIRECT/...)

    Note over U,DB: ⑤ 每日结算
    Q->>Q: Cron 00:10 触发
    Q->>DB: 计算 ROI + 对碰 + 封顶/熔断
    Q->>DB: income_balance += roi/佣金
```

---

## 5. 任务分解

> 采用"里程碑 Round"划分（R1-R7），每个 Round 内文件按功能模块聚合（非单文件拆分），标注依赖关系。

| Round | 里程碑 | 核心交付（源文件/模块） | 依赖 |
|-------|--------|------------------------|------|
| **R1** | 项目基础设施 | NestJS 脚手架、`app.module.ts`、`main.ts`、TypeORM/PostgreSQL 连接、Redis/BullMQ 接入、`decimal.js` 金额工具、环境变量 `.env.example`、Docker Compose、基础 DTO/过滤器/拦截器、数据库迁移脚本（全部实体） | — |
| **R2** | 认证 + 用户 + 钱包 | AuthModule、UserModule、WalletModule：`users/wallets/wallet_transactions/token_wallets` 实体、JWT、placement 偏好、KYC、账本服务 | R1 |
| **R3** | 套餐 + 充值 + Udun | PackageModule、DepositModule：`packages/roi_rate_matrix/deposits/udun_address_pool`、Udun 地址生成与回调验签、余额入账 | R1, R2 |
| **R4** | 投资 + 二元树 | InvestmentModule、BinaryTreeModule：`positions/investments/binary_tree`、落位引擎、单套餐升级引擎（delta） | R2, R3 |
| **R5** | 结算 + 佣金引擎 | SettlementModule、CommissionModule、RiskModule：`daily_roi_records/commissions/binary_match_records`、ROI 引擎、直推/间推/对碰/级差/代数/烧伤、300% 封顶、拨比熔断 | R4 |
| **R6** | 职级 + 全球池 + 营销 | RankModule、GlobalPoolModule、MarketingModule：`ranks/promotion_records/global_pool_records/quick_activation_records/competitions/car_house_awards`、星级分红、排位赛、车房大奖 | R4, R5 |
| **R7** | 提现 + 后台 + 前端集成 | WithdrawalModule、AdminModule、前端（用户端 + 管理后台：AntD5 + Zustand + TanStack Query + ECharts 团队树/收益曲线）、端到端联调与测试 | R5, R6 |

### 依赖图

```mermaid
flowchart LR
    R1 --> R2
    R1 --> R3
    R2 --> R3
    R2 --> R4
    R3 --> R4
    R4 --> R5
    R4 --> R6
    R5 --> R6
    R5 --> R7
    R6 --> R7
```

### 任务依赖表

| 任务 | 依赖 |
|------|------|
| R1 项目基础设施 | 无 |
| R2 认证+用户+钱包 | R1 |
| R3 套餐+充值+Udun | R1, R2 |
| R4 投资+二元树 | R2, R3 |
| R5 结算+佣金引擎 | R4 |
| R6 职级+全球池+营销 | R4, R5 |
| R7 提现+后台+前端 | R5, R6 |

### 关键风险提示

- **R4/R5 是核心与风险集中区**：二元落位、升级 delta、结算幂等、封顶熔断必须做单元测试 + 双写账本对账。
- 金额一律 `numeric(30,6)` + decimal.js，禁止前端浮点直算。
- 所有对外回调（Udun）必须验签 + 幂等键，防止重复入账。

---

## 6. 待确认事项

> 🚫 **本节已结案。**下面这些「待确认」在当时是真的待确认，现在全部已有定论，
> 且多数定论与表中「当前假设」不同。**按今天的产品口径排期，请看 `docs/复盘改造方案.md`
> 与 `backend/docs/技术债.md`，不要看这张表。** 保留原文只为记录当时的信息缺口。

| # | 事项 | 当前假设 | 影响 |
|---|------|----------|------|
| 1 | Udun 回调签名算法与字段规范 | ⏳ 待用户提供 Udun 后台 API Key/Secret + 签名文档 | DepositModule 实现 |
| 2 | 全球池"营业额"口径 | ✅ 已确认：当期新增投资额（含复投/补差 delta）加权平分 | GlobalPool 计算 |
| 3 | 大单 7 天观察期具体动作 | ✅ 已确认：T5 订单佣金 + 静态收益都暂存，7 天无异常后释放 | RiskModule |
| 4 | 车房大奖是否计入 300% 封顶 | ✅ 已确认：计入动态收益，参与封顶判断 | 封顶引擎 |
| 5 | 促销拨比 40% 的切换触发条件 | 后台手工切换 settings 开关 | 熔断逻辑 |
| 6 | KYC 对接 | 一期仅状态字段，无第三方实名 | UserModule |
| 7 | Token 二期 | token_wallets 预留，动态佣金 30% Token 部分一期置 0 | 佣金拆分 |
| 8 | 提前解约"全额扣回已发收益"的具体路径 | 从 income_balance 扣回，不足则记负值/风控冻结 | 赎回逻辑 |
| 9 | 代际佣金具体比例/口径 | ✅ 已确认：递减方案（第1代5% / 第2代3% / 第3代2% / 第4代起1%） | 佣金引擎 |
| 10 | 弱区优先的"业绩"口径 | 用 left/right_total_volume（累计业绩）判断弱区 | 落位引擎 |

### 已确认决策记录（2026-11-18）

| 事项 | 决策 |
|------|------|
| ② 全球池营业额口径 | 当期新增投资额（含复投/补差 delta）加权平分 |
| ③ 大单观察期 | T5 订单佣金 + 静态收益都暂存，7 天无异常后自动释放 |
| ④ 车房大奖封顶 | 计入动态收益，参与 300% 封顶判断 |
| ⑨ 代际佣金比例 | 递减方案：第1代 5% / 第2代 3% / 第3代 2% / 第4代起 1%（层数资格仍按直推 1/3/5/10 解锁 2/6/10/20 代） |

> 待补充：① Udun 回调签名算法（用户提供后台 API Key/Secret + 签名文档）；⑤⑥⑦⑧⑩ 沿用当前假设。

---

## 附：设计原则

1. **强一致**：钱包/结算/落位走事务 + 行锁/乐观锁，账本流水不可变。
2. **幂等**：结算任务唯一键 + BullMQ 重试，杜绝重复发钱。
3. **可审计**：所有资金变动落 `wallet_transactions`；所有佣金落 `commissions` 带 ref 链。
4. **风控内置**：拨比熔断、封顶、烧伤、观察期作为领域服务独立模块，可插拔。
5. **单主套餐**：`positions.is_master` 唯一约束，升级为"新旧切换 + delta 佣金"而非多保单叠加。
