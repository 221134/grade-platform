// 统计引擎：纯函数层，不依赖 UI 和数据库（PRD §7 口径）
// 二期「通用表格分析」模块将直接复用本文件

export interface BasicStats {
  count: number
  mean: number
  median: number
  max: number
  min: number
  stdDev: number
}

export function basicStats(values: number[]): BasicStats {
  if (values.length === 0) {
    return { count: 0, mean: 0, median: 0, max: 0, min: 0, stdDev: 0 }
  }
  const sorted = [...values].sort((a, b) => a - b)
  const n = sorted.length
  const mean = sorted.reduce((s, v) => s + v, 0) / n
  const median =
    n % 2 === 0 ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2 : sorted[(n - 1) / 2]
  const variance = sorted.reduce((s, v) => s + (v - mean) ** 2, 0) / n
  return {
    count: n,
    mean,
    median,
    max: sorted[n - 1],
    min: sorted[0],
    stdDev: Math.sqrt(variance),
  }
}

export const PASS_THRESHOLD = 0.6 // 及格线 = 满分 × 60%
export const EXCELLENT_THRESHOLD = 0.85 // 优秀线 = 满分 × 85%

export function rateStats(values: number[], fullScore: number) {
  if (values.length === 0) return { passRate: 0, excellentRate: 0 }
  const passRate =
    values.filter((v) => v >= fullScore * PASS_THRESHOLD).length / values.length
  const excellentRate =
    values.filter((v) => v >= fullScore * EXCELLENT_THRESHOLD).length /
    values.length
  return { passRate, excellentRate }
}

// 分数段分布（默认 10 分一档，从满分向下分档，最后并入 0 分档）
export function bandDistribution(
  values: number[],
  fullScore: number,
  bandSize = 10
): { label: string; count: number }[] {
  const bands: { label: string; count: number }[] = []
  let high = fullScore
  while (high > bandSize) {
    const low = high - bandSize + 1
    bands.push({
      label: `${low}-${high}`,
      count: values.filter((v) => v >= low && v <= high).length,
    })
    high -= bandSize
  }
  bands.push({
    label: `0-${bandSize}`,
    count: values.filter((v) => v >= 0 && v <= bandSize).length,
  })
  return bands.reverse() // 低分在前，图表 x 轴从低到高
}

// 竞赛排名法：同分并列，下一名跳空（1, 2, 2, 4）
export function competitionRank<T extends { value: number }>(
  rows: T[]
): (T & { rank: number })[] {
  const sorted = [...rows].sort((a, b) => b.value - a.value)
  let prevRank = 0
  return sorted.map((row, i) => {
    if (i > 0 && row.value === sorted[i - 1].value) {
      return { ...row, rank: prevRank }
    }
    prevRank = i + 1
    return { ...row, rank: i + 1 }
  })
}

// ===== 偏科预警 / 临界生名单（考试报告页的「学情洞察」） =====

/** 单科与个人平均得分率的偏离：负值 = 弱科，正值 = 强科 */
export interface SubjectDeviation {
  subject: string
  /** 该科得分率（0~1） */
  rate: number
  /** 得分率 − 个人各科平均得分率 */
  deviation: number
}

export interface ImbalanceRow {
  studentId: string
  /** 偏科（弱）科目，按偏离从大到小 */
  weak: SubjectDeviation[]
  /** 优势（强）科目，按偏离从大到小 */
  strong: SubjectDeviation[]
}

/**
 * 偏科预警：单科得分率与该生各科平均得分率差值超过阈值（默认 15 个百分点）
 * 即计入弱科/强科；只有一科成绩的学生不参与（无从比较）。
 * 输入 rate = 分数 / 满分（缺考科目不传即可）。
 */
export function subjectImbalance(
  rates: { studentId: string; subject: string; rate: number }[],
  threshold = 0.15
): ImbalanceRow[] {
  const byStudent = new Map<string, { subject: string; rate: number }[]>()
  for (const r of rates) {
    const list = byStudent.get(r.studentId) ?? []
    list.push({ subject: r.subject, rate: r.rate })
    byStudent.set(r.studentId, list)
  }

  const result: ImbalanceRow[] = []
  for (const [studentId, list] of byStudent) {
    if (list.length < 2) continue
    const avg = list.reduce((s, x) => s + x.rate, 0) / list.length
    const devs: SubjectDeviation[] = list.map((x) => ({
      subject: x.subject,
      rate: x.rate,
      deviation: x.rate - avg,
    }))
    const weak = devs
      .filter((d) => d.deviation <= -threshold)
      .sort((a, b) => a.deviation - b.deviation)
    const strong = devs
      .filter((d) => d.deviation >= threshold)
      .sort((a, b) => b.deviation - a.deviation)
    if (weak.length > 0 || strong.length > 0) {
      result.push({ studentId, weak, strong })
    }
  }
  // 弱科越多、偏离越大的学生排前面
  return result.sort(
    (a, b) =>
      b.weak.length - a.weak.length ||
      (a.weak[0]?.deviation ?? 0) - (b.weak[0]?.deviation ?? 0)
  )
}

/**
 * 临界生：分数距及格线 / 优秀线 margin 分以内（且未达线）的学生，
 * 即「再努力一点就能上一档」的目标群体。
 */
export function borderlineStudents(
  scores: { studentId: string; name: string; score: number }[],
  fullScore: number,
  margin = 10
): {
  pass: { studentId: string; name: string; score: number }[]
  excellent: { studentId: string; name: string; score: number }[]
} {
  const passLine = fullScore * PASS_THRESHOLD
  const excellentLine = fullScore * EXCELLENT_THRESHOLD
  const inRange = (line: number) => (r: { score: number }) =>
    r.score < line && r.score >= line - margin
  const sortDesc = (
    a: { score: number },
    b: { score: number }
  ) => b.score - a.score
  return {
    pass: scores.filter(inRange(passLine)).sort(sortDesc),
    excellent: scores.filter(inRange(excellentLine)).sort(sortDesc),
  }
}
