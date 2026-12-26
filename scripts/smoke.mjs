// 晚风 API 冒烟测试：不依赖额外库，Node 22 直接运行。
// 用法：先启动后端；在 wanfeng 目录执行 `node scripts/smoke.mjs`
// 可覆盖：BASE_URL、SMOKE_INVITE（默认读取 .env 的 WANFENG_INVITE_CODE 第一项）、SMOKE_DEEPSEEK_KEY（默认读取 .env 的 DEEPSEEK_API_KEY）
// BYOK 说明：测试脚本会通过 /api/ai-settings 为临时测试用户保存自己的 Key；服务端不会把 .env 的 DEEPSEEK_API_KEY 当成公共 Key。

import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8787'

function readInviteFromEnvFile() {
  const p = path.resolve(process.cwd(), '.env')
  if (!fs.existsSync(p)) return ''
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*WANFENG_INVITE_CODE\s*=\s*(.*)\s*$/)
    if (m) return m[1].replace(/^['"]|['"]$/g, '')
  }
  return ''
}

function readFromEnvFile(name) {
  const p = path.resolve(process.cwd(), '.env')
  if (!fs.existsSync(p)) return ''
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(new RegExp(`^\\s*${name}\\s*=\\s*(.*)\\s*$`))
    if (m) return m[1].replace(/^['"]|['"]$/g, '')
  }
  return ''
}

const INVITE = (process.env.SMOKE_INVITE || readInviteFromEnvFile()).split(',')[0].trim()
if (!INVITE) {
  console.error('未找到邀请码：请设置 SMOKE_INVITE 或在 .env 里写 WANFENG_INVITE_CODE')
  process.exit(1)
}
const BYOK_KEY = process.env.SMOKE_DEEPSEEK_KEY || readFromEnvFile('DEEPSEEK_API_KEY')
if (!BYOK_KEY) {
  console.error('未找到 BYOK 测试用 DeepSeek Key：请设置 SMOKE_DEEPSEEK_KEY，或在 .env 里写 DEEPSEEK_API_KEY（仅测试脚本使用，服务器不会拿它当公共 Key）')
  process.exit(1)
}

let cookie = ''

async function api(method, url, body, opts = {}) {
  const headers = { ...(opts.headers || {}) }
  if (cookie) headers.Cookie = cookie
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(BASE + url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : []
  if (setCookies.length) cookie = setCookies.map((c) => c.split(';')[0]).join('; ')
  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }
  if (!res.ok && !opts.allowError) {
    throw new Error(`${method} ${url} -> HTTP ${res.status}: ${text.slice(0, 400)}`)
  }
  return { status: res.status, data }
}

async function sse(url, body) {
  const res = await fetch(BASE + url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify(body),
  })
  assert.equal(res.status, 200, `SSE status ${res.status}`)
  assert.match(res.headers.get('content-type') || '', /text\/event-stream/)
  const text = await res.text()
  const events = []
  for (const block of text.split(/\r?\n\r?\n/)) {
    for (const line of block.split(/\r?\n/)) {
      if (!line.startsWith('data:')) continue
      try {
        events.push(JSON.parse(line.slice(5).trim()))
      } catch {
        // ignore
      }
    }
  }
  return { events, raw: text }
}

function assertOk(condition, message) {
  assert.ok(condition, message)
}

async function main() {
  console.log('BASE', BASE)

  const health = await api('GET', '/api/health')
  assert.equal(health.data.ok, true)
  assert.equal(health.data.aiMode, 'byok')
  console.log('✓ health; aiMode =', health.data.aiMode)

  const meta = await api('GET', '/api/meta')
  assert.equal(meta.data.name, '晚风')
  assert.equal(meta.data.tones.length, 3)
  assert.equal(meta.data.presets.length, 6)
  assert.equal(meta.data.growth.articles, 209)
  assert.equal(meta.data.growth.categories, 151)
  assert.equal(meta.data.growth.topCategories, 12)
  assert.equal(meta.data.growth.sources, 260)
  assert.equal(meta.data.growth.images, 207)
  console.log('✓ meta:', meta.data.modeLabel, '| tones', meta.data.tones.length, '| presets', meta.data.presets.length)

  const nickname = `烟测_${Date.now().toString().slice(-8)}`
  const login = await api('POST', '/api/auth/login', { nickname, inviteCode: INVITE })
  assert.equal(login.data.user.nickname, nickname, '中文昵称应原样保存')
  assert.ok(cookie.includes('wanfeng_session='))
  console.log('✓ login with UTF-8 nickname:', nickname)

  // BYOK：新用户默认没有自己的模型 Key，随后通过设置接口保存并验证自己的 Key。
  const freshProfile = await api('GET', '/api/profile')
  assert.equal(freshProfile.data.ai.enabled, false, 'new user should start in demo mode')
  const freshSettings = await api('GET', '/api/ai-settings')
  assert.equal(freshSettings.data.ai.configured, false)
  assert.equal(freshSettings.data.ai.encryptionReady, true, 'WANFENG_BYOK_SECRET should be configured for tests')
  const badKey = await api('PUT', '/api/ai-settings', { apiKey: 'sk-not-a-real-key', model: 'deepseek-flash' }, { allowError: true })
  assert.equal(badKey.status, 400, 'invalid BYOK key must be rejected')
  const savedAi = await api('PUT', '/api/ai-settings', { apiKey: BYOK_KEY, model: 'deepseek-flash' })
  assert.equal(savedAi.data.ai.configured, true)
  assert.ok(savedAi.data.ai.keyHint && savedAi.data.ai.keyHint.includes('…'), 'key should only be returned masked')
  assert.ok(!JSON.stringify(savedAi.data).includes(BYOK_KEY), 'full API key must never be returned')
  const byokProfile = await api('GET', '/api/profile')
  assert.equal(byokProfile.data.ai.enabled, true, 'profile should switch to online after saving own key')
  assert.equal(byokProfile.data.ai.model, 'deepseek-flash')
  const byokMeta = await api('GET', '/api/meta')
  assert.equal(byokMeta.data.aiEnabled, true, 'meta should reflect current user BYOK availability')
  console.log('✓ BYOK: own key saved + verified; online mode enabled for this user only')

  const badLogin = await api('POST', '/api/auth/login', { nickname: '坏邀请码测试', inviteCode: 'wrong-code' }, { allowError: true })
  assert.equal(badLogin.status, 401)

  const hb = await api('GET', '/api/handbook')
  assert.equal(hb.data.categories.length, 10)
  assert.equal(hb.data.courses.length, 19)
  assert.equal(hb.data.scenarios.length, 61)
  assert.equal(hb.data.cases.length, 8)
  assert.equal(hb.data.exercises.length, 7)
  assert.ok(hb.data.courses[0].title.includes('女生'))
  assert.ok(hb.data.courses[0].body.length > 100)
  console.log('✓ handbook:', hb.data.courses.length, 'courses /', hb.data.scenarios.length, 'scenarios /', hb.data.cases.length, 'cases /', hb.data.exercises.length, 'exercises; today =', hb.data.todayExerciseId)

  const search = await api('GET', '/api/handbook/search?q=' + encodeURIComponent('女生'))
  assert.ok(search.data.results.length > 0)
  console.log('✓ search top:', search.data.results[0].title)

  const styleHistory = await api('GET', '/api/style')
  assert.ok(Array.isArray(styleHistory.data.analyses), 'style history should be an array')
  const badStyle = await api('POST', '/api/style/analyze', { faceImage: 'data:image/png;base64,AAAA' }, { allowError: true })
  assert.equal(badStyle.status, 400, 'invalid face image should be rejected before calling AI')
  console.log('✓ style diagnosis: history endpoint + invalid-image validation')

  // ---------------- 成长知识库 · Supabase 实操知识库 ----------------
  const growth = await api('GET', '/api/growth')
  assert.equal(growth.data.categories.length, 12)
  assert.equal(growth.data.stats.topCategories, 12)
  assert.equal(growth.data.stats.categories, 151)
  assert.equal(growth.data.stats.modules, 89)
  assert.equal(growth.data.stats.styles, 50)
  assert.equal(growth.data.stats.articles, 209)
  assert.equal(growth.data.articles.length, 209)
  assert.equal(growth.data.stats.sources, 260)
  assert.equal(growth.data.sources.length, 260)
  assert.equal(growth.data.stats.images, 207)
  assert.equal(growth.data.images.length, 207)
  assert.equal(growth.data.stats.sourcedArticles, 191)
  assert.equal(growth.data.stats.hanCount, 120855)
  assert.equal(growth.data.editions[0], '成长知识库·纯实操版')
  assert.equal('claims' in growth.data, false, '旧观点库字段应已移除')
  assert.equal('audit' in growth.data, false)
  assert.equal('days' in growth.data, false, '30 天计划数据应已移除')
  assert.equal('progress' in growth.data, false)
  const allCatIds = new Set()
  const collectCats = (nodes) => nodes.forEach((n) => { allCatIds.add(n.id); collectCats(n.children) })
  collectCats(growth.data.categories)
  assert.equal(allCatIds.size, 151)
  const sourceSet = new Set(growth.data.sources.map((s) => s.id))
  const imageSet = new Set(growth.data.images.map((i) => i.id))
  assert.ok(growth.data.articles.every((a) => allCatIds.has(a.chapterId) && allCatIds.has(a.moduleId) && allCatIds.has(a.categoryId)), '每篇文章的分类都要有效')
  assert.ok(growth.data.articles.every((a) => a.sourceIds.every((id) => sourceSet.has(id))), '来源 ID 都要可解析')
  assert.ok(growth.data.articles.every((a) => a.imageIds.every((id) => imageSet.has(id))), '图示 ID 都要可解析')
  assert.ok(growth.data.articles.every((a) => a.content.length >= 200), '每篇应有完整正文')
  assert.ok(growth.data.articles.find((a) => a.id === 'WF2-P01-M01-001')?.title.includes('十五分钟现状记录'))
  assert.ok(growth.data.articles.find((a) => a.styleId === 'P07-S01')?.title.includes('干净清爽'))
  const photography = growth.data.categories.find((c) => c.name === '摄影与线上形象')
  assert.ok(photography && photography.totalArticleCount === 11)
  console.log('✓ growth KB (Supabase):', growth.data.articles.length, 'articles /', growth.data.stats.categories, 'categories /', growth.data.stats.topCategories, 'topics /', growth.data.sources.length, 'sources /', growth.data.images.length, 'images')

  const courseDone = await api('PUT', '/api/handbook/courses/' + encodeURIComponent(hb.data.courses[0].id), { completed: true })
  assert.equal(courseDone.data.completed, true)
  const exSaved = await api('PUT', '/api/handbook/exercises/' + encodeURIComponent(hb.data.exercises[0].id), {
    reflection: '事实：她回了一个「哦」。可能：累了/有点失落。确认：我感觉你有点不开心，是我刚才没认真听吗？',
    completed: true,
  })
  assert.equal(exSaved.data.completed, true)
  assert.ok(exSaved.data.reflection.includes('事实'))
  console.log('✓ progress saved (course + exercise reflection)')

  const rel = await api('POST', '/api/profile/relationships', {
    name: '小满',
    stage: 'ambiguous',
    personality: '慢热内向，喜欢猫和摄影，需要安全感',
    notes: '聚会认识；最近聊天热度不错，但我有点急着邀约。',
  })
  const relId = rel.data.relationship.id
  assert.ok(relId)
  const my = await api('PUT', '/api/profile/me', {
    aboutMe: '27 岁，产品经理，恋爱经验不多，容易想太多。',
    patterns: '她一冷淡我就忍不住连发消息询问。',
    goals: '学会先接住情绪，再表达自己；尊重她的节奏。',
  })
  assert.ok(my.data.myProfile.goals.includes('接住情绪'))
  console.log('✓ profile + relationship saved; id =', relId)

  // ---------------- 恋爱军师（演示模式流式） ----------------
  const s1 = await sse('/api/advisor/chat', {
    message: '她回消息特别慢，我是不是应该再发一条问问她？我们最近本来聊得挺好的。',
    tone: 'coach',
    relationshipId: relId,
  })
  const metaEvent = s1.events.find((e) => e.type === 'meta')
  const doneEvent = s1.events.find((e) => e.type === 'done')
  const deltaText = s1.events.filter((e) => e.type === 'delta').map((e) => e.text).join('')
  assert.ok(metaEvent?.conversationId)
  assert.ok(doneEvent?.messageId)
  assert.ok(deltaText.length > 50, '应有流式回复内容')
  assert.ok(!s1.events.some((e) => e.type === 'error'), '不应出现 error 事件')
  const conversationId = metaEvent.conversationId
  console.log('✓ advisor SSE: conversation', conversationId, 'reply chars =', deltaText.length)

  const s2 = await sse('/api/advisor/chat', {
    message: '那我先不追问了。等我想清楚再问她，可以吗？',
    conversationId,
    tone: 'gentle',
    relationshipId: relId,
  })
  assert.ok(s2.events.some((e) => e.type === 'done'), '第二轮应完成')
  assert.equal(s2.events.find((e) => e.type === 'meta')?.conversationId, conversationId)
  assert.ok(s2.events.filter((e) => e.type === 'delta').map((e) => e.text).join('').length > 20)

  const conv = await api('GET', '/api/advisor/conversations/' + conversationId)
  assert.equal(conv.data.messages.length, 4)
  assert.equal(conv.data.messages[0].role, 'user')
  assert.equal(conv.data.messages[1].role, 'assistant')
  assert.equal(conv.data.messages[1].content, deltaText)
  assert.equal(conv.data.messages[2].role, 'user')
  assert.equal(conv.data.messages[3].role, 'assistant')

  const patched = await api('PATCH', '/api/advisor/conversations/' + conversationId, { tone: 'gentle', relationshipId: relId })
  assert.equal(patched.data.conversation.tone, 'gentle')
  const list = await api('GET', '/api/advisor/conversations')
  assert.ok(list.data.conversations.some((c) => c.id === conversationId && c.relationshipName === '小满'))
  console.log('✓ advisor multi-turn persisted, tone switched, list ok')

  // ---------------- 演练场 ----------------
  const created = await api('POST', '/api/practice/sessions', { presetId: 'tired' })
  const session = created.data.session
  assert.equal(session.status, 'active')
  assert.equal(session.persona.name, '苏念')
  assert.equal(session.persona.personalityName, '理性独立')
  assert.equal(session.messages.length, 1)
  assert.equal(session.messages[0].role, 'assistant')
  assert.ok(session.messages[0].content.includes('累'))
  const sid = session.id
  console.log('✓ practice session created:', session.title, '| opening:', session.messages[0].content.slice(0, 24))

  const p1 = await sse('/api/practice/sessions/' + sid + '/messages', {
    message: '辛苦了。今天是怎么累成这样？想跟我吐槽两句吗？',
  })
  const pDone = p1.events.find((e) => e.type === 'done')
  const pText = p1.events.filter((e) => e.type === 'delta').map((e) => e.text).join('')
  assert.ok(pDone, '应收到 done')
  assert.ok(pText.length > 0)
  console.log('✓ practice SSE reply:', pText.slice(0, 60))

  const hint = await api('POST', '/api/practice/sessions/' + sid + '/hint', {})
  assert.ok(hint.data.hint && hint.data.hint.length > 20)
  console.log('✓ hint:', hint.data.hint.split('\n')[1]?.slice(0, 60) || hint.data.hint.slice(0, 60))

  const reportRes = await api('POST', '/api/practice/sessions/' + sid + '/report', {})
  const report = reportRes.data.report
  assert.ok(report)
  assert.equal(report.dimensions.length, 5)
  assert.equal(typeof report.overall, 'number')
  assert.ok(Array.isArray(report.improvements))
  assert.ok(Array.isArray(report.innerMonologue))
  assert.ok(report.nextPlan.length >= 1)
  assert.equal(report.demo, false, 'report.demo should be false when BYOK user has a live model')
  console.log('✓ report:', 'overall', report.overall, '| dims', report.dimensions.map((d) => d.score).join('/'), '| improvements', report.improvements.length, '| mono', report.innerMonologue.length, '| demo', report.demo)

  const ended = await api('GET', '/api/practice/sessions/' + sid)
  assert.equal(ended.data.session.status, 'ended')
  assert.ok(ended.data.session.report)
  const afterEnd = await api('POST', '/api/practice/sessions/' + sid + '/messages', { message: '还在吗' }, { allowError: true })
  assert.equal(afterEnd.status, 409)
  console.log('✓ report persisted, session ended, further messages blocked')

  const practiceList = await api('GET', '/api/practice/sessions')
  assert.ok(practiceList.data.sessions.some((s) => s.id === sid && s.overall !== null))
  const profile = await api('GET', '/api/profile')
  assert.ok(profile.data.growth.practiceHistory.some((p) => p.id === sid))
  assert.ok(profile.data.growth.stats.practiceCount >= 1)
  assert.ok(profile.data.growth.stats.coursesDone >= 1)
  assert.ok(profile.data.growth.exerciseHistory.length >= 1)
  console.log('✓ growth history + stats updated; avg score =', profile.data.growth.stats.avgScore)

  // 数据隔离：另一个用户不能读取、也不能访问当前用户的会话
  const strangerLogin = await fetch(BASE + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nickname: `路测_${Date.now().toString().slice(-6)}`, inviteCode: INVITE }),
  })
  assert.equal(strangerLogin.status, 200)
  const strangerCookie = (strangerLogin.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ')
  assert.ok(strangerCookie.includes('wanfeng_session='))
  const peekAdvisor = await fetch(BASE + '/api/advisor/conversations/' + conversationId, { headers: { Cookie: strangerCookie } })
  const peekPractice = await fetch(BASE + '/api/practice/sessions/' + sid, { headers: { Cookie: strangerCookie } })
  assert.equal(peekAdvisor.status, 404, '其他用户不应读到这份军师会话')
  assert.equal(peekPractice.status, 404, '其他用户不应读到这场演练')
  console.log('✓ per-user data isolation verified (cross-account reads return 404)')

  // 自定义人设（演示开场）
  const custom = await api('POST', '/api/practice/sessions', {
    name: '阿梨',
    personalityId: 'custom',
    personalityName: '外冷内热',
    personalityDescription: '说话简短，其实很在意细节；讨厌被敷衍。',
    stage: 'pursuing',
    difficulty: 'normal',
    mood: '有点困，但还想聊两句',
    goal: '自然聊下去',
    scenario: '晚上十一点，她刚下班。',
    opening: '',
  })
  assert.ok(custom.data.session.persona.opening)
  console.log('✓ custom persona session created, demo opening:', custom.data.session.messages[0].content)

  const out = await api('POST', '/api/auth/logout', {})
  assert.equal(out.data.ok, true)
  do {
    const unauth = await api('GET', '/api/handbook', undefined, { allowError: true })
    assert.equal(unauth.status, 401)
    break
  } while (false)
  console.log('✓ logout → protected API returns 401')
  console.log('\nALL SMOKE TESTS PASSED ✅')
}

main().catch((err) => {
  console.error('\nSMOKE FAILED ❌')
  console.error(err)
  process.exit(1)
})
