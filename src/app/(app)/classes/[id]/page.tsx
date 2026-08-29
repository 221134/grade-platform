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
import { classInfo, exams, students, totalScores } from "@/lib/mock/data"
import { basicStats } from "@/lib/stats"

export default async function ClassPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (id !== classInfo.id) notFound()

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold">
            {classInfo.name}
            <Badge variant="secondary">{classInfo.grade}</Badge>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {students.length} 名学生 · {exams.length} 次考试
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href={`/classes/${classInfo.id}/compare`}>
              <Users2 className="size-4" />
              考试对比
            </Link>
          </Button>
          <Button disabled title="接入数据库后开放">
            <ClipboardList className="size-4" />
            录入成绩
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
                  {[...exams].reverse().map((exam) => {
                    const st = basicStats(totalScores(exam.id))
                    return (
                      <TableRow key={exam.id}>
                        <TableCell className="font-medium">
                          {exam.title}
                        </TableCell>
                        <TableCell>{exam.date}</TableCell>
                        <TableCell>{st.count}</TableCell>
                        <TableCell>{st.mean.toFixed(1)}</TableCell>
                        <TableCell className="text-right">
                          <Button asChild variant="outline" size="sm">
                            <Link
                              href={`/classes/${classInfo.id}/exams/${exam.id}`}
                            >
                              查看报告
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="students">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>学号</TableHead>
                    <TableHead>姓名</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {students.map((student) => (
                    <TableRow key={student.id}>
                      <TableCell className="text-muted-foreground">
                        {student.no}
                      </TableCell>
                      <TableCell className="font-medium">
                        {student.name}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
