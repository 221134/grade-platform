"use client"

import { useState } from "react"
import { Copy, Loader2, RefreshCw, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

// 报告页的 AI 分析点评卡片：调后端接口生成，不在前端暴露任何密钥
export function AiCommentCard({
  classId,
  examId,
}: {
  classId: string
  examId: string
}) {
  const [comment, setComment] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  async function handleGenerate() {
    setError(null)
    setCopied(false)
    setLoading(true)
    try {
      const res = await fetch(
        `/api/classes/${classId}/exams/${examId}/comment`,
        { method: "POST" }
      )
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? "生成失败，请稍后重试")
        return
      }
      setComment(data.comment)
    } catch {
      setError("网络异常，请稍后重试")
    } finally {
      setLoading(false)
    }
  }

  async function handleCopy() {
    if (!comment) return
    await navigator.clipboard.writeText(comment)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>AI 分析点评</CardTitle>
        <CardDescription>
          根据本次考试统计自动生成，仅供教学参考
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            正在生成，思考型模型约需 30~90 秒，请稍候…
          </div>
        ) : (
          <>
            {!comment && (
              <Button onClick={handleGenerate}>
                <Sparkles className="size-4" />
                生成点评
              </Button>
            )}
            {comment && (
              <>
                <p className="whitespace-pre-wrap text-sm leading-6">
                  {comment}
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={handleCopy}>
                    <Copy className="size-4" />
                    {copied ? "已复制" : "复制"}
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleGenerate}>
                    <RefreshCw className="size-4" />
                    重新生成
                  </Button>
                </div>
              </>
            )}
          </>
        )}
        {error && (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
