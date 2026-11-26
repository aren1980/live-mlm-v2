# MLM 分销系统

## 目录说明

| 目录 | 状态 | 说明 |
|---|---|---|
| **`corz-ai-cloud/`** | ✅ **活跃版本** | 当前唯一在开发的版本。`backend/` 与 `frontend/` 各自是独立 git 仓库 |
| `_archive/v1/` | 📦 归档 | 第一版实现，已停止开发，仅作历史留存 |
| `corz-ai-cloud-r3-backup/` | 🗄 备份 | R3 阶段的快照备份 |
| `Wealth-Growth-Framework/` | 📄 素材 | 与主系统无关的独立内容 |
| `docs/` | 📚 文档 | 项目文档（含 AI 团队协作手册） |

## 开发入口

**所有新开发都在 `corz-ai-cloud/` 下进行。**

```bash
cd corz-ai-cloud/backend   # NestJS + TypeORM + PostgreSQL + Redis/BullMQ
cd corz-ai-cloud/frontend  # Vite + React + MUI
```

两个子目录是**独立 git 仓库**，各自提交、各自有历史，不要在这里（根仓库）提交代码。

## 关于 `_archive/v1/`

第一版实现，最后提交 `3d6c933`（"阶段C - 权限管理/操作日志/客服工单"）。它有自己的一套启动方式（`一键启动.bat` + 根级 `docker-compose.yml`，库名 `mlm`），与活跃版**不兼容**。

**不要修改它，也不要用它启动服务** —— 活跃版与它的数据库名、迁移、API 契约全都不同。

如需恢复（例如查历史实现）：

```bash
mv _archive/v1/backend . && mv _archive/v1/frontend . && \
mv _archive/v1/docker-compose.yml . && mv _archive/v1/一键启动.bat . && mv _archive/v1/停止服务.bat .
```

## 当前进度

功能侧已完整（15 个业务模块 / 60 个 API / 23 个页面），测试 50 套件 872 条单测 + 15 套件 102 条 e2e。

未完成的三类：外部依赖（SMTP / UDUN 凭据）、部署化（无 Dockerfile / CI）、权限分权（当前只有 USER / ADMIN 两级）。
