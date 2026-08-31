# 项目：成绩分析平台（教师成绩分析 MVP）

一个帮助教师导入成绩 Excel、自动生成统计分析报告的 Web 应用。完整需求见 `docs/PRD.md`，开发流程规范见 `docs/AI开发Web应用全流程-ZCode版.md`。

## 技术栈

- Next.js 16（App Router + TypeScript）+ Tailwind CSS 4 + shadcn/ui
- 数据库/认证：Supabase（用 @supabase/ssr 连接，含 middleware 会话刷新）
- 图表：Recharts；Excel 解析：xlsx 或 exceljs（以实际安装为准）
- 部署：Vercel；测试：Vitest + Playwright

## 常用命令

- 开发：`npm run dev`（http://localhost:3000）
- 构建检查：`npm run build`（每次 commit 前必须通过）
- 测试：`npm run test`

## 架构约定

- 页面放 `src/app`，通用组件放 `src/components`，成绩模块业务放 `src/modules/grade`
- 文件解析、列映射、校验目前写在导入页 `src/app/(app)/classes/[id]/import/page.tsx` 内；做二期「通用表格分析」时再抽取为 `src/lib/importer` 纯函数层（见 PRD §9）
- `src/lib/stats`：统计/对比计算——纯函数，输入数值列与配置，输出指标对象
- AI 点评调用在 `src/lib/ai.ts`（仅服务端使用，密钥走环境变量）
- `scores` 表用长表格式（一行=一个学生一次考试一科），不按科目建列
- 统计指标口径以 PRD §7 为准（及格线=满分×60%，优秀线=满分×85%，同分竞赛排名法）

## 数据与安全（红线）

- 所有数据表必须启用 RLS，策略为「教师只能读写自己班级的数据」
- 新建/修改表结构前，先把 SQL 写入 `supabase/migrations/`（递增编号）给我确认，再执行
- 密钥只放 `.env.local`；任何情况下不把密钥写进源码、不提交进 git、不使用 service_role key 操作前端数据

## 工作方式

- 界面文案全中文；日期格式 YYYY-MM-DD
- 每完成一个可运行的小功能就 `git commit`，信息写清楚做了什么
- 改动完成后用浏览器打开对应页面验证并截图给我看
- 需求有歧义先问我，不要自作主张扩大范围；PRD 没写的功能不做
