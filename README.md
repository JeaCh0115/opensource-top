# 开源软件 TOP 榜 (Open-Source App Discovery)

面向泛技术用户与效率追求者的**开源应用发现平台**，聚焦开箱即用、可直接安装或部署的优质开源软件（桌面应用、CLI 工具、自托管服务 Self-hosted 等）。

## 核心特性

- **五大客观榜单**：日榜（Daily）、周榜（Weekly）、月榜（Monthly）、年榜（Yearly）、总榜（All-Time），纯外部客观数据驱动（映射 GitHub Trending 与 GitHub Stars），防刷榜。
- **结构化实用视角**：每款软件均呈现**功能介绍**、**能够解决用户哪些问题**、**可平替商业软件**、**支持平台**、**使用文档链接**、**开源地址**与**直达下载入口**。
- **多维筛选与即时检索**：支持 9 大场景化分类、运行平台、开源协议过滤，以及基于 `Fuse.js` 的前端即时模糊搜索（快捷键 `/`）。
- **无数据库极简静态架构**：基于 Next.js 静态导出（Static Export），支持明暗双主题（Light/Dark Mode）与独立 SEO 静态详情页，零服务器运维成本部署于 GitHub Pages。
- **严格 PR 审核自动化工作流**：GitHub Actions 每日抓取 GitHub Trending 并调用 OpenAI 兼容大模型过滤非应用仓库、提炼中文信息，生成带变更表格的 Pull Request 供人工审核后上线。

## 本地开发与校验

```bash
# 安装依赖
npm install

# 校验 data/software.json 数据格式与唯一性
npm run validate:data

# 本地启动开发服务器
npm run dev

# 执行静态构建（产物输出至 out/ 目录）
npm run build
```

如需本地测试同步 GitHub 实时榜单（可选配置 `.env` 中的 `LLM_API_KEY`）：

```bash
npm run sync:data
```

## GitHub 仓库部署与自动化配置

1. 在仓库 **Settings -> Pages -> Build and deployment -> Source** 中选择 **GitHub Actions**。
2. 如需开启每日 AI 自动发现并提炼新候选软件，在 **Settings -> Secrets and variables -> Actions** 中配置：
   - **Secrets**：`LLM_API_KEY`（支持 OpenAI / DeepSeek / Gemini 等兼容接口密钥）
   - **Variables（可选）**：
     - `LLM_BASE_URL`（默认 `https://api.openai.com/v1`；Google Gemini 兼容端点填 `https://generativelanguage.googleapis.com/v1beta/openai`）
     - `LLM_MODEL`（默认 `gpt-4o-mini`；Gemini 可填 `gemini-4-hydrogen` 或 `gemini-3.8-flash`）
     - `LLM_FALLBACK_MODEL`（可选，主模型遇到 `503/429` 限流或耗尽时的备用降级队列，支持逗号分隔，如 `gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash-lite`）
     - `LLM_MIN_INTERVAL_MS`（可选，同一模型最小请求间隔毫秒数；Gemini 端点默认自动设为 `13500` 以适配 `5 RPM` 限额）
     - `MAX_NEW_CANDIDATES`（TOP 榜每日最多 AI 审核候选数，默认 `5`）
     - `MAX_NICHE_CANDIDATES`（小众宝藏榜每日最多 AI 审核候选数，默认 `3`，两者合计默认 8 次以适配 Gemini 限额）
     - `CUSTOM_BASE_PATH`（若绑定了自定义域名需部署在根路径，可设置为 `root`；其他子路径填如 `/opensource-top`）
3. 每天自动生成的 PR 位于 `chore/daily-sync` 分支，确认审核无误后点击 **Merge pull request** 即可自动触发 GitHub Pages 重新部署。

## 软件下架与 PR 审核裁剪

- **PR 审核阶段快速筛选**：在每日 PR 评论区直接回复 `/keep id1, id2, ...`（仅保留选中软件，自动删除其余新增并加入黑名单）或 `/reject id3, id4`（剔除指定软件），机器人会自动清理 `data/software.json`、记录黑名单 `data/rejected.json` 并校验通过。
- **已发布软件下架**：可访问站内 `/manage/` 页面勾选需要下架的软件，一键复制 ID 后在 GitHub **Actions -> 下架并拉黑已发布软件 -> Run workflow** 执行，自动从榜单移除并重新部署；也可在本地运行 `npm run remove:app -- <id或repo>`。
- **黑名单防复发**：所有被下架或审核剔除的仓库均保存在 `data/rejected.json`，每日抓榜将自动跳过，如需恢复可运行 `npx tsx scripts/moderate-software.ts unblock owner/repo`。
