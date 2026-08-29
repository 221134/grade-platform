// 假数据：仅用于静态 UI 阶段。阶段七接入 Supabase 后，本文件整体删除，
// 页面改为从数据库读取，统计口径不变（走 src/lib/stats.ts）

export interface Subject {
  name: string
  fullScore: number
}
export interface Student {
  id: string
  no: string
  name: string
}
export interface Exam {
  id: string
  title: string
  date: string
}

export const subjects: Subject[] = [
  { name: "语文", fullScore: 100 },
  { name: "数学", fullScore: 100 },
  { name: "英语", fullScore: 100 },
  { name: "物理", fullScore: 100 },
  { name: "化学", fullScore: 100 },
]

export const classInfo = { id: "c1", name: "初三(1)班", grade: "初三" }

const names = [
  "张伟", "王芳", "李娜", "刘洋", "陈静", "杨帆",
  "赵磊", "黄丽", "周涛", "吴敏", "徐强", "孙悦",
]

export const students: Student[] = names.map((name, i) => ({
  id: `s${i + 1}`,
  no: String(2025001 + i),
  name,
}))

export const exams: Exam[] = [
  { id: "e1", title: "3月月考", date: "2026-03-12" },
  { id: "e2", title: "4月月考", date: "2026-04-16" },
  { id: "e3", title: "期中考试", date: "2026-04-29" },
]

// 确定性伪随机分数：同一份数据在所有页面间保持一致，且刷新不变
function rawScore(studentIdx: number, examIdx: number, subjectIdx: number) {
  const ability = 55 + ((studentIdx * 37) % 41) // 55 ~ 95，学生基础水平
  const noise = ((studentIdx * 31 + examIdx * 17 + subjectIdx * 13) % 23) - 11
  return Math.min(100, Math.max(20, ability + noise))
}

export function subjectScore(examId: string, studentId: string, subjectName: string): number {
  const e = exams.findIndex((x) => x.id === examId)
  const s = students.findIndex((x) => x.id === studentId)
  const sub = subjects.findIndex((x) => x.name === subjectName)
  if (e < 0 || s < 0 || sub < 0) return 0
  return rawScore(s, e, sub)
}

export function totalScore(examId: string, studentId: string): number {
  return subjects.reduce((sum, sub) => sum + subjectScore(examId, studentId, sub.name), 0)
}

export function subjectScores(examId: string, subjectName: string): number[] {
  return students.map((st) => subjectScore(examId, st.id, subjectName))
}

export function totalScores(examId: string): number[] {
  return students.map((st) => totalScore(examId, st.id))
}
