import express, { type NextFunction, type Request, type Response } from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { randomBytes } from 'node:crypto'

import {
  AI_DAILY_LIMIT,
  COOKIE_NAME,
  DIST_DIR,
  PORT,
  PUBLIC_INVITE_HINT,
  SESSION_DAYS,
  isHttps,
} from './config'
import {
  aiUsedToday,
  all,
  cleanupSessions,
  consumeAiQuota,
  dayOfYearShanghai,
  db,
  get,
  getOrCreateMyProfile,
  getSetting,
  newConversationId,
  nowIso,
  resolveInviteCodes,
  run,
  todayKey,
} from './db'
import { AiError, llmChat, llmChatStream, type LlmMessage } from './ai'
import { getAiRuntimeConfig, isAiAvailable, runWithAiConfig, type AiRuntimeConfig } from './ai-runtime'
import {
  AiSettingsError,
  deleteUserAiSettings,
  getUserAiPublicStatus,
  getUserAiRuntimeConfig,
  saveUserAiSettings,
} from './ai-settings'
import {
  TONE_OPTIONS,
  buildAdvisorMessages,
  buildHintMessages,
  buildOpeningMessages,
  buildPracticeMessages,
  buildReportMessages,
  formatTranscript,
  type AdvisorContext,
  type ChatTurn,
} from './prompts'
import { demoAdvisorReply, demoHint, demoOpening, demoPracticeReply, demoReport } from './demo'
import { extractJsonObject, normalizeReport } from './report'
import { storyRouter } from './story/routes'
import { retrieveKnowledge } from './content/knowledge'
import { loadHandbook, searchHandbook } from './content/handbook'
import { courses } from './content/courses'
import { exercises } from './content/exercises'
import { loadGrowthLibrary, retrieveGrowthKnowledge } from './content/growth-supabase'
import {
  analyzeStyle,
  deleteStyleAnalysis,
  listStyleAnalyses,
  prepareStyleInput,
  saveStyleAnalysis,
  StyleInputError,
} from './style-analysis'
import {
  difficulties,
  expandPreset,
  personas,
  practicePresets,
  practiceStages,
  relationshipStages,
} from './content/practice'
import type { PersonaConfig, PracticeReport, ToneId } from './types'

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: { id: number; nickname: string }
    }
  }
}

const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 1)
// 只有形象诊断会把两张压缩照片以内联 data URL 放进 JSON（不落盘）；其余接口仍保持 1MB 上限。
const standardJson = express.json({ limit: '1mb' })
const styleJson = express.json({ limit: '12mb' })
app.use((req, res, next) => (req.path === '/api/style/analyze' ? styleJson : standardJson)(req, res, next))
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'same-origin')
  if (req.path.startsWith('/api')) res.setHeader('Cache-Control', 'private, no-store')
  next()
})

// ---------------------------------------------------------------------------
// 小工具
// ---------------------------------------------------------------------------

function clean(input: unknown, max: number): string {
  if (typeof input !== 'string') return ''
  return input.replace(/\u0000/g, '').trim().slice(0, max)
}

function codePointLen(s: string): number {
  return Array.from(s).length
}

function chunkText(text: string, size: number): string[] {
  const chars = Array.from(text)
  const chunks: string[] = []
  for (let i = 0; i < chars.length; i += size) chunks.push(chars.slice(i, i + size).join(''))
  return chunks
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function safeJson<T>(text: string | null | undefined, fallback: T): T {
  if (!text) return fallback
  try {
    return JSON.parse(text) as T
  } catch {
    return fallback
  }
}

function stageName(id: string | null | undefined): string {
  return relationshipStages.find((s) => s.id === id)?.name ?? '刚认识'
}

function makeAdvisorTitle(message: string): string {
  const oneLine = message.replace(/\s+/g, ' ').trim()
  const chars = Array.from(oneLine)
  return chars.slice(0, 22).join('') || '未命名对话'
}

function isSafeTone(value: unknown): value is ToneId {
  return value === 'coach' || value === 'savage' || value === 'gentle'
}

function isAiQuotaExceeded(userId: number): boolean {
  return isAiAvailable() && !consumeAiQuota(userId, AI_DAILY_LIMIT)
}

function quotaExceededMessage(res: Response): void {
  res.status(429).json({ error: '今天在晚风里的 AI 互动次数已达到本站防刷上限，明天会自动恢复；你自己的 DeepSeek 额度不受影响。' })
}

function aiErrorMessage(err: unknown): string {
  if (err instanceof AiError) return err.message
  return '晚风暂时走神了，请稍后再试一次。'
}

// 登录尝试的简单内存限流（防止公网被暴力猜邀请码）
const loginAttempts = new Map<string, { count: number; resetAt: number }>()
function allowLogin(ip: string): boolean {
  const now = Date.now()
  const bucket = loginAttempts.get(ip)
  if (!bucket || bucket.resetAt < now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 })
    return true
  }
  bucket.count += 1
  return bucket.count <= 30
}
setInterval(() => {
  const now = Date.now()
  for (const [key, bucket] of loginAttempts) if (bucket.resetAt < now) loginAttempts.delete(key)
}, 10 * 60 * 1000).unref()

// ---------------------------------------------------------------------------
// 登录态
// ---------------------------------------------------------------------------

function getSessionToken(req: Request): string | null {
  const header = req.headers.cookie || ''
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=')
    if (k === COOKIE_NAME) return decodeURIComponent(rest.join('='))
  }
  return null
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = getSessionToken(req)
  if (!token) {
    res.status(401).json({ error: '请先输入邀请码和昵称进入晚风。' })
    return
  }
  const row = get<{ id: number; nickname: string; expires_at: string }>(
    `SELECT u.id, u.nickname, s.expires_at
     FROM auth_sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = ?`,
    token,
  )
  if (!row || row.expires_at <= nowIso()) {
    res.status(401).json({ error: '登录已过期，请重新进入晚风。' })
    return
  }
  req.user = { id: row.id, nickname: row.nickname }
  next()
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps(req),
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
    path: '/',
  })
}

function createSession(userId: number): string {
  const token = randomBytes(32).toString('hex')
  const now = nowIso()
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString()
  run('INSERT INTO auth_sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)', token, userId, now, expires)
  return token
}

cleanupSessions()
const inviteInfo = resolveInviteCodes()
const inviteCodes = inviteInfo.codes

function inviteMatches(input: string): boolean {
  const value = input.trim().toLowerCase()
  return inviteCodes.some((code) => code.trim().toLowerCase() === value)
}

// ---------------------------------------------------------------------------
// 公共接口
// ---------------------------------------------------------------------------

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, aiEnabled: isAiAvailable(), aiMode: 'byok', byokRequired: true, time: nowIso() })
})

app.get('/api/meta', async (req, res) => {
  // /api/meta 在登录前也会被调用：如果有有效登录 Cookie，就按该用户自己的 Key 状态返回。
  let currentAi: AiRuntimeConfig | null = null
  try {
    const token = getSessionToken(req)
    if (token) {
      const session = get<{ user_id: number; expires_at: string }>(
        'SELECT user_id, expires_at FROM auth_sessions WHERE token = ?',
        token,
      )
      if (session && session.expires_at > nowIso()) currentAi = getUserAiRuntimeConfig(session.user_id)
    }
  } catch {
    currentAi = null
  }
  const aiEnabled = !!currentAi
  let growth: { articles: number; categories: number; topCategories: number; sources: number; images: number } | null = null
  try {
    const library = await loadGrowthLibrary()
    growth = {
      articles: library.stats.articles,
      categories: library.stats.categories,
      topCategories: library.stats.topCategories,
      sources: library.stats.sources,
      images: library.stats.images,
    }
  } catch (err) {
    console.error('[growth-meta]', err instanceof Error ? err.message : 'Supabase read failed')
  }
  res.json({
    name: '晚风',
    tagline: '今晚的风，替你把话说软一点。',
    aiEnabled,
    aiMode: 'byok',
    byokRequired: true,
    byokSettingsPath: '/ai-settings',
    inviteHint: PUBLIC_INVITE_HINT || null,
    modeLabel: aiEnabled ? '我的模型 · 在线' : '演示模式',
    model: currentAi?.model ?? null,
    tones: TONE_OPTIONS.map(({ id, name, short, description }) => ({ id, name, short, description })),
    stages: relationshipStages,
    practiceStages,
    personas,
    difficulties,
    presets: practicePresets.map(expandPreset),
    limits: {
      messageMax: 4000,
      practiceMessageMax: 2000,
      aiDailyLimit: aiEnabled ? AI_DAILY_LIMIT : null,
    },
    growth,
  })
})

// 公开的登录状态探测：未登录也返回 200，避免浏览器控制台出现 401 噪音
app.get('/api/auth/session', (req, res) => {
  const token = getSessionToken(req)
  if (!token) {
    res.json({ authenticated: false })
    return
  }
  const row = get<{ id: number; nickname: string; expires_at: string }>(
    `SELECT u.id, u.nickname, s.expires_at
     FROM auth_sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = ?`,
    token,
  )
  if (!row || row.expires_at <= nowIso()) {
    res.json({ authenticated: false })
    return
  }
  res.json({ authenticated: true, user: { id: row.id, nickname: row.nickname } })
})

app.post('/api/auth/login', (req, res) => {
  const ip = req.ip || 'unknown'
  if (!allowLogin(ip)) {
    res.status(429).json({ error: '尝试太频繁了，请过一会儿再试。' })
    return
  }
  const nickname = clean(req.body?.nickname, 30).replace(/\s+/g, ' ')
  const inviteCode = clean(req.body?.inviteCode, 100)
  if (codePointLen(nickname) < 2) {
    res.status(400).json({ error: '昵称至少要有 2 个字。' })
    return
  }
  if (codePointLen(nickname) > 20) {
    res.status(400).json({ error: '昵称最多 20 个字。' })
    return
  }
  if (!inviteCode) {
    res.status(400).json({ error: '请填写邀请码。' })
    return
  }
  if (!inviteMatches(inviteCode)) {
    res.status(401).json({ error: '邀请码不对，再确认一下？' })
    return
  }

  let user = get<{ id: number; nickname: string }>('SELECT id, nickname FROM users WHERE nickname = ?', nickname)
  const now = nowIso()
  if (!user) {
    const created = run('INSERT INTO users (nickname, created_at, last_seen_at) VALUES (?, ?, ?)', nickname, now, now)
    const id = created.lastInsertRowid
    run('INSERT INTO my_profiles (user_id, about_me, patterns, goals, updated_at) VALUES (?, ?, ?, ?, ?)', id, '', '', '', now)
    user = { id, nickname }
  } else {
    run('UPDATE users SET last_seen_at = ? WHERE id = ?', now, user.id)
  }
  const token = createSession(user.id)
  setSessionCookie(req, res, token)
  res.json({ user: { id: user.id, nickname: user.nickname }, byokRequired: true })
})

app.post('/api/auth/logout', (req, res) => {
  const token = getSessionToken(req)
  if (token) run('DELETE FROM auth_sessions WHERE token = ?', token)
  res.clearCookie(COOKIE_NAME, { path: '/' })
  res.json({ ok: true })
})

// 以下 /api 全部需要登录
app.use('/api', requireAuth)
// 本次请求的 AI 调用只使用当前用户自己加密保存的 Key；没有就进入演示/提示，不回退站长 Key。
app.use('/api', (req, _res, next) => {
  runWithAiConfig(getUserAiRuntimeConfig(req.user!.id), next)
})
app.use('/api/practice/stories', storyRouter)

// ---------------------------------------------------------------------------
// 恋爱秘籍
// ---------------------------------------------------------------------------

function handbookRoute(handler: (
  req: Request, res: Response, library: Awaited<ReturnType<typeof loadHandbook>>,
) => void) {
  return (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'private, no-store')
    void loadHandbook().then((library) => {
      handler(req, res, library)
    }, (err: unknown) => {
      console.error('[handbook]', err instanceof Error ? err.message : 'Supabase read failed')
      res.status(503).json({ error: '恋爱秘籍暂时无法加载，请稍后重试。' })
    }).catch(next)
  }
}

app.get('/api/handbook', handbookRoute((req, res, { categories, entries }) => {
  const courses = entries.filter((entry) => entry.type === 'course')
  const exercises = entries.filter((entry) => entry.type === 'exercise')
  const userId = req.user!.id
  const done = all<{ content_type: string; content_id: string; completed_at: string }>(
    'SELECT content_type, content_id, completed_at FROM content_progress WHERE user_id = ?',
    userId,
  )
  const doneMap = new Map(done.map((d) => [`${d.content_type}:${d.content_id}`, d.completed_at]))
  const refs = new Map(
    all<{ exercise_id: string; text: string; updated_at: string }>(
      'SELECT exercise_id, text, updated_at FROM reflections WHERE user_id = ?',
      userId,
    ).map((r) => [r.exercise_id, r.text]),
  )
  const today = todayKey()
  const todayIndex = (dayOfYearShanghai() - 1) % exercises.length
  const todayExercise = exercises[todayIndex]
  const progress = {
    coursesDone: courses.filter((c) => doneMap.has(`course:${c.id}`)).length,
    coursesTotal: courses.length,
    exercisesDone: exercises.filter((e) => doneMap.has(`exercise:${e.id}`)).length,
    exercisesTotal: exercises.length,
  }
  res.json({
    today,
    todayExerciseId: todayExercise?.id ?? null,
    categories,
    progress,
    courses: courses.map((c) => ({ ...c, completed: doneMap.has(`course:${c.id}`) })),
    scenarios: entries.filter((entry) => entry.type === 'scenario'),
    cases: entries.filter((entry) => entry.type === 'case'),
    exercises: exercises.map((e) => ({
      ...e,
      situation: e.excerpt,
      task: e.title,
      completed: doneMap.has(`exercise:${e.id}`),
      completedAt: doneMap.get(`exercise:${e.id}`) ?? null,
      reflection: refs.get(e.id) ?? '',
    })),
  })
}))

app.get('/api/handbook/search', handbookRoute((req, res, { entries }) => {
  const q = clean(req.query.q, 100)
  res.json({ q, results: searchHandbook(entries, q) })
}))

app.put('/api/handbook/courses/:id', handbookRoute((req, res, { entries }) => {
  const userId = req.user!.id
  const c = entries.find((x) => x.type === 'course' && x.id === req.params.id)
  if (!c) {
    res.status(404).json({ error: '没有找到这篇短课。' })
    return
  }
  const completed = req.body?.completed === true
  if (completed) {
    run(
      `INSERT INTO content_progress (user_id, content_type, content_id, completed_at)
       VALUES (?, 'course', ?, ?)
       ON CONFLICT(user_id, content_type, content_id) DO NOTHING`,
      userId,
      c.id,
      nowIso(),
    )
  } else {
    run("DELETE FROM content_progress WHERE user_id = ? AND content_type = 'course' AND content_id = ?", userId, c.id)
  }
  res.json({ completed })
}))

app.put('/api/handbook/exercises/:id', handbookRoute((req, res, { entries }) => {
  const userId = req.user!.id
  const e = entries.find((x) => x.type === 'exercise' && x.id === req.params.id)
  if (!e) {
    res.status(404).json({ error: '没有找到这个练习。' })
    return
  }
  const body = req.body ?? {}
  if (typeof body.reflection === 'string') {
    const text = clean(body.reflection, 3000)
    if (text) {
      run(
        `INSERT INTO reflections (user_id, exercise_id, text, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id, exercise_id) DO UPDATE SET text = excluded.text, updated_at = excluded.updated_at`,
        userId,
        e.id,
        text,
        nowIso(),
      )
    } else {
      run('DELETE FROM reflections WHERE user_id = ? AND exercise_id = ?', userId, e.id)
    }
  }
  if (typeof body.completed === 'boolean') {
    if (body.completed) {
      run(
        `INSERT INTO content_progress (user_id, content_type, content_id, completed_at)
         VALUES (?, 'exercise', ?, ?)
         ON CONFLICT(user_id, content_type, content_id) DO NOTHING`,
        userId,
        e.id,
        nowIso(),
      )
    } else {
      run(
        "DELETE FROM content_progress WHERE user_id = ? AND content_type = 'exercise' AND content_id = ?",
        userId,
        e.id,
      )
    }
  }
  const completed = !!get(
    "SELECT 1 AS x FROM content_progress WHERE user_id = ? AND content_type = 'exercise' AND content_id = ?",
    userId,
    e.id,
  )
  const reflection =
    get<{ text: string }>('SELECT text FROM reflections WHERE user_id = ? AND exercise_id = ?', userId, e.id)?.text ?? ''
  res.json({ completed, reflection })
}))

// ---------------------------------------------------------------------------
// 成长知识库 · Supabase 实操知识库（主题 → 分类 → 文章）
// ---------------------------------------------------------------------------

app.get('/api/growth', async (_req, res) => {
  res.setHeader('Cache-Control', 'private, no-store')
  try {
    res.json(await loadGrowthLibrary())
  } catch (err) {
    console.error('[growth]', err instanceof Error ? err.message : 'Supabase read failed')
    res.status(503).json({ error: '成长知识库暂时无法加载，请稍后重试。' })
  }
})

// ---------------------------------------------------------------------------
// 档案与成长
// ---------------------------------------------------------------------------

interface RelationshipRow {
  id: number
  user_id: number
  name: string
  stage: string
  personality: string
  notes: string
  created_at: string
  updated_at: string
}

function clientRelationship(row: RelationshipRow) {
  return {
    id: row.id,
    name: row.name,
    stage: row.stage,
    stageName: stageName(row.stage),
    personality: row.personality,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

async function buildGrowthContext(userId: number): Promise<string> {
  const lines: string[] = []
  const handbook = await loadHandbook().catch(() => null)
  const handbookCourses = handbook?.entries.filter((entry) => entry.type === 'course') ?? []
  const handbookExercises = handbook?.entries.filter((entry) => entry.type === 'exercise') ?? []
  const coursesTotal = handbookCourses.length || courses.length
  const exercisesTotal = handbookExercises.length || exercises.length
  const coursesDone = get<{ n: number }>(
    "SELECT COUNT(*) AS n FROM content_progress WHERE user_id = ? AND content_type = 'course'",
    userId,
  )?.n ?? 0
  const exercisesDone = get<{ n: number }>(
    "SELECT COUNT(*) AS n FROM content_progress WHERE user_id = ? AND content_type = 'exercise'",
    userId,
  )?.n ?? 0
  const reportRows = all<{ title: string; report_json: string; updated_at: string }>(
    `SELECT title, report_json, updated_at FROM conversations
     WHERE user_id = ? AND mode = 'practice' AND report_json IS NOT NULL
     ORDER BY updated_at DESC LIMIT 3`,
    userId,
  )
  const reports = reportRows
    .map((r) => ({ title: r.title, report: safeJson<PracticeReport | null>(r.report_json, null) }))
    .filter((r) => r.report)
  const avg = reports.length
    ? Math.round(reports.reduce((s, r) => s + (r.report?.overall ?? 0), 0) / reports.length)
    : null
  lines.push(`已学完短课 ${coursesDone}/${coursesTotal} 篇，每日一练 ${exercisesDone}/${exercisesTotal} 次。`)
  if (reports.length) {
    lines.push(`最近演练 ${reports.length} 次${avg !== null ? `，平均 ${avg} 分` : ''}。`)
    for (const r of reports) {
      const rep = r.report!
      lines.push(
        `- 《${r.title}》得分 ${rep.overall}：${rep.summary} 下一步：${(rep.nextPlan ?? []).slice(0, 2).join('；')}`,
      )
    }
  } else {
    lines.push('还没有完成过演练复盘。')
  }
  return lines.join('\n').slice(0, 1400)
}

async function getAdvisorContext(userId: number, relationshipId: number | null, lastMessage: string): Promise<AdvisorContext> {
  const user = get<{ nickname: string }>('SELECT nickname FROM users WHERE id = ?', userId)
  const p = getOrCreateMyProfile(userId)
  const rel = relationshipId
    ? get<RelationshipRow>('SELECT * FROM relationships WHERE id = ? AND user_id = ?', relationshipId, userId)
    : undefined
  const [growthKnowledge, growthContext] = await Promise.all([
    retrieveGrowthKnowledge(lastMessage, 2),
    buildGrowthContext(userId),
  ])
  return {
    userName: user?.nickname ?? '朋友',
    myProfile: { aboutMe: p.about_me, patterns: p.patterns, goals: p.goals },
    relationship: rel
      ? { name: rel.name, stageName: stageName(rel.stage), personality: rel.personality, notes: rel.notes }
      : null,
    growth: growthContext,
    knowledge: [retrieveKnowledge(lastMessage, 2), growthKnowledge].filter(Boolean).join('\n\n'),
  }
}

async function profilePayload(userId: number) {
  const user = get<{ id: number; nickname: string; created_at: string }>(
    'SELECT id, nickname, created_at FROM users WHERE id = ?',
    userId,
  )
  const p = getOrCreateMyProfile(userId)
  const rels = all<RelationshipRow>(
    'SELECT * FROM relationships WHERE user_id = ? ORDER BY updated_at DESC, id DESC',
    userId,
  ).map(clientRelationship)

  const reportRows = all<{ id: string; title: string; persona_json: string; report_json: string; updated_at: string }>(
    `SELECT id, title, persona_json, report_json, updated_at FROM conversations
     WHERE user_id = ? AND mode = 'practice' AND report_json IS NOT NULL
     ORDER BY updated_at DESC LIMIT 50`,
    userId,
  )
  const practiceHistory = reportRows
    .map((r) => {
      const rep = safeJson<PracticeReport | null>(r.report_json, null)
      const persona = safeJson<PersonaConfig | null>(r.persona_json, null)
      if (!rep) return null
      return {
        id: r.id,
        title: r.title,
        personaName: persona?.name ?? '',
        stageName: persona?.stageName ?? '',
        difficultyName: persona?.difficultyName ?? '',
        overall: rep.overall,
        summary: rep.summary,
        nextPlan: rep.nextPlan?.[0] ?? '',
        demo: !!rep.demo,
        updatedAt: r.updated_at,
      }
    })
    .filter(Boolean) as Array<{
    id: string
    title: string
    personaName: string
    stageName: string
    difficultyName: string
    overall: number
    summary: string
    nextPlan: string
    demo: boolean
    updatedAt: string
  }>

  const handbook = await loadHandbook().catch(() => null)
  const handbookCourses = handbook?.entries.filter((entry) => entry.type === 'course') ?? []
  const handbookExercises = handbook?.entries.filter((entry) => entry.type === 'exercise') ?? []
  const coursesTotal = handbookCourses.length || courses.length
  const exercisesTotal = handbookExercises.length || exercises.length

  const exerciseRows = all<{ content_id: string; completed_at: string }>(
    "SELECT content_id, completed_at FROM content_progress WHERE user_id = ? AND content_type = 'exercise' ORDER BY completed_at DESC",
    userId,
  )
  const exerciseHistory = exerciseRows
    .map((r) => {
      const e = handbookExercises.find((x) => x.id === r.content_id) ?? exercises.find((x) => x.id === r.content_id)
      return e ? { id: e.id, title: e.title, category: e.category, completedAt: r.completed_at } : null
    })
    .filter(Boolean)

  const courseRows = all<{ content_id: string; completed_at: string }>(
    "SELECT content_id, completed_at FROM content_progress WHERE user_id = ? AND content_type = 'course' ORDER BY completed_at DESC",
    userId,
  )
  const courseHistory = courseRows
    .map((r) => {
      const c = handbookCourses.find((x) => x.id === r.content_id) ?? courses.find((x) => x.id === r.content_id)
      return c ? { id: c.id, title: c.title, completedAt: r.completed_at } : null
    })
    .filter(Boolean)

  const avgScore = practiceHistory.length
    ? Math.round(practiceHistory.reduce((s, r) => s + r.overall, 0) / practiceHistory.length)
    : null

  return {
    user,
    myProfile: {
      aboutMe: p.about_me,
      patterns: p.patterns,
      goals: p.goals,
      updatedAt: p.updated_at,
    },
    relationships: rels,
    growth: {
      stats: {
        coursesDone: courseHistory.length,
        coursesTotal,
        exercisesDone: exerciseHistory.length,
        exercisesTotal,
        practiceCount: practiceHistory.length,
        avgScore,
      },
      practiceHistory,
      exerciseHistory,
      courseHistory,
    },
    ai: {
      enabled: isAiAvailable(),
      usedToday: aiUsedToday(userId),
      dailyLimit: isAiAvailable() ? AI_DAILY_LIMIT : null,
      ...(() => {
        const status = getUserAiPublicStatus(userId)
        return { configured: status.configured, model: status.model, keyHint: status.keyHint, updatedAt: status.updatedAt }
      })(),
    },
  }
}

app.get('/api/profile', async (req, res) => {
  const userId = req.user!.id
  run('UPDATE users SET last_seen_at = ? WHERE id = ?', nowIso(), userId)
  res.json(await profilePayload(userId))
})

app.put('/api/profile/me', (req, res) => {
  const userId = req.user!.id
  const current = getOrCreateMyProfile(userId)
  const aboutMe = req.body?.aboutMe !== undefined ? clean(req.body.aboutMe, 2000) : current.about_me
  const patterns = req.body?.patterns !== undefined ? clean(req.body.patterns, 2000) : current.patterns
  const goals = req.body?.goals !== undefined ? clean(req.body.goals, 2000) : current.goals
  run(
    `INSERT INTO my_profiles (user_id, about_me, patterns, goals, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET about_me = excluded.about_me, patterns = excluded.patterns, goals = excluded.goals, updated_at = excluded.updated_at`,
    userId,
    aboutMe,
    patterns,
    goals,
    nowIso(),
  )
  res.json({ myProfile: { aboutMe, patterns, goals } })
})

function relationshipInput(body: Record<string, unknown>) {
  const name = clean(body.name, 24).replace(/\s+/g, ' ')
  const stage = typeof body.stage === 'string' && relationshipStages.some((s) => s.id === body.stage) ? body.stage : 'new'
  const personality = clean(body.personality, 600)
  const notes = clean(body.notes, 3000)
  return { name, stage, personality, notes }
}

app.post('/api/profile/relationships', (req, res) => {
  const userId = req.user!.id
  const count = get<{ n: number }>('SELECT COUNT(*) AS n FROM relationships WHERE user_id = ?', userId)?.n ?? 0
  if (count >= 12) {
    res.status(400).json({ error: '最多先保存 12 个关系档案。' })
    return
  }
  const input = relationshipInput((req.body ?? {}) as Record<string, unknown>)
  if (codePointLen(input.name) < 1) {
    res.status(400).json({ error: '给她一个称呼吧，方便在对话里提起她。' })
    return
  }
  const now = nowIso()
  const r = run(
    'INSERT INTO relationships (user_id, name, stage, personality, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    userId,
    input.name,
    input.stage,
    input.personality,
    input.notes,
    now,
    now,
  )
  const row = get<RelationshipRow>('SELECT * FROM relationships WHERE id = ?', r.lastInsertRowid)!
  res.status(201).json({ relationship: clientRelationship(row) })
})

app.put('/api/profile/relationships/:id', (req, res) => {
  const userId = req.user!.id
  const existing = get<RelationshipRow>(
    'SELECT * FROM relationships WHERE id = ? AND user_id = ?',
    Number(req.params.id),
    userId,
  )
  if (!existing) {
    res.status(404).json({ error: '没有找到这个关系档案。' })
    return
  }
  const input = relationshipInput((req.body ?? {}) as Record<string, unknown>)
  if (codePointLen(input.name) < 1) {
    res.status(400).json({ error: '给她一个称呼吧。' })
    return
  }
  run(
    'UPDATE relationships SET name = ?, stage = ?, personality = ?, notes = ?, updated_at = ? WHERE id = ? AND user_id = ?',
    input.name,
    input.stage,
    input.personality,
    input.notes,
    nowIso(),
    existing.id,
    userId,
  )
  const row = get<RelationshipRow>('SELECT * FROM relationships WHERE id = ?', existing.id)!
  res.json({ relationship: clientRelationship(row) })
})

app.delete('/api/profile/relationships/:id', (req, res) => {
  const userId = req.user!.id
  const existing = get<{ id: number }>(
    'SELECT id FROM relationships WHERE id = ? AND user_id = ?',
    Number(req.params.id),
    userId,
  )
  if (!existing) {
    res.status(404).json({ error: '没有找到这个关系档案。' })
    return
  }
  run('UPDATE conversations SET relationship_id = NULL WHERE user_id = ? AND relationship_id = ?', userId, existing.id)
  run('DELETE FROM relationships WHERE id = ? AND user_id = ?', existing.id, userId)
  res.json({ ok: true })
})

// ---------------------------------------------------------------------------
// 恋爱军师
// ---------------------------------------------------------------------------

interface ConversationRow {
  id: string
  user_id: number
  mode: string
  title: string
  tone: string
  relationship_id: number | null
  persona_json: string | null
  status: string
  report_json: string | null
  created_at: string
  updated_at: string
}

function startSse(res: Response): void {
  res.status(200)
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no')
  res.flushHeaders()
  res.write(': connected\n\n')
}

function sseSend(res: Response, payload: Record<string, unknown>): void {
  if (res.writableEnded) return
  try {
    res.write(`data: ${JSON.stringify(payload)}\n\n`)
  } catch {
    // 客户端可能已断开
  }
}

function startSseKeepalive(res: Response): () => void {
  const timer = setInterval(() => {
    if (!res.writableEnded) {
      try {
        res.write(': keep-alive\n\n')
      } catch {
        // ignore
      }
    }
  }, 15_000)
  timer.unref()
  return () => clearInterval(timer)
}

function getOwnedConversation(id: string, userId: number): ConversationRow | undefined {
  return get<ConversationRow>('SELECT * FROM conversations WHERE id = ? AND user_id = ?', id, userId)
}

function relationshipBelongsTo(id: unknown, userId: number): boolean {
  if (!Number.isInteger(id)) return false
  return !!get('SELECT 1 AS x FROM relationships WHERE id = ? AND user_id = ?', id as number, userId)
}

app.get('/api/advisor/conversations', (req, res) => {
  const userId = req.user!.id
  const rows = all<{
    id: string
    title: string
    tone: string
    relationship_id: number | null
    created_at: string
    updated_at: string
    last_message: string | null
    message_count: number
  }>(
    `SELECT c.id, c.title, c.tone, c.relationship_id, c.created_at, c.updated_at,
       (SELECT content FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message,
       (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count
     FROM conversations c
     WHERE c.user_id = ? AND c.mode = 'advisor'
     ORDER BY c.updated_at DESC LIMIT 100`,
    userId,
  )
  const rels = new Map(
    all<{ id: number; name: string }>('SELECT id, name FROM relationships WHERE user_id = ?', userId).map((r) => [
      r.id,
      r.name,
    ]),
  )
  res.json({
    conversations: rows.map((r) => ({
      id: r.id,
      title: r.title,
      tone: r.tone,
      relationshipId: r.relationship_id,
      relationshipName: r.relationship_id ? rels.get(r.relationship_id) ?? null : null,
      lastMessage: (r.last_message ?? '').slice(0, 80),
      messageCount: r.message_count,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    })),
  })
})

app.get('/api/advisor/conversations/:id', (req, res) => {
  const userId = req.user!.id
  const conv = getOwnedConversation(req.params.id, userId)
  if (!conv || conv.mode !== 'advisor') {
    res.status(404).json({ error: '没有找到这段对话。' })
    return
  }
  const messages = all<{ id: number; role: string; content: string; created_at: string }>(
    "SELECT id, role, content, created_at FROM messages WHERE conversation_id = ? AND role IN ('user', 'assistant') ORDER BY id ASC",
    conv.id,
  )
  res.json({
    conversation: {
      id: conv.id,
      title: conv.title,
      tone: conv.tone,
      relationshipId: conv.relationship_id,
      createdAt: conv.created_at,
      updatedAt: conv.updated_at,
    },
    messages: messages.map((m) => ({ id: m.id, role: m.role, content: m.content, createdAt: m.created_at })),
  })
})

app.patch('/api/advisor/conversations/:id', (req, res) => {
  const userId = req.user!.id
  const conv = getOwnedConversation(req.params.id, userId)
  if (!conv || conv.mode !== 'advisor') {
    res.status(404).json({ error: '没有找到这段对话。' })
    return
  }
  let tone = conv.tone
  if (req.body?.tone !== undefined) {
    if (!isSafeTone(req.body.tone)) {
      res.status(400).json({ error: '没有这种语气风格。' })
      return
    }
    tone = req.body.tone
  }
  let relationshipId = conv.relationship_id
  if (req.body && Object.prototype.hasOwnProperty.call(req.body, 'relationshipId')) {
    const value = req.body.relationshipId
    if (value === null) relationshipId = null
    else if (relationshipBelongsTo(value, userId)) relationshipId = value as number
    else {
      res.status(400).json({ error: '这个关系档案不存在。' })
      return
    }
  }
  run(
    'UPDATE conversations SET tone = ?, relationship_id = ?, updated_at = ? WHERE id = ? AND user_id = ?',
    tone,
    relationshipId,
    nowIso(),
    conv.id,
    userId,
  )
  res.json({ ok: true, conversation: { id: conv.id, tone, relationshipId } })
})

app.delete('/api/advisor/conversations/:id', (req, res) => {
  const userId = req.user!.id
  const conv = getOwnedConversation(req.params.id, userId)
  if (!conv || conv.mode !== 'advisor') {
    res.status(404).json({ error: '没有找到这段对话。' })
    return
  }
  run('DELETE FROM conversations WHERE id = ? AND user_id = ?', conv.id, userId)
  res.json({ ok: true })
})

app.post('/api/advisor/chat', async (req, res) => {
  const user = req.user!
  const message = clean(req.body?.message, 4001)
  if (!message) {
    res.status(400).json({ error: '想跟晚风说什么？先写下你的情况吧。' })
    return
  }
  if (codePointLen(message) > 4000) {
    res.status(400).json({ error: '内容有点长，删减到 4000 字以内再发吧。' })
    return
  }
  const bodyTone = req.body?.tone
  if (bodyTone !== undefined && !isSafeTone(bodyTone)) {
    res.status(400).json({ error: '没有这种语气风格。' })
    return
  }
  const hasRelationship = req.body && Object.prototype.hasOwnProperty.call(req.body, 'relationshipId')
  let relationshipInput: number | null | undefined
  if (hasRelationship) {
    const value = req.body.relationshipId
    if (value === null) relationshipInput = null
    else if (relationshipBelongsTo(value, user.id)) relationshipInput = value as number
    else {
      res.status(400).json({ error: '这个关系档案不存在。' })
      return
    }
  }

  let conv: ConversationRow | undefined
  const incomingId = typeof req.body?.conversationId === 'string' ? req.body.conversationId : ''
  if (incomingId) {
    conv = getOwnedConversation(incomingId, user.id)
    if (!conv || conv.mode !== 'advisor') {
      res.status(404).json({ error: '没有找到这段对话。' })
      return
    }
  }
  if (isAiAvailable() && !consumeAiQuota(user.id, AI_DAILY_LIMIT)) {
    quotaExceededMessage(res)
    return
  }

  const now = nowIso()
  let isNew = false
  if (!conv) {
    isNew = true
    const id = newConversationId()
    const tone: ToneId = bodyTone ?? 'coach'
    const relId = relationshipInput === undefined ? null : relationshipInput
    run(
      `INSERT INTO conversations (id, user_id, mode, title, tone, relationship_id, created_at, updated_at)
       VALUES (?, ?, 'advisor', ?, ?, ?, ?, ?)`,
      id,
      user.id,
      makeAdvisorTitle(message),
      tone,
      relId,
      now,
      now,
    )
    conv = getOwnedConversation(id, user.id)!
  } else {
    const nextTone = bodyTone ?? conv.tone
    const nextRel = relationshipInput === undefined ? conv.relationship_id : relationshipInput
    if (nextTone !== conv.tone || nextRel !== conv.relationship_id) {
      run(
        'UPDATE conversations SET tone = ?, relationship_id = ?, updated_at = ? WHERE id = ?',
        nextTone,
        nextRel,
        now,
        conv.id,
      )
      conv = { ...conv, tone: nextTone, relationship_id: nextRel }
    }
  }

  const userMsg = run(
    "INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, 'user', ?, ?)",
    conv.id,
    message,
    now,
  )
  run('UPDATE conversations SET updated_at = ? WHERE id = ?', now, conv.id)

  const historyRows = all<{ role: string; content: string }>(
    "SELECT role, content FROM messages WHERE conversation_id = ? AND role IN ('user', 'assistant') ORDER BY id DESC LIMIT 32",
    conv.id,
  ).reverse()
  const history: ChatTurn[] = historyRows
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))

  const context = await getAdvisorContext(user.id, conv.relationship_id, message)
  let llmMessages: LlmMessage[] = []
  try {
    llmMessages = buildAdvisorMessages((conv.tone as ToneId) ?? 'coach', context, history)
  } catch (err) {
    console.error('[advisor] prompt build error', err)
  }

  startSse(res)
  const stopKeepalive = startSseKeepalive(res)
  sseSend(res, {
    type: 'meta',
    conversationId: conv.id,
    isNew,
    title: conv.title,
    tone: conv.tone,
    relationshipId: conv.relationship_id,
    userMessageId: userMsg.lastInsertRowid,
  })

  let answer = ''
  try {
    if (isAiAvailable()) {
      answer = await llmChatStream(
        { messages: llmMessages, temperature: 0.75, maxTokens: 1400 },
        (delta) => sseSend(res, { type: 'delta', text: delta }),
      )
    } else {
      answer = demoAdvisorReply({
        message,
        tone: (conv.tone as ToneId) ?? 'coach',
        relationshipName: context.relationship?.name,
        relationshipStageName: context.relationship?.stageName,
      })
      for (const chunk of chunkText(answer, 32)) {
        sseSend(res, { type: 'delta', text: chunk })
        await delay(10)
      }
    }
    const doneAt = nowIso()
    const saved = run(
      "INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, 'assistant', ?, ?)",
      conv.id,
      answer,
      doneAt,
    )
    run('UPDATE conversations SET updated_at = ? WHERE id = ?', doneAt, conv.id)
    sseSend(res, {
      type: 'done',
      conversationId: conv.id,
      messageId: saved.lastInsertRowid,
      createdAt: doneAt,
    })
  } catch (err) {
    console.error('[advisor] generation failed:', err instanceof Error ? err.message : err)
    sseSend(res, { type: 'error', message: aiErrorMessage(err) })
  } finally {
    stopKeepalive()
    res.end()
  }
})

// ---------------------------------------------------------------------------
// 演练场
// ---------------------------------------------------------------------------

function getPersonaFromConversation(conv: ConversationRow): PersonaConfig {
  return safeJson<PersonaConfig>(conv.persona_json, {
    name: '她',
    personalityId: 'slow',
    personalityName: '慢热内向',
    personalityDescription: '',
    stage: 'new',
    stageName: '刚认识',
    difficulty: 'normal',
    difficultyName: '标准',
    mood: '',
    goal: '',
    scenario: '',
    opening: '',
  })
}

function practiceDetailPayload(conv: ConversationRow) {
  const messages = all<{ id: number; role: string; content: string; created_at: string }>(
    'SELECT id, role, content, created_at FROM messages WHERE conversation_id = ? ORDER BY id ASC',
    conv.id,
  )
  const report = safeJson<PracticeReport | null>(conv.report_json, null)
  return {
    id: conv.id,
    title: conv.title,
    status: conv.status,
    persona: getPersonaFromConversation(conv),
    report,
    messages: messages.map((m) => ({ id: m.id, role: m.role, content: m.content, createdAt: m.created_at })),
    createdAt: conv.created_at,
    updatedAt: conv.updated_at,
  }
}

app.get('/api/practice/sessions', (req, res) => {
  const userId = req.user!.id
  const rows = all<{
    id: string
    title: string
    persona_json: string
    report_json: string
    status: string
    created_at: string
    updated_at: string
    message_count: number
  }>(
    `SELECT c.id, c.title, c.persona_json, c.report_json, c.status, c.created_at, c.updated_at,
       (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count
     FROM conversations c
     WHERE c.user_id = ? AND c.mode = 'practice'
     ORDER BY c.updated_at DESC LIMIT 80`,
    userId,
  )
  res.json({
    sessions: rows.map((r) => {
      const persona = safeJson<PersonaConfig | null>(r.persona_json, null)
      const report = safeJson<PracticeReport | null>(r.report_json, null)
      return {
        id: r.id,
        title: r.title,
        status: r.status,
        personaName: persona?.name ?? '',
        personalityName: persona?.personalityName ?? '',
        stageName: persona?.stageName ?? '',
        difficultyName: persona?.difficultyName ?? '',
        overall: report?.overall ?? null,
        summary: report?.summary ?? null,
        demo: !!report?.demo,
        messageCount: r.message_count,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }
    }),
  })
})

app.get('/api/practice/sessions/:id', (req, res) => {
  const userId = req.user!.id
  const conv = getOwnedConversation(req.params.id, userId)
  if (!conv || conv.mode !== 'practice') {
    res.status(404).json({ error: '没有找到这场演练。' })
    return
  }
  res.json({ session: practiceDetailPayload(conv) })
})

function makePersona(input: Record<string, unknown>): { persona?: PersonaConfig; error?: string } {
  const preset = typeof input.presetId === 'string' ? practicePresets.find((p) => p.id === input.presetId) : undefined
  const name = clean(input.name, 20).replace(/\s+/g, ' ') || preset?.personaName || '她'
  const personalityInput = input.personalityId === undefined ? preset?.personality : input.personalityId
  const known = personas.find((p) => p.id === personalityInput)
  let personalityId: string
  let personalityName: string
  let personalityDescription: string
  if (known) {
    personalityId = known.id
    personalityName = known.name
    personalityDescription = known.description
  } else {
    personalityId = 'custom'
    personalityName = clean(input.personalityName, 20) || '自定义性格'
    personalityDescription = clean(input.personalityDescription, 600)
    if (!personalityDescription) return { error: '请用一两句话描述一下她的性格，或者直接选一个预设性格。' }
  }
  const stageId = typeof input.stage === 'string' && relationshipStages.some((s) => s.id === input.stage)
    ? input.stage
    : preset?.stage ?? 'new'
  const difficultyId =
    typeof input.difficulty === 'string' && difficulties.some((d) => d.id === input.difficulty)
      ? input.difficulty
      : preset?.difficulty ?? 'normal'
  const mood = clean(input.mood, 200) || preset?.mood || '有点好奇'
  const goal = clean(input.goal, 300) || preset?.goal || '把这次聊天练得自然一点'
  const scenario = clean(input.scenario, 1200) || preset?.scenario || '一次普通的日常聊天。'
  const opening = clean(input.opening, 500) || preset?.opening || ''
  return {
    persona: {
      name,
      personalityId,
      personalityName,
      personalityDescription,
      stage: stageId,
      stageName: stageName(stageId),
      difficulty: difficultyId,
      difficultyName: difficulties.find((d) => d.id === difficultyId)?.name ?? '标准',
      mood,
      goal,
      scenario,
      opening,
      presetId: preset?.id,
      presetTitle: preset?.title,
    },
  }
}

function stripWrapping(text: string): string {
  let t = text.trim()
  for (const [left, right] of [
    ['「', '」'],
    ['“', '”'],
    ['"', '"'],
  ]) {
    if (t.startsWith(left) && t.endsWith(right)) t = t.slice(1, -1).trim()
  }
  return t.replace(/^(她|女生|消息)[:：]\s*/, '').trim()
}

app.post('/api/practice/sessions', async (req, res) => {
  const userId = req.user!.id
  const raw = (req.body ?? {}) as Record<string, unknown>
  const made = makePersona(raw)
  if (made.error || !made.persona) {
    res.status(400).json({ error: made.error ?? '演练设置不完整。' })
    return
  }
  const persona = made.persona
  const preset = persona.presetId ? practicePresets.find((p) => p.id === persona.presetId) : undefined

  let opening = preset ? preset.opening : stripWrapping(persona.opening)
  if (!opening) {
    if (isAiAvailable()) {
      if (!consumeAiQuota(userId, AI_DAILY_LIMIT)) {
        quotaExceededMessage(res)
        return
      }
      try {
        const generated = await llmChat({
          messages: buildOpeningMessages(persona),
          temperature: 0.9,
          maxTokens: 200,
        })
        opening = stripWrapping(generated).slice(0, 500)
      } catch (err) {
        console.error('[practice] opening generation failed:', aiErrorMessage(err))
        opening = demoOpening(persona)
      }
    } else {
      opening = demoOpening(persona)
    }
  }
  opening = clean(opening, 500) || '嗨，你好呀～'
  persona.opening = opening

  const id = newConversationId()
  const now = nowIso()
  const title = preset?.title ?? '自定义演练'
  run(
    `INSERT INTO conversations (id, user_id, mode, title, tone, persona_json, status, created_at, updated_at)
     VALUES (?, ?, 'practice', ?, 'coach', ?, 'active', ?, ?)`,
    id,
    userId,
    title,
    JSON.stringify(persona),
    now,
    now,
  )
  run(
    "INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, 'assistant', ?, ?)",
    id,
    opening,
    now,
  )
  const conv = getOwnedConversation(id, userId)!
  res.status(201).json({ session: practiceDetailPayload(conv) })
})

app.post('/api/practice/sessions/:id/messages', async (req, res) => {
  const userId = req.user!.id
  const conv = getOwnedConversation(req.params.id, userId)
  if (!conv || conv.mode !== 'practice') {
    res.status(404).json({ error: '没有找到这场演练。' })
    return
  }
  if (conv.status !== 'active') {
    res.status(409).json({ error: '这场演练已经结束啦，可以开始新的一场。' })
    return
  }
  const message = clean(req.body?.message, 2001)
  if (!message) {
    res.status(400).json({ error: '先写点什么，再回复她。' })
    return
  }
  if (codePointLen(message) > 2000) {
    res.status(400).json({ error: '一次说得太长啦，压缩到 2000 字以内吧。' })
    return
  }
  if (isAiAvailable() && !consumeAiQuota(userId, AI_DAILY_LIMIT)) {
    quotaExceededMessage(res)
    return
  }

  const persona = getPersonaFromConversation(conv)
  const beforeRows = all<{ role: string; content: string }>(
    "SELECT role, content FROM messages WHERE conversation_id = ? AND role IN ('user', 'assistant') ORDER BY id ASC",
    conv.id,
  )
  const beforeMessages = beforeRows.map((m) => ({ role: m.role, content: m.content }))

  const now = nowIso()
  const userMsg = run(
    "INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, 'user', ?, ?)",
    conv.id,
    message,
    now,
  )
  run('UPDATE conversations SET updated_at = ? WHERE id = ?', now, conv.id)

  const afterRows = all<{ role: string; content: string }>(
    "SELECT role, content FROM messages WHERE conversation_id = ? AND role IN ('user', 'assistant') ORDER BY id ASC",
    conv.id,
  )
  // 第一条 assistant 消息是开场白，已写进 system prompt，不重复传给模型
  const historyWithoutOpening = afterRows
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .slice(1)
    .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))

  startSse(res)
  const stopKeepalive = startSseKeepalive(res)
  sseSend(res, { type: 'meta', conversationId: conv.id, userMessageId: userMsg.lastInsertRowid })
  try {
    let reply = ''
    if (isAiAvailable()) {
      reply = await llmChatStream(
        { messages: buildPracticeMessages(persona, historyWithoutOpening), temperature: 0.95, maxTokens: 600 },
        (delta) => sseSend(res, { type: 'delta', text: delta }),
      )
    } else {
      reply = demoPracticeReply(persona, beforeMessages, message)
      for (const chunk of chunkText(reply, 12)) {
        sseSend(res, { type: 'delta', text: chunk })
        await delay(22)
      }
    }
    const doneAt = nowIso()
    const saved = run(
      "INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, 'assistant', ?, ?)",
      conv.id,
      reply,
      doneAt,
    )
    run('UPDATE conversations SET updated_at = ? WHERE id = ?', doneAt, conv.id)
    sseSend(res, { type: 'done', conversationId: conv.id, messageId: saved.lastInsertRowid, createdAt: doneAt })
  } catch (err) {
    console.error('[practice] reply failed:', err instanceof Error ? err.message : err)
    sseSend(res, { type: 'error', message: aiErrorMessage(err) })
  } finally {
    stopKeepalive()
    res.end()
  }
})

app.post('/api/practice/sessions/:id/hint', async (req, res) => {
  const userId = req.user!.id
  const conv = getOwnedConversation(req.params.id, userId)
  if (!conv || conv.mode !== 'practice') {
    res.status(404).json({ error: '没有找到这场演练。' })
    return
  }
  if (conv.status !== 'active') {
    res.status(409).json({ error: '这场演练已经结束了。' })
    return
  }
  const persona = getPersonaFromConversation(conv)
  const messages = all<{ role: string; content: string }>(
    "SELECT role, content FROM messages WHERE conversation_id = ? AND role IN ('user', 'assistant') ORDER BY id ASC",
    conv.id,
  )
  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content ?? ''
  if (isAiAvailable() && !consumeAiQuota(userId, AI_DAILY_LIMIT)) {
    quotaExceededMessage(res)
    return
  }
  if (!isAiAvailable()) {
    res.json({ hint: demoHint(persona, lastUser), demo: true })
    return
  }
  try {
    const transcript = formatTranscript(messages, persona.name)
    const hint = await llmChat({
      messages: buildHintMessages(persona, transcript),
      temperature: 0.55,
      maxTokens: 500,
      timeoutMs: 45_000,
    })
    res.json({ hint })
  } catch (err) {
    console.error('[practice] hint failed:', err instanceof Error ? err.message : err)
    res.status(502).json({ error: aiErrorMessage(err) })
  }
})

app.post('/api/practice/sessions/:id/report', async (req, res) => {
  const userId = req.user!.id
  const conv = getOwnedConversation(req.params.id, userId)
  if (!conv || conv.mode !== 'practice') {
    res.status(404).json({ error: '没有找到这场演练。' })
    return
  }
  if (conv.report_json) {
    res.json({ report: safeJson<PracticeReport | null>(conv.report_json, null), cached: true })
    return
  }
  const persona = getPersonaFromConversation(conv)
  const messages = all<{ role: string; content: string }>(
    "SELECT role, content FROM messages WHERE conversation_id = ? AND role IN ('user', 'assistant') ORDER BY id ASC",
    conv.id,
  )
  const userMessageCount = messages.filter((m) => m.role === 'user').length
  if (userMessageCount < 1) {
    res.status(400).json({ error: '先和她聊几句，再让晚风帮你复盘吧。' })
    return
  }
  if (isAiAvailable() && !consumeAiQuota(userId, AI_DAILY_LIMIT)) {
    quotaExceededMessage(res)
    return
  }
  try {
    let report: PracticeReport
    if (isAiAvailable()) {
      const transcript = formatTranscript(messages, persona.name)
      const text = await llmChat({
        messages: buildReportMessages(persona, transcript),
        temperature: 0.35,
        maxTokens: 2800,
        jsonMode: true,
        timeoutMs: 90_000,
      })
      let parsed: unknown
      try {
        parsed = extractJsonObject(text)
      } catch (err) {
        console.error('[practice] report JSON parse failed:', err instanceof Error ? err.message : err, text.slice(0, 300))
        res.status(502).json({ error: '复盘报告生成得不太顺利，请再点一次「生成复盘」。' })
        return
      }
      report = normalizeReport(parsed, { generatedAt: nowIso(), demo: false })
    } else {
      report = demoReport(persona, messages)
    }
    const doneAt = nowIso()
    run(
      "UPDATE conversations SET report_json = ?, status = 'ended', updated_at = ? WHERE id = ? AND user_id = ?",
      JSON.stringify(report),
      doneAt,
      conv.id,
      userId,
    )
    res.json({ report })
  } catch (err) {
    console.error('[practice] report failed:', err instanceof Error ? err.message : err)
    res.status(502).json({ error: aiErrorMessage(err) })
  }
})

app.delete('/api/practice/sessions/:id', (req, res) => {
  const userId = req.user!.id
  const conv = getOwnedConversation(req.params.id, userId)
  if (!conv || conv.mode !== 'practice') {
    res.status(404).json({ error: '没有找到这场演练。' })
    return
  }
  run('DELETE FROM conversations WHERE id = ? AND user_id = ?', conv.id, userId)
  res.json({ ok: true })
})

// ---------------------------------------------------------------------------
// BYOK：用户自己的 DeepSeek API Key 设置。GET 永不返回完整 Key 或密文。
// ---------------------------------------------------------------------------

app.get('/api/ai-settings', (req, res) => {
  const userId = req.user!.id
  const status = getUserAiPublicStatus(userId)
  res.json({
    ai: status,
    usage: {
      configured: status.configured,
      usedToday: aiUsedToday(userId),
      dailyLimit: status.configured ? AI_DAILY_LIMIT : null,
    },
  })
})

app.put('/api/ai-settings', async (req, res) => {
  try {
    const ai = await saveUserAiSettings(req.user!.id, req.body)
    res.json({ ai })
  } catch (err) {
    if (err instanceof AiSettingsError) {
      res.status(err.status).json({ error: err.message })
      return
    }
    console.error('[ai-settings] save failed:', err instanceof Error ? err.message : 'unknown')
    res.status(500).json({ error: '保存模型设置时出了点问题，请稍后再试。' })
  }
})

app.delete('/api/ai-settings', (req, res) => {
  deleteUserAiSettings(req.user!.id)
  res.json({ ai: getUserAiPublicStatus(req.user!.id) })
})

// ---------------------------------------------------------------------------
// 形象诊断：照片仅在内存中转发给视觉模型，不写数据库、不写磁盘、不写日志。
// ---------------------------------------------------------------------------

app.get('/api/style', (req, res) => {
  res.json({ analyses: listStyleAnalyses(req.user!.id) })
})

app.post('/api/style/analyze', async (req, res) => {
  const userId = req.user!.id
  if (!isAiAvailable()) {
    res.status(400).json({ error: '照片形象诊断需要你自己的 DeepSeek API Key，请先到「模型设置」配置后再试。' })
    return
  }
  if (getAiRuntimeConfig()?.model !== 'deepseek-flash') {
    res.status(400).json({ error: '照片形象诊断需要支持图片理解的 deepseek-flash，请到「模型设置」切换模型后再试。' })
    return
  }
  try {
    // 先校验图片格式与输入，避免无效图片白白消耗当天的 AI 次数。
    prepareStyleInput(req.body)
  } catch (err) {
    if (err instanceof StyleInputError) {
      res.status(400).json({ error: err.message })
      return
    }
    throw err
  }
  if (!consumeAiQuota(userId, AI_DAILY_LIMIT)) {
    quotaExceededMessage(res)
    return
  }
  try {
    const { report, input } = await analyzeStyle(req.body)
    const analysis = saveStyleAnalysis(userId, input, report)
    res.status(201).json({ analysis })
  } catch (err) {
    if (err instanceof StyleInputError) {
      res.status(400).json({ error: err.message })
      return
    }
    if (err instanceof AiError) {
      res.status(err.status).json({ error: err.message })
      return
    }
    console.error('[style-analysis]', err instanceof Error ? err.message : 'failed')
    res.status(500).json({ error: '形象诊断暂时没有完成，请稍后再试。' })
  }
})

app.delete('/api/style/:id', (req, res) => {
  const deleted = deleteStyleAnalysis(req.user!.id, req.params.id)
  if (!deleted) {
    res.status(404).json({ error: '没有找到这条形象诊断。' })
    return
  }
  res.json({ ok: true })
})

// ---------------------------------------------------------------------------
// 404 / 静态资源 / 错误处理
// ---------------------------------------------------------------------------

app.use('/api', (_req, res) => {
  res.status(404).json({ error: '这个接口不存在。' })
})

const distIndex = path.join(DIST_DIR, 'index.html')
if (fs.existsSync(distIndex)) {
  app.use(express.static(DIST_DIR, { index: false, maxAge: '1h' }))
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next()
    res.sendFile(distIndex)
  })
} else {
  app.get('/', (_req, res) => {
    res
      .status(200)
      .type('text/plain; charset=utf-8')
      .send('晚风后端正在运行。开发时请打开 Vite 地址 http://localhost:5173；生产环境请先执行 npm run build。')
  })
}

app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    next(err)
    return
  }
  console.error('[server error]', err instanceof Error ? err.message : err)
  if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.too.large') {
    res.status(413).json({ error: '内容太长啦，精简一下再试。' })
    return
  }
  if (err instanceof SyntaxError) {
    res.status(400).json({ error: '请求格式不对。' })
    return
  }
  res.status(500).json({ error: '服务器开小差了，请稍后再试。' })
})

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log('')
  console.log('  晚风 · 今晚的风，替你把话说软一点')
  console.log(`  → http://localhost:${PORT}`)
  console.log('  AI：BYOK（每个用户使用自己的 DeepSeek Key）')
  if (inviteInfo.generated) {
    console.log(`  邀请码（未设置 WANFENG_INVITE_CODE，已自动生成并存库）：${inviteInfo.generated}`)
  } else {
    console.log(`  邀请码：来自 WANFENG_INVITE_CODE（共 ${inviteCodes.length} 个）`)
  }
  console.log('')
})

function shutdown(signal: string): void {
  console.log(`\n晚风收到 ${signal}，正在关闭...`)
  server.close(() => {
    try {
      db.close()
    } catch {
      // ignore
    }
    process.exit(0)
  })
  setTimeout(() => process.exit(1), 4000).unref()
}
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
