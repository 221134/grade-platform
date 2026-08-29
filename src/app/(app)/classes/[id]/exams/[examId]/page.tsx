import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Download } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
import {
  classInfo,
  exams,
  students,
  subjectScore,
  subjectScores,
  subjects,
  totalScore,
  totalScores,
} from "@/lib/mock/data"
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
  const { examId } = await params
  const exam = exams.find((e) => e.id === examId)
  if (!exam) notFound()

  const totals = totalScores(exam.id)
  const totalStats = basicStats(totals)
  const totalFull = subjects.reduce((sum, s) => sum + s.fullScore, 0)

  const subjectRows = subjects.map((sub) => {
    const vals = subjectScores(exam.id, sub.name)
    const st = basicStats(vals)
    const rate = rateStats(vals, sub.fullScore)
    return { name: sub.name, full: sub.fullScore, ...st, ...rate }
  })
  const totalRate = rateStats(totals, totalFull)

  const ranked = competitionRank(
    students.map((st) => ({
      id: st.id,
      name: st.name,
      no: st.no,
      value: totalScore(exam.id, st.id),
    }))
  )

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <Link
            href={`/classes/${classInfo.id}`}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            返回班级
          </Link>
          <h1 className="flex items-center gap-2 text-2xl font-semibold">
            {exam.title}
            <Badge variant="secondary">{classInfo.name}</Badge>
          </h1>
          <p className="text-sm text-muted-foreground">
            考试日期：{exam.date}
          </p>
        </div>
        <Button variant="outline" disabled title="接入数据库后开放">
          <Download className="size-4" />
          导出报告
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard title="参考人数" value={String(totalStats.count)} />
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
                subject: s.name,
                均分: Number(
                  basicStats(subjectScores(exam.id, s.name)).mean.toFixed(1)
                ),
              }))}
              xKey="subject"
              yKey="均分"
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>成绩排名（按总分）</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>排名</TableHead>
                <TableHead>姓名</TableHead>
                <TableHead>学号</TableHead>
                {subjects.map((s) => (
                  <TableHead key={s.name}>{s.name}</TableHead>
                ))}
                <TableHead>总分</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ranked.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.rank}</TableCell>
                  <TableCell>{row.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.no}
                  </TableCell>
                  {subjects.map((s) => (
                    <TableCell key={s.name}>
                      {subjectScore(exam.id, row.id, s.name)}
                    </TableCell>
                  ))}
                  <TableCell className="font-semibold">{row.value}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
