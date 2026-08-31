import { AppShell } from "@/components/app-shell"
import { createClient } from "@/lib/supabase/server"
import { getClasses, getExams } from "@/lib/supabase/data"
import { redirect } from "next/navigation"

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  const classes = await getClasses()
  // 每个班带上考试列表，侧边栏班级项可展开显示
  const classesWithExams = await Promise.all(
    classes.map(async (c) => ({ ...c, exams: await getExams(c.id) }))
  )

  return (
    <AppShell user={user} classes={classesWithExams}>
      {children}
    </AppShell>
  )
}
