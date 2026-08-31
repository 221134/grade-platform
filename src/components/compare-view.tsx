"use client"

import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { GroupedBarChart, MultiLineChart } from "@/components/charts"
import { cn } from "@/lib/utils"

interface ExamLite {
  id: string
  title: string
  date: string
}
interface StudentLite {
  id: string
  name: string
  no: string
}

export interface CompareData {
  exams: ExamLite[]
  subjects: string[]
  subjectFullByExam: Record<string, Record<string, number>> // examId -> 科目 -> 该次考试满分
  subjectMeans: Record<string, number[]> // examId -> 每科均分（与 subjects 顺序对应）
  totals: Record<string, Record<string, number>> // examId -> studentId -> 总分
  totalMeans: Record<string, number> // examId -> 班级总分均分
  students: StudentLite[]
}

export function CompareView({
  exams,
  subjects,
  subjectFullByExam,
  subjectMeans,
  totals,
  totalMeans,
  students,
}: CompareData) {
  const [selected, setSelected] = useState<string[]>(exams.map((e) => e.id))
  const selectedExams = exams.filter((e) => selected.includes(e.id))

  const toggle = (id: string) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )

  const subjectData = subjects.map((name, si) => {
    const row: Record<string, string | number> = { subject: name }
    for (const e of selectedExams) row[e.title] = subjectMeans[e.id]?.[si] ?? 0
    return row
  })

  const trendData = selectedExams.map((e) => ({
    exam: e.title,
    总分均分: totalMeans[e.id] ?? 0,
  }))

  // 满分说明按当前勾选的考试动态计算；同科目满分不同时并列展示
  const fullNote = subjects
    .map((s) => {
      const vals = [
        ...new Set(
          selectedExams
            .map((e) => subjectFullByExam[e.id]?.[s])
            .filter((v): v is number => v != null)
        ),
      ]
      if (vals.length === 0) return `${s} 满分 —`
      return vals.length === 1
        ? `${s} 满分 ${vals[0]}`
        : `${s} 满分 ${vals.join(" / ")}`
    })
    .join("　")

  const deltaRows = students
    .map((st) => {
      const values = selectedExams.map((e) => totals[e.id]?.[st.id] ?? null)
      const first = values.find((v) => v !== null)
      const last = [...values].reverse().find((v) => v !== null)
      const delta =
        first != null && last != null ? last - first : null
      return { student: st, values, delta }
    })
    .sort((a, b) => (b.delta ?? 0) - (a.delta ?? 0))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        {exams.map((e) => (
          <label key={e.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-[var(--primary)]"
              checked={selected.includes(e.id)}
              onChange={() => toggle(e.id)}
            />
            {e.title}
            <span className="text-xs text-muted-foreground">{e.date}</span>
          </label>
        ))}
      </div>

      {selectedExams.length < 2 ? (
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground">
            请至少勾选 2 次考试进行对比
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>各科均分对比</CardTitle>
                <CardDescription>{fullNote}</CardDescription>
              </CardHeader>
              <CardContent>
                <GroupedBarChart
                  data={subjectData}
                  xKey="subject"
                  series={selectedExams.map((e) => e.title)}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>班级总分均分趋势</CardTitle>
              </CardHeader>
              <CardContent>
                <MultiLineChart
                  data={trendData}
                  xKey="exam"
                  series={["总分均分"]}
                />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>学生总分变化</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>姓名</TableHead>
                    {selectedExams.map((e) => (
                      <TableHead key={e.id}>{e.title}</TableHead>
                    ))}
                    <TableHead>变化</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {deltaRows.map(({ student, values, delta }) => (
                    <TableRow key={student.id}>
                      <TableCell className="font-medium">
                        {student.name}
                      </TableCell>
                      {values.map((v, i) => (
                        <TableCell key={i}>{v ?? "—"}</TableCell>
                      ))}
                      <TableCell>
                        {delta === null ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          <Badge
                            variant="outline"
                            className={cn(
                              delta > 0 &&
                                "border-emerald-200 bg-emerald-50 text-emerald-700",
                              delta < 0 &&
                                "border-red-200 bg-red-50 text-red-700",
                              delta === 0 && "text-muted-foreground"
                            )}
                          >
                            {delta > 0 ? `+${delta}` : delta === 0 ? "持平" : delta}
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
