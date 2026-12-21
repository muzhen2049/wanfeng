import HandbookArticleBody from '../components/HandbookArticle'
import HandbookLoading from '../components/HandbookLoading'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Clock, Sparkles } from 'lucide-react'
import { useApp } from '../lib/app-context'
import { ApiError, api } from '../lib/api'

export default function CoursePage() {
  const { id } = useParams()
  const { handbook, refreshHandbook, refreshProfile } = useApp()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const course = handbook?.courses.find((c) => c.id === id)
  useEffect(() => {
    if (course) document.title = `${course.title} · 晚风`
    return () => {
      document.title = '晚风 · 今晚的风，替你把话说软一点'
    }
  }, [course])

  if (!handbook) return <HandbookLoading text="正在翻到这一页…" />
  if (!course) {
    return (
      <div className="empty-card">
        <h2>没有找到这篇短课</h2>
        <Link to="/handbook" className="btn btn-ghost">
          <ArrowLeft size={16} /> 回到恋爱秘籍
        </Link>
      </div>
    )
  }

  const index = handbook.courses.findIndex((c) => c.id === course.id)
  const prev = handbook.courses[index - 1]
  const next = handbook.courses[index + 1]

  async function toggleComplete() {
    if (!course || busy) return
    setBusy(true)
    setError('')
    try {
      await api(`/api/handbook/courses/${course.id}`, {
        method: 'PUT',
        body: { completed: !course.completed },
      })
      await Promise.all([refreshHandbook(), refreshProfile()])
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '保存失败了，请再试一次。')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="detail-page course-detail">
      <div className="detail-topbar">
        <Link to="/handbook" className="back-link">
          <ArrowLeft size={16} /> 恋爱秘籍
        </Link>
        <span className="muted-text">
          第 {String(index + 1).padStart(2, '0')} 篇 / 共 {handbook.courses.length} 篇
        </span>
      </div>

      <header className="article-head">
        <div className="tag-row">
          <span className="soft-tag">{course.category}</span>
          {course.completed && (
            <span className="done-text">
              <Check size={14} /> 已学完
            </span>
          )}
        </div>
        <h1 className="article-title">{course.title}</h1>
        <p className="article-subtitle">{course.subtitle}</p>
        <div className="meta-row article-meta">
          <span>
            <Clock size={14} /> {course.minutes} 分钟读完
          </span>
          <span>
            <Sparkles size={14} /> 科学打底 · 实战落地
          </span>
        </div>
      </header>

      <HandbookArticleBody article={course} />

      {error && <div className="form-error">{error}</div>}

      <div className="article-actions">
        <button className={`btn ${course.completed ? 'btn-ghost' : 'btn-primary'}`} onClick={toggleComplete} disabled={busy}>
          <Check size={17} />
          {busy ? '正在保存…' : course.completed ? '标记为还没学完' : '学完了，记一笔'}
        </button>
        <div className="article-nav">
          {prev && (
            <Link to={`/handbook/course/${prev.id}`} className="text-link text-link-small">
              <ArrowLeft size={14} /> 上一篇
            </Link>
          )}
          {next && (
            <Link to={`/handbook/course/${next.id}`} className="text-link text-link-small">
              下一篇：{next.title} <ArrowRight size={14} />
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}
