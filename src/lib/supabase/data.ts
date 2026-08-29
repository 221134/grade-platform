import { createClient } from "@/lib/supabase/server"

export interface ClassRow {
  id: string
  name: string
  grade: string | null
  created_at: string
}
export interface StudentRow {
  id: string
  student_no: string
  name: string
}
export interface ExamRow {
  id: string
  title: string
  exam_date: string | null
}
export interface ScoreRow {
  id: string
  exam_id: string
  student_id: string
  subject: string
  score: number
  full_score: number
}

/** 当前用户的所有班级（按创建时间倒序） */
export async function getClasses(): Promise<ClassRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("classes")
    .select("id, name, grade, created_at")
    .order("created_at", { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as ClassRow[]
}

/** 单个班级（RLS 保证只能拿到自己的；不属于当前用户时返回 null） */
export async function getClassById(id: string): Promise<ClassRow | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("classes")
    .select("id, name, grade, created_at")
    .eq("id", id)
    .maybeSingle()
  if (error) throw error
  return (data ?? null) as unknown as ClassRow | null
}

export async function countStudents(classId: string): Promise<number> {
  const supabase = await createClient()
  const { count } = await supabase
    .from("students")
    .select("id", { count: "exact", head: true })
    .eq("class_id", classId)
  return count ?? 0
}

export async function countExams(classId: string): Promise<number> {
  const supabase = await createClient()
  const { count } = await supabase
    .from("exams")
    .select("id", { count: "exact", head: true })
    .eq("class_id", classId)
  return count ?? 0
}

export async function getStudents(classId: string): Promise<StudentRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("students")
    .select("id, student_no, name")
    .eq("class_id", classId)
    .order("student_no")
  if (error) throw error
  return (data ?? []) as unknown as StudentRow[]
}

export async function getExams(classId: string): Promise<ExamRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("exams")
    .select("id, title, exam_date")
    .eq("class_id", classId)
    .order("exam_date", { ascending: true })
  if (error) throw error
  return (data ?? []) as unknown as ExamRow[]
}

/** 一次或多次考试的全部成绩（长表） */
export async function getScoresForExams(examIds: string[]): Promise<ScoreRow[]> {
  if (examIds.length === 0) return []
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("scores")
    .select("id, exam_id, student_id, subject, score, full_score")
    .in("exam_id", examIds)
  if (error) throw error
  return (data ?? []) as unknown as ScoreRow[]
}

export interface RecentExamRow {
  id: string
  title: string
  exam_date: string | null
  classId: string
  className: string
  mean: number
}

/** 最近若干次考试（跨班级，按日期倒序），附带班级名和总分均分 */
export async function getRecentExams(limit = 5): Promise<RecentExamRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("exams")
    .select("id, title, exam_date, class_id, classes(name)")
    .order("exam_date", { ascending: false })
    .limit(limit)
  if (error) throw error

  const rows = (data ?? []) as unknown as {
    id: string
    title: string
    exam_date: string | null
    class_id: string
    classes: { name: string } | null
  }[]

  return Promise.all(
    rows.map(async (row) => {
      const { data: scoreRows } = await supabase
        .from("scores")
        .select("score")
        .eq("exam_id", row.id)
      const values = (scoreRows ?? []).map((s) => Number((s as { score: number }).score))
      const mean = values.length
        ? values.reduce((a, b) => a + b, 0) / values.length
        : 0
      return {
        id: row.id,
        title: row.title,
        exam_date: row.exam_date,
        classId: row.class_id,
        className: row.classes?.name ?? "",
        mean,
      }
    })
  )
}
