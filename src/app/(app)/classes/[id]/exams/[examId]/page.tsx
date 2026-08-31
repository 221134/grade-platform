import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Download, Printer } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { SimpleBarChart } from "@/components/charts"
import { StatCard } from "@/components/stat-card"
import { ExamActions } from "@/components/exam-actions"
import { AiCommentCard } from "@/components/ai-comment-card"
import { ExamInsights } from "@/components/exam-insights"
import { getClassById, getExams, getScoresForExams, getStudents } from "@/lib/supabase/data"
import { analyzeExam, findAbsences } from "@/lib/analysis"
import {
  bandDistribution,
  basicStats,
  competitionRank,
  rateStats,
} from "@/lib/stats"

export default async function ExamReportPage({
  params,
}: {
  params: Promise<{ id: string; examId: string }>
}) {
  const { id, examId } = await params
  const classRow = await getClassById(id)
  if (!classRow) notFound()

  const [exams, students] = await Promise.all([
    getExams(id),
    getStudents(id),
  ])
  const exam = exams.find((e) => e.id === examId)
  if (!exam) notFound()

  const scores = await getScoresForExams([examId])
  const analysis = analyzeExam(scores)
  const { subjects, subjectFull, subjectScores, studentTotals } = analysis
  // 缺考判定（空白成绩不写库，名单内无该科成绩行即缺考）
  const absence = findAbsences(
    scores,
    students.map((s) => s.id)
  )

  // 无成绩时给出空提示
  if (subjects.length === 0) {
    return (
      <div className="mx-auto max-w-4xl py-16 text-center">
        <p className="font-medium">这次考试还没有成绩数据</p>
        <p className="mt-1 text-sm text-muted-foreground">
          请先到班级页导入成绩，或确认考试已关联成绩
        </p>
        <Button asChild variant="outline" className="mt-4">
          <Link href={`/classes/${classRow.id}`}>返回班级</Link>
        </Button>
      </div>
    )
  }

  const totals = Object.values(studentTotals)
  const totalStats = basicStats(totals)
  const totalFull = subjects.reduce((sum, s) => sum + (subjectFull[s] ?? 0), 0)

  const subjectRows = subjects.map((name) => {
    const vals = subjectScores[name]
    const st = basicStats(vals)
    const rate = rateStats(vals, subjectFull[name] ?? 100)
    return { name, full: subjectFull[name] ?? 100, ...st, ...rate }
  })
  const totalRate = rateStats(totals, totalFull)

  const studentById = new Map(students.map((s) => [s.id, s]))
  const scoreByKey = new Map(
    scores.map((s) => [`${s.student_id}|${s.subject}`, Number(s.score)])
  )
  // 只有参加考试的学生参与排名；整场缺考的单独列在表尾
  const ranked = competitionRank(
    students
      .filter((st) => absence.participants.has(st.id))
      .map((st) => ({
        id: st.id,
        name: st.name,
        no: st.student_no,
        value: studentTotals[st.id] ?? 0,
      }))
  )

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <Link
            href={`/classes/${classRow.id}`}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            返回班级
          </Link>
          <h1 className="flex items-center gap-2 text-2xl font-semibold">
            {exam.title}
            <Badge variant="secondary">{classRow.name}</Badge>
          </h1>
          <p className="text-sm text-muted-foreground">
            考试日期：{exam.exam_date ?? "—"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ExamActions
            classId={classRow.id}
            examId={exam.id}
            title={exam.title}
          />
          <Button asChild variant="outline">
            <Link href={`/classes/${classRow.id}/exams/${exam.id}/print`}>
              <Printer className="size-4" />
              打印成绩单
            </Link>
          </Button>
          <Button asChild variant="outline">
            <a href={`/api/classes/${classRow.id}/exams/${exam.id}/export`}>
              <Download className="size-4" />
              导出报告
            </a>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard
          title="参考人数"
          value={String(absence.participants.size)}
          hint={
            absence.fullAbsentees.length > 0
              ? `缺考 ${absence.fullAbsentees.length} 人`
              : undefined
          }
        />
        <StatCard title="总分均分" value={totalStats.mean.toFixed(1)} />
        <StatCard title="总分中位数" value={totalStats.median.toFixed(1)} />
        <StatCard title="总分最高分" value={String(totalStats.max)} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>各科统计</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>科目</TableHead>
                <TableHead>满分</TableHead>
                <TableHead>均分</TableHead>
                <TableHead>中位数</TableHead>
                <TableHead>最高分</TableHead>
                <TableHead>最低分</TableHead>
                <TableHead>及格率</TableHead>
                <TableHead>优秀率</TableHead>
                <TableHead>缺考</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {subjectRows.map((row) => (
                <TableRow key={row.name}>
                  <TableCell className="font-medium">{row.name}</TableCell>
                  <TableCell>{row.full}</TableCell>
                  <TableCell>{row.mean.toFixed(1)}</TableCell>
                  <TableCell>{row.median.toFixed(1)}</TableCell>
                  <TableCell>{row.max}</TableCell>
                  <TableCell>{row.min}</TableCell>
                  <TableCell>{(row.passRate * 100).toFixed(0)}%</TableCell>
                  <TableCell>{(row.excellentRate * 100).toFixed(0)}%</TableCell>
                  <TableCell>
                    {absence.absentBySubject[row.name]?.length ?? 0}
                  </TableCell>
                </TableRow>
              ))}
              <TableRow className="bg-muted/50 font-medium">
                <TableCell>总分</TableCell>
                <TableCell>{totalFull}</TableCell>
                <TableCell>{totalStats.mean.toFixed(1)}</TableCell>
                <TableCell>{totalStats.median.toFixed(1)}</TableCell>
                <TableCell>{totalStats.max}</TableCell>
                <TableCell>{totalStats.min}</TableCell>
                <TableCell>{(totalRate.passRate * 100).toFixed(0)}%</TableCell>
                <TableCell>
                  {(totalRate.excellentRate * 100).toFixed(0)}%
                </TableCell>
                <TableCell>{absence.fullAbsentees.length}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>总分分数段分布</CardTitle>
          </CardHeader>
          <CardContent>
            <SimpleBarChart
              data={bandDistribution(totals, totalFull, 50)}
              xKey="label"
              yKey="count"
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>各科均分</CardTitle>
          </CardHeader>
          <CardContent>
            <SimpleBarChart
              data={subjects.map((s) => ({
                subject: s,
                均分: Number(basicStats(subjectScores[s]).mean.toFixed(1)),
              }))}
              xKey="subject"
              yKey="均分"
            />
          </CardContent>
        </Card>
      </div>

      <ExamInsights
        students={students.map((s) => ({ id: s.id, name: s.name, no: s.student_no }))}
        subjects={subjects}
        subjectFull={subjectFull}
        scores={scores.map((s) => ({
          studentId: s.student_id,
          subject: s.subject,
          score: Number(s.score),
        }))}
      />

      <AiCommentCard classId={classRow.id} examId={exam.id} />

      <Card>
        <CardHeader>
          <CardTitle>成绩排名（按总分）</CardTitle>
          <CardDescription>
            空白成绩按缺考处理，不计入该科统计与排名
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>排名</TableHead>
                <TableHead>姓名</TableHead>
                <TableHead>学号</TableHead>
                {subjects.map((s) => (
                  <TableHead key={s}>{s}</TableHead>
                ))}
                <TableHead>总分</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ranked.map((row) => {
                const st = studentById.get(row.id)
                return (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.rank}</TableCell>
                    <TableCell>
                      <Link
                        href={`/classes/${classRow.id}/students/${row.id}`}
                        className="hover:text-primary hover:underline"
                      >
                        {st?.name ?? "未知"}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {st?.student_no ?? "—"}
                    </TableCell>
                    {subjects.map((s) => {
                      const score = scoreByKey.get(`${row.id}|${s}`)
                      return (
                        <TableCell key={s}>
                          {score != null ? (
                            score
                          ) : (
                            <Badge
                              variant="outline"
                              className="border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-400"
                            >
                              缺考
                            </Badge>
                          )}
                        </TableCell>
                      )
                    })}
                    <TableCell className="font-semibold">{row.value}</TableCell>
                  </TableRow>
                )
              })}
              {absence.fullAbsentees.map((sid) => {
                const st = studentById.get(sid)
                return (
                  <TableRow key={sid} className="text-muted-foreground">
                    <TableCell>—</TableCell>
                    <TableCell>{st?.name ?? "未知"}</TableCell>
                    <TableCell>{st?.student_no ?? "—"}</TableCell>
                    {subjects.map((s) => (
                      <TableCell key={s}>缺考</TableCell>
                    ))}
                    <TableCell>缺考</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
