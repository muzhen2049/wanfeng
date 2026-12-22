import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, BookOpen, Clock, Compass, Database, ScanFace, Search, Sprout } from 'lucide-react'
import { api } from '../lib/api'
import type { GrowthArticle, GrowthData, GrowthSource } from '../lib/types'
import {
  growthColorClass,
  growthExcerpt,
  growthReadingMinutes,
  growthRootIcon,
} from '../lib/growth-ui'

type GrowthTab = 'articles' | 'sources' | 'about'

const ARTICLE_PAGE_SIZE = 24
const SOURCE_PAGE_SIZE = 30

function countBy(values: string[]): [string, number][] {
  const counts = new Map<string, number>()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hans-CN'))
}

export default function GrowthPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('tab')
  const tab: GrowthTab = rawTab === 'sources' || rawTab === 'about' ? rawTab : 'articles'

  const [data, setData] = useState<GrowthData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [articleQuery, setArticleQuery] = useState('')
  const [chapterId, setChapterId] = useState<string>('all')
  const [moduleId, setModuleId] = useState<string>('all')
  const [styleId, setStyleId] = useState<string>('all')
  const [visibleArticles, setVisibleArticles] = useState(ARTICLE_PAGE_SIZE)

  const [sourceQuery, setSourceQuery] = useState('')
  const [visibleSources, setVisibleSources] = useState(SOURCE_PAGE_SIZE)

  useEffect(() => {
    document.title = '成长知识库 · 晚风'
    return () => {
      document.title = '晚风 · 今晚的风，替你把话说软一点'
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    api<GrowthData>('/api/growth')
      .then((d) => {
        if (!cancelled) setData(d)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : '成长知识库没加载出来，请刷新重试。')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    setVisibleArticles(ARTICLE_PAGE_SIZE)
  }, [articleQuery, chapterId, moduleId, styleId])

  useEffect(() => {
    setVisibleSources(SOURCE_PAGE_SIZE)
  }, [sourceQuery])

  const activeChapter = data?.categories.find((c) => c.id === chapterId) ?? null
  const activeModule = activeChapter?.children.find((c) => c.id === moduleId) ?? null
  const activeStyles = activeModule?.children ?? []

  const filteredArticles = useMemo(() => {
    if (!data) return []
    const q = articleQuery.trim().toLowerCase()
    return data.articles.filter((article) => {
      if (chapterId !== 'all' && article.chapterId !== chapterId) return false
      if (moduleId !== 'all' && article.moduleId !== moduleId) return false
      if (styleId !== 'all' && article.styleId !== styleId) return false
      if (q) {
        const hay = [article.title, article.content, article.tags.join(' '), article.categoryPath.join(' ')]
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [data, articleQuery, chapterId, moduleId, styleId])

  const filteredSources = useMemo(() => {
    if (!data) return []
    const q = sourceQuery.trim().toLowerCase()
    if (!q) return data.sources
    return data.sources.filter((s) =>
      [s.title, s.type ?? '', s.url, s.id].join(' ').toLowerCase().includes(q),
    )
  }, [data, sourceQuery])

  function changeTab(next: GrowthTab) {
    setSearchParams(next === 'articles' ? {} : { tab: next })
  }

  function selectChapter(id: string) {
    setChapterId(id)
    setModuleId('all')
    setStyleId('all')
    setArticleQuery('')
    changeTab('articles')
  }

  function selectModule(id: string) {
    setModuleId(id)
    setStyleId('all')
    setArticleQuery('')
  }

  function resetArticleFilters() {
    setChapterId('all')
    setModuleId('all')
    setStyleId('all')
    setArticleQuery('')
  }

  if (loading) {
    return (
      <div className="page-loading">
        <span className="spinner" /> 正在从 Supabase 读取成长知识库…
      </div>
    )
  }
  if (!data) {
    return (
      <div className="empty-card">
        <h2>成长知识库暂时打不开</h2>
        <p>{error || '请确认 Supabase 连接后刷新重试。'}</p>
        <button className="btn btn-ghost btn-small" onClick={() => window.location.reload()}>
          再试一次
        </button>
      </div>
    )
  }

  const { stats } = data
  const activeStyleName = activeModule?.children.find((c) => c.id === styleId)?.name
  const activeTrail = [activeChapter?.name, activeModule?.name, activeStyleName].filter(Boolean).join(' / ')
  const hasArticleFilter = chapterId !== 'all' || articleQuery.trim().length > 0

  const exampleTypeCounts = countBy(data.articles.map((a) => a.exampleType ?? '未标注示例类型'))
  const licenseCounts = countBy(data.images.map((i) => i.license ?? '未标注许可'))
  const sourceTypeCounts = countBy(data.sources.map((s) => s.type ?? '未标注类型'))
  const checkedDayCounts = countBy(data.sources.map((s) => s.checked ?? '未标注日期'))
  const storedImages = data.images.filter((i) => i.hasStoredAsset).length

  return (
    <div className="growth-page growth-kb">
      <header className="growth-hero card">
        <div className="growth-hero-copy">
          <p className="eyebrow">
            <Sprout size={14} /> 晚风 · 成长知识库
            <span className="growth-live-badge">
              <Database size={11} /> Supabase 已连接
            </span>
          </p>
          <h1 className="page-title growth-title">
            把小事做对，
            <br />
            <em>把自己照顾好。</em>
          </h1>
          <p className="page-lead">
            {stats.articles} 篇实操指南，分成 {stats.topCategories} 个一级主题、{stats.categories} 个分类：
            从个人形象诊断、护肤、发型、穿搭，到气质、审美、摄影和实战改造。
            <strong> 喜欢一个人，也别忘了认真经营自己。</strong>
          </p>
          <div className="growth-hero-actions">
            <button className="btn btn-primary" onClick={() => changeTab('articles')}>
              <BookOpen size={17} /> 读实操文章
            </button>
            <button className="btn btn-ghost" onClick={() => changeTab('sources')}>
              <Compass size={17} /> 看来源
            </button>
            <Link to="/style" className="btn btn-ghost">
              <ScanFace size={17} /> 做一次形象诊断
            </Link>
          </div>
        </div>
        <div className="growth-hero-side">
          <div className="growth-hero-mark" aria-hidden="true">
            {stats.articles}
            <span>篇</span>
          </div>
          <p className="growth-hero-mark-label">实操文章 · 来自 Supabase</p>
          <div className="growth-hero-progress">
            <div className="growth-hero-stats">
              <div>
                <strong>{stats.topCategories}</strong>
                <span>一级主题</span>
              </div>
              <div>
                <strong>{stats.categories}</strong>
                <span>个分类</span>
              </div>
              <div>
                <strong>{stats.sources}</strong>
                <span>条来源</span>
              </div>
            </div>
            <p className="progress-sub">
              {Math.round(stats.hanCount / 1000).toLocaleString('zh-CN')} 千字 · {stats.images} 条配图说明
            </p>
          </div>
        </div>
      </header>

      <section className="growth-topic-map card" aria-label="按主题浏览">
        <div className="section-heading-row">
          <div>
            <p className="eyebrow eyebrow-warm">先看地图</p>
            <h2 className="growth-block-title">
              {stats.topCategories} 个主题，{stats.categories} 个分类
            </h2>
          </div>
          <span className="muted-tiny">点主题看文章</span>
        </div>
        <div className="growth-topic-grid">
          {data.categories.map((root) => {
            const Icon = growthRootIcon(root.id)
            return (
              <button
                key={root.id}
                className={`growth-topic-card ${growthColorClass(root.id)}${chapterId === root.id ? ' is-active' : ''}`}
                onClick={() => selectChapter(root.id)}
              >
                <div className="growth-topic-top">
                  <span className="growth-topic-icon">
                    <Icon size={18} />
                  </span>
                  <span className="growth-topic-count">{root.totalArticleCount} 篇</span>
                </div>
                <strong>{root.name}</strong>
                <div className="growth-topic-subs">
                  {root.children.slice(0, 4).map((child) => (
                    <span key={child.id}>{child.name}</span>
                  ))}
                  {root.children.length > 4 && <span>+{root.children.length - 4}</span>}
                </div>
              </button>
            )
          })}
        </div>
      </section>

      <div className="growth-toolbar">
        <div className="tabs" role="tablist" aria-label="成长知识库分类">
          <button
            role="tab"
            aria-selected={tab === 'articles'}
            className={`tab-btn${tab === 'articles' ? ' is-active' : ''}`}
            onClick={() => changeTab('articles')}
          >
            <BookOpen size={16} /> 实操文章
          </button>
          <button
            role="tab"
            aria-selected={tab === 'sources'}
            className={`tab-btn${tab === 'sources' ? ' is-active' : ''}`}
            onClick={() => changeTab('sources')}
          >
            <Compass size={16} /> 来源
          </button>
          <button
            role="tab"
            aria-selected={tab === 'about'}
            className={`tab-btn${tab === 'about' ? ' is-active' : ''}`}
            onClick={() => changeTab('about')}
          >
            <Database size={16} /> 内容说明
          </button>
        </div>
        <span className="muted-tiny growth-toolbar-note">
          {tab === 'articles'
            ? `${data.articles.length} 篇 · ${data.stats.sourcedArticles} 篇附来源`
            : tab === 'sources'
              ? `${data.sources.length} 条来源 · 核验于 ${data.stats.checkedFrom ?? '—'} 至 ${data.stats.checkedTo ?? '—'}`
              : `${data.editions.join(' / ') || '成长知识库'}`}
        </span>
      </div>

      {tab === 'articles' ? (
        <section className="growth-claims">
          <div className="growth-library-controls">
            <div className="growth-claim-search-row">
              <div className="search-box growth-claim-search">
                <Search size={16} />
                <input
                  value={articleQuery}
                  onChange={(e) => setArticleQuery(e.target.value)}
                  placeholder="搜文章：护肤、刘海、衬衫、香水、拍照…"
                  aria-label="搜索成长实操文章"
                />
              </div>
              <div className="filter-row">
                <button className={`chip-btn${chapterId === 'all' ? ' is-active' : ''}`} onClick={() => selectChapter('all')}>
                  全部主题
                </button>
                {data.categories.map((root) => (
                  <button
                    key={root.id}
                    className={`chip-btn${chapterId === root.id ? ' is-active' : ''}`}
                    onClick={() => selectChapter(root.id)}
                  >
                    {root.name}
                    <small className="chip-count">{root.totalArticleCount}</small>
                  </button>
                ))}
              </div>
            </div>
            {activeChapter && (
              <div className="filter-row growth-subcategory-row">
                <span className="filter-label">{activeChapter.name}的小类：</span>
                <button className={`chip-btn${moduleId === 'all' ? ' is-active' : ''}`} onClick={() => selectModule('all')}>
                  全部
                </button>
                {activeChapter.children.map((child) => (
                  <button
                    key={child.id}
                    className={`chip-btn${moduleId === child.id ? ' is-active' : ''}`}
                    onClick={() => selectModule(child.id)}
                  >
                    {child.name}
                    <small className="chip-count">{child.totalArticleCount}</small>
                  </button>
                ))}
              </div>
            )}
            {activeStyles.length > 0 && (
              <div className="filter-row growth-subcategory-row growth-style-row">
                <span className="filter-label">{activeModule?.name}：</span>
                <button className={`chip-btn${styleId === 'all' ? ' is-active' : ''}`} onClick={() => setStyleId('all')}>
                  全部
                </button>
                {activeStyles.map((child) => (
                  <button
                    key={child.id}
                    className={`chip-btn${styleId === child.id ? ' is-active' : ''}`}
                    onClick={() => setStyleId(child.id)}
                  >
                    {child.name}
                    <small className="chip-count">{child.totalArticleCount}</small>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="section-band">
            <span>
              {activeTrail ? `${activeTrail} · ` : ''}
              {articleQuery.trim()
                ? `搜“${articleQuery.trim()}”：${filteredArticles.length} 篇`
                : `${filteredArticles.length} 篇实操文章`}
            </span>
            {hasArticleFilter && (
              <button className="text-link text-link-small" onClick={resetArticleFilters}>
                重置筛选
              </button>
            )}
          </div>

          {filteredArticles.length === 0 ? (
            <div className="empty-card">
              <p>没有找到相关文章。换个词试试，比如「护肤」「刘海」「香水」「拍照」。</p>
              <button className="btn btn-ghost btn-small" onClick={resetArticleFilters}>
                看全部文章
              </button>
            </div>
          ) : (
            <>
              <div className="growth-article-grid">
                {filteredArticles.slice(0, visibleArticles).map((article) => (
                  <ArticleCard key={article.id} article={article} />
                ))}
              </div>
              {visibleArticles < filteredArticles.length && (
                <div className="growth-more-row">
                  <button
                    className="btn btn-ghost btn-small"
                    onClick={() => setVisibleArticles((n) => n + ARTICLE_PAGE_SIZE)}
                  >
                    再看 {Math.min(ARTICLE_PAGE_SIZE, filteredArticles.length - visibleArticles)} 篇
                    <span className="muted-tiny">
                      （已显示 {visibleArticles} / {filteredArticles.length}）
                    </span>
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      ) : tab === 'sources' ? (
        <section className="growth-sources">
          <div className="growth-source-intro card">
            <Compass size={20} />
            <p>
              这 {data.sources.length} 条来源来自 Supabase 的 <code>wanfeng_growth_sources</code>，是 {stats.articles} 篇文章中引用的公开资料、机构指南和其他参考；
              <strong> 核验日期</strong>只是源数据中的记录（{stats.checkedFrom ?? '—'} 至 {stats.checkedTo ?? '—'}），不代表平台对链接内容的再次背书。
              <br />
              <span className="muted-tiny">外部链接可能变更或失效；重要健康、皮肤、心理问题请咨询合格的专业人员。</span>
            </p>
          </div>
          <div className="growth-claim-search-row">
            <div className="search-box growth-claim-search">
              <Search size={16} />
              <input
                value={sourceQuery}
                onChange={(e) => setSourceQuery(e.target.value)}
                placeholder="搜来源：NHS、指南、学术期刊…"
                aria-label="搜索来源"
              />
            </div>
            <span className="muted-tiny">
              共 {filteredSources.length} 条{sourceQuery.trim() ? '（已筛选）' : ''}
            </span>
          </div>
          <div className="growth-source-list growth-source-list-spaced">
            {filteredSources.slice(0, visibleSources).map((source) => (
              <SourceCard key={source.id} source={source} />
            ))}
          </div>
          {visibleSources < filteredSources.length && (
            <div className="growth-more-row">
              <button
                className="btn btn-ghost btn-small"
                onClick={() => setVisibleSources((n) => n + SOURCE_PAGE_SIZE)}
              >
                再看 {Math.min(SOURCE_PAGE_SIZE, filteredSources.length - visibleSources)} 条来源
                <span className="muted-tiny">
                  （已显示 {visibleSources} / {filteredSources.length}）
                </span>
              </button>
            </div>
          )}
        </section>
      ) : (
        <section className="growth-about">
          <div className="growth-audit-intro card">
            <div className="growth-audit-badge">
              <Database size={22} />
            </div>
            <div>
              <p className="eyebrow eyebrow-warm">数据说明 · {data.editions.join(' / ') || '成长知识库'}</p>
              <h2 className="growth-block-title">这些内容从哪里来、怎么看</h2>
              <p>
                本页内容直接来自 Supabase 的成长知识库表（分类、文章、来源、图示），由服务端通过 <code>HANDBOOK_SUPABASE_KEY</code> 只读读取，并做 30 秒缓存；
                没有数据写入，也没有用户成长打卡。<strong>30 天计划不在本版中。</strong>
              </p>
            </div>
          </div>

          <div className="growth-about-stats">
            <div>
              <strong>{stats.articles}</strong>
              <span>篇实操文章</span>
            </div>
            <div>
              <strong>{stats.categories}</strong>
              <span>个分类（{stats.topCategories} 主题 / {stats.modules} 二级 / {stats.styles} 三级）</span>
            </div>
            <div>
              <strong>{stats.sources}</strong>
              <span>条来源</span>
            </div>
            <div>
              <strong>{stats.images}</strong>
              <span>条图示元数据</span>
            </div>
            <div>
              <strong>{stats.sourcedArticles}</strong>
              <span>篇文章附来源</span>
            </div>
            <div>
              <strong>{Math.round(stats.hanCount / 1000)}k</strong>
              <span>汉字正文</span>
            </div>
          </div>

          <div className="card growth-about-block">
            <p className="eyebrow eyebrow-warm">示例性质（来自每篇文章的 example_type 字段）</p>
            <div className="growth-about-bars">
              {exampleTypeCounts.map(([label, n]) => (
                <div key={label} className="growth-about-bar-row">
                  <span className="growth-about-bar-label">{label}</span>
                  <span className="growth-about-bar-num">{n}</span>
                </div>
              ))}
            </div>
            <p className="muted-tiny">
              这些说明区分离「公开真实案例」与「情境演练（虚构）」，阅读时请以每篇文章内的具体标注为准，不要把虚构例子当成真实事件。
            </p>
          </div>

          <div className="growth-about-columns">
            <div className="card growth-about-block">
              <p className="eyebrow eyebrow-warm">来源类型</p>
              <div className="growth-about-bars">
                {sourceTypeCounts.slice(0, 8).map(([label, n]) => (
                  <div key={label} className="growth-about-bar-row">
                    <span className="growth-about-bar-label">{label}</span>
                    <span className="growth-about-bar-num">{n}</span>
                  </div>
                ))}
              </div>
              <p className="muted-tiny">核验日期分布：{checkedDayCounts.map(([d, n]) => `${d}（${n}）`).join(' · ')}</p>
            </div>
            <div className="card growth-about-block">
              <p className="eyebrow eyebrow-warm">配图与许可</p>
              <p className="growth-about-text">
                Supabase 中有 <strong>{stats.images}</strong> 条图示元数据（图注、类型、许可、尺寸），其中
                <strong> {storedImages}</strong> 条已在 Storage 中有文件路径。
                {storedImages === 0
                  ? ' 当前图片文件尚未上传到 Supabase Storage，所以文章页只展示图示说明，不显示图片。'
                  : ' 带存储路径的图片可在文章页查看。'}
              </p>
              <div className="growth-about-bars">
                {licenseCounts.map(([label, n]) => (
                  <div key={label} className="growth-about-bar-row">
                    <span className="growth-about-bar-label">{label}</span>
                    <span className="growth-about-bar-num">{n}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="card growth-about-block">
            <p className="eyebrow eyebrow-warm">阅读前请知道</p>
            <ul className="growth-about-notes">
              <li>内容类型：{stats.articles} 篇全部为「{data.articles[0]?.contentType ?? '实操'}」；版本：{data.editions.join(' / ') || '未标注'}。</li>
              <li>共 {stats.articles - stats.sourcedArticles} 篇文章在 Supabase 中没有登记外部来源，文中会明确显示「未附来源」，请把它当作一般经验参考。</li>
              <li>本知识库不替代医疗诊断或心理治疗。涉及皮肤疾病、脱发、严重体味、进食障碍或外貌焦虑影响生活时，请咨询医生或合格的心理专业人员。</li>
              <li>图标、示意图、照片的版权归原作者或原许可方；如需转载或商用，请自行核对每张图对应的许可。</li>
            </ul>
          </div>
        </section>
      )}

      <section className="growth-cta card">
        <div>
          <p className="eyebrow eyebrow-warm">带着问题去</p>
          <h2>「形象、护肤、审美，我该先从哪儿开始？」</h2>
          <p>去和晚风军师聊聊。它的知识检索也会参考 Supabase 里的成长文章。</p>
        </div>
        <Link
          to="/advisor"
          state={{
            draft: '我最近在追一个女生，也想把自己形象和生活状态整理好。我该从哪儿开始？',
          }}
          className="btn btn-primary"
        >
          去问军师 <ArrowRight size={16} />
        </Link>
      </section>
    </div>
  )
}

function ArticleCard({ article }: { article: GrowthArticle }) {
  const Icon = growthRootIcon(article.chapterId)
  const color = growthColorClass(article.chapterId)
  const rootName = article.categoryPath[0] ?? ''
  const leafName = article.categoryPath.at(-1) ?? ''
  return (
    <Link
      to={`/growth/library/${article.id}`}
      className={`growth-article-card card ${color}`}
    >
      <div className="growth-article-top">
        <span className={`growth-dim-inline ${color}`}>
          <Icon size={13} /> {rootName}
        </span>
        <span className="soft-tag soft-tag-quiet">{leafName}</span>
      </div>
      <h2>{article.title}</h2>
      <p className="growth-article-excerpt">{growthExcerpt(article.content, 120)}</p>
      <div className="growth-article-foot">
        <span className="meta-row">
          <span>
            <Clock size={13} /> {growthReadingMinutes(article.hanCount)} 分钟
          </span>
          <span>
            {article.sourceIds.length > 0 ? `${article.sourceIds.length} 个来源` : '未附来源'}
          </span>
        </span>
        <span className="text-link text-link-small">
          阅读全文 <ArrowRight size={14} />
        </span>
      </div>
    </Link>
  )
}

function SourceCard({ source }: { source: GrowthSource }) {
  const href = /^https?:\/\//i.test(source.url) ? source.url : ''
  return (
    <article className="growth-source-card card">
      <div className="growth-source-top">
        <div className="growth-source-heading">
          <span className="claim-subcategory">来源</span>
          <h2>{source.title}</h2>
        </div>
        <span className="source-status status-verified">{source.checked ? `核验 ${source.checked}` : '未标注日期'}</span>
      </div>
      <p className="growth-source-summary growth-source-summary-compact">
        {source.type || '未标注来源类型'}
      </p>
      <div className="growth-source-links">
        {href ? (
          <a href={href} target="_blank" rel="noreferrer noopener" className="text-link text-link-small">
            查看原文 ↗
          </a>
        ) : (
          <span className="muted-tiny">无可访问链接</span>
        )}
        <span className="muted-tiny">{source.id}</span>
      </div>
    </article>
  )
}
