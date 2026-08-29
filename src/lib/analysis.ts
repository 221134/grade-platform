import type { ScoreRow } from "@/lib/supabase/data"

// 把 scores 长表组装成页面分析所需的形状（科目顺序按首次出现顺序，即导入时的列顺序）

export interface ExamAnalysis {
  subjects: string[]
  subjectFull: Record<string, number>
  subjectScores: Record<string, number[]>
  studentTotals: Record<string, number>
}

export function analyzeExam(scores: ScoreRow[]): ExamAnalysis {
  const subjects: string[] = []
  const subjectFull: Record<string, number> = {}
  const subjectScores: Record<string, number[]> = {}
  const studentTotals: Record<string, number> = {}
  const seen = new Set<string>()

  for (const s of scores) {
    if (!seen.has(s.subject)) {
      seen.add(s.subject)
      subjects.push(s.subject)
      subjectFull[s.subject] = s.full_score
      subjectScores[s.subject] = []
    }
    subjectScores[s.subject].push(Number(s.score))
    studentTotals[s.student_id] =
      (studentTotals[s.student_id] ?? 0) + Number(s.score)
  }

  return { subjects, subjectFull, subjectScores, studentTotals }
}
