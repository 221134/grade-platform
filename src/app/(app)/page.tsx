import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { StatCard } from "@/components/stat-card"
import { classInfo, exams, students, totalScores } from "@/lib/mock/data"
import { basicStats } from "@/lib/stats"

export default function DashboardPage() {
  const latest = exams[exams.length - 1]

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">工作台</h1>
        <p className="text-sm text-muted-foreground">王老师，欢迎回来</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard title="班级数" value="1" />
        <StatCard title="学生总数" value={String(students.length)} />
        <StatCard title="本学期考试" value={String(exams.length)} />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>我的班级</CardTitle>
          <Button asChild variant="outline" size="sm">
            <Link href={`/classes/${classInfo.id}`}>进入班级</Link>
          </Button>
        </CardHeader>
        <CardContent>
          <Link
            href={`/classes/${classInfo.id}`}
            className="flex items-center justify-between rounded-lg border p-4 transition-colors hover:bg-muted/50"
          >
            <div>
              <div className="font-medium">{classInfo.name}</div>
              <div className="text-sm text-muted-foreground">
                {students.length} 名学生 · {exams.length} 次考试
              </div>
            </div>
            <Badge variant="secondary">{classInfo.grade}</Badge>
          </Link>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>最近考试</CardTitle>
          <Button asChild variant="outline" size="sm">
            <Link href={`/classes/${classInfo.id}/exams/${latest.id}`}>
              查看最新报告
              <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-2">
          {[...exams].reverse().map((exam) => {
            const st = basicStats(totalScores(exam.id))
            return (
              <Link
                key={exam.id}
                href={`/classes/${classInfo.id}/exams/${exam.id}`}
                className="flex items-center justify-between rounded-lg border p-3 text-sm transition-colors hover:bg-muted/50"
              >
                <div className="font-medium">{exam.title}</div>
                <div className="text-muted-foreground">
                  {exam.date} · 总分均分 {st.mean.toFixed(1)}
                </div>
              </Link>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}
