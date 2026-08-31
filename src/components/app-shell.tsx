"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  BarChart3,
  ChevronRight,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Users,
} from "lucide-react"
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
import type { ClassRow, ExamRow } from "@/lib/supabase/data"

type ClassWithExams = ClassRow & { exams: ExamRow[] }

export function AppShell({
  user,
  classes,
  children,
}: {
  user: User
  classes: ClassWithExams[]
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [loggingOut, setLoggingOut] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  // 展开的班级（可同时展开多个）
  const [openClassIds, setOpenClassIds] = useState<Set<string>>(new Set())

  const activeClassId = classes.find(
    (c) => pathname === `/classes/${c.id}` || pathname.startsWith(`/classes/${c.id}/`)
  )?.id

  // 进入某个班级的页面时自动展开该班
  useEffect(() => {
    if (activeClassId) {
      setOpenClassIds((prev) =>
        prev.has(activeClassId) ? prev : new Set(prev).add(activeClassId)
      )
    }
  }, [activeClassId])

  function toggleClass(id: string) {
    setOpenClassIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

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
        <Link
          href="/"
          onClick={onNavigate}
          className={cn(
            "flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
            pathname === "/"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <LayoutDashboard className="size-4" />
          工作台
        </Link>

        {/* 班级区域 */}
        <div className="pt-5">
          <p className="px-3 pb-1 text-xs font-medium text-muted-foreground">
            班级
          </p>
          <div className="space-y-1">
          {classes.map((c) => {
            const active =
              pathname === `/classes/${c.id}` ||
              pathname.startsWith(`/classes/${c.id}/`)
            const expanded = openClassIds.has(c.id)
            return (
              <div key={c.id}>
                <div
                  className={cn(
                    "flex items-center rounded-md transition-colors",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Link
                    href={`/classes/${c.id}`}
                    onClick={onNavigate}
                    className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-sm"
                  >
                    <Users className="size-4 shrink-0" />
                    <span className="truncate" title={c.name}>
                      {c.name}
                    </span>
                  </Link>
                  <button
                    type="button"
                    aria-label={
                      expanded ? `收起 ${c.name} 的考试` : `展开 ${c.name} 的考试`
                    }
                    onClick={() => toggleClass(c.id)}
                    className="mr-1 rounded p-1.5 hover:bg-black/10"
                  >
                    <ChevronRight
                      className={cn(
                        "size-4 transition-transform",
                        expanded && "rotate-90"
                      )}
                    />
                  </button>
                </div>

                {expanded && (
                  <div className="ml-6 mt-0.5 space-y-0.5 border-l pl-2">
                    {[...c.exams].reverse().map((e) => {
                      const examActive =
                        pathname === `/classes/${c.id}/exams/${e.id}`
                      return (
                        <Link
                          key={e.id}
                          href={`/classes/${c.id}/exams/${e.id}`}
                          onClick={onNavigate}
                          title={e.title}
                          className={cn(
                            "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors",
                            examActive
                              ? "bg-primary/10 font-medium text-primary"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground"
                          )}
                        >
                          <FileText className="size-3.5 shrink-0" />
                          <span className="truncate">{e.title}</span>
                        </Link>
                      )
                    })}
                    {c.exams.length === 0 && (
                      <p className="px-3 py-1 text-xs text-muted-foreground">
                        暂无考试
                      </p>
                    )}
                  </div>
                )}
              </div>
            )
          })}
          {classes.length === 0 && (
            <p className="px-3 py-2 text-xs text-muted-foreground">
              还没有班级，去工作台创建
            </p>
          )}
          </div>
        </div>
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
      {/* 移动端顶栏：汉堡菜单 + 标题（打印时隐藏） */}
      <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b bg-background px-3 md:hidden print:hidden">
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
        {/* 桌面端侧边栏（打印时隐藏） */}
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-card md:flex print:hidden">
          {navContent()}
        </aside>
        <main className="min-w-0 flex-1 p-4 md:p-6 md:pt-8 lg:p-8 print:p-0">
          {children}
        </main>
      </div>
    </div>
  )
}
