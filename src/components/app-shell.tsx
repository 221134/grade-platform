"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { BarChart3, LayoutDashboard, LogOut, Menu, Users } from "lucide-react"
import type { User } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { ThemeToggle } from "@/components/theme-toggle"
import { cn } from "@/lib/utils"
import type { ClassRow } from "@/lib/supabase/data"

export function AppShell({
  user,
  classes,
  children,
}: {
  user: User
  classes: ClassRow[]
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [loggingOut, setLoggingOut] = useState(false)
  const [navOpen, setNavOpen] = useState(false)

  const nav = [
    { href: "/", label: "工作台", icon: LayoutDashboard },
    ...classes.map((c) => ({
      href: `/classes/${c.id}`,
      label: c.name,
      icon: Users,
    })),
  ]

  async function handleLogout() {
    setLoggingOut(true)
    const supabase = createClient()
    await supabase.auth.signOut()
    setNavOpen(false)
    router.push("/login")
    router.refresh()
  }

  const displayName =
    user.email?.split("@")[0] || user.email || "教师"
  const avatarLetter = (displayName[0] || "师").toUpperCase()

  // 侧边栏 / 抽屉共用的导航内容；onNavigate 用于抽屉里点击后收起
  const navContent = (onNavigate?: () => void) => (
    <>
      <div className="flex h-14 items-center gap-2 border-b px-5 font-semibold">
        <BarChart3 className="size-5 text-primary" />
        成绩分析平台
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {nav.map(({ href, label, icon: Icon }) => {
          const active =
            pathname === href || (href !== "/" && pathname.startsWith(href))
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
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
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-medium text-primary">
            {avatarLetter}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm" title={user.email ?? ""}>
              {displayName}
            </div>
          </div>
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon"
            aria-label="登出"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            <LogOut className="size-4" />
          </Button>
        </div>
      </div>
    </>
  )

  return (
    <div className="min-h-dvh">
      {/* 移动端顶栏：汉堡菜单 + 标题 */}
      <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b bg-background px-3 md:hidden">
        <Sheet open={navOpen} onOpenChange={setNavOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="打开导航菜单">
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0">
            <SheetTitle className="sr-only">导航菜单</SheetTitle>
            <div className="flex h-full flex-col">
              {navContent(() => setNavOpen(false))}
            </div>
          </SheetContent>
        </Sheet>
        <BarChart3 className="size-5 text-primary" />
        <span className="font-semibold">成绩分析平台</span>
      </header>

      <div className="flex">
        {/* 桌面端侧边栏 */}
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-card md:flex">
          {navContent()}
        </aside>
        <main className="min-w-0 flex-1 p-4 md:p-6 md:pt-8 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  )
}
