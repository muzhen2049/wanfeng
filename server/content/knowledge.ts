import { courses } from './courses'
import { scenarios } from './scenarios'
import { chatCases } from './cases'
import { exercises } from './exercises'

export type KnowledgeType = 'course' | 'scenario' | 'case' | 'exercise' | 'growth'

export interface KnowledgeDoc {
  type: KnowledgeType
  typeLabel: string
  id: string
  title: string
  subtitle: string
  haystack: string
  tokens: Set<string>
  snippet: string
}

const TYPE_LABELS: Record<KnowledgeType, string> = {
  course: '体系短课',
  scenario: '情境速查',
  case: '案例拆解',
  exercise: '每日一练',
  growth: '成长知识库',
}

const STOP_BIGRAMS = new Set([
  '怎么', '什么', '一个', '这个', '那个', '我们', '你们', '他们', '可以', '没有', '不是', '是不是',
  '如果', '因为', '所以', '但是', '就是', '还是', '应该', '有没有', '如何', '为什么', '怎样', '这样',
  '那样', '自己', '对方', '的是', '了吗', '的话', '一下', '一直', '这种', '那样', '于是', '然后',
])

function tokenize(text: string): Set<string> {
  const tokens = new Set<string>()
  const lower = text.toLowerCase()
  for (const match of lower.matchAll(/[a-z0-9]{2,}/g)) tokens.add(match[0])
  for (const match of lower.matchAll(/[\u4e00-\u9fff]+/g)) {
    const run = match[0]
    if (run.length === 1) continue
    for (let i = 0; i < run.length - 1; i++) {
      const gram = run.slice(i, i + 2)
      if (!STOP_BIGRAMS.has(gram)) tokens.add(gram)
    }
  }
  return tokens
}

function addDoc(list: KnowledgeDoc[], doc: Omit<KnowledgeDoc, 'tokens' | 'typeLabel'>, type: KnowledgeType): void {
  list.push({
    ...doc,
    type,
    typeLabel: TYPE_LABELS[type],
    tokens: tokenize(`${doc.title} ${doc.title} ${doc.subtitle} ${doc.haystack}`),
  })
}

function truncate(text: string, max: number): string {
  return text.length > max ? text.slice(0, max).replace(/\s+/g, ' ') + '…' : text
}

function buildDocs(): KnowledgeDoc[] {
  const docs: KnowledgeDoc[] = []

  for (const c of courses) {
    addDoc(
      docs,
      {
        type: 'course',
        id: c.id,
        title: c.title,
        subtitle: c.excerpt,
        haystack: [c.subtitle, c.tags.join(' '), c.excerpt, c.body, c.takeaways.join(' '), c.action].join('\n'),
        snippet: `《${c.title}》核心：${c.takeaways.slice(0, 3).join('；')}。可以试试：${c.action}`,
      },
      'course',
    )
  }

  for (const s of scenarios) {
    addDoc(
      docs,
      {
        type: 'scenario',
        id: s.id,
        title: s.title,
        subtitle: `${s.category} · 她：「${s.quote}」`,
        haystack: [
          s.category,
          s.stage,
          s.read,
          s.quote,
          ...s.possibilities.flatMap((p) => [p.meaning, p.hint]),
          ...s.dont.flatMap((d) => [d.text, d.why]),
          ...s.do.flatMap((d) => [d.text, d.why]),
          ...s.principles,
          s.caution ?? '',
        ].join('\n'),
        snippet: `${s.read} 可能：${s.possibilities.map((p) => p.meaning).join('；')}。可以这样回：${s.do
          .slice(0, 2)
          .map((d) => d.text)
          .join(' ')}`,
      },
      'scenario',
    )
  }

  for (const k of chatCases) {
    addDoc(
      docs,
      {
        type: 'case',
        id: k.id,
        title: k.title,
        subtitle: k.subtitle,
        haystack: [
          k.stage,
          k.tags.join(' '),
          k.intro,
          ...k.messages.flatMap((m) => [m.text, m.analysis ?? '']),
          ...k.takeaways,
          k.ask,
        ].join('\n'),
        snippet: `${k.intro} 要点：${k.takeaways.slice(0, 2).join('；')}。`,
      },
      'case',
    )
  }

  for (const e of exercises) {
    addDoc(
      docs,
      {
        type: 'exercise',
        id: e.id,
        title: e.title,
        subtitle: `${e.category} · ${e.minutes} 分钟`,
        haystack: [e.category, e.situation, e.task, e.hint, e.sample, e.reflection].join('\n'),
        snippet: e.task,
      },
      'exercise',
    )
  }

  return docs
}

const docs = buildDocs()

function scoreDoc(doc: KnowledgeDoc, queryTokens: string[], rawQuery: string): number {
  if (!queryTokens.length) return 0
  let score = 0
  for (const token of queryTokens) {
    if (doc.tokens.has(token)) score += token.length >= 3 ? 3 : 2
    if (doc.title.toLowerCase().includes(token)) score += 4
  }
  if (rawQuery.length >= 2 && doc.title.includes(rawQuery)) score += 10
  if (rawQuery.length >= 3 && doc.haystack.includes(rawQuery)) score += 3
  return score
}

/** 从晚风秘籍中找最相关的若干片段，用于给军师提示（不是向量检索，是关键词/二元组匹配，零依赖）。 */
export function retrieveKnowledge(query: string, limit = 2): string {
  const q = query.trim()
  if (!q) return ''
  const tokens = [...tokenize(q)].filter((t) => t.length >= 2)
  if (!tokens.length) return ''
  const scored = docs
    .map((doc) => ({ doc, score: scoreDoc(doc, tokens, q) }))
    .filter((x) => x.score >= 6)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
  if (!scored.length) return ''
  return scored.map(({ doc }) => `【${doc.typeLabel} · ${doc.title}】\n${truncate(doc.snippet, 520)}`).join('\n\n')
}

export interface SearchResult {
  type: KnowledgeType
  typeLabel: string
  id: string
  title: string
  subtitle: string
  snippet: string
}

export function searchKnowledge(query: string, limit = 12): SearchResult[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const tokens = [...tokenize(q)]
  return docs
    .map((doc) => ({ doc, score: scoreDoc(doc, tokens, q) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ doc }) => ({
      type: doc.type,
      typeLabel: doc.typeLabel,
      id: doc.id,
      title: doc.title,
      subtitle: doc.subtitle,
      snippet: truncate(doc.snippet, 200),
    }))
}
