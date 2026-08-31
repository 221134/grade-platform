import { NextResponse } from "next/server"
import { getClassById, getExams, getScoresForExams } from "@/lib/supabase/data"
import { analyzeExam } from "@/lib/analysis"
import { bandDistribution, basicStats, rateStats } from "@/lib/stats"
import {
  AiNotConfiguredError,
  generateExamComment,
  type AiExamSummary,
} from "@/lib/ai"

export const dynamic = "force-dynamic"
// AI 生成可能超过默认 10 秒，放宽到 Vercel 免费版上限 60 秒
export const maxDuration = 60

// 生成单次考试的 AI 点评（POST）
// 权限：getClassById 走 RLS，非本人班级返回 null → 404
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string; examId: string }> }
) {
  const { id, examId } = await params
  const classRow = await getClassById(id)
  if (!classRow) {
    return NextResponse.json({ error: "班级不存在或无权访问" }, { status: 404 })
  }
  const exam = (await getExams(id)).find((e) => e.id === examId)
  if (!exam) {
    return NextResponse.json({ error: "考试不存在" }, { status: 404 })
  }

  const scores = await getScoresForExams([examId])
  const { subjects, subjectFull, subjectScores, studentTotals } =
    analyzeExam(scores)
  if (subjects.length === 0) {
    return NextResponse.json(
      { error: "这次考试还没有成绩数据，无法生成点评" },
      { status: 400 }
    )
  }

  const totals = Object.values(studentTotals)
  const totalStats = basicStats(totals)
  const totalFull = subjects.reduce((sum, s) => sum + (subjectFull[s] ?? 0), 0)

  const summary: AiExamSummary = {
    examTitle: exam.title,
    className: classRow.name,
    examDate: exam.exam_date ?? "",
    studentCount: totalStats.count,
    totalFull,
    total: {
      mean: totalStats.mean,
      median: totalStats.median,
      max: totalStats.max,
      min: totalStats.min,
      stdDev: totalStats.stdDev,
      ...rateStats(totals, totalFull),
    },
    bands: bandDistribution(totals, totalFull, 50),
    subjects: subjects.map((name) => {
      const vals = subjectScores[name]
      const st = basicStats(vals)
      return {
        name,
        full: subjectFull[name] ?? 100,
        mean: st.mean,
        median: st.median,
        max: st.max,
        min: st.min,
        ...rateStats(vals, subjectFull[name] ?? 100),
      }
    }),
  }

  try {
    const comment = await generateExamComment(summary)
    return NextResponse.json({ comment })
  } catch (err) {
    if (err instanceof AiNotConfiguredError) {
      return NextResponse.json(
        { error: err.message, code: "ai_not_configured" },
        { status: 400 }
      )
    }
    const message =
      err instanceof Error ? err.message : "生成失败，请稍后重试"
    return NextResponse.json({ error: message }, { status: 502 })
  }
}
