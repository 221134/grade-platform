import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PrintButton } from "@/components/print-button"
import {
  getClassById,
  getExams,
  getScoresForExams,
  getStudents,
} from "@/lib/supabase/data"
import { analyzeExam, findAbsences } from "@/lib/analysis"
import { basicStats, competitionRank } from "@/lib/stats"

// 个人成绩单打印视图：每位学生一页（A4），家长会裁发用
// 打印时通过 print: 变体隐藏工具条与侧边栏，卡片强制白底黑字（深色模式下也按纸张呈现）
export default async function PrintReportCardsPage({
  params,
}: {
  params: Promise<{ id: string; examId: string }>
}) {
  const { id, examId } = await params
  const classRow = await getClassById(id)
  if (!classRow) notFound()

  const [exams, students] = await Promise.all([getExams(id), getStudents(id)])
  const exam = exams.find((e) => e.id === examId)
  if (!exam) notFound()

  const scores = await getScoresForExams([examId])
  const analysis = analyzeExam(scores)
  const { subjects, subjectFull, subjectScores, studentTotals } = analysis
  const absence = findAbsences(
    scores,
    students.map((s) => s.id)
  )

  if (subjects.length === 0) {
    return (
      <div className="mx-auto max-w-4xl py-16 text-center">
        <p className="font-medium">这次考试还没有成绩数据，无法打印成绩单</p>
        <Button asChild variant="outline" className="mt-4">
          <Link href={`/classes/${classRow.id}/exams/${exam.id}`}>返回报告</Link>
        </Button>
      </div>
    )
  }

  // 各科班级均分与单科排名（只算实考成绩，缺考不占名次）
  const subjectMean: Record<string, number> = {}
  const subjectRank = new Map<string, Map<string, number>>() // 科目 -> 学生 -> 名次
  for (const s of subjects) {
    subjectMean[s] = basicStats(subjectScores[s]).mean
    const ranked = competitionRank(
      scores
        .filter((x) => x.subject === s)
        .map((x) => ({ id: x.student_id, value: Number(x.score) }))
    )
    subjectRank.set(s, new Map(ranked.map((r) => [r.id, r.rank])))
  }

  // 总分排名（实考者）
  const totalRanked = competitionRank(
    students
      .filter((st) => absence.participants.has(st.id))
      .map((st) => ({ id: st.id, value: studentTotals[st.id] ?? 0 }))
  )
  const totalRankById = new Map(totalRanked.map((r) => [r.id, r.rank]))
  const totalFull = subjects.reduce((sum, s) => sum + (subjectFull[s] ?? 0), 0)

  const participants = students.filter((st) => absence.participants.has(st.id))
  const scoreByKey = new Map(
    scores.map((s) => [`${s.student_id}|${s.subject}`, Number(s.score)])
  )

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* 工具条（打印时隐藏） */}
      <div className="space-y-1 print:hidden">
        <Link
          href={`/classes/${classRow.id}/exams/${exam.id}`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          返回报告
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">打印成绩单</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {classRow.name} · {exam.title}　每位学生一页，共{" "}
              {participants.length} 页
              {absence.fullAbsentees.length > 0 &&
                `；${absence.fullAbsentees.length} 名学生整场缺考，未生成`}
            </p>
          </div>
          <PrintButton />
        </div>
      </div>

      {/* 成绩单卡片：一学生一页；打印时去掉屏幕装饰 */}
      {participants.map((st) => {
        const rank = totalRankById.get(st.id)
        return (
          <div
            key={st.id}
            className="mx-auto w-full max-w-3xl break-after-page rounded-lg border bg-white p-8 text-neutral-900 shadow-sm last:break-after-auto print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none"
          >
            <div className="text-center">
              <h2 className="text-xl font-bold tracking-widest">个人成绩单</h2>
              <p className="mt-1 text-sm text-neutral-500">
                {classRow.name} · {exam.title}
                {exam.exam_date ? `（${exam.exam_date}）` : ""}
              </p>
            </div>

            <div className="mt-5 flex flex-wrap gap-x-8 gap-y-1 text-sm">
              <span>
                姓名：<span className="text-base font-semibold">{st.name}</span>
              </span>
              <span>学号：{st.student_no}</span>
              <span>
                班级排名：第 {rank} 名 / 共 {participants.length} 人
              </span>
            </div>

            <table className="mt-4 w-full border-collapse text-sm">
              <thead>
                <tr>
                  {["科目", "成绩", "满分", "班级均分", "单科排名"].map((h) => (
                    <th
                      key={h}
                      className="border border-neutral-300 bg-neutral-100 px-3 py-1.5 text-left font-medium"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {subjects.map((s) => {
                  const score = scoreByKey.get(`${st.id}|${s}`)
                  return (
                    <tr key={s}>
                      <td className="border border-neutral-300 px-3 py-1.5">
                        {s}
                      </td>
                      <td className="border border-neutral-300 px-3 py-1.5 font-semibold">
                        {score != null ? score : "缺考"}
                      </td>
                      <td className="border border-neutral-300 px-3 py-1.5">
                        {subjectFull[s] ?? "—"}
                      </td>
                      <td className="border border-neutral-300 px-3 py-1.5">
                        {subjectMean[s]?.toFixed(1)}
                      </td>
                      <td className="border border-neutral-300 px-3 py-1.5">
                        {score != null ? subjectRank.get(s)?.get(st.id) : "—"}
                      </td>
                    </tr>
                  )
                })}
                <tr className="font-semibold">
                  <td className="border border-neutral-300 px-3 py-1.5">总分</td>
                  <td className="border border-neutral-300 px-3 py-1.5">
                    {studentTotals[st.id] ?? 0}
                  </td>
                  <td className="border border-neutral-300 px-3 py-1.5">
                    {totalFull}
                  </td>
                  <td className="border border-neutral-300 px-3 py-1.5">—</td>
                  <td className="border border-neutral-300 px-3 py-1.5">
                    第 {rank} 名
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="mt-10 flex justify-between text-sm text-neutral-600 print:mt-12">
              <span>家长签名：__________________</span>
              <span>日期：__________________</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
