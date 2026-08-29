"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { BarChart3, LayoutDashboard, LogOut, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// 静态 UI 阶段的写死导航；接入数据库后改为从班级列表动态生成
const nav = [
  { href: "/", label: "工作台", icon: LayoutDashboard },
  { href: "/classes/c1", label: "初三(1)班", icon: Users },
]

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-card md:flex">
        <div className="flex h-14 items-center gap-2 border-b px-5 font-semibold">
          <BarChart3 className="size-5 text-primary" />
          成绩分析平台
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {nav.map(({ href, label, icon: Icon }) => {
            const active =
              pathname === href || (href !== "/" && pathname.startsWith(href))
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="size-4" />
                {label}
              </Link>
            )
          })}
        </nav>
        <div className="border-t p-3">
          <div className="flex items-center gap-2 rounded-md px-2 py-1.5">
            <div className="flex size-8 items-center justify-center rounded-full bg-primary/15 text-sm font-medium text-primary">
              王
            </div>
            <div className="flex-1 text-sm">王老师</div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="登出"
              disabled
              title="阶段六接入登录后开放"
            >
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-6 md:p-8">{children}</main>
    </div>
  )
}
