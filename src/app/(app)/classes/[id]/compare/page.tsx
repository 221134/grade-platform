import { notFound } from "next/navigation"
import { CompareView } from "@/components/compare-view"
import { getClassById, getExams, getScoresForExams, getStudents } from "@/lib/supabase/data"
import { analyzeExam } from "@/lib/analysis"
import { basicStats } from "@/lib/stats"

export default async function ComparePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const classRow = await getClassById(id)
  if (!classRow) notFound()

  const [exams, students] = await Promise.all([getExams(id), getStudents(id)])
  const scores = await getScoresForExams(exams.map((e) => e.id))

  // 按考试分组分析
  const byExam = new Map<string, ReturnType<typeof analyzeExam>>()
  for (const exam of exams) {
    byExam.set(
      exam.id,
      analyzeExam(scores.filter((s) => s.exam_id === exam.id))
    )
  }

  const allSubjects = [...new Set(scores.map((s) => s.subject))]

  // 各科满分取最近一次含该科目考试的满分（exams 按日期升序，后写覆盖）
  const subjectFull: Record<string, number> = {}
  for (const exam of exams) {
    const a = byExam.get(exam.id)!
    for (const s of Object.keys(a.subjectFull)) subjectFull[s] = a.subjectFull[s]
  }

  const subjectMeans: Record<string, number[]> = {}
  const totals: Record<string, Record<string, number>> = {}
  const totalMeans: Record<string, number> = {}

  for (const exam of exams) {
    const a = byExam.get(exam.id)!
    subjectMeans[exam.id] = allSubjects.map(
      (s) => Number(basicStats(a.subjectScores[s] ?? []).mean.toFixed(1)) || 0
    )
    totals[exam.id] = a.studentTotals
    const all = Object.values(a.studentTotals)
    totalMeans[exam.id] = all.length
      ? Number(basicStats(all).mean.toFixed(1))
      : 0
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">考试对比</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {classRow.name} · 勾选 2 次以上考试进行对比
        </p>
      </div>
      {exams.length < 2 ? (
        <div className="py-16 text-center">
          <p className="font-medium">至少需要 2 次考试才能对比</p>
          <p className="mt-1 text-sm text-muted-foreground">
            先去班级页导入成绩吧
          </p>
        </div>
      ) : (
        <CompareView
          exams={exams.map((e) => ({
            id: e.id,
            title: e.title,
            date: e.exam_date ?? "",
          }))}
          subjects={allSubjects}
          subjectFull={subjectFull}
          subjectMeans={subjectMeans}
          totals={totals}
          totalMeans={totalMeans}
          students={students.map((s) => ({
            id: s.id,
            name: s.name,
            no: s.student_no,
          }))}
        />
      )}
    </div>
  )
}
