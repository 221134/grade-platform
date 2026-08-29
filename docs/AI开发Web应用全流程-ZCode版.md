# 用 AI + ZCode 全流程开发 Web 应用指南（从想法到上线）

> 本文档是「一个人用 AI 从零做出 Web 应用」的完整流程修正版。
> 原方案基于 Cursor，本版改以 **ZCode（命令行 Agent）** 为主线重写，Trae 用户见文末对照说明。
> 所有命令、版本、配置均按 2026 年 8 月的现状更新过。

---

## 一、先说结论：原方案需要修正的地方

| # | 原方案 | 问题 | 修正后 |
|---|--------|------|--------|
| 1 | AI 编辑器用 Cursor，靠 Ctrl+K / Ctrl+L 快捷键 | 你实际用 ZCode / Trae，操作方式完全不同 | ZCode 是对话式 Agent：用自然语言描述需求，让它规划、写码、跑命令、自测；详见下文各阶段的「提示词模板」 |
| 2 | `npx shadcn-ui@latest init` | 旧命令已废弃，现在会报错 | `npx shadcn@latest init` |
| 3 | Next.js 14+ | 已落后两个大版本 | Next.js 16（Turbopack 已是默认打包器，React 19.2）；`create-next-app` 默认值即可 |
| 4 | 只装 `@supabase/supabase-js` 裸连 | 在 App Router（服务端组件 + 中间件）下会话会过期不同步 | 加装 `@supabase/ssr`，按官方 Next.js 指引建客户端 + 中间件，直接让 ZCode 做 |
| 5 | 建表、开 RLS 都在 Supabase 网页里点点点 | 效率低、不可复现、容易漏开 RLS | 配置 **Supabase MCP**，让 ZCode 直接执行 SQL 建表、写 RLS 策略、查数据；SQL 存进仓库作为 migration 记录 |
| 6 | 测试靠「自己点点点 + F12 切手机模式」 | 覆盖不够 | ZCode 自带浏览器能力可以直接打开本地页面看效果；再加 **Playwright MCP / Playwright 测试** 做回归；`npm run build` 作为上线前门禁 |
| 7 | 部署必须去 vercel.com 网页操作 | 可选但有更顺滑的方式 | 两种都行：网页导入 GitHub 仓库，或在终端 `npx vercel` 由 ZCode 完成 |
| 8 | 认证示例用 Google 一键登录 | 国内用户访问不了 Google | 面向国内用户用「邮箱 + 密码 / 邮箱验证码（Magic Link）」；GitHub 登录适合开发者受众 |
| 9 | （缺失）项目规则 | 每次新会话 ZCode 都要重新理解项目 | 项目根目录放一份 **AGENTS.md**，ZCode 每次自动读取，模板见下文 |
| 10 | （缺失）密钥安全 | AI 生成代码容易把 key 写进源码 | `.env.local` 不进 git；`service_role` 密钥绝不能加 `NEXT_PUBLIC_` 前缀 |
| 11 | （缺失）免费额度陷阱 | 上线后莫名「挂了」 | Supabase 免费版 **7 天不活跃会暂停项目**，需去 Dashboard 恢复；Vercel Hobby 有流量限额 |
| 12 | （缺失）环境准备 | 新手卡在装 Node.js | 补「阶段〇」 |

---

## 二、技术选型（2026 更新版）

| 层级 | 技术 | 为什么选它 |
|------|------|-----------|
| 前端框架 | Next.js 16（App Router + TypeScript） | React 生态最成熟，AI 训练数据最多，自带 API 路由，Vercel 部署零配置 |
| UI | Tailwind CSS 4 + shadcn/ui | shadcn 组件代码直接生成到你的项目里、可随意改，AI 对这套体系最熟 |
| 数据库/认证 | Supabase | 免费额度够用，自带 Postgres、认证、存储，有官方 MCP 可让 Agent 直接操作 |
| AI 开发 | ZCode（命令行 Agent，主力）+ Trae（可选，图形界面） | 全程对话驱动，能规划、写码、跑命令、开浏览器自测 |
| 部署 | Vercel | Next.js 亲爹，推 GitHub 自动部署，自动 HTTPS |
| 测试 | Vitest（单元）+ Playwright（E2E） | Next.js 生态默认组合，ZCode 都会写 |

一句话：**Next.js 16 + Supabase + Vercel，ZCode 全程驱动。**

> 不必纠结选型：这套组合是单人 AI 开发的「默认答案」，AI 对它的训练数据最丰富，出错率最低。除非有特殊需求（比如必须用 Vue，那把前端换成 Nuxt，其余不变）。

---

## 三、开工前：一份 AGENTS.md（强烈建议）

在项目根目录创建 `AGENTS.md`，ZCode 每次启动都会自动读取，相当于给项目立规矩。
开局时直接把下面模板发给 ZCode，让它写入并按项目实际情况补充：

```markdown
# 项目：心情记录小工具（一句话描述）

## 技术栈
- Next.js 16（App Router + TypeScript）+ Tailwind CSS 4 + shadcn/ui
- 数据库/认证：Supabase（用 @supabase/ssr 连接，参考官方 Next.js 指引）
- 部署：Vercel；测试：Vitest + Playwright

## 常用命令
- 开发：npm run dev
- 构建检查：npm run build（提交前必须通过）
- 测试：npm run test

## 约定
- 页面放 src/app，通用组件放 src/components，数据访问封装在 src/lib
- 所有数据表必须启用 RLS；新建/修改表结构前，先把 SQL 给我确认再执行
- 密钥只放 .env.local，任何情况下不把密钥写进源码、不提交进 git
- 界面文案用中文
- 每完成一个可运行的小功能就 git commit，信息写清楚做了什么
- 不确定的需求先问我，不要自作主张扩大范围
```

---

## 阶段〇：环境准备（10 分钟，一次性）

| 要装的东西 | 说明 |
|-----------|------|
| Node.js LTS（22+） | nodejs.org 下载，或用 nvm 管理 |
| Git | git-scm.com，配好用户名邮箱 |
| GitHub 账号 | 代码托管 + 触发 Vercel 部署 |
| Supabase 账号 | supabase.com 注册 |
| Vercel 账号 | vercel.com，直接用 GitHub 登录 |
| 国内网络提示 | npm 慢就换镜像：`npm config set registry https://registry.npmmirror.com` |

---

## 阶段一：需求与规划（0.5–2 小时）

**你做什么：** 把想法用一两句话说清楚，剩下的交给 ZCode。

**提示词模板：**

```
我想做一个心情记录小工具：每天选一个表情 + 写一句话，月底能看统计。
请帮我梳理成一份 PRD，包含：核心功能清单、用户故事、页面结构
（每页有什么元素）、MVP 范围（第一版做什么/不做什么）、
数据表设计建议。输出保存为 docs/PRD.md。
```

**ZCode 产出：**
- `docs/PRD.md`（产品需求文档）
- 页面结构清单（首页 → 登录 → 记录页 → 统计页 → 设置）
- 数据库表结构建议（先记下，阶段五用）

> ZCode 的优势在这一步就体现了：它不是只聊天，而是直接把文档**写进你的项目目录**，后续每个阶段都对着这份 PRD 做，不会跑偏。有分歧就继续对话改，改到满意再进入下一阶段。

---

## 阶段二：技术选型（10 分钟确认即可）

直接采用第二节的组合，不用纠结。在 ZCode 里说一句：

```
按 PRD 开始。技术栈用 Next.js 16 + Tailwind + shadcn/ui + Supabase + Vercel，
确认这个组合对 MVP 合理的话，告诉我每一步的计划。
```

---

## 阶段三：UI 设计（1–2 小时）

**两种做法，选其一或结合：**

**做法 A（推荐）：直接让 ZCode 生成。**
ZCode 本身就非常擅长 Tailwind + shadcn 风格的 UI，而且它能**自己打开浏览器看渲染效果、截图验证**，来回迭代不需要你切换工具：

```
按照 docs/PRD.md 做出记录页的静态界面：顶部今日心情五个表情可选、
一段文字输入框、历史记录卡片列表（带日期标签）。用 shadcn 风格，
做好后启动 dev server，打开浏览器截图给我看效果。
```

**做法 B：用 v0.dev 出样式，再喂给 ZCode 整合。**
想先在一个可视化界面里快速试样式时用：v0.dev 输入需求 → 预览满意 → 复制代码 → 丢给 ZCode：
「这是 v0 生成的组件代码，帮我整合进项目，装好缺的依赖，注意不要重复引入。」
（v0 有每月免费额度，不充值也够 MVP 用）

**视觉素材：**
- 图标 → Lucide React（shadcn 内置，ZCode 默认就会用）
- Logo/插画 → 让 ZCode 用 SVG 画个简单的，或用即梦/DALL-E 生成位图

---

## 阶段四：项目初始化（10 分钟）

让 ZCode 执行，或自己粘贴运行：

```bash
# 1. 创建 Next.js 项目（交互提示直接回车用默认值）
npx create-next-app@latest my-app --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --yes

cd my-app

# 2. 初始化 shadcn/ui（注意：不是旧教程里的 shadcn-ui）
npx shadcn@latest init

# 3. 添加常用组件（按需）
npx shadcn@latest add button card input textarea dialog

# 4. 安装 Supabase 客户端
npm install @supabase/supabase-js @supabase/ssr

# 5. git 初始化并做第一次提交
git init && git add -A && git commit -m "init: Next.js + shadcn + Supabase deps"
```

环境变量先建好 `.env.local`（值从 Supabase Dashboard → Project Settings → API 拿）：

```bash
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
```

> 提示词模板：「项目已建好，`.env.local` 已配置 Supabase 的 URL 和 anon key。请按 @supabase/ssr 官方 Next.js 指引搭好客户端封装（浏览器端 + 服务端 + middleware 会话刷新），封装在 src/lib/supabase/ 下。」

---

## 阶段五：数据库与后端（1–2 小时）

### 5.1 注册 Supabase
supabase.com 注册 → New project（免费档）→ 记下数据库密码（只显示一次）。

### 5.2 配置 Supabase MCP，让 ZCode 直连操作

Supabase 官方 MCP 现在是**远程服务**（OAuth 授权登录，不用手动管 token）。在 ZCode 的 MCP 配置里添加（具体入口以 ZCode 客户端的 MCP 设置为准）：

```json
{
  "mcpServers": {
    "supabase": {
      "url": "https://mcp.supabase.com/mcp"
    }
  }
}
```

首次使用会弹出 Supabase 授权页面，登录确认即可。
（旧教程里的本地方案 `npx @supabase/mcp-server-supabase@latest --access-token xxx` 已被官方替代，除非远程版不可用才考虑。）

配好之后，建表、写 RLS、查数据都不用再开网页——直接对 ZCode 说。

### 5.3 建表 + RLS（安全核心）

提示词模板：

```
用 Supabase MCP 按 PRD 建 moods 表，字段：id、user_id、emoji、note、created_at。
必须：启用 RLS，策略为"用户只能读写自己的数据"。
把完整 SQL 保存到 supabase/migrations/0001_init.sql 再执行，
以后表结构变更都按递增编号存 migration 文件。
```

生成的 SQL 大致长这样（看一眼确认再让它执行）：

```sql
create table public.moods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null,
  note text,
  created_at timestamptz not null default now()
);

alter table public.moods enable row level security;

create policy "用户只能读写自己的心情"
on public.moods
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
```

### 5.4 前端读写

提示词模板：

```
实现「提交心情」和「查询我的历史记录」两个功能：
提交后刷新列表，历史按时间倒序。用刚封装好的 supabase 客户端，
处理好加载和报错状态，完成后浏览器里演示给我看。
```

典型读写代码（ZCode 会生成，你只需要能看懂大意）：

```typescript
// 提交
await supabase.from('moods').insert({ emoji: '😊', note: '今天很开心' })

// 查询（RLS 保证只能查到自己的）
const { data } = await supabase
  .from('moods')
  .select('*')
  .order('created_at', { ascending: false })
```

---

## 阶段六：用户认证（30–60 分钟）

Supabase Auth 全包（密码加密、Session、邮件验证都不用你写）：

```
实现注册/登录/登出：
- 注册登录用「邮箱 + 密码」，样式与现有页面一致
- 登出按钮放页面右上角
- 未登录访问主功能页自动跳转登录页
- 做一个 useUser hook 获取当前用户
```

**面向国内用户的注意点（原方案没提）：**
- **Google 登录对国内用户不可用**，别把它当唯一登录方式
- 邮箱验证码/Magic Link 邮件可能进垃圾箱，测试时注意
- 受众是开发者的话可以加 GitHub 登录（Supabase Dashboard → Authentication → Providers 里开启）
- 自定义 SMTP（如 Resend）可以让验证邮件到达率更高，MVP 阶段可先用默认的

---

## 阶段七：功能开发（2–8 小时，核心循环）

每个功能都走同一个循环，**这个循环就是全程 AI 开发的精髓**：

```
1. 你用一句话描述功能
2. ZCode 给出实现计划（涉及哪些文件、怎么改）
3. 你确认后它写代码、装依赖
4. 它自己启动 dev server、打开浏览器验证、截图给你
5. 没问题 → git commit；有问题 → 把报错/截图丢回去让它修
```

**提示词示例（照这个粒度描述即可）：**

```
- 加一个月度心情统计：用 Recharts 画饼图，按表情分组，只统计当月
- 加导出功能：把本月记录下载成 CSV
- 加深色模式切换，用 next-themes，记住用户选择
- 历史记录加分页，每页 20 条
```

**两条纪律（决定项目会不会越改越烂）：**
1. **小步提交**：一个功能一次 commit，出问题随时回滚，AI 改坏了也不怕
2. **跑通再提交**：提交前让 ZCode 跑一遍 `npm run build`，通过才算完

---

## 阶段八：测试（0.5–1 小时）

| 测试类型 | 怎么做 |
|---------|--------|
| 构建门禁 | `npm run build` —— 类型错误、引用错误一网打尽，必过 |
| 单元测试 | 「给核心函数写 Vitest 测试用例」 |
| E2E 测试 | 「用 Playwright 写核心流程测试：注册 → 记录心情 → 看统计 → 导出」，配好 Playwright MCP 后 ZCode 能自己跑 |
| 视觉/交互自测 | 直接让 ZCode 开浏览器走一遍页面并截图（它自带浏览器能力），你负责最后把关 |
| 边界情况 | 「以 QA 视角列出这个应用可能的边界情况和漏洞，按严重程度排序」→ 逐条让它修或测 |
| 手机适配 | 让 ZCode 用移动端视口截图检查，或浏览器 F12 切手机模式自己扫一眼 |

---

## 阶段九：部署上线（10 分钟）

**方式 A：网页操作（直观）**
1. 本地 `git init` 后推送 GitHub：让 ZCode 建仓库并推送
2. vercel.com → New Project → 导入仓库
3. Settings → Environment Variables 里把 `.env.local` 的两个变量配进去
4. Deploy，30 秒后得到 `https://my-mood-app.vercel.app`

**方式 B：终端操作（ZCode 全程代办）**

```bash
npx vercel login      # 首次登录
npx vercel --prod     # 部署到生产，按提示关联项目
```

环境变量用 `npx vercel env add` 添加，或在 Dashboard 里配。

> 无论哪种方式，**环境变量必须在 Vercel 后台单独配一份**——`.env.local` 不会上传。这是原方案容易漏掉的一步，表现为线上白屏或接口 401。

---

## 阶段十：绑定自己的域名（可选，10 分钟）

1. 阿里云/腾讯云/Namecheap 买域名（约 60 元/年）
2. Vercel → 项目 Settings → Domains → 添加域名
3. 按提示去域名后台加 CNAME/A 记录，几分钟生效

**国内访问优化（原方案提及 Cloudflare，补充现实）：**
- `*.vercel.app` 默认域名在大陆访问经常不稳定，**绑自定义域名本身就是最大的改善**
- Cloudflare 免费版做 CDN/代理可用，但速度提升有限且有配置门槛
- 追求极致速度要走国内 CDN（腾讯 EdgeOne、阿里 ESA），那需要域名 ICP 备案，属于后期优化，MVP 阶段不建议折腾

---

## 阶段十一：后续迭代

| 需求 | 操作 |
|------|------|
| 修 Bug | 把报错/截图丢给 ZCode → 修复 → commit → push → Vercel 自动重新部署 |
| 加功能 | 回到阶段七的循环 |
| 看数据 | Supabase Dashboard 直接看表；或直接问 ZCode（MCP 连着就能查） |
| 数据备份 | Supabase Dashboard 定期导出，或让 ZCode 写个备份脚本 |
| 防止项目暂停 | 免费版 7 天无活动会暂停——偶尔打开用一下，或升级 Pro |

---

## 常见坑清单（上线前对照检查一遍）

1. **RLS 没开**：最严重的安全坑。任何人拿到你的 anon key 都能读写全表。检查方法：让 ZCode「列出所有表及其 RLS 状态」。
2. **service_role 密钥泄露**：这个 key 绕过一切权限。只允许出现在服务端环境变量，绝不加 `NEXT_PUBLIC_` 前缀、绝不进 git、绝不发给前端。
3. **`.env.local` 提交进 git**：`create-next-app` 默认已忽略，但自定义的 `.env.production` 之类要自己加进 `.gitignore`。
4. **Supabase 免费版暂停**：7 天不活跃项目休眠，网站会整体打不开，去 Dashboard Restore 即可。
5. **Google 登录国内不可用**：见阶段六。
6. **环境变量只配了本地**：Vercel 后台要单独配，否则线上报错。
7. **AI 大改一通没法回滚**：坚持小步 commit，改动前确保工作区干净。
8. **依赖冲突**：v0 或网上抄的代码让 ZCode 先「检查缺哪些依赖、版本是否匹配」再装。
9. **npm 安装慢/失败**：换 npmmirror 镜像。
10. **数据不刷新的错觉**：App Router 有缓存机制，遇到「改了数据库页面没变」先怀疑缓存，让 ZCode 解释并处理。

---

## 成本

| 项目 | 费用 |
|------|------|
| ZCode / Trae 订阅 | 视套餐，免费额度通常够 MVP 开发 |
| Supabase Free | 0（500MB 数据库 + 5 万月活，个人项目绰绰有余） |
| Vercel Hobby | 0（个人非商用，100GB 流量/月） |
| v0.dev | 0（每月免费额度） |
| Playwright / Vitest / Cloudflare | 0 |
| 域名（可选） | ~60 元/年 |
| **合计** | **0 元可上线，加域名约 60 元/年** |

---

## 时间线参考

| 阶段 | 时间 | 你的主要动作 |
|------|------|-------------|
| 环境准备 | 10min | 装环境、注册账号 |
| 需求规划 | 0.5–2h | 跟 ZCode 聊，确认 PRD |
| 技术选型 | 10min | 确认默认组合 |
| UI 设计 | 1–2h | 让 ZCode 生成 + 看截图迭代（或 v0） |
| 项目搭建 | 10min | 跑几条命令 |
| 数据库配置 | 1–2h | 注册 Supabase、配 MCP、确认 SQL |
| 核心开发 | 2–8h | 「描述 → 确认计划 → 看结果 → commit」循环 |
| 测试 | 0.5–1h | 让 ZCode 跑构建/测试/浏览器自测 |
| 部署 | 10min | push GitHub、配环境变量、Deploy |
| **总计** | **1–3 天** | 纯单人，无团队 |

---

## 一张图记住全流程

```
想法 → ZCode 出 PRD → 确认技术栈 → ZCode 生成 UI（可选 v0 预览）
                                      ↓
用户访问 ← Vercel 自动部署 ← GitHub 推送 ← Supabase MCP 建库
              ↑                              ↑
              └────── ZCode 写功能 + 浏览器自测 + 小步 commit ──────┘
```

---

## 附：Trae 用户对照说明

流程完全一致，只是交互入口不同：

| 本文档中的 ZCode 做法 | Trae 中的对应 |
|----------------------|--------------|
| 终端对话描述需求 | 内置 Chat 对话框 / Builder 模式 |
| Plan 模式先出计划 | Builder 的计划确认步骤 |
| 直接读写项目文件、跑命令 | 相同（IDE 内自动应用改动） |
| 打开浏览器自测截图 | 自己开浏览器看预览（Trae 内置预览可辅助） |
| MCP 配置（Supabase / Playwright） | Trae 设置 → MCP → 添加同样的 JSON 配置 |

两个工具可以混用：日常用 Trae 看代码舒服，复杂重构和大范围改动用 ZCode 更稳。

---

## 参考链接

- Next.js 发布与版本：https://nextjs.org/blog 、https://github.com/vercel/next.js/releases
- shadcn/ui：https://ui.shadcn.com
- Supabase + Next.js（@supabase/ssr）：https://supabase.com/docs/guides/auth/server-side/nextjs
- Supabase MCP：https://github.com/supabase/mcp 、https://supabase.com/blog/mcp-server
- Playwright MCP：https://playwright.dev/docs/getting-started-mcp 、https://github.com/microsoft/playwright-mcp
- Vercel CLI：https://vercel.com/docs/cli
