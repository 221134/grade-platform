import { NextResponse } from "next/server"
import * as XLSX from "xlsx"
import {
  getClassById,
  getExams,
  getScoresForExams,
  getStudents,
} from "@/lib/supabase/data"
import { analyzeExam } from "@/lib/analysis"
import { basicStats, competitionRank, rateStats } from "@/lib/stats"

export const dynamic = "force-dynamic"

// 导出单次考试的分析报告（xlsx，两个工作表：成绩明细 + 统计指标）
// 权限：getClassById 走 RLS，非本人班级返回 null → 404
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; examId: string }> }
) {
  const { id, examId } = await params
  const classRow = await getClassById(id)
  if (!classRow) {
    return new NextResponse("班级不存在或无权访问", { status: 404 })
  }
  const exams = await getExams(id)
  const exam = exams.find((e) => e.id === examId)
  if (!exam) {
    return new NextResponse("考试不存在", { status: 404 })
  }

  const [students, scores] = await Promise.all([
    getStudents(id),
    getScoresForExams([examId]),
  ])
  const analysis = analyzeExam(scores)
  const { subjects, subjectScores, subjectFull, studentTotals } = analysis
  if (subjects.length === 0) {
    return new NextResponse("该考试还没有成绩数据", { status: 400 })
  }

  // Sheet1：成绩明细（按总分排名）
  const ranked = competitionRank(
    students.map((st) => ({
      id: st.id,
      name: st.name,
      no: st.student_no,
      value: studentTotals[st.id] ?? 0,
    }))
  )
  const detail: (string | number)[][] = [
    ["排名", "学号", "姓名", ...subjects, "总分"],
    ...ranked.map((r) => [
      r.rank,
      r.no,
      r.name,
      ...subjects.map((s) => {
        const row = scores.find(
          (x) => x.student_id === r.id && x.subject === s
        )
        return row ? Number(row.score) : ""
      }),
      r.value,
    ]),
  ]

  // Sheet2：统计指标
  const stats: (string | number)[][] = [
    ["科目", "满分", "均分", "中位数", "最高分", "最低分", "及格率", "优秀率"],
    ...subjects.map((s) => {
      const vals = subjectScores[s] ?? []
      const st = basicStats(vals)
      const rate = rateStats(vals, subjectFull[s] ?? 100)
      return [
        s,
        subjectFull[s] ?? 100,
        st.mean.toFixed(1),
        st.median.toFixed(1),
        st.max,
        st.min,
        `${(rate.passRate * 100).toFixed(0)}%`,
        `${(rate.excellentRate * 100).toFixed(0)}%`,
      ]
    }),
  ]

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(detail), "成绩明细")
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(stats), "统计指标")
  // XLSX.write 的 Buffer 底层是 ArrayBufferLike，拷贝进独立的 ArrayBuffer 再作为响应体
  const src = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer
  const body = new ArrayBuffer(src.byteLength)
  new Uint8Array(body).set(src)

  const fileName = `${classRow.name}-${exam.title}-分析报告.xlsx`
  return new NextResponse(body, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="report.xlsx"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    },
  })
}
