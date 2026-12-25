<div align="center">

<img src="doc/demo/logo.png" width="84" alt="Cloud Mail Logo" />

# Cloud Mail

基于 Cloudflare Workers 的轻量、响应式多域名邮箱服务

邮件收发 · 附件存储 · 搜索筛选 · 本地草稿 · RBAC 权限管理

**简体中文** · [English](./README-en.md)

[![License: MIT](https://img.shields.io/badge/license-MIT-green)](./LICENSE)
[![GitHub Stars](https://img.shields.io/github/stars/lyrnoxfan/cloud-mail)](https://github.com/lyrnoxfan/cloud-mail/stargazers)
[![GitHub Issues](https://img.shields.io/github/issues/lyrnoxfan/cloud-mail)](https://github.com/lyrnoxfan/cloud-mail/issues)

</div>

## 项目简介

只需要一个域名，即可搭建属于自己的多账号邮箱服务，在 Cloudflare 上运行，无需购买和维护独立服务器。后端基于 Hono + Drizzle 运行在 Workers 上，邮件数据存入 D1，附件存入 R2 或 KV；前端为 Vue 3 响应式单页应用，直接通过 Workers Static Assets 分发。

- 在线演示：[skymail.ink](https://skymail.ink)（上游演示站）
- 上游文档：[doc.skymail.ink](https://doc.skymail.ink)

| 桌面端 | 界面展示 |
| --- | --- |
| ![](./doc/demo/demo1.png) | ![](./doc/demo/demo2.png) |
| ![](./doc/demo/demo3.png) | ![](./doc/demo/demo4.png) |

## 功能特性

### 邮件与账户
- **📧 邮件收发**：支持集成 Resend 发送邮件，也支持 Cloudflare Email Workers 原生发信；支持群发、内嵌图片和附件发送、发送状态追踪。
- **📥 多域名多邮箱**：一个实例可绑定多个邮件域名，为不同用户分配独立邮箱地址，支持统一收件（`allReceive`）与多账号切换。
- **🔍 搜索与筛选**：收件箱、发件箱支持按主题、发件人姓名、邮箱地址搜索，可叠加「未读」「有附件」筛选和时间正逆序排列。
- **⚡ 列表按需加载**：列表默认只拉取轻量摘要（不携带正文和附件详情），点击邮件时再按 `exactId` 拉取完整内容；滚动自动分页，新邮件自动轮询增量追加。
- **📦 附件支持**：支持收发附件，附件存入 Cloudflare R2（兼容 KV），支持图片预览与文件下载；单次发送普通附件上限 10 个并在服务端前置校验。

### 写信与草稿体验
- **⌨️ 快捷保存草稿**：支持 `Ctrl + S` / `⌘ + S`（在富文本编辑器内同样生效），草稿箱可一键恢复编辑。
- **🏷️ 收件人智能处理**：粘贴或输入多个邮箱后，即使未按回车、直接点击发送或保存，也会自动拆分识别为收件人标签。
- **💾 本地事务存储**：草稿正文与附件通过 IndexedDB（Dexie）在同一事务中读写，写入失败自动回滚，不会留下残缺草稿。
- **🛟 失败可恢复**：发送失败（如接口报错或限流）时保留写信窗口与全部内容方便重试；遇到登录失效（401）会先自动暂存草稿再跳转登录页。

### 移动端与界面
- **📱 响应式布局**：自动适配桌面宽屏、平板和手机；移动端提供收件箱 / 已发送 / 草稿箱分段切换与底部快捷导航。
- **✨ 简洁列表与多选**：移动端列表默认隐藏勾选框和星标图标，保持清爽的三行摘要排版；点击「选择」进入批量模式后可全选、批量标为已读或批量删除。
- **📄 信纸阅读视图**：详情页使用无衬线标题、头像信息卡和白色信纸卡片展示正文，窄正文保持正常字号、超宽表格自动等比缩放；阅读邮件时自动隐藏底部导航避免遮挡。
- **🌗 主题与个性化**：支持浅色 / 深色模式切换，可自定义网站标题、登录背景、页面透明度等。

### 管理、安全与扩展
- **🛡️ RBAC 权限控制**：管理员可管理用户、角色、邮箱账号与全站邮件，基于权限键（如 `email:send`、`all-email:delete`）控制功能与配额。
- **🔔 消息推送**：收到新邮件后可转发到 Telegram Bot 或其他服务商邮箱。
- **🔢 验证码识别**：支持使用 Workers AI 自动识别邮件中的数字验证码（可在列表中一键复制）。
- **🤖 人机验证**：集成 Cloudflare Turnstile，防止机器人批量注册。
- **📡 开放 API**：支持通过 API 批量创建用户、多条件查询邮件。
- **📈 数据可视化**：内置 ECharts 统计面板，展示系统数据、用户与邮件增长趋势。

## 技术栈

| 层级 | 技术选型 |
| --- | --- |
| 运行平台 | Cloudflare Workers、Workers Static Assets、Cron Triggers |
| 数据与存储 | Cloudflare D1（SQLite）、Cloudflare KV、Cloudflare R2（兼容 S3） |
| 后端框架 | Hono 4、Drizzle ORM、postal-mime、Resend SDK、i18next |
| 前端框架 | Vue 3.5、Vite 7、Vue Router 4、Pinia 3 |
| UI 与组件 | Element Plus 2.13、Iconify、TinyMCE 富文本编辑器 |
| 本地存储与工具 | Dexie（IndexedDB）、Axios、VueUse、Day.js |
| 工程与测试 | pnpm 11、Node.js 内置测试运行器（`node --test`）、内存 SQLite 测试 |

## 目录结构

```text
cloud-mail/
├── mail-worker/                     # Cloudflare Worker 后端
│   ├── src/
│   │   ├── api/                     # HTTP 路由与接口层
│   │   ├── service/                 # 业务逻辑层（邮件查询、发送、用户等）
│   │   ├── dao/                     # 数据访问层
│   │   ├── entity/                  # Drizzle 数据表实体定义
│   │   ├── security/                # JWT 认证与 RBAC 权限校验
│   │   ├── email/                   # 入站邮件接收与解析
│   │   ├── init/                    # 数据库表结构初始化与增量升级
│   │   ├── i18n/                    # 服务端多语言文案
│   │   └── index.js                 # Worker 入口（fetch / email / scheduled）
│   ├── test/                        # 后端本地离线单元测试
│   ├── wrangler.toml                # 默认部署配置
│   ├── wrangler-dev.toml            # 本地 wrangler dev 配置
│   ├── wrangler-action.toml         # GitHub Actions 部署模板配置
│   └── package.json
│
├── mail-vue/                        # Vue 3 前端应用
│   ├── src/
│   │   ├── components/              # 公共组件（含 mailbox 邮箱列表组件、email-scroll、tiny-editor 等）
│   │   ├── layout/                  # 整体布局、顶栏、侧边栏与写信弹窗
│   │   ├── views/                   # 页面视图（收件箱、详情、星标、设置、后台管理等）
│   │   ├── request/                 # API 请求封装
│   │   ├── store/                   # Pinia 状态管理
│   │   ├── utils/                   # 工具函数（含 compose.js 草稿与发送逻辑）
│   │   ├── router/                  # 前端路由
│   │   ├── axios/                   # Axios 拦截器配置
│   │   └── main.js                  # 前端入口
│   ├── test/                        # 前端本地离线单元测试
│   ├── vite.config.js               # Vite 与 PWA 构建配置
│   ├── .env.release                 # 发布构建环境配置（输出至 mail-worker/dist）
│   └── package.json
│
└── .github/workflows/
    └── deploy-cloudflare.yml        # 推送到 main 自动构建并部署到 Cloudflare
```

## 部署到 Cloudflare

支持两种方式：**GitHub Actions 自动部署（推荐）** 或 **本地 Wrangler CLI 手动部署**。首次部署后需要调用一次数据库初始化接口建表。

### 方式一：GitHub Actions 自动部署（推荐）

仓库已内置 `.github/workflows/deploy-cloudflare.yml`。推送到 `main` 分支且改动涉及 `mail-vue/**` 或 `mail-worker/**` 时，会自动完成前端构建、Worker 部署和数据库初始化升级。

1. Fork 或克隆本仓库到你的 GitHub 账号。
2. 在 GitHub 仓库 **Settings → Secrets and variables → Actions** 中配置以下参数（Secrets 和 Variables 均可，优先读取 Secrets）：

| 名称 | 类型建议 | 必填 | 说明 |
| --- | --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Secret | 是 | Cloudflare API Token（需包含 Workers Scripts、D1、KV、Workers R2 Storage 等编辑权限） |
| `CLOUDFLARE_ACCOUNT_ID` | Secret | 是 | Cloudflare 账户 ID |
| `DOMAIN` | Secret | 是 | 邮箱域名 JSON 数组，例如 `["mail.example.com","example.com"]` |
| `ADMIN` | Secret | 是 | 管理员邮箱地址 |
| `JWT_SECRET` | Secret | 是 | JWT 签名密钥（随机字符串，**不要包含** `?` `%` `#` `/` `\` 字符） |
| `INIT_SECRET` | Secret | 是 | 数据库初始化口令（随机字符串，规则同上，与 JWT_SECRET 分开） |
| `CUSTOM_DOMAIN` | Variable | 建议 | 站点访问域名（如 `mail.example.com`），作为 Worker Custom Domain 绑定；不填则使用 workers.dev |
| `D1_DATABASE_ID` | Secret | 可选 | 已有 D1 数据库 ID；留空则自动查找或创建同名 D1 |
| `KV_NAMESPACE_ID` | Secret | 可选 | 已有 KV 命名空间 ID；留空则自动查找或创建 |
| `R2_BUCKET_NAME` | Variable | 可选 | 附件存储的 R2 桶名称；不配置则走 KV 存储 |
| `SELF_SMTP_URL` / `SELF_SMTP_SECRET` | Secret | 可选 | 自建 SMTP 中继接口地址与密钥（Workflow 中当前有非空校验，不启用时也请填入占位字符串） |
| `AI_MODEL` | Variable | 可选 | Workers AI 模型名，默认 `@cf/meta/llama-3.1-8b-instruct-fast` |

3. 将代码推送到 `main` 分支，在 **Actions** 页面查看部署进度。
4. 工作流会自动调用 `https://<你的域名>/api/init/<INIT_SECRET>` 初始化数据库并返回 `success`。该接口内置恒定时间口令校验，且表结构升级逻辑幂等，后续重复部署不会清空已有邮件数据。

### 方式二：本地手动部署

1. 在 [Cloudflare Dashboard](https://dash.cloudflare.com/) 创建 D1 数据库和 KV 命名空间（如需附件存储可一并创建 R2 桶），记录对应的 ID 与名称。
2. 编辑 `mail-worker/wrangler.toml`：
   - 取消 `[[d1_databases]]`、`[[kv_namespaces]]`（以及需要的 `[[r2_buckets]]`）注释并填入真实资源信息；
   - 在 `[vars]` 中配置 `domain`、`admin`、`jwt_secret`、`init_secret`、`ai_model` 等变量；
   - 如需绑定自定义域名，添加 `[[routes]] pattern = "mail.example.com" custom_domain = true`。
3. 登录 Wrangler 并执行部署（Wrangler 会自动调用前端 `pnpm run build` 将产物输出到 `mail-worker/dist`）：

   ```bash
   cd mail-worker
   pnpm install
   pnpm --prefix ../mail-vue install
   pnpm exec wrangler login
   pnpm run deploy
   ```

4. 浏览器访问 `https://<你的域名>/api/init/<init_secret>`，返回 `success` 即表示数据库初始化完成，随后即可访问站点注册管理员账号。

## 本地开发

### 环境要求
- **Node.js**：20.19+ 或 22.12+（推荐 Node 24，已在 Node 24.22 下完成测试与构建验证）
- **pnpm**：11.x

### 启动步骤

1. 安装前后端依赖：

   ```bash
   pnpm --dir mail-worker install
   pnpm --dir mail-vue install
   ```

2. 修改 `mail-worker/wrangler-dev.toml`，填入你本地或测试环境可用的 D1 `database_id` 和 KV `id`，以及 `[vars]` 中的 `domain`、`admin` 等配置。

3. 启动后端开发服务（Wrangler 默认监听 `http://127.0.0.1:8787`）：

   ```bash
   pnpm --dir mail-worker dev
   ```

4. 前端开发服务器（Vite 默认端口 `3001`）通过 `mail-vue/.env.dev` 中的 `VITE_BASE_URL` 连接后端（默认 `http://127.0.0.1:8787/api`）：

   ```bash
   pnpm --dir mail-vue dev
   ```

5. 浏览器访问 `http://localhost:3001` 进行开发调试。如需本地测试 Worker 直接托管前端静态资源，可先在 `mail-vue` 下执行 `pnpm run build`，再启动 `wrangler dev`。

## 测试

单元测试全部为**本地离线测试**，不会连接或部署到任何 Cloudflare 资源：

```bash
# 前端：草稿事务、附件回滚、收件人解析与保存快捷键测试
pnpm --dir mail-vue test

# 后端：内存 SQLite 验证列表搜索筛选、exactId 权限隔离、摘要模式与批量已读
pnpm --dir mail-worker test
```

> [!IMPORTANT]
> `mail-worker` 原先名为 `test` 的脚本实际会执行 **Wrangler 测试环境部署**，现已重命名为 **`deploy:test`**。请勿将 `pnpm --dir mail-worker run deploy:test` 当作本地单元测试运行；现在 `pnpm test` 只运行本地离线测试。

## 升级与缓存说明

- **前后端需配套升级**：列表摘要模式（`full=0`）、详情精确查询（`exactId`）、关键词与未读/附件筛选（`q`、`unreadOnly`、`hasAttachment`）均依赖前后端接口同步更新，升级时请一起部署 `mail-worker` 与 `mail-vue`，避免单独回退其中一端。
- **页面更新即时生效**：Worker 对 HTML 入口响应设置了 `Cache-Control: no-cache, must-revalidate`，避免边缘缓存或浏览器持有指向旧 JS 分包的入口页面。若本地浏览器长时间未刷新，普通下拉刷新即可获取最新版本。
- **定时任务**：Worker 默认每小时执行一次 `0 * * * *` Cron 触发器，用于清理过期验证码记录、重置每日发件计数及自动清理过期邮件（需后台开启自动清理配置）。

## 许可证与致谢

本项目基于开源项目 [cloud-mail](https://github.com/maillab/cloud-mail) 二次开发与优化，遵循 [MIT](./LICENSE) 许可证开源。

- 上游项目：[maillab/cloud-mail](https://github.com/maillab/cloud-mail)
- 上游社区交流：[Telegram](https://t.me/cloud_mail_tg)

## 赞助

如果这个项目对你有帮助，欢迎支持原作者：

<a href="https://doc.skymail.ink/support.html">
  <img width="170px" src="./doc/images/support.png" alt="支持作者">
</a>
