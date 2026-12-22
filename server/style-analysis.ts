import { randomUUID } from 'node:crypto'
import { AiError, llmChat, type LlmMessage } from './ai'
import { all, get, nowIso, run } from './db'
import { retrieveGrowthKnowledge } from './content/growth-supabase'
import { extractJsonObject } from './report'

export const STYLE_GOALS = [
  '干净清爽',
  '温和斯文',
  '文艺感',
  '通勤可靠',
  '运动活力',
  '潮流街头',
  '约会用心',
  '正式场合',
] as const

export const FACE_SHAPE_OPTIONS = ['不确定', '鹅蛋脸', '圆脸', '方脸', '长脸', '心形脸', '菱形脸'] as const

const MAX_IMAGE_BYTES = 4 * 1024 * 1024
const MAX_HISTORY = 10

export class StyleInputError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'StyleInputError'
  }
}

export interface StyleInputSummary {
  facePhoto: boolean
  bodyPhoto: boolean
  heightCm: number | null
  weightKg: number | null
  shoulderWidthCm: number | null
  chestCm: number | null
  waistCm: number | null
  hipCm: number | null
  faceShape: string
  styleGoals: string[]
  notes: string
}

interface PreparedStyleInput {
  summary: StyleInputSummary
  faceImage: string
  bodyImage: string
  hasFaceInfo: boolean
  hasBodyInfo: boolean
}

export interface StyleHairIdea {
  style: string
  why: string
  barberNote: string
  maintenance: string
}

export interface StyleFaceResult {
  observed: string[]
  hair: StyleHairIdea[]
  brows: { advice: string; steps: string[]; caution: string }
  makeup: { level: string; steps: Array<{ step: string; why: string }>; caution: string }
  avoid: string[]
  palette: string[]
}

export interface StyleOutfitIdea {
  name: string
  items: string[]
  occasion: string
  why: string
}

export interface StyleBodyResult {
  proportion: string
  silhouettes: string[]
  tops: string[]
  bottoms: string[]
  outerwear: string[]
  shoes: string[]
  colors: string[]
  fabrics: string[]
  avoid: string[]
  outfits: StyleOutfitIdea[]
}

export interface StyleReport {
  summary: string
  photoAssessment: string
  face: StyleFaceResult | null
  body: StyleBodyResult | null
  nextSteps: string[]
  caveats: string[]
}

export interface StyleAnalysisRecord {
  id: string
  createdAt: string
  summary: string
  input: StyleInputSummary
  report: StyleReport
}

function text(value: unknown, max = 300): string {
  return typeof value === 'string' ? value.replace(/\u0000/g, '').trim().slice(0, max) : ''
}

function strings(value: unknown, maxItems: number, maxLength = 260): string[] {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => text(item, maxLength))
    .filter(Boolean)
    .slice(0, maxItems)
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function objects(value: unknown, maxItems: number): Array<Record<string, unknown>> {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item))
    .slice(0, maxItems)
}

function optionalNumber(value: unknown, min: number, max: number, label: string): number | null {
  if (value === undefined || value === null || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n) || n < min || n > max) throw new StyleInputError(`${label}请填写 ${min}–${max} 之间的数字，或留空。`)
  return Math.round(n * 10) / 10
}

function normalizeImage(value: unknown, label: string): string {
  if (value === undefined || value === null || value === '') return ''
  if (typeof value !== 'string') throw new StyleInputError(`${label}格式不对，请重新选择图片。`)
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i.exec(value.trim())
  if (!match) throw new StyleInputError(`${label}只支持 JPG、PNG 或 WebP 图片。`)
  let bytes: Buffer
  try {
    bytes = Buffer.from(match[2].replace(/\s+/g, ''), 'base64')
  } catch {
    throw new StyleInputError(`${label}无法读取，请重新选择。`)
  }
  if (bytes.length < 256) throw new StyleInputError(`${label}看起来是空文件，请重新选择。`)
  if (bytes.length > MAX_IMAGE_BYTES) throw new StyleInputError(`${label}太大了，请选择小于 4MB 的图片。`)

  // 以文件头判断实际格式，不信任客户端声明的 MIME。
  let actual = ''
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) actual = 'jpeg'
  else if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) actual = 'png'
  else if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    bytes.subarray(8, 12).toString('ascii') === 'WEBP'
  ) actual = 'webp'
  if (!actual) throw new StyleInputError(`${label}不是可识别的 JPG、PNG 或 WebP 图片。`)
  return `data:image/${actual};base64,${bytes.toString('base64')}`
}

export function prepareStyleInput(raw: unknown): PreparedStyleInput {
  const body = object(raw)
  const faceImage = normalizeImage(body.faceImage, '面部照')
  const bodyImage = normalizeImage(body.bodyImage, '全身照')
  const heightCm = optionalNumber(body.heightCm, 120, 230, '身高')
  const weightKg = optionalNumber(body.weightKg, 30, 250, '体重')
  const shoulderWidthCm = optionalNumber(body.shoulderWidthCm, 25, 75, '肩宽')
  const chestCm = optionalNumber(body.chestCm, 50, 180, '胸围')
  const waistCm = optionalNumber(body.waistCm, 45, 180, '腰围')
  const hipCm = optionalNumber(body.hipCm, 50, 180, '臀围')

  const faceShapeInput = text(body.faceShape, 10)
  const faceShape = (FACE_SHAPE_OPTIONS as readonly string[]).includes(faceShapeInput) ? faceShapeInput : '不确定'
  const goalInput = Array.isArray(body.styleGoals) ? body.styleGoals : []
  const styleGoals = [...new Set(goalInput.map((x) => text(x, 20)).filter((x) => (STYLE_GOALS as readonly string[]).includes(x)))]
  const notes = text(body.notes, 500)

  const hasMeasurements = [heightCm, weightKg, shoulderWidthCm, chestCm, waistCm, hipCm].some((n) => n !== null)
  const hasFaceInfo = !!faceImage || (faceShape !== '不确定')
  const hasBodyInfo = !!bodyImage || hasMeasurements
  if (!faceImage && !bodyImage && !hasMeasurements && faceShape === '不确定' && !styleGoals.length && !notes) {
    throw new StyleInputError('至少上传一张面部照或全身照；也可以填写脸型、身高或其他身材数据，再用文字生成建议。')
  }

  return {
    summary: { facePhoto: !!faceImage, bodyPhoto: !!bodyImage, heightCm, weightKg, shoulderWidthCm, chestCm, waistCm, hipCm, faceShape, styleGoals, notes },
    faceImage,
    bodyImage,
    hasFaceInfo,
    hasBodyInfo,
  }
}

const STYLE_SYSTEM_PROMPT = `你是「晚风」的男性形象顾问，只做造型建议。请用中文输出，而且只输出合法 JSON（不要 markdown、不要代码块、不要额外解释）。

你的任务：根据用户上传的面部照、全身照与可选身材数据，给出普通成年男性真正能执行、不过度消费的发型、眉形、可选淡妆、服装版型/配色建议。

必须遵守：
1. 只评价可见的造型信息（发型长度与质感、眉眼可见特征、肤况可见质地、比例与衣着等）。不判断美丑，不给颜值分数、排名、魅力值；不说“你不够帅”“女生不会喜欢”之类的话。
2. 不识别身份、民族、性取向、宗教、收入、人格；不做健康、心理或皮肤疾病诊断；不要声称照片能看出这些。涉及持续皮肤问题只建议咨询正规皮肤科。不推荐整形、医美、减肥药、极端节食、美白漂白或所谓“改造骨相”的方法。体重只用于选版型，不做健康评价。
3. 身材措辞中性、具体。用“纵向线条更连续”“肩线更清楚”“收腰但不勒”等描述；禁止“胖、矮、丑、娘、油腻”等贬损词；也别把目标写成讨好女性或迎合凝视。
4. 妆容是**可选项**，优先极简、低成本、自然：如防晒、润唇、眉刷/眉笔补眉尾、点涂遮瑕等；明确尊重“不化妆也完全可以”。不要强行推荐粉底、口红、修容或全套化妆品，不推荐不熟悉的复杂步骤。
5. 发型建议要给理发师能听懂的话（如两侧渐层/推短、顶部留长多少、刘海到眉上/眉下、纹理烫/自然纹理等），并说明日常打理。不要只报名称。
6. 如果面部照不清晰、遮挡、滤镜重、不是正面、看不到全貌、或角度影响明显，photoAssessment 要直接说明，并把不确定的项目写成“看不清，建议补拍……”。如果没有上传面部照，face 必须是 null；不要凭空猜面部特征。如果没有上传全身照、也没有任何身材数据，body 必须是 null。只有部分数据时说明置信度有限。
7. 建议要分优先级、具体到可购买/可剪/可执行的动作；先利用已有条件，不堆砌单品。最多 4 个发型方向、3 套全身穿搭公式。色彩用日常常见名称（如藏蓝、燕麦灰、墨绿、米白）。
8. 不虚构品牌、价格、链接、照片细节。不知道就写不知道或建议补拍。
9. 参考知识若与常识冲突，以本提示为准；不要照抄知识原文。

JSON 结构（字段名必须一致）：
{
  "summary": "2–3 句总体方向，具体且尊重",
  "photoAssessment": "照片可用性与补拍建议；没有照片也如实说明",
  "face": {
    "observed": ["最多 4 条可见特征，只描述造型相关"],
    "hair": [{"style":"发型方向","why":"为什么适合/能修饰什么","barberNote":"怎么跟理发师说","maintenance":"日常打理与频率"}],
    "brows": {"advice":"眉形方向","steps":["最多 3 个可执行步骤"],"caution":"提醒"},
    "makeup": {"level":"可选：不需要/极简/基础","steps":[{"step":"步骤","why":"作用"}],"caution":"提醒"},
    "avoid": ["尽量避开的发型或做法，最多 3 条"],
    "palette": ["适合靠近面部的颜色，最多 4 个"]
  },
  "body": {
    "proportion":"基于照片/数据的中性比例描述（看不清就说明）",
    "silhouettes":["适合的廓形方向，最多 3 条"],
    "tops":["上衣版型/领口/长度建议，最多 4 条"],
    "bottoms":["裤装建议，最多 4 条"],
    "outerwear":["外套建议，最多 3 条"],
    "shoes":["鞋款建议，最多 3 条"],
    "colors":["适合的配色，最多 4 条"],
    "fabrics":["材质/面料建议，最多 3 条"],
    "avoid":["容易踩坑的穿法，最多 3 条"],
    "outfits":[{"name":"方案名","items":["上装","下装","鞋","可选配饰"],"occasion":"适合场合","why":"为什么这样搭"}]
  },
  "nextSteps": ["按优先级排列的 3–5 个下一步"],
  "caveats": ["1–3 条限制说明，例如照片光线影响判断"]
}
face 与 body 仅在无对应信息时为 null。所有列表使用字符串，outfits 的每一项必须有 name/items/occasion/why。`

async function loadStyleReferences(hasFaceInfo: boolean, hasBodyInfo: boolean): Promise<string> {
  const queries: string[] = []
  if (hasFaceInfo) queries.push('男生 脸型 发型 选择 理发', '男生 眉毛 修眉 自然妆 底妆', '肤色 穿衣 配色 干净')
  if (hasBodyInfo) queries.push('男生 身材 体型 穿搭 版型 比例', '男生 显高 显瘦 服装 廓形 搭配', '男生 鞋 配饰 穿搭 场合')
  if (!queries.length) queries.push('男生 个人形象 干净 清爽 自我提升')
  try {
    const results = await Promise.all(queries.map((q) => retrieveGrowthKnowledge(q, 1)))
    return [...new Set(results.filter(Boolean))].join('\n\n').slice(0, 7000)
  } catch {
    return ''
  }
}

function buildUserText(prepared: PreparedStyleInput, references: string): string {
  const { summary } = prepared
  const lines: string[] = ['请根据以下资料做形象诊断。']
  lines.push(`提供了面部照：${summary.facePhoto ? '是' : '否'}；提供了全身照：${summary.bodyPhoto ? '是' : '否'}。`)
  if (summary.faceShape !== '不确定') lines.push(`用户自报脸型：${summary.faceShape}`)
  const measurements = [
    summary.heightCm !== null ? `身高 ${summary.heightCm} cm` : '',
    summary.weightKg !== null ? `体重 ${summary.weightKg} kg` : '',
    summary.shoulderWidthCm !== null ? `肩宽 ${summary.shoulderWidthCm} cm` : '',
    summary.chestCm !== null ? `胸围 ${summary.chestCm} cm` : '',
    summary.waistCm !== null ? `腰围 ${summary.waistCm} cm` : '',
    summary.hipCm !== null ? `臀围 ${summary.hipCm} cm` : '',
  ].filter(Boolean)
  lines.push(measurements.length ? `身材数据（用户自报，未经核实）：${measurements.join('；')}` : '身材数据：未填写')
  lines.push(summary.styleGoals.length ? `风格目标：${summary.styleGoals.join('、')}` : '风格目标：没有指定，请优先给干净、日常、低门槛的方向')
  lines.push(summary.notes ? `补充偏好/限制：${summary.notes}` : '补充偏好/限制：未填写')
  lines.push(`面部分析：${prepared.hasFaceInfo ? '可以给发型、眉形与可选淡妆建议；若照片缺失或看不清，要明确降低置信度。' : '没有面部照也没有脸型，请把 face 设为 null。'}`)
  lines.push(`身材与穿搭分析：${prepared.hasBodyInfo ? '可基于全身照/数据给穿搭建议；未提供全身照时不得编造照片中的身形细节。' : '没有全身照和身材数据，请把 body 设为 null。'}`)
  lines.push('只用给定知识作为参考，不要编造知识出处。以下“知识参考”是节选，若无关可忽略。')
  if (references) lines.push(references)
  return lines.join('\n')
}

export async function analyzeStyle(raw: unknown): Promise<{ report: StyleReport; input: StyleInputSummary }> {
  const prepared = prepareStyleInput(raw)
  const references = await loadStyleReferences(prepared.hasFaceInfo, prepared.hasBodyInfo)
  const content: Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string; detail: 'high' } }> = [
    { type: 'text', text: buildUserText(prepared, references) },
  ]
  if (prepared.faceImage) content.push({ type: 'image_url', image_url: { url: prepared.faceImage, detail: 'high' } })
  if (prepared.bodyImage) content.push({ type: 'image_url', image_url: { url: prepared.bodyImage, detail: 'high' } })
  const messages: LlmMessage[] = [
    { role: 'system', content: STYLE_SYSTEM_PROMPT },
    { role: 'user', content },
  ]
  let rawText: string
  try {
    rawText = await llmChat({ messages, temperature: 0.35, maxTokens: 3200, jsonMode: true, timeoutMs: 130_000 })
  } catch (err) {
    if (err instanceof AiError) throw err
    throw new AiError('形象分析服务暂时不可用，请稍后重试。', 502)
  }
  let parsed: unknown
  try {
    parsed = extractJsonObject(rawText)
  } catch {
    throw new AiError('模型返回的形象建议格式不正确，请重试。', 502)
  }
  const report = normalizeStyleReport(parsed, prepared.hasFaceInfo, prepared.hasBodyInfo)
  if (!report.summary) throw new AiError('模型没有返回可用的形象建议，请重试。', 502)
  return { report, input: prepared.summary }
}

export function normalizeStyleReport(input: unknown, hasFaceInfo: boolean, hasBodyInfo: boolean): StyleReport {
  const root = object(input)
  let face: StyleFaceResult | null = null
  const rawFace = object(root.face)
  if (hasFaceInfo && root.face && typeof root.face === 'object') {
    const rawBrows = object(rawFace.brows)
    const rawMakeup = object(rawFace.makeup)
    face = {
      observed: strings(rawFace.observed, 4),
      hair: objects(rawFace.hair, 4)
        .map((h) => ({ style: text(h.style, 80), why: text(h.why, 280), barberNote: text(h.barberNote, 280), maintenance: text(h.maintenance, 220) }))
        .filter((h) => h.style || h.why),
      brows: { advice: text(rawBrows.advice, 300), steps: strings(rawBrows.steps, 3), caution: text(rawBrows.caution, 260) },
      makeup: {
        level: text(rawMakeup.level, 80) || '可选',
        steps: objects(rawMakeup.steps, 8)
          .map((s) => ({ step: text(s.step, 160), why: text(s.why, 220) }))
          .filter((s) => s.step || s.why),
        caution: text(rawMakeup.caution, 260),
      },
      avoid: strings(rawFace.avoid, 3),
      palette: strings(rawFace.palette, 4, 40),
    }
  }

  let body: StyleBodyResult | null = null
  const rawBody = object(root.body)
  if (hasBodyInfo && root.body && typeof root.body === 'object') {
    body = {
      proportion: text(rawBody.proportion, 400),
      silhouettes: strings(rawBody.silhouettes, 3),
      tops: strings(rawBody.tops, 4),
      bottoms: strings(rawBody.bottoms, 4),
      outerwear: strings(rawBody.outerwear, 3),
      shoes: strings(rawBody.shoes, 3),
      colors: strings(rawBody.colors, 4),
      fabrics: strings(rawBody.fabrics, 3),
      avoid: strings(rawBody.avoid, 3),
      outfits: objects(rawBody.outfits, 3)
        .map((o) => ({ name: text(o.name, 80), items: strings(o.items, 6), occasion: text(o.occasion, 80), why: text(o.why, 280) }))
        .filter((o) => o.name || o.items.length),
    }
  }

  return {
    summary: text(root.summary, 500),
    photoAssessment: text(root.photoAssessment, 500),
    face,
    body,
    nextSteps: strings(root.nextSteps, 5),
    caveats: strings(root.caveats, 3),
  }
}

export function saveStyleAnalysis(userId: number, input: StyleInputSummary, report: StyleReport): StyleAnalysisRecord {
  const id = `style_${randomUUID()}`
  const createdAt = nowIso()
  run(
    'INSERT INTO style_analyses (id, user_id, summary, input_json, result_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    id, userId, report.summary, JSON.stringify(input), JSON.stringify(report), createdAt,
  )
  // 只保留最近的 10 条，避免无界增长；照片从来没有落库。
  run(
    'DELETE FROM style_analyses WHERE user_id = ? AND id NOT IN (SELECT id FROM style_analyses WHERE user_id = ? ORDER BY created_at DESC LIMIT ?)',
    userId, userId, MAX_HISTORY,
  )
  return { id, createdAt, summary: report.summary, input, report }
}

export function listStyleAnalyses(userId: number): StyleAnalysisRecord[] {
  const rows = all<{ id: string; summary: string; input_json: string; result_json: string; created_at: string }>(
    'SELECT id, summary, input_json, result_json, created_at FROM style_analyses WHERE user_id = ? ORDER BY created_at DESC LIMIT ?',
    userId, MAX_HISTORY,
  )
  const result: StyleAnalysisRecord[] = []
  for (const row of rows) {
    try {
      const input = JSON.parse(row.input_json) as StyleInputSummary
      const report = JSON.parse(row.result_json) as StyleReport
      result.push({ id: row.id, createdAt: row.created_at, summary: row.summary, input, report })
    } catch {
      // 跳过无法解析的历史记录，不影响新诊断。
    }
  }
  return result
}

export function getStyleAnalysis(userId: number, id: string): StyleAnalysisRecord | undefined {
  const row = get<{ id: string; summary: string; input_json: string; result_json: string; created_at: string }>(
    'SELECT id, summary, input_json, result_json, created_at FROM style_analyses WHERE id = ? AND user_id = ?',
    id, userId,
  )
  if (!row) return undefined
  try {
    return { id: row.id, createdAt: row.created_at, summary: row.summary, input: JSON.parse(row.input_json) as StyleInputSummary, report: JSON.parse(row.result_json) as StyleReport }
  } catch {
    return undefined
  }
}

export function deleteStyleAnalysis(userId: number, id: string): boolean {
  return run('DELETE FROM style_analyses WHERE id = ? AND user_id = ?', id, userId).changes > 0
}
