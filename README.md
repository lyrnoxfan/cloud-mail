# Cloud Mail

运行在 Cloudflare Workers 上的多域名邮箱服务。无需独立服务器，即可收发邮件、管理附件，并通过响应式网页在手机和电脑上使用。

![桌面端收件箱](./doc/preview/desktop-inbox.png)

## 界面预览

| 手机浅色 | 手机深色 | 移动端阅读 |
| --- | --- | --- |
| ![手机浅色](./doc/preview/mobile-inbox.png) | ![手机深色](./doc/preview/mobile-dark.png) | ![移动端阅读](./doc/preview/mobile-detail.png) |

| 写信与草稿 | 深色桌面布局 |
| --- | --- |
| ![写信窗口](./doc/preview/compose.png) | 浅色 / 深色主题一键切换，富文本编辑、附件收发与草稿恢复均开箱可用 |

## 功能一览

### 邮件收发与管理
- **多域名、多邮箱账号**：绑定多个域名后可创建多个独立邮箱，支持单账号收件与统一收件切换。
- **邮件发送**：支持 Resend API 发送、Cloudflare Email Workers 发信及自建 SMTP 中继；支持群发、内嵌图片和附件发送。
- **附件存储**：附件保存在 Cloudflare R2 或 KV，支持在线预览图片、下载文件；单次发送普通附件上限 10 个。
- **星标与已读同步**：列表、星标页、详情页之间实时同步已读和星标状态，支持批量标记已读、批量删除。

### 搜索、筛选与加载性能
- **组合搜索筛选**：按主题、姓名或邮箱地址搜索，可与「未读」「有附件」筛选和正逆序排列叠加使用。
- **摘要按需加载**：列表仅请求轻量摘要，点击邮件后再按 `exactId` 拉取正文与附件详情；快速切换邮件或离开时自动取消未完成请求。
- **滚动分页与增量刷新**：滑近底部自动加载下一页；开启自动刷新时增量拉取新邮件，页面隐藏或启用筛选时自动暂停轮询。

### 写信与本地草稿
- **快捷保存**：按 `Ctrl + S` / `⌘ + S`（富文本内同样生效）或点击「保存草稿」，草稿箱一键恢复。
- **收件人自动成标签**：粘贴多个地址或直接失焦时自动拆分识别，不必逐个按回车。
- **本地事务保护**：草稿与附件通过 IndexedDB（Dexie）事务一起读写，写入异常自动回滚，不留半截数据。
- **发送失败不丢稿**：接口报错或限流时保留当前窗口和内容方便重试；遇到 401 登录过期会先自动保存草稿再跳登录。

### 移动端与阅读体验
- **清爽三行列表**：手机端默认不显示勾选框和星标图标，文字左对齐；需要批量操作时点「选择」进入多选模式。
- **分段与底部导航**：收件箱 / 已发送 / 草稿箱分段切换，底部提供快捷导航与写信入口；图标按钮在窄屏下靠右整齐排列。
- **信纸阅读视图**：详情页使用头像信息卡和白色信纸卡片承载正文；短正文保持正常字号不被放大，超宽表格自动等比缩放，阅读时隐藏底部导航避免遮挡内容。
- **深色模式**：全局浅色 / 深色主题切换，正文蒙层自动抑制白底邮件在暗色下的刺眼感。

### 后台管理与安全
- **RBAC 权限控制**：基于权限键控制用户发信、删除邮件、查询全站邮件等能力，支持角色管理与配额限制。
- **邮件转发与推送**：新邮件可自动转发到 Telegram Bot 或其他邮箱。
- **验证码识别**：调用 Workers AI 识别邮件中的数字验证码并支持一键复制。
- **开放 API**：支持 API 批量创建用户和多条件查询邮件；内置 ECharts 数据统计面板。
- **Cloudflare Turnstile**：注册与登录环节支持人机验证。

## 技术栈

| 部分 | 技术 |
| --- | --- |
| 后端运行环境 | Cloudflare Workers、Workers Static Assets、Cron Triggers |
| 存储 | Cloudflare D1（数据库）、KV（缓存/附件）、R2（对象存储） |
| 后端框架与库 | Hono、Drizzle ORM、postal-mime、Resend、i18next |
| 前端框架 | Vue 3、Vite 7、Vue Router、Pinia、Element Plus |
| 编辑器与工具 | TinyMCE、Dexie、Axios、VueUse、Day.js |
| 测试 | Node.js `node --test`、Node 内存 SQLite |

## 目录结构

```text
cloud-mail/
├── mail-worker/                  # 后端（Cloudflare Worker）
│   ├── src/
│   │   ├── api/                  # 接口路由
│   │   ├── service/              # 业务逻辑（邮件、用户、附件、设置等）
│   │   ├── entity/               # Drizzle 表实体
│   │   ├── dao/                  # 数据访问
│   │   ├── security/             # 认证与权限校验
│   │   ├── email/                # 入站邮件处理
│   │   ├── init/                 # 建表与版本增量升级
│   │   └── index.js              # Worker 入口（fetch / email / scheduled）
│   ├── test/                     # 后端离线单元测试
│   ├── wrangler.toml             # 默认部署配置
│   ├── wrangler-action.toml      # GitHub Actions 部署模板
│   └── wrangler-dev.toml         # 本地开发配置
│
├── mail-vue/                     # 前端（Vue 3）
│   ├── src/
│   │   ├── components/           # 邮箱列表、编辑器、骨架屏等公共组件
│   │   ├── layout/               # 主框架、顶栏、写信弹窗
│   │   ├── views/                # 收件箱、详情、星标、设置等页面
│   │   ├── request/              # API 请求封装
│   │   ├── store/                # Pinia 状态管理
│   │   ├── utils/                # 草稿与发送辅助函数等工具
│   │   └── main.js               # 前端入口
│   ├── test/                     # 前端离线单元测试
│   ├── vite.config.js            # Vite / PWA 配置
│   └── .env.release              # 发布构建配置（输出至 mail-worker/dist）
│
└── .github/workflows/
    └── deploy-cloudflare.yml     # 自动构建、部署与数据库初始化工作流
```

## 部署

推荐通过 **GitHub Actions** 自动部署，也可以使用 **Wrangler CLI** 在本地部署。

### 方式一：GitHub Actions（推荐）

1. 将本仓库推送到你的 GitHub 账号。
2. 打开仓库 **Settings → Secrets and variables → Actions**，配置以下参数：

| 参数名 | 建议位置 | 必填 | 说明 |
| --- | --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Secret | 是 | Cloudflare API Token，需具备 Workers Scripts、D1、KV 等编辑权限 |
| `CLOUDFLARE_ACCOUNT_ID` | Secret | 是 | Cloudflare 账户 ID |
| `DOMAIN` | Secret | 是 | 邮件域名 JSON 数组，如 `["example.com","mail.example.com"]` |
| `ADMIN` | Secret | 是 | 管理员邮箱地址 |
| `JWT_SECRET` | Secret | 是 | JWT 签名密钥（不含 `?` `%` `#` `/` `\`） |
| `INIT_SECRET` | Secret | 是 | 数据库初始化口令（不含上述特殊字符，且不要与 JWT_SECRET 相同） |
| `CUSTOM_DOMAIN` | Variable | 建议 | 站点域名（如 `mail.example.com`），留空则使用默认 workers.dev |
| `D1_DATABASE_ID` | Secret | 可选 | 已有 D1 数据库 ID；不填则自动查找或创建同名数据库 |
| `KV_NAMESPACE_ID` | Secret | 可选 | 已有 KV 命名空间 ID；不填则自动查找或创建 |
| `R2_BUCKET_NAME` | Variable | 可选 | R2 存储桶名称；不填则附件走 KV 存储 |
| `SELF_SMTP_URL` / `SELF_SMTP_SECRET` | Secret | 条件 | 使用自建 SMTP 时填写地址与密钥；不使用时工作流要求填入非空占位值 |
| `AI_MODEL` | Variable | 可选 | Workers AI 模型，默认 `@cf/meta/llama-3.1-8b-instruct-fast` |

3. 推送代码到 `main` 分支（改动涉及 `mail-worker/**` 或 `mail-vue/**` 时自动触发），等待 Actions 完成构建与部署。
4. 工作流会自动请求 `https://<你的域名>/api/init/<INIT_SECRET>` 初始化数据库。表结构升级逻辑幂等，后续重复部署不会清空邮件数据，返回 `success` 后即可登录使用。

### 方式二：Wrangler CLI 本地部署

1. 在 Cloudflare 控制台创建 D1、KV（按需创建 R2 桶）。
2. 编辑 `mail-worker/wrangler.toml`：
   - 填入 D1、KV 等绑定信息；
   - 在 `[vars]` 中设置 `domain`、`admin`、`jwt_secret`、`init_secret` 等变量；
   - 如需自定义域名，添加 `[[routes]] pattern = "mail.example.com" custom_domain = true`。
3. 安装依赖并部署：

   ```bash
   cd mail-worker
   pnpm install
   pnpm --prefix ../mail-vue install
   pnpm exec wrangler login
   pnpm run deploy
   ```

4. 访问一次 `https://<你的域名>/api/init/<init_secret>`，看到 `success` 即初始化完成。

## 本地开发

环境要求：**Node.js 20.19+（推荐 Node 24）**、**pnpm 11**。

```bash
# 1. 安装依赖
pnpm --dir mail-worker install
pnpm --dir mail-vue install

# 2. 按本地资源修改 mail-worker/wrangler-dev.toml 中的 D1、KV ID 和变量

# 3. 启动后端（默认 http://127.0.0.1:8787）
pnpm --dir mail-worker dev

# 4. 另开终端启动前端（默认 http://localhost:3001，接口地址见 mail-vue/.env.dev）
pnpm --dir mail-vue dev
```

## 本地测试

单元测试全部离线运行，不访问也不部署到 Cloudflare：

```bash
# 前端：草稿事务回滚、附件读取、收件人解析、快捷键等
pnpm --dir mail-vue test

# 后端：内存 SQLite 验证搜索筛选、权限隔离、摘要加载与批量已读
pnpm --dir mail-worker test
```

> 注意：`mail-worker` 的测试环境**部署**脚本名为 `deploy:test`，会真实向 Cloudflare 发布版本，请勿把它当作本地测试命令执行。当前 `pnpm test` 仅运行本地单元测试。

## 升级说明

- **前后端同步部署**：搜索筛选、`exactId` 详情查询和摘要模式依赖前后端配套接口，升级时请同时更新前端与 Worker。
- **HTML 防缓存**：Worker 已为 HTML 响应设置 `Cache-Control: no-cache, must-revalidate`，正常刷新即可加载最新页面与脚本。

## 许可证

本项目采用 [MIT](./LICENSE) 许可证。
