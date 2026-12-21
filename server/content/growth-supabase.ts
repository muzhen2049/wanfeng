import '../config'

/**
 * 成长知识库 · Supabase 数据源（2026-12-21）
 *
 * 读取 wanfeng_growth_categories / articles / sources / images 四张表，
 * 组装成前端可直接使用的「主题 → 分类 → 文章」数据。只读，不改 Supabase 数据。
 * 使用服务端 HANDBOOK_SUPABASE_KEY（与恋爱秘籍共用同一个 Supabase 项目）。
 */

const GROWTH_REST = 'https://lmedhudxlpmikjzudwlg.supabase.co/rest/v1/'
const PAGE_SIZE = 500
const CACHE_TTL_MS = 30_000

type CategoryRow = {
  id: string
  parent_id: string | null
  name: string
  level: number
  sort_order: number
}

type ArticleRow = {
  id: string
  chapter_id: string
  module_id: string
  style_id: string | null
  category_id: string
  title: string
  content: string
  han_count: number | null
  tags: string[] | null
  category_path: string[] | null
  source_ids: string[] | null
  image_ids: string[] | null
  example_type: string | null
  content_type: string | null
  edition: string | null
  sort_order: number | null
  updated_at: string | null
}

type SourceRow = {
  id: string
  title: string
  url: string
  checked: string | null
  metadata: Record<string, unknown> | null
}

type ImageRow = {
  id: string
  caption: string | null
  asset_path: string | null
  sha256: string | null
  image_type: string | null
  license: string | null
  metadata: Record<string, unknown> | null
  storage_bucket: string | null
  storage_object_path: string | null
}

export interface GrowthCategoryNode {
  id: string
  name: string
  level: number
  parentId: string | null
  sortOrder: number
  /** 直接挂在这个分类下的文章数 */
  articleCount: number
  /** 含所有子分类的文章总数 */
  totalArticleCount: number
  children: GrowthCategoryNode[]
}

export interface GrowthArticle {
  id: string
  chapterId: string
  moduleId: string
  styleId: string | null
  categoryId: string
  title: string
  content: string
  hanCount: number
  tags: string[]
  categoryPath: string[]
  sourceIds: string[]
  imageIds: string[]
  exampleType: string | null
  contentType: string | null
  edition: string | null
  sortOrder: number
  updatedAt: string | null
}

export interface GrowthSource {
  id: string
  title: string
  url: string
  checked: string | null
  type: string | null
}

export interface GrowthImage {
  id: string
  caption: string
  assetPath: string
  imageType: string | null
  license: string | null
  width: number | null
  height: number | null
  hasStoredAsset: boolean
}

export interface GrowthStats {
  articles: number
  categories: number
  topCategories: number
  modules: number
  styles: number
  sources: number
  images: number
  hanCount: number
  sourcedArticles: number
  checkedFrom: string | null
  checkedTo: string | null
}

export interface GrowthLibrary {
  categories: GrowthCategoryNode[]
  articles: GrowthArticle[]
  sources: GrowthSource[]
  images: GrowthImage[]
  stats: GrowthStats
  editions: string[]
}

function getSupabaseKey(): string {
  const key = process.env.HANDBOOK_SUPABASE_KEY?.trim()
  if (!key) throw new Error('Missing HANDBOOK_SUPABASE_KEY')
  return key
}

async function readTable<T>(table: string): Promise<T[]> {
  const key = getSupabaseKey()
  const rows: T[] = []
  let total: number | null = null

  for (let guard = 0; guard < 50; guard++) {
    const url = new URL(table, GROWTH_REST)
    url.search = new URLSearchParams({
      select: '*',
      order: 'id.asc',
      limit: String(PAGE_SIZE),
      offset: String(rows.length),
    }).toString()
    const headers: Record<string, string> = { apikey: key, Prefer: 'count=exact' }
    if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`
    const response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(20_000),
      redirect: 'error',
    })
    if (!response.ok) throw new Error(`Supabase growth ${table}: HTTP ${response.status}`)
    const page = (await response.json()) as T[]
    if (!Array.isArray(page)) throw new Error(`Supabase growth ${table}: unexpected response`)
    rows.push(...page)
    if (total === null) {
      const range = response.headers.get('content-range')
      const parsed = range?.split('/').at(-1)
      total = parsed && Number.isFinite(Number(parsed)) ? Number(parsed) : null
    }
    if (!page.length) break
    if (total !== null && rows.length >= total) break
    if (total === null && page.length < PAGE_SIZE) break
  }

  return rows
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : []
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function buildCategoryTree(categoryRows: CategoryRow[], articleRows: ArticleRow[]): GrowthCategoryNode[] {
  const nodes = new Map<string, GrowthCategoryNode>()
  for (const row of categoryRows) {
    nodes.set(row.id, {
      id: row.id,
      name: row.name,
      level: row.level,
      parentId: row.parent_id,
      sortOrder: row.sort_order,
      articleCount: 0,
      totalArticleCount: 0,
      children: [],
    })
  }
  for (const row of articleRows) {
    const node = nodes.get(row.category_id)
    if (node) node.articleCount += 1
  }
  for (const node of nodes.values()) {
    if (node.parentId) nodes.get(node.parentId)?.children.push(node)
  }
  for (const node of [...nodes.values()].sort((a, b) => b.level - a.level)) {
    node.children.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'zh-Hans-CN'))
    node.totalArticleCount = node.articleCount + node.children.reduce((sum, child) => sum + child.totalArticleCount, 0)
  }
  return [...nodes.values()]
    .filter((node) => !node.parentId)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'zh-Hans-CN'))
}

function normalizeLibrary(
  categoryRows: CategoryRow[],
  articleRows: ArticleRow[],
  sourceRows: SourceRow[],
  imageRows: ImageRow[],
): GrowthLibrary {
  const categoryMap = new Map(categoryRows.map((c) => [c.id, c]))
  const chapterOrder = (id: string) => categoryMap.get(id)?.sort_order ?? 9999
  const moduleOrder = (id: string) => categoryMap.get(id)?.sort_order ?? 9999
  const categoryOrder = (id: string) => categoryMap.get(id)?.sort_order ?? 9999

  const articles: GrowthArticle[] = articleRows
    .map((row) => ({
      id: row.id,
      chapterId: row.chapter_id,
      moduleId: row.module_id,
      styleId: row.style_id,
      categoryId: row.category_id,
      title: row.title,
      content: row.content ?? '',
      hanCount: row.han_count ?? 0,
      tags: asStringArray(row.tags),
      categoryPath: asStringArray(row.category_path),
      sourceIds: asStringArray(row.source_ids),
      imageIds: asStringArray(row.image_ids),
      exampleType: row.example_type,
      contentType: row.content_type,
      edition: row.edition,
      sortOrder: row.sort_order ?? 0,
      updatedAt: row.updated_at,
    }))
    .sort(
      (a, b) =>
        chapterOrder(a.chapterId) - chapterOrder(b.chapterId) ||
        moduleOrder(a.moduleId) - moduleOrder(b.moduleId) ||
        categoryOrder(a.categoryId) - categoryOrder(b.categoryId) ||
        a.sortOrder - b.sortOrder ||
        a.id.localeCompare(b.id),
    )

  const sources: GrowthSource[] = sourceRows
    .map((row) => ({
      id: row.id,
      title: row.title,
      url: row.url,
      checked: row.checked,
      type: typeof row.metadata?.type === 'string' ? row.metadata.type : null,
    }))
    .sort((a, b) => (a.checked ?? '').localeCompare(b.checked ?? '') || a.id.localeCompare(b.id))

  const images: GrowthImage[] = imageRows
    .map((row) => {
      const size = Array.isArray(row.metadata?.size_pixels) ? row.metadata.size_pixels : []
      return {
        id: row.id,
        caption: row.caption ?? '',
        assetPath: row.asset_path ?? '',
        imageType: row.image_type,
        license: row.license,
        width: asNumber(size[0]),
        height: asNumber(size[1]),
        hasStoredAsset: Boolean(row.storage_bucket && row.storage_object_path),
      }
    })
    .sort((a, b) => a.id.localeCompare(b.id))

  const categories = buildCategoryTree(categoryRows, articleRows)
  const topCategories = categories.length
  const modules = categoryRows.filter((c) => c.level === 2).length
  const styles = categoryRows.filter((c) => c.level === 3).length
  const checkedDates = sources.map((s) => s.checked).filter((v): v is string => Boolean(v)).sort()
  const editions = [...new Set(articles.map((a) => a.edition).filter((v): v is string => Boolean(v)))]

  return {
    categories,
    articles,
    sources,
    images,
    editions,
    stats: {
      articles: articles.length,
      categories: categoryRows.length,
      topCategories,
      modules,
      styles,
      sources: sources.length,
      images: images.length,
      hanCount: articles.reduce((sum, a) => sum + a.hanCount, 0),
      sourcedArticles: articles.filter((a) => a.sourceIds.length > 0).length,
      checkedFrom: checkedDates[0] ?? null,
      checkedTo: checkedDates.at(-1) ?? null,
    },
  }
}

let cached: { value: GrowthLibrary; expiresAt: number } | null = null
let inFlight: Promise<GrowthLibrary> | null = null

/** 读取成长知识库（30 秒缓存；同一时刻的并发请求共享一次读取）。 */
export async function loadGrowthLibrary(options: { force?: boolean } = {}): Promise<GrowthLibrary> {
  if (!options.force && cached && cached.expiresAt > Date.now()) return cached.value
  if (inFlight) return inFlight
  inFlight = (async () => {
    try {
      const [categories, articles, sources, images] = await Promise.all([
        readTable<CategoryRow>('wanfeng_growth_categories'),
        readTable<ArticleRow>('wanfeng_growth_articles'),
        readTable<SourceRow>('wanfeng_growth_sources'),
        readTable<ImageRow>('wanfeng_growth_images'),
      ])
      const value = normalizeLibrary(categories, articles, sources, images)
      cached = { value, expiresAt: Date.now() + CACHE_TTL_MS }
      return value
    } catch (error) {
      // Supabase 临时不可用时，宁可用上一次成功的数据，也不要让知识库整个空掉。
      if (cached) return cached.value
      throw error
    } finally {
      inFlight = null
    }
  })()
  return inFlight
}

export function clearGrowthLibraryCache(): void {
  cached = null
  inFlight = null
}

const STOP_BIGRAMS = new Set([
  '怎么', '什么', '一个', '这个', '那个', '我们', '你们', '他们', '可以', '没有', '不是', '是不是',
  '如果', '因为', '所以', '但是', '就是', '还是', '应该', '有没有', '如何', '为什么', '怎样', '这样',
  '那样', '自己', '对方', '的是', '了吗', '的话', '一下', '一直', '这种', '于是', '然后',
])

function tokenize(text: string): Set<string> {
  const tokens = new Set<string>()
  const lower = text.toLowerCase()
  for (const match of lower.matchAll(/[a-z0-9]{2,}/g)) tokens.add(match[0])
  for (const match of lower.matchAll(/[\u4e00-\u9fff]+/g)) {
    const run = match[0]
    for (let i = 0; i < run.length - 1; i++) {
      const gram = run.slice(i, i + 2)
      if (!STOP_BIGRAMS.has(gram)) tokens.add(gram)
    }
  }
  return tokens
}

function truncate(text: string, max: number): string {
  return text.length <= max ? text : text.slice(0, max).replace(/\s+\S*$/, '') + '…'
}

/**
 * 给晚风军师补充来自 Supabase 的成长知识库片段。
 * 纯关键词/二元组匹配，不调用外部模型；Supabase 读取失败时返回空串，不影响对话。
 */
export async function retrieveGrowthKnowledge(query: string, limit = 2): Promise<string> {
  const q = query.trim()
  if (!q) return ''
  let library: GrowthLibrary
  try {
    library = await loadGrowthLibrary()
  } catch {
    return ''
  }
  const tokens = [...tokenize(q)].filter((t) => t.length >= 2)
  if (!tokens.length) return ''
  const lowerQ = q.toLowerCase()
  const scored = library.articles
    .map((article) => {
      const title = article.title.toLowerCase()
      const tags = article.tags.join(' ').toLowerCase()
      const path = article.categoryPath.join(' ').toLowerCase()
      const content = article.content.toLowerCase()
      let score = 0
      for (const token of tokens) {
        if (title.includes(token)) score += 5
        if (tags.includes(token) || path.includes(token)) score += 3
        if (content.includes(token)) score += 1
      }
      if (lowerQ.length >= 2 && title.includes(lowerQ)) score += 10
      return { article, score }
    })
    .filter((x) => x.score >= 6)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
  if (!scored.length) return ''
  return scored
    .map(({ article }) =>
      `【成长知识库 · ${article.title}】\n分类：${article.categoryPath.join(' / ')}\n${truncate(article.content.replace(/\s+/g, ' '), 500)}`,
    )
    .join('\n\n')
}
