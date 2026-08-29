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
