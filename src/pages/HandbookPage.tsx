import HandbookLoading from '../components/HandbookLoading'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Lightbulb,
  ListChecks,
  MessageCircle,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { useApp } from '../lib/app-context'
import { api, formatDate } from '../lib/api'
import type { SearchResult } from '../lib/types'

type TabKey = 'course' | 'scenario' | 'case' | 'exercise'

const TABS: { key: TabKey; label: string; icon: typeof BookOpen }[] = [
  { key: 'course', label: '体系短课', icon: BookOpen },
  { key: 'scenario', label: '情境速查', icon: Lightbulb },
  { key: 'case', label: '聊天拆解', icon: MessageCircle },
  { key: 'exercise', label: '每日一练', icon: ListChecks },
]

export function handbookLink(type: string, id: string): string {
  if (type === 'course') return `/handbook/course/${id}`
  if (type === 'scenario') return `/handbook/scenario/${id}`
  if (type === 'case') return `/handbook/case/${id}`
  if (type === 'exercise') return `/handbook/exercise/${id}`
  if (type === 'growth') return `/growth/library/${id}`
  return '/handbook'
}

export default function HandbookPage() {
  const { handbook } = useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('tab')
  const tab: TabKey = rawTab === 'scenario' || rawTab === 'case' || rawTab === 'exercise' ? rawTab : 'course'
  const [category, setCategory] = useState('')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[] | null>(null)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')

  useEffect(() => {
    const q = query.trim()
    if (!q) {
      setResults(null)
      setSearching(false)
      setSearchError('')
      return
    }
    const controller = new AbortController()
    setSearching(true)
    setSearchError('')
    const timer = setTimeout(() => {
      api<{ results: SearchResult[] }>(`/api/handbook/search?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then((data) => {
          setResults(data.results)
          setSearching(false)
        })
        .catch((err) => {
          if ((err as Error).name === 'AbortError') return
          setSearchError('搜索没成功，稍后再试。')
          setSearching(false)
        })
    }, 260)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  if (!handbook) return <HandbookLoading text="正在翻秘籍…" />

  const courses = handbook.courses.filter(matchesCategory)
  const scenarios = handbook.scenarios.filter(matchesCategory)
  const cases = handbook.cases.filter(matchesCategory)
  const exercises = handbook.exercises.filter(matchesCategory)

  function matchesCategory(article: { categoryId: string }) {
    return !category || article.categoryId === category
  }

  const todayExercise = handbook.exercises.find((e) => e.id === handbook.todayExerciseId)
  const pct = Math.round((handbook.progress.coursesDone / Math.max(1, handbook.progress.coursesTotal)) * 100)
  const searchingNow = query.trim().length > 0

  function changeTab(next: TabKey) {
    setSearchParams(next === 'course' ? {} : { tab: next })
    setQuery('')
    setCategory('')
  }

  return (
    <div className="handbook-page">
      <header className="page-head handbook-head">
        <div>
          <p className="eyebrow">
            <Sparkles size={14} /> 晚风恋爱秘籍
          </p>
          <h1 className="page-title">先把情绪看明白，<em>再把话说软一点。</em></h1>
          <p className="page-lead">科学打底的恋爱沟通课。不是套路，是你真的能说出口、对方也真的能感受到的话。</p>
        </div>
        <div className="handbook-progress card-mini">
          <div className="progress-line">
            <span>已学短课</span>
            <strong>
              {handbook.progress.coursesDone}
              <small> / {handbook.progress.coursesTotal}</small>
            </strong>
          </div>
          <div className="progress-bar">
            <span style={{ width: `${pct}%` }} />
          </div>
          <div className="progress-sub">
            每日一练 {handbook.progress.exercisesDone}/{handbook.progress.exercisesTotal} · 今天 {formatDate(`${handbook.today}T00:00:00+08:00`)}
          </div>
        </div>
      </header>

      <div className="handbook-toolbar">
        <div className="tabs" role="tablist" aria-label="秘籍分类">
          {TABS.map((t) => {
            const Icon = t.icon
            return (
              <button
                key={t.key}
                role="tab"
                aria-selected={!searchingNow && tab === t.key}
                className={`tab-btn${!searchingNow && tab === t.key ? ' is-active' : ''}`}
                onClick={() => changeTab(t.key)}
              >
                <Icon size={16} />
                {t.label}
              </button>
            )
          })}
        </div>
        <div className="search-box">
          <Search size={17} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜一个场景、关键词…"
            aria-label="搜索秘籍"
          />
          {query && (
            <button className="icon-btn search-clear" onClick={() => setQuery('')} aria-label="清空搜索">
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {!searchingNow && (
        <div className="filter-row" role="group" aria-label="主题分类">
          {[{ id: '', title: '全部' }, ...handbook.categories].map(({ id, title }) => (
            <button
              key={id}
              className={`chip-btn${category === id ? ' is-active' : ''}`}
              aria-pressed={category === id}
              onClick={() => setCategory(id)}
            >
              {title}
            </button>
          ))}
        </div>
      )}

      {searchingNow ? (
        <section className="search-results">
          <div className="search-summary">
            <h2>
              搜索「{query.trim()}」
              {!searching && results && <span className="muted-text"> · 找到 {results.length} 条</span>}
            </h2>
            {searching && <span className="muted-text"><span className="spinner spinner-small" /> 正在翻…</span>}
          </div>
          {searchError && <div className="form-error">{searchError}</div>}
          {!searching && results && results.length === 0 && (
            <div className="empty-card">
              <p>没找到相关内容。换一个关键词试试，比如「生气」「邀约」「冷淡」「共情」。</p>
            </div>
          )}
          <div className="search-result-list">
            {results?.map((r) => (
              <Link key={`${r.type}-${r.id}`} to={handbookLink(r.type, r.id)} className="search-result card">
                <span className="soft-tag">{r.typeLabel}</span>
                <div>
                  <h3>{r.title}</h3>
                  <p>{r.snippet}</p>
                </div>
                <ArrowRight size={17} className="row-arrow" />
              </Link>
            ))}
          </div>
        </section>
      ) : tab === 'course' ? (
        <section className="course-view">
          <div className="section-band">
            <span>从第 1 篇开始，也可以挑你最需要的。</span>
            <span className="muted-text">共 {courses.length} 篇</span>
          </div>
          <div className="course-list">
            {courses.map((c) => (
              <Link key={c.id} to={`/handbook/course/${c.id}`} className={`course-row card${c.completed ? ' is-done' : ''}`}>
                <span className="course-index">{String(c.order).padStart(2, '0')}</span>
                <div className="course-row-main">
                  <div className="tag-row">
                    <span className="soft-tag">{c.category}</span>
                  </div>
                  <h2>{c.title}</h2>
                  <p>{c.excerpt}</p>
                  <div className="meta-row">
                    <span>
                      <Clock size={14} /> {c.minutes} 分钟
                    </span>
                    {c.completed && (
                      <span className="done-text">
                        <Check size={14} /> 已学完
                      </span>
                    )}
                  </div>
                </div>
                <span className="round-arrow">
                  <ArrowRight size={18} />
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : tab === 'scenario' ? (
        <section className="scenario-view">
          <div className="section-band">
            <span>「送命题」不是用来背标准答案的，是帮你看懂她可能在说什么。</span>
            <span className="muted-text">{scenarios.length} 张</span>
          </div>
          <div className="scenario-grid">
            {scenarios.map((s) => (
              <Link key={s.id} to={`/handbook/scenario/${s.id}`} className="scenario-card card">
                <div className="scenario-top">
                  <span className="soft-tag">{s.category}</span>
                  <span className="muted-tiny">{s.subtitle}</span>
                </div>
                <h3>{s.title}</h3>
                <p className="scenario-read">{s.excerpt}</p>
                <span className="text-link text-link-small">
                  看怎么接 <ArrowRight size={14} />
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : tab === 'case' ? (
        <section className="case-view">
          <div className="section-band">
            <span>真实感的对话，逐句标注哪里是加分、哪里踩了雷。</span>
            <span className="muted-text">{cases.length} 个案例</span>
          </div>
          <div className="case-grid">
            {cases.map((c) => (
              <Link key={c.id} to={`/handbook/case/${c.id}`} className="case-card card">
                <div className="case-top">
                  <span className="soft-tag">{c.category}</span>
                </div>
                <h2>{c.title}</h2>
                <p className="case-subtitle">{c.subtitle}</p>
                <p className="case-intro">{c.excerpt}</p>
                <span className="text-link">
                  逐句拆解 <ArrowRight size={15} />
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : (
        <section className="exercise-view">
          {todayExercise && matchesCategory(todayExercise) && (
            <div className="today-exercise-hero card">
              <div className="today-exercise-copy">
                <p className="eyebrow eyebrow-warm">
                  <Clock size={13} /> 今天 · {todayExercise.minutes} 分钟 · {todayExercise.category}
                </p>
                <h2>{todayExercise.title}</h2>
                <p className="today-situation">{todayExercise.situation}</p>
                <Link to={`/handbook/exercise/${todayExercise.id}`} className="btn btn-primary">
                  {todayExercise.completed ? '再练一遍' : '开始今天的练习'}
                  <ArrowRight size={16} />
                </Link>
              </div>
              <div className="today-exercise-mark" aria-hidden="true">
                <span>{todayExercise.completed ? '✓' : '✎'}</span>
              </div>
            </div>
          )}

          <div className="section-band">
            <span>练习库 · 随时可以自己挑一个练</span>
            <span className="muted-text">写下的话只有你能看见</span>
          </div>
          <div className="exercise-list">
            {exercises.map((e) => (
              <Link key={e.id} to={`/handbook/exercise/${e.id}`} className={`exercise-row card${e.completed ? ' is-done' : ''}`}>
                <span className={`exercise-check${e.completed ? ' is-done' : ''}`}>{e.completed ? <Check size={15} /> : '·'}</span>
                <div className="exercise-row-main">
                  <h3>{e.title}</h3>
                  <div className="meta-row">
                    <span>{e.category}</span>
                    <span>
                      <Clock size={13} /> {e.minutes} 分钟
                    </span>
                    {e.completed && e.completedAt && <span className="done-text">完成于 {formatDate(e.completedAt)}</span>}
                  </div>
                </div>
                <ArrowRight size={16} className="row-arrow" />
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
