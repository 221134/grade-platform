import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { MultiLineChart } from "@/components/charts"
import { StatCard } from "@/components/stat-card"
import {
  getClassById,
  getExams,
  getScoresForExams,
  getStudents,
} from "@/lib/supabase/data"
import { analyzeExam } from "@/lib/analysis"
import { basicStats, competitionRank } from "@/lib/stats"

export default async function StudentProfilePage({
  params,
}: {
  params: Promise<{ id: string; studentId: string }>
}) {
  const { id, studentId } = await params
  const classRow = await getClassById(id)
  if (!classRow) notFound()

  const [students, exams] = await Promise.all([getStudents(id), getExams(id)])
  const student = students.find((s) => s.id === studentId)
  if (!student) notFound()

  const scores = await getScoresForExams(exams.map((e) => e.id))
  const classSubjects = [...new Set(scores.map((s) => s.subject))]

  // 每次考试：该生各科分、总分、班级排名（竞赛排名法，口径与报告页一致）
  const perExam = exams.map((exam) => {
    const examScores = scores.filter((s) => s.exam_id === exam.id)
    const analysis = analyzeExam(examScores)
    const ranked = competitionRank(
      students.map((st) => ({
        id: st.id,
        value: analysis.studentTotals[st.id] ?? 0,
      }))
    )
    const subjectVal: Record<string, number | null> = {}
    for (const s of classSubjects) {
      const row = scores.find(
        (x) =>
          x.exam_id === exam.id &&
          x.student_id === studentId &&
          x.subject === s
      )
      subjectVal[s] = row ? Number(row.score) : null
    }
    // 该生是否参加了这次考试（有任何一科成绩行）；
    // 参加了但某科无成绩 = 该科缺考，整场无成绩则可能是入班前的考试，仍显示 —
    const participated = examScores.some((x) => x.student_id === studentId)
    return {
      exam,
      subjectVal,
      participated,
      // 这次考试自己设置的各科满分（不同考试满分可能不同）
      examFull: analysis.subjectFull,
      totalFull: Object.values(analysis.subjectFull).reduce(
        (sum, v) => sum + v,
        0
      ),
      total: analysis.studentTotals[studentId] ?? null,
      rank: ranked.find((r) => r.id === studentId)?.rank ?? null,
      classSize: students.length,
    }
  })

  const attended = perExam.filter((p) => p.total !== null)
  const totalsAttended = attended.map((p) => p.total as number)
  const latest = attended[attended.length - 1]
  const avgTotal = totalsAttended.length
    ? basicStats(totalsAttended).mean
    : 0

  const chartData = attended.map((p) => {
    const row: Record<string, string | number | null> = { exam: p.exam.title }
    // 缺考科目留空（null），折线在此处断开，而不是画成 0 分
    for (const s of classSubjects) row[s] = p.subjectVal[s] ?? null
    return row
  })

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="space-y-1">
        <Link
          href={`/classes/${classRow.id}`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          返回班级
        </Link>
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold">
          {student.name}
          <Badge variant="outline" className="font-normal">
            学号 {student.student_no}
          </Badge>
          <Badge variant="secondary">{classRow.name}</Badge>
        </h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard title="参加考试" value={String(attended.length)} />
        <StatCard
          title="最近总分"
          value={latest ? String(latest.total) : "—"}
          hint={latest?.rank ? `班级第 ${latest.rank} 名 / 共 ${latest.classSize} 人` : undefined}
        />
        <StatCard title="平均总分" value={avgTotal ? avgTotal.toFixed(1) : "—"} />
      </div>

      {attended.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center text-muted-foreground">
            该学生还没有任何成绩记录
          </CardContent>
        </Card>
      ) : (
        <>
          {classSubjects.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>各科成绩走势</CardTitle>
              </CardHeader>
              <CardContent>
                <MultiLineChart
                  data={chartData}
                  xKey="exam"
                  series={classSubjects}
                  height={300}
                />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>历次成绩明细</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>考试</TableHead>
                    <TableHead className="w-28">日期</TableHead>
                    {classSubjects.map((s) => (
                      <TableHead key={s}>{s}</TableHead>
                    ))}
                    <TableHead>总分</TableHead>
                    <TableHead>班级排名</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...perExam].reverse().map((p) => (
                    <TableRow key={p.exam.id}>
                      <TableCell className="font-medium">
                        {p.exam.title}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {p.exam.exam_date ?? "—"}
                      </TableCell>
                      {classSubjects.map((s) => (
                        <TableCell key={s}>
                          {p.subjectVal[s] != null
                            ? `${p.subjectVal[s]} / ${p.examFull[s] ?? "—"}`
                            : p.participated
                              ? "缺考"
                              : "—"}
                        </TableCell>
                      ))}
                      <TableCell className="font-semibold">
                        {p.total != null ? `${p.total} / ${p.totalFull}` : "—"}
                      </TableCell>
                      <TableCell>
                        {p.rank ? `${p.rank} / ${p.classSize}` : "—"}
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
