import { AppShell } from "@/components/app-shell"
import { createClient } from "@/lib/supabase/server"
import { getClasses } from "@/lib/supabase/data"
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

  return (
    <AppShell user={user} classes={classes}>
      {children}
    </AppShell>
  )
}
