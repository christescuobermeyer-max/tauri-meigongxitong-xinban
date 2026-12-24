# AGENTS.md

## 目标

本项目是“呈尚策划美工生图系统 PRO”：面向外卖运营团队的 Windows 桌面生图工具，用 AI 生成和修改头像、店招、海报、产品图、套餐图、详情页、图片墙、品牌故事配图、数据分析图和视频店招，并把成功结果归档到云端历史。

这个文件只作为 AI 协作入口：写项目摘要、仓库结构、实现约束和文档索引。详细技术背景、云资源和部署流程放到 `docs/`，优先读 `docs/项目总览.md` 和 `docs/文档索引.md`。

## 技术栈摘要

| 层级 | 当前技术 |
|---|---|
| 前端 | React 18 + TypeScript + Vite 6 |
| 桌面端 | Tauri 2 + Rust，Windows MSI / NSIS 打包 |
| 云端网关 | Rust + Axum，systemd 服务 `csgh-backend-gateway` |
| 云服务器 | 椰子云香港二区，Ubuntu 22.04；8 vCPU / 8 GB 级内存，`/opt` 位于 70 GB 数据盘 |
| 反向代理 | Caddy HTTPS 反代到 `127.0.0.1:8787` |
| 公网入口 | 域名 `https://gw.hbcsch.pw`；2026-08-01 A 记录已切到新服务器，GA 未启用 |
| 云数据库 | Supabase Auth + Postgres + RLS + pg_cron |
| 图片/安装包存储 | 阿里云 OSS |
| 生图上游 | 多线路 image-2，由网关自动调度、限流、重试 |

## 云资源摘要

| 项 | 值 |
|---|---|
| 网关域名 | `https://gw.hbcsch.pw` |
| 源站公网 IP | `156.225.23.248` |
| SSH 用户 | `admin` |
| 服务器项目目录 | `/opt/csgh-image-studio` |
| 网关运行目录 | `/opt/csgh-gateway` |
| 网关密钥文件 | `/opt/csgh-gateway/secrets/gateway.env`（只记录路径，禁止写入文档） |

更完整信息见 `docs/云服务器信息.md`。

## 仓库结构

| 路径 | 说明 |
|---|---|
| `src/` | React 18 + TypeScript + Vite 前端界面 |
| `src/components/` | 页面、工作区、后台和 UI 组件 |
| `src/components/workspace/` | 各生图工作区页面 |
| `src/hooks/` | 各工作区状态、登录态、线路健康与流程编排 |
| `src/lib/` | 前端业务 API、Tauri 调用、Supabase/OSS/历史/下载辅助逻辑 |
| `src-tauri/` | Tauri 2 + Rust 桌面端和云网关共享源码 |
| `src-tauri/src/gateway_bin/backend_gateway.rs` | Rust/Axum 云服务器网关入口 |
| `src-tauri/src/gateway_bin/gateway/` | 按生成、鉴权、统计、视频与配置分层的网关实现 |
| `supabase/` | Postgres schema、RLS、迁移 SQL |
| `prompt-templates/` | 云端 prompt 模板源文件，部署同步到 `/opt/csgh-gateway/prompts/` |
| `scripts/` | 构建、诊断、数据导出、运维脚本 |
| `tests/` | 以 `tsx` / `mjs` 为主的项目行为断言测试 |
| `docs/` | 详细技术文档、部署流程、架构设计和实施计划 |
| `docs/architecture/` | 架构设计文档 |
| `docs/operations/` | 生产部署和服务器运维文档 |
| `docs/reference/` | API 与外部服务参考 |
| `docs/cloud-gateway/` | 云端网关部署脚本、Caddy、systemd、GA 文档 |
| `docs/plans/` | 历史实施计划和执行记录 |

## 实现约束

- 默认使用中文回复。
- 图片改错别字一律用本地脚本先擦除错字和投影、按周围背景补底，再用真实字体匹配原字大小、位置、颜色、描边和投影，保留原图并逐字核对、验证目标区域外像素不变，禁止 AI 去字、改字或重绘，以免再次写错（2026-12-16 用户要求）。
- 在本项目内代用户调用生图或修图接口时，统一默认使用 `gpt-image-2.6`（1K），以降低出图费用（2026-11-18 用户要求）。每张价格（2026-11-30 用户告知）：1K（`gpt-image-2.6`）0.01 元、2K（`gpt-image-2.6-2k`）0.02 元、4K（`gpt-image-2.6-4k`）0.03 元。
- 改动要小而准：只改完成当前请求必需的文件，不做顺手重构。
- 不要回退用户已有改动。
- 每完成一项修改就提交并推送，不要在本地积压未提交改动；发布自动更新前工作区必须已全部提交，`update:publish` 的 stage / upload-msi / enable 会拒绝未提交的工作区。
- 代码风格跟随现有文件，不引入无必要的新抽象。
- 涉及新功能或修复时，优先补对应测试，再实现。
- 在 Mac 上给本项目装依赖必须加 `--no-bin-links`（如 `npm install <包> --no-bin-links`）：项目盘是 macFUSE 挂载的 NTFS，不允许 chmod，普通 `npm install` 会报 EPERM 并把整个 `node_modules` 回滚删除；此时 `.bin` 不存在，用 `node node_modules/typescript/bin/tsc`、`node node_modules/vite/bin/vite.js` 代替 `npx`；`npm run build`、`npm run tauri:build:windows` 需要先在本机临时目录建 `tsc`、`vite` 两个调用上述命令的启动脚本并加进 PATH（2026-11-30 踩过）。
- Mac 上推送 GitHub：仓库凭据助手只读 `$GITHUB_TOKEN`，非交互 shell 不加载 `~/.zshrc`，推送时用 `eval "$(grep '^export GITHUB_TOKEN=' ~/.zshrc)" && git push origin main`，不要打印令牌（2026-12-02 踩过，3.0.76 曾因此没推上去）。
- 前端构建至少验证 `npm run build`；Rust/Tauri 改动按影响范围跑 `cargo test` 或 `npm run tauri:build`。
- 发布新安装包或启用强制更新前，必须先读 `docs/自动更新.md` 并按流程操作。
- 不要把真实密钥、完整签名 URL、数据库连接串写进文档或提交记录。
- 不要读取、移动或公开 `*.local.md`、`.env.local`、`运维凭证.local.md` 这类本地私密文件内容。

## 常用命令

```powershell
npm run build
npm test
npm run tauri:build
npx tsx tests/mandatory-update.test.ts
npx tsx tests/sidebar-layout.test.ts
cmd.exe /c "call ""D:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\Common7\Tools\VsDevCmd.bat"" -arch=x64 >NUL && cargo test --manifest-path src-tauri\Cargo.toml app_update"
```

## 文档索引

| 文档 | 什么时候读 |
|---|---|
| `docs/项目总览.md` | 需要了解完整技术栈、云资源、运行架构、数据流、文件边界 |
| `docs/plans/2026-12-24-外卖截图分析开发方案.md` | 外卖截图分析、Tk1688 文案与识图统一配置、网关部署和验收 |
| `docs/plans/2026-12-12-修改图片画布开发方案.md` | 修改图片画布、批量草稿、圈选引导协议与 Windows 验收 |
| `docs/operations/2026-11-11-项目验证与可靠性修复.md` | macOS 验证、数据库初始化与历史幂等、图片访问边界、长任务恢复和内存实测 |
| `docs/plans/2026-09-30-项目修复实施文档.md` | 安全、更新校验、模块拆分的修复状态、验证结果与待部署步骤 |
| `docs/plans/2026-09-18-menu-design.md` | 菜单文字/截图整理、品类风格生图与部署依赖 |
| `docs/文档索引.md` | 不确定要读哪份文档，或新增/归档文档前 |
| `docs/云服务器信息.md` | 查询服务器 IP、域名、SSH 用户、服务器目录、服务名 |
| `docs/自动更新.md` | 可稍后更新、安装包摘要验证、构建与发布流程 |
| `docs/operations/macOS构建Windows安装包.md` | 在 Mac 交叉编译 Windows x64 NSIS 安装包、配置工具链和执行验收 |
| `docs/operations/2026-11-12-模型动图接入与部署.md` | 第一种模型动图、持久任务、云端记录、平台规范化与部署验收 |
| `docs/plans/2026-11-11-菜品图转GIF动图开发方案.md` | 菜品静态图转 GIF 的线路限制、动图工作区、归档和实施验收方案 |
| `docs/plans/2026-11-12-菜品动图平台导出实施.md` | 当前六种动效、平台GIF/WebP上传约束、本地制作和下载验收 |
| `docs/operations/云端部署与分发手册.md` | 了解生产云部署、成本、员工客户端分发 |
| `docs/operations/云端Prompt模板维护.md` | 修改云服务器 prompt 模板、不重打客户端包时 |
| `docs/operations/抖音解析维护.md` | 更新抖音 Cookie、处理解析 403、部署 yt-dlp 兼容插件时 |
| `docs/operations/云服务器全量迁移计划.md` | 迁移整台服务器到椰子云目标机、盘点同机项目、跨发行版重建、切换 DNS/GA、验收或回滚 |
| `docs/operations/美工生图系统新服务器连接说明.md` | 美工客户端、网关、SSH、部署、验收和回滚的当前生产连接信息 |
| `docs/operations/2026-10-15-线路部署日志复核与修复.md` | 部署日志审计、服务器正确构建方式、线路5重试补丁与线路7新模型上线记录 |
| `docs/operations/自动出餐系统新服务器连接说明.md` | 自动出餐项目连接新机、部署及单 worker 正式切换流程 |
| `docs/cloud-gateway/README.md` | 部署或调整阿里云轻量服务器 Rust 网关 |
| `docs/cloud-gateway/global-accelerator.md` | 调整阿里云 GA、DNS、回滚和排错 |
| `docs/local-backend-gateway-windows.md` | Windows 本地网关调试 |
| `docs/六台电脑独立部署指南.md` | 新电脑或多机器独立部署 |
| `docs/architecture/生图并发与网关分配框架.md` | 理解多用户多线路调度、队列、健康检测、自动重试 |
| `docs/architecture/生图结果OSS直连分发方案.md` | 调整生成结果交付、OSS 直连、兼容协议、灰度或回滚 |
| `docs/reference/GPT-Image-2 API 调用说明.md` | 查看 image-2 调用协议参考 |

## 根目录文档规则

根目录只保留：

- `AGENTS.md`：AI 协作入口。
- `CLAUDE.md`：通用行为约束。
- `README.md`：项目开发和使用入口。
- `*.local.md`：本地私密文档可留在本机，但必须被 `.gitignore` 忽略，不能提交。

新增公开文档按类型放入 `docs/architecture/`、`docs/operations/`、`docs/reference/` 或 `docs/plans/`。

## 维护原则

如果新增了重要模块、发布流程或部署流程：

1. 在 `docs/` 新增或更新详细文档。
2. 更新 `docs/文档索引.md`。
3. 只在本文件补一行摘要或索引。
4. 保持本文件短小，避免变成实现细节集合。
