"use client"

import { useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { borderlineStudents, subjectImbalance } from "@/lib/stats"

interface StudentLite {
  id: string
  name: string
  no: string
}

export interface ExamInsightsProps {
  students: StudentLite[]
  subjects: string[]
  /** 科目 -> 满分 */
  subjectFull: Record<string, number>
  /** 实考成绩（缺考学生该科无行，自动不参与计算） */
  scores: { studentId: string; subject: string; score: number }[]
}

// 偏科显示成百分点差值，如 -18%
function pct(v: number) {
  const p = Math.round(v * 100)
  return p > 0 ? `+${p}%` : `${p}%`
}

export function ExamInsights({
  students,
  subjects,
  subjectFull,
  scores,
}: ExamInsightsProps) {
  const [threshold, setThreshold] = useState("0.15")
  const [margin, setMargin] = useState("10")

  const nameById = useMemo(
    () => new Map(students.map((s) => [s.id, s.name])),
    [students]
  )

  const imbalanceRows = useMemo(
    () =>
      subjectImbalance(
        scores.map((s) => ({
          studentId: s.studentId,
          subject: s.subject,
          rate: s.score / (subjectFull[s.subject] || 100),
        })),
        Number(threshold)
      ),
    [scores, subjectFull, threshold]
  )

  const borderlineRows = useMemo(() => {
    const rows: {
      subject: string
      type: "及格临界" | "优秀临界"
      line: number
      members: { name: string; score: number }[]
    }[] = []
    for (const subject of subjects) {
      const full = subjectFull[subject] || 100
      const subjectScores = scores.filter((s) => s.subject === subject)
      const { pass, excellent } = borderlineStudents(
        subjectScores.map((s) => ({
          studentId: s.studentId,
          name: nameById.get(s.studentId) ?? "未知",
          score: s.score,
        })),
        full,
        Number(margin)
      )
      if (pass.length > 0) {
        rows.push({
          subject,
          type: "及格临界",
          line: Math.ceil(full * 0.6),
          members: pass,
        })
      }
      if (excellent.length > 0) {
        rows.push({
          subject,
          type: "优秀临界",
          line: Math.ceil(full * 0.85),
          members: excellent,
        })
      }
    }
    return rows
  }, [subjects, subjectFull, scores, margin, nameById])

  return (
    <Card>
      <CardHeader>
        <CardTitle>学情洞察</CardTitle>
        <CardDescription>按当前考试的实考成绩计算，缺考不计入</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="imbalance">
          <TabsList>
            <TabsTrigger value="imbalance">偏科预警</TabsTrigger>
            <TabsTrigger value="borderline">临界生名单</TabsTrigger>
          </TabsList>

          <TabsContent value="imbalance" className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">预警阈值：</span>
              <Select value={threshold} onValueChange={setThreshold}>
                <SelectTrigger className="w-44" aria-label="偏科预警阈值">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0.1">差 10 个百分点</SelectItem>
                  <SelectItem value="0.15">差 15 个百分点</SelectItem>
                  <SelectItem value="0.2">差 20 个百分点</SelectItem>
                  <SelectItem value="0.25">差 25 个百分点</SelectItem>
                </SelectContent>
              </Select>
              <span className="text-xs text-muted-foreground">
                弱科/强科 = 单科得分率比该生各科平均水平低/高超过阈值
              </span>
            </div>
            {imbalanceRows.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                没有发现明显偏科的学生
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-28">学生</TableHead>
                      <TableHead>弱科（偏科预警）</TableHead>
                      <TableHead>强科（优势科目）</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {imbalanceRows.map((row) => (
                      <TableRow key={row.studentId}>
                        <TableCell className="font-medium">
                          {nameById.get(row.studentId) ?? "未知"}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1.5">
                            {row.weak.length === 0 ? (
                              <span className="text-sm text-muted-foreground">—</span>
                            ) : (
                              row.weak.map((d) => (
                                <Badge
                                  key={d.subject}
                                  variant="outline"
                                  className="border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400"
                                >
                                  {d.subject} {pct(d.deviation)}
                                </Badge>
                              ))
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1.5">
                            {row.strong.length === 0 ? (
                              <span className="text-sm text-muted-foreground">—</span>
                            ) : (
                              row.strong.map((d) => (
                                <Badge
                                  key={d.subject}
                                  variant="outline"
                                  className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400"
                                >
                                  {d.subject} {pct(d.deviation)}
                                </Badge>
                              ))
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          <TabsContent value="borderline" className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">临界范围：</span>
              <Select value={margin} onValueChange={setMargin}>
                <SelectTrigger className="w-40" aria-label="临界分差范围">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="5">距线 5 分以内</SelectItem>
                  <SelectItem value="10">距线 10 分以内</SelectItem>
                  <SelectItem value="15">距线 15 分以内</SelectItem>
                  <SelectItem value="20">距线 20 分以内</SelectItem>
                </SelectContent>
              </Select>
              <span className="text-xs text-muted-foreground">
                及格线 = 满分×60%，优秀线 = 满分×85%；临界 = 差一点达线，可重点关注
              </span>
            </div>
            {borderlineRows.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                没有处于临界线附近的学生
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-24">科目</TableHead>
                      <TableHead className="w-32">类型</TableHead>
                      <TableHead className="w-24">临界线</TableHead>
                      <TableHead>学生（成绩）</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {borderlineRows.map((row) => (
                      <TableRow key={`${row.subject}-${row.type}`}>
                        <TableCell className="font-medium">{row.subject}</TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              row.type === "及格临界"
                                ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-400"
                                : "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-400"
                            }
                          >
                            {row.type}
                          </Badge>
                        </TableCell>
                        <TableCell>{row.line} 分</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
                            {row.members.map((m) => (
                              <span key={m.name}>
                                {m.name}
                                <span className="text-muted-foreground">
                                  （{m.score}）
                                </span>
                              </span>
                            ))}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
