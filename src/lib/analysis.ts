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

// 缺考判定：导入时空白单元格不写成绩行，因此「无成绩行」即缺考
// - 单科缺考 = 名单内学生在该科没有成绩行
// - 整场缺考 = 该生在本次考试没有任何成绩行
// scores 必须是单次考试的成绩行（调用方先按 exam_id 过滤）
export interface ExamAbsence {
  /** 参加考试的学生（本次考试有至少一科成绩行） */
  participants: Set<string>
  /** 科目 -> 该科缺考的学生 id（含整场缺考者） */
  absentBySubject: Record<string, string[]>
  /** 整场缺考的学生 id */
  fullAbsentees: string[]
}

export function findAbsences(
  scores: ScoreRow[],
  studentIds: string[]
): ExamAbsence {
  const participants = new Set(scores.map((s) => s.student_id))
  const subjects = [...new Set(scores.map((s) => s.subject))]
  const hasSubject = new Set(
    scores.map((s) => `${s.student_id}|${s.subject}`)
  )
  const absentBySubject: Record<string, string[]> = {}
  for (const subject of subjects) {
    absentBySubject[subject] = studentIds.filter(
      (id) => !hasSubject.has(`${id}|${subject}`)
    )
  }
  const fullAbsentees = studentIds.filter((id) => !participants.has(id))
  return { participants, absentBySubject, fullAbsentees }
}
