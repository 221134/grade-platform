import Link from "next/link"
import { notFound } from "next/navigation"
import { ClipboardList, Users2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AddStudentForm } from "@/components/add-student-form"
import { DeleteClassButton } from "@/components/delete-class-button"
import { DeleteStudentButton } from "@/components/delete-student-button"
import { ExamActions } from "@/components/exam-actions"
import {
  getClassById,
  getExams,
  getScoresForExams,
  getStudents,
} from "@/lib/supabase/data"
import { analyzeExam, findAbsences } from "@/lib/analysis"
import { basicStats } from "@/lib/stats"

export default async function ClassPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const classRow = await getClassById(id)
  if (!classRow) notFound()

  const [students, exams] = await Promise.all([
    getStudents(id),
    getExams(id),
  ])

  // 每个考试的总分均分与实考人数（长表聚合；缺考生不计入参考人数）
  const scores = await getScoresForExams(exams.map((e) => e.id))
  const means = new Map<string, number>()
  const participantCounts = new Map<string, number>()
  for (const exam of exams) {
    const examScores = scores.filter((s) => s.exam_id === exam.id)
    const totals = Object.values(analyzeExam(examScores).studentTotals)
    means.set(exam.id, totals.length ? basicStats(totals).mean : 0)
    participantCounts.set(
      exam.id,
      findAbsences(
        examScores,
        students.map((s) => s.id)
      ).participants.size
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold">
            {classRow.name}
            {classRow.grade && (
              <Badge variant="secondary">{classRow.grade}</Badge>
            )}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {students.length} 名学生 · {exams.length} 次考试
          </p>
        </div>
        <div className="flex gap-2">
          <DeleteClassButton
            classId={classRow.id}
            className={classRow.name}
          />
          <Button asChild variant="outline">
            <Link href={`/classes/${classRow.id}/compare`}>
              <Users2 className="size-4" />
              考试对比
            </Link>
          </Button>
          <Button asChild>
            <Link href={`/classes/${classRow.id}/import`}>
              <ClipboardList className="size-4" />
              导入成绩
            </Link>
          </Button>
        </div>
      </div>

      <Tabs defaultValue="exams">
        <TabsList>
          <TabsTrigger value="exams">考试列表</TabsTrigger>
          <TabsTrigger value="students">学生名单</TabsTrigger>
        </TabsList>

        <TabsContent value="exams">
          <Card>
            <CardContent className="pt-6">
              {exams.length === 0 ? (
                <div className="py-14 text-center">
                  <p className="font-medium">还没有考试记录</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    点击右上角「导入成绩」，上传 Excel 后自动生成考试
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>考试</TableHead>
                      <TableHead>日期</TableHead>
                      <TableHead>参考人数</TableHead>
                      <TableHead>总分均分</TableHead>
                      <TableHead className="text-right">操作</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...exams].reverse().map((exam) => (
                      <TableRow key={exam.id}>
                        <TableCell className="font-medium">
                          {exam.title}
                        </TableCell>
                        <TableCell>{exam.exam_date ?? "—"}</TableCell>
                        <TableCell>{participantCounts.get(exam.id) ?? 0}</TableCell>
                        <TableCell>
                          {means.get(exam.id) ? means.get(exam.id)!.toFixed(1) : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button asChild variant="outline" size="sm">
                              <Link
                                href={`/classes/${classRow.id}/exams/${exam.id}`}
                              >
                                查看报告
                              </Link>
                            </Button>
                            <ExamActions
                              classId={classRow.id}
                              examId={exam.id}
                              title={exam.title}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="students">
          <Card>
            <CardContent className="space-y-4 pt-6">
              <AddStudentForm classId={classRow.id} />
              {students.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  还没有学生，用上面的表单添加，或导入成绩时自动建立学生档案
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>学号</TableHead>
                      <TableHead>姓名</TableHead>
                      <TableHead className="text-right">操作</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.map((student) => (
                      <TableRow key={student.id}>
                        <TableCell className="text-muted-foreground">
                          {student.student_no}
                        </TableCell>
                      <TableCell className="font-medium">
                        <Link
                          href={`/classes/${classRow.id}/students/${student.id}`}
                          className="hover:text-primary hover:underline"
                        >
                          {student.name}
                        </Link>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end">
                          <DeleteStudentButton
                            studentId={student.id}
                            studentName={student.name}
                          />
                        </div>
                      </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
