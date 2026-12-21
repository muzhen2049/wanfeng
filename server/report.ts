import { REPORT_DIMENSIONS, type PracticeReport, type ReportDimension } from './types'

function asString(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v.trim() : fallback
}

function clampScore(v: unknown, fallback: number): number {
  const n = typeof v === 'number' ? v : Number(v)
  if (!Number.isFinite(n)) return fallback
  return Math.max(0, Math.min(100, Math.round(n)))
}

function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : []
}

/** 把模型返回的 JSON 变为前端可以稳定渲染的结构（缺失字段补默认值，防坏数据） */
export function normalizeReport(input: unknown, meta: { generatedAt: string; demo?: boolean }): PracticeReport {
  const obj = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>

  // dimensions 兼容数组或 { key: {score, comment} } 两种写法
  let rawDims: unknown[] = []
  if (Array.isArray(obj.dimensions)) rawDims = obj.dimensions
  else if (obj.dimensions && typeof obj.dimensions === 'object') {
    rawDims = Object.entries(obj.dimensions as Record<string, unknown>).map(([key, value]) => {
      if (value && typeof value === 'object') return { key, ...(value as Record<string, unknown>) }
      return { key, score: value }
    })
  }
  const dimensions: ReportDimension[] = REPORT_DIMENSIONS.map((dim) => {
    const found = rawDims.find((d) => {
      if (!d || typeof d !== 'object') return false
      const dd = d as Record<string, unknown>
      return asString(dd.key) === dim.key || asString(dd.name) === dim.name
    }) as Record<string, unknown> | undefined
    return {
      key: dim.key,
      name: dim.name,
      score: clampScore(found?.score, 60),
      comment: asString(found?.comment, '这一项还需要更多练习来观察。').slice(0, 200),
    }
  })
  const avg = Math.round(dimensions.reduce((s, d) => s + d.score, 0) / dimensions.length)
  const overall = clampScore(obj.overall, avg)

  const highlights = asArray(obj.highlights)
    .filter((h): h is Record<string, unknown> => !!h && typeof h === 'object')
    .map((h) => ({
      quote: asString(h.quote).slice(0, 300),
      why: asString(h.why).slice(0, 300),
    }))
    .filter((h) => h.quote || h.why)
    .slice(0, 4)

  const improvements = asArray(obj.improvements)
    .filter((h): h is Record<string, unknown> => !!h && typeof h === 'object')
    .map((h) => ({
      quote: asString(h.quote).slice(0, 300),
      issue: asString(h.issue, '这句话可以换一种更有分寸的说法。').slice(0, 300),
      better: asString(h.better, '先接住她的感受，再表达你的想法。').slice(0, 400),
      why: asString(h.why).slice(0, 300),
    }))
    .filter((h) => h.issue || h.better)
    .slice(0, 6)

  const innerMonologue = asArray(obj.innerMonologue)
    .filter((h): h is Record<string, unknown> => !!h && typeof h === 'object')
    .map((h) => ({
      moment: asString(h.moment).slice(0, 200),
      thought: asString(h.thought).slice(0, 350),
      emotion: asString(h.emotion, '有点复杂').slice(0, 40),
    }))
    .filter((h) => h.thought)
    .slice(0, 6)

  const nextPlan = asArray(obj.nextPlan)
    .map((x) => asString(x).slice(0, 300))
    .filter(Boolean)
    .slice(0, 5)

  return {
    overall,
    summary: asString(obj.summary, '这一轮已经走完了，下面是一些可以继续练的地方。').slice(0, 500),
    dimensions,
    highlights,
    improvements,
    innerMonologue,
    nextPlan,
    generatedAt: meta.generatedAt,
    demo: !!meta.demo,
  }
}

export function extractJsonObject(text: string): unknown {
  let cleaned = text.trim()
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim()
  }
  try {
    return JSON.parse(cleaned)
  } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1))
    }
    throw new Error('报告不是合法的 JSON')
  }
}
