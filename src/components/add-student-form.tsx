"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Plus } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function AddStudentForm({ classId }: { classId: string }) {
  const router = useRouter()
  const [no, setNo] = useState("")
  const [name, setName] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleAdd() {
    if (!no.trim() || !name.trim()) {
      setError("学号和姓名都要填写")
      return
    }
    setError(null)
    setLoading(true)
    const supabase = createClient()
    const { error } = await supabase.from("students").insert({
      class_id: classId,
      student_no: no.trim(),
      name: name.trim(),
    })
    setLoading(false)
    if (error) {
      setError(error.message)
      return
    }
    setNo("")
    setName("")
    router.refresh()
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <span className="text-xs text-muted-foreground">学号</span>
          <Input
            className="w-40"
            placeholder="如：2025001"
            value={no}
            onChange={(e) => setNo(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <span className="text-xs text-muted-foreground">姓名</span>
          <Input
            className="w-40"
            placeholder="如：张三"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <Button onClick={handleAdd} disabled={loading}>
          <Plus className="size-4" />
          添加
        </Button>
      </div>
      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
