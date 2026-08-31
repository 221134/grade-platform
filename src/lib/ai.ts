// AI 分析点评：组装统计提示词并调用 OpenAI 兼容接口
// 仅服务端使用（API 路由），密钥通过环境变量注入，不进前端

export interface AiExamSummary {
  examTitle: string
  className: string
  examDate: string
  studentCount: number
  totalFull: number
  total: {
    mean: number
    median: number
    max: number
    min: number
    stdDev: number
    passRate: number
    excellentRate: number
  }
  bands: { label: string; count: number }[]
  subjects: {
    name: string
    full: number
    mean: number
    median: number
    max: number
    min: number
    passRate: number
    excellentRate: number
  }[]
}

export class AiNotConfiguredError extends Error {}

const pct = (v: number) => `${(v * 100).toFixed(0)}%`

export function buildCommentPrompt(s: AiExamSummary): string {
  const lines = [
    `【考试】${s.examTitle}（${s.className}${s.examDate ? `，${s.examDate}` : ""}），共 ${s.studentCount} 名学生，总分满分 ${s.totalFull}`,
    `【总分】均分 ${s.total.mean.toFixed(1)}，中位数 ${s.total.median.toFixed(1)}，最高 ${s.total.max}，最低 ${s.total.min}，标准差 ${s.total.stdDev.toFixed(1)}，及格率 ${pct(s.total.passRate)}，优秀率 ${pct(s.total.excellentRate)}`,
    `【分数段人数】${s.bands.map((b) => `${b.label}分:${b.count}人`).join("，")}`,
    ...s.subjects.map(
      (sub) =>
        `【${sub.name}】满分 ${sub.full}，均分 ${sub.mean.toFixed(1)}，中位数 ${sub.median.toFixed(1)}，最高 ${sub.max}，最低 ${sub.min}，及格率 ${pct(sub.passRate)}，优秀率 ${pct(sub.excellentRate)}`
    ),
  ]
  return [
    "你是一位经验丰富的中学教师助手。请根据下面的考试统计数据，用中文写一段给任课教师的考试点评。",
    "要求：1) 包含整体表现、亮点、需要关注的问题、下一步教学建议；2) 语言精炼务实，300 字左右；3) 直接输出正文，不要标题、序号和客套话。",
    "",
    ...lines,
  ].join("\n")
}

/** 调用 OpenAI 兼容的 chat/completions 接口生成点评（智谱/DeepSeek/Kimi/通义等均兼容） */
export async function generateExamComment(
  summary: AiExamSummary
): Promise<string> {
  const apiKey = process.env.AI_API_KEY
  if (!apiKey) {
    throw new AiNotConfiguredError(
      "尚未配置 AI 服务：请在环境变量中设置 AI_API_KEY（本地 .env.local / Vercel 后台各一份）。支持智谱、DeepSeek 等 OpenAI 兼容接口"
    )
  }
  const baseUrl = (process.env.AI_BASE_URL || "https://open.bigmodel.cn/api/paas/v4").replace(/\/+$/, "")
  const model = process.env.AI_MODEL || "glm-4-flash"

  const payload = JSON.stringify({
    model,
    // 注意：kimi-k2.6 等推理模型只接受默认 temperature，这里不显式传参
    // max_tokens 给足空间：思考型模型会先输出 reasoning，配额太小会导致正文为空
    max_tokens: 4096,
    messages: [
      { role: "user", content: buildCommentPrompt(summary) },
    ],
  })

  let lastError: Error = new Error("生成失败，请稍后重试")
  // 429/5xx 多为服务商限流或引擎过载（Kimi 常见），指数退避自动重试
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, attempt * 3000))
    }
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: payload,
    })
    if (!res.ok) {
      const detail = (await res.text()).slice(0, 300)
      lastError = new Error(`AI 服务返回错误（${res.status}）：${detail}`)
      if (res.status === 429 || res.status >= 500) continue
      throw lastError
    }
    const data = (await res.json()) as {
      choices?: {
        message?: { content?: unknown; reasoning_content?: unknown }
      }[]
    }
    const msg = data.choices?.[0]?.message
    const content =
      typeof msg?.content === "string" ? msg.content.trim() : ""
    // 思考型模型在 max_tokens 耗尽时正文可能为空，退回思考内容
    const reasoning =
      typeof msg?.reasoning_content === "string"
        ? msg.reasoning_content.trim()
        : ""
    const finalText = content || reasoning
    if (!finalText) {
      throw new Error("AI 未返回有效内容，请稍后重试")
    }
    return finalText
  }
  throw lastError
}
