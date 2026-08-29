import { AppShell } from "@/components/app-shell"

// 登录后的应用外壳：侧边栏 + 内容区。
// 登录页将来放在 (auth) 路由组，不带侧边栏
export default function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <AppShell>{children}</AppShell>
}
