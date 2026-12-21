import '../config'

const endpoint = 'https://lmedhudxlpmikjzudwlg.supabase.co/rest/v1/'
const types = new Map(Object.entries({
  短课: 'course',
  情境速查卡: 'scenario',
  案例拆解: 'case',
  每日一练: 'exercise',
} as const))

type Category = { id: string; title: string }
type Article = {
  id: string
  original_number: number
  title: string
  category_id: string
  original_chapter: string | null
  content_type: string
  body_markdown: string
  source_markdown: string | null
  source_urls: string[] | null
}

async function readRows<T>(table: string, select: string): Promise<T[]> {
  const key = process.env.HANDBOOK_SUPABASE_KEY?.trim()
  if (!key) throw new Error('Missing HANDBOOK_SUPABASE_KEY')

  const url = new URL(table, endpoint)
  url.search = new URLSearchParams({ select, order: 'id.asc', limit: '200' }).toString()
  const headers: Record<string, string> = { apikey: key, Prefer: 'count=exact' }
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`
  const rows: T[] = []
  const signal = AbortSignal.timeout(10_000)

  for (;;) {
    url.searchParams.set('offset', String(rows.length))
    const response = await fetch(url, { headers, signal, redirect: 'error' })
    if (!response.ok) throw new Error(`Supabase ${table}: HTTP ${response.status}`)
    const page = await response.json() as T[]
    rows.push(...page)
    const total = response.headers.get('content-range')?.split('/').at(-1)
    if (!page.length || (total && rows.length >= Number(total))) return rows
  }
}

export async function loadHandbook() {
  const [categories, articles] = await Promise.all([
    readRows<Category & { sort_order: number }>('love_guide_categories', 'id,title,sort_order'),
    readRows<Article>('love_guide_articles', 'id,original_number,title,category_id,original_chapter,content_type,body_markdown,source_markdown,source_urls'),
  ])
  categories.sort((a, b) => a.sort_order - b.sort_order)
  const titles = new Map(categories.map(({ id, title }) => [id, title]))

  const entries = articles.sort((a, b) => a.original_number - b.original_number).map((article) => {
    const type = types.get(article.content_type)
    const category = titles.get(article.category_id)
    if (!type || !category) throw new Error(`Invalid handbook category or content type for ${article.id}`)

    const body = article.body_markdown.trim()
    const source = article.source_markdown?.trim() ?? ''
    const sourceInBody = source && body.includes(source)
    const sourceUrls = [...new Set(article.source_urls ?? [])].filter((url) => {
      try {
        const { protocol } = new URL(url)
        return (protocol === 'https:' || protocol === 'http:') && !body.includes(url) && !source.includes(url)
      } catch {
        return false
      }
    })
    const excerpt = (body.split('\n').find((line) => line.trim()) ?? '')
      .replace(/^#+\s*|\*\*/g, '').replace(/^适用场景[：:]\s*/, '').trim()

    return {
      id: article.id,
      title: article.title,
      type,
      categoryId: article.category_id,
      category,
      order: article.original_number,
      subtitle: article.original_chapter ?? '',
      excerpt,
      body: sourceInBody && body.endsWith(source) ? body.slice(0, -source.length).trimEnd() : body,
      source: sourceInBody && !body.endsWith(source) ? '' : source,
      sourceUrls,
      minutes: Math.max(1, Math.ceil(body.length / 500)),
    }
  })
  return { categories: categories.map(({ id, title }) => ({ id, title })), entries }
}

const labels = { course: '体系短课', scenario: '情境速查', case: '聊天拆解', exercise: '每日一练' }

export function searchHandbook(entries: Awaited<ReturnType<typeof loadHandbook>>['entries'], query: string) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!terms.length) return []

  return entries.map((entry) => {
    const title = entry.title.toLowerCase()
    const text = [title, entry.category, entry.subtitle, entry.body, entry.source, labels[entry.type]].join('\n').toLowerCase()
    return { entry, score: terms.every((term) => text.includes(term)) ? 1 + terms.filter((term) => title.includes(term)).length : 0 }
  }).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score).map(({ entry }) => ({
    id: entry.id,
    type: entry.type,
    typeLabel: labels[entry.type],
    title: entry.title,
    subtitle: entry.subtitle,
    snippet: entry.excerpt,
  }))
}
