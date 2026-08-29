import { notFound } from "next/navigation"
import { CompareView } from "@/components/compare-view"
import {
  classInfo,
  exams,
  students,
  subjectScores,
  subjects,
  totalScore,
  totalScores,
} from "@/lib/mock/data"
import { basicStats } from "@/lib/stats"

export default async function ComparePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (id !== classInfo.id) notFound()

  const subjectMeans = Object.fromEntries(
    exams.map((e) => [
      e.id,
      subjects.map(
        (s) =>
          Number(basicStats(subjectScores(e.id, s.name)).mean.toFixed(1))
      ),
    ])
  )
  const totals = Object.fromEntries(
    exams.map((e) => [
      e.id,
      Object.fromEntries(students.map((st) => [st.id, totalScore(e.id, st.id)])),
    ])
  )
  const totalMeans = Object.fromEntries(
    exams.map((e) => [e.id, Number(basicStats(totalScores(e.id)).mean.toFixed(1))])
  )

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">考试对比</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {classInfo.name} · 勾选 2 次以上考试进行对比
        </p>
      </div>
      <CompareView
        exams={exams}
        subjects={subjects.map((s) => s.name)}
        subjectMeans={subjectMeans}
        totals={totals}
        totalMeans={totalMeans}
        students={students}
      />
    </div>
  )
}
