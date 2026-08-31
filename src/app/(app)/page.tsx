import Link from "next/link"
import { ArrowRight, GraduationCap } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { StatCard } from "@/components/stat-card"
import { CreateClassDialog } from "@/components/create-class-dialog"
import {
  countExams,
  countStudents,
  getClasses,
  getRecentExams,
} from "@/lib/supabase/data"

export default async function DashboardPage() {
  const classes = await getClasses()
  const recentExams = await getRecentExams(5)

  const classRows = await Promise.all(
    classes.map(async (c) => {
      const [studentCount, examCount] = await Promise.all([
        countStudents(c.id),
        countExams(c.id),
      ])
      return { ...c, studentCount, examCount }
    })
  )

  const totalStudents = classRows.reduce((s, c) => s + c.studentCount, 0)

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">工作台</h1>
          <p className="text-sm text-muted-foreground">
            欢迎回来，这里是你的班级总览
          </p>
        </div>
        <CreateClassDialog />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard title="班级数" value={String(classes.length)} />
        <StatCard title="学生总数" value={String(totalStudents)} />
        <StatCard title="最近考试" value={String(recentExams.length)} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>我的班级</CardTitle>
        </CardHeader>
        <CardContent>
          {classRows.length === 0 ? (
            <div className="flex flex-col items-center gap-4 py-14 text-center">
              <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                <GraduationCap className="size-6 text-muted-foreground" />
              </div>
              <div className="space-y-1">
                <p className="font-medium">还没有班级</p>
                <p className="text-sm text-muted-foreground">
                  先创建一个班级，然后导入学生和成绩开始分析
                </p>
              </div>
              <CreateClassDialog />
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {classRows.map((c) => (
                <Link
                  key={c.id}
                  href={`/classes/${c.id}`}
                  className="flex items-center justify-between rounded-lg border p-4 transition-colors hover:bg-muted/50"
                >
                  <div>
                    <div className="font-medium">{c.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {c.studentCount} 名学生 · {c.examCount} 次考试
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {c.grade && <Badge variant="secondary">{c.grade}</Badge>}
                    <ArrowRight className="size-4 text-muted-foreground" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {recentExams.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>最近考试</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentExams.map((exam) => (
              <Link
                key={exam.id}
                href={`/classes/${exam.classId}/exams/${exam.id}`}
                className="block rounded-lg border p-3 text-sm transition-colors hover:bg-muted/50 sm:flex sm:items-center sm:justify-between"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{exam.title}</span>
                  <Badge variant="outline" className="text-muted-foreground">
                    {exam.className}
                  </Badge>
                </div>
                <div className="mt-1 text-muted-foreground sm:mt-0">
                  {exam.exam_date ?? "—"} · 总分均分{" "}
                  {exam.mean ? exam.mean.toFixed(1) : "—"}
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
