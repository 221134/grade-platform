import { BarChart3 } from "lucide-react"
import { AuthForm } from "@/components/auth-form"

export default function RegisterPage() {
  return (
    <div className="w-full max-w-sm space-y-6">
      <div className="space-y-2 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary/10">
          <BarChart3 className="size-6 text-primary" />
        </div>
        <h1 className="text-2xl font-semibold">成绩分析平台</h1>
        <p className="text-sm text-muted-foreground">创建教师账号</p>
      </div>
      <AuthForm mode="register" />
    </div>
  )
}
