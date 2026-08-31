"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

// 考试的「修改名称 / 删除」操作，班级页表格与报告页头部共用
export function ExamActions({
  classId,
  examId,
  title,
}: {
  classId: string
  examId: string
  title: string
}) {
  const router = useRouter()
  const [renameOpen, setRenameOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [name, setName] = useState(title)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleRename() {
    if (!name.trim()) {
      setError("考试名称不能为空")
      return
    }
    setError(null)
    setSaving(true)
    const supabase = createClient()
    const { error } = await supabase
      .from("exams")
      .update({ title: name.trim() })
      .eq("id", examId)
    setSaving(false)
    if (error) {
      setError(error.message)
      return
    }
    setRenameOpen(false)
    router.refresh()
  }

  async function handleDelete() {
    setSaving(true)
    const supabase = createClient()
    const { error } = await supabase.from("exams").delete().eq("id", examId)
    setSaving(false)
    if (error) {
      setError(error.message)
      return
    }
    setDeleteOpen(false)
    router.push(`/classes/${classId}`)
    router.refresh()
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="考试操作">
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onSelect={() => {
              setName(title)
              setError(null)
              setRenameOpen(true)
            }}
          >
            <Pencil className="size-4" />
            修改名称
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              setError(null)
              setDeleteOpen(true)
            }}
            className="text-destructive focus:text-destructive"
          >
            <Trash2 className="size-4" />
            删除考试
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>修改考试名称</DialogTitle>
            <DialogDescription>改名后报告页与对比页同步更新。</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="exam-title">考试名称</Label>
            <Input
              id="exam-title"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            {error && (
              <p className="text-sm text-red-600" role="alert">
                {error}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button onClick={handleRename} disabled={saving}>
              {saving ? "保存中…" : "保存"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除考试「{title}」？</AlertDialogTitle>
            <AlertDialogDescription>
              这次考试的全部成绩记录将一并删除，操作不可恢复。
            </AlertDialogDescription>
            {error && (
              <p className="text-sm text-red-600" role="alert">
                {error}
              </p>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                handleDelete()
              }}
              disabled={saving}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {saving ? "删除中…" : "确认删除"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
