// 把 Supabase 里当前的「恋爱秘籍」导出成仓库留档快照（不包含任何密钥）。
// 用法：node scripts/sync-handbook-snapshot.mjs
// 线上/本地 API 仍然实时读取 Supabase；这个 JSON 只是 GitHub 的版本记录与离线备份。
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const REST = 'https://lmedhudxlpmikjzudwlg.supabase.co/rest/v1/'
const PAGE_SIZE = 500

function readKey() {
  if (process.env.HANDBOOK_SUPABASE_KEY?.trim()) return process.env.HANDBOOK_SUPABASE_KEY.trim()
  const envPath = path.join(ROOT, '.env')
  if (!fs.existsSync(envPath)) throw new Error('Missing HANDBOOK_SUPABASE_KEY (set env or .env)')
  const line = fs.readFileSync(envPath, 'utf8').split(/\r?\n/).find((l) => l.trim().startsWith('HANDBOOK_SUPABASE_KEY='))
  if (!line) throw new Error('Missing HANDBOOK_SUPABASE_KEY in .env')
  return line.slice(line.indexOf('=') + 1).trim()
}

async function fetchAll(table, order) {
  const key = readKey()
  const rows = []
  for (let guard = 0; guard < 50; guard++) {
    const url = new URL(table, REST)
    url.search = new URLSearchParams({ select: '*', order, limit: String(PAGE_SIZE), offset: String(rows.length) }).toString()
    const headers = { apikey: key, Prefer: 'count=exact' }
    if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(20_000), redirect: 'error' })
    if (!response.ok) throw new Error(`Supabase ${table}: HTTP ${response.status}`)
    const page = await response.json()
    if (!Array.isArray(page)) throw new Error(`Supabase ${table}: unexpected response`)
    rows.push(...page)
    const total = Number(response.headers.get('content-range')?.split('/').at(-1))
    if (!page.length) break
    if (Number.isFinite(total) && rows.length >= total) break
    if (!Number.isFinite(total) && page.length < PAGE_SIZE) break
  }
  return rows
}

const [categories, articles] = await Promise.all([
  fetchAll('love_guide_categories', 'sort_order.asc'),
  fetchAll('love_guide_articles', 'original_number.asc'),
])
const byContentType = {}
for (const article of articles) {
  byContentType[article.content_type] = (byContentType[article.content_type] ?? 0) + 1
}
const snapshot = {
  syncedAt: new Date().toISOString(),
  source: {
    project: 'lmedhudxlpmikjzudwlg.supabase.co',
    tables: ['love_guide_categories', 'love_guide_articles'],
  },
  counts: { categories: categories.length, articles: articles.length, byContentType },
  categories,
  articles,
}
const outDir = path.join(ROOT, 'docs', 'data')
fs.mkdirSync(outDir, { recursive: true })
const outPath = path.join(outDir, 'handbook-snapshot.json')
fs.writeFileSync(outPath, JSON.stringify(snapshot, null, 2), 'utf8')
console.log(`Saved ${outPath}`)
console.log(`categories=${categories.length} articles=${articles.length} ${JSON.stringify(byContentType)}`)
