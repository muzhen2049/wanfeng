import HandbookArticleBody from '../components/HandbookArticle'
import HandbookLoading from '../components/HandbookLoading'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Clock, Save } from 'lucide-react'
import { useApp } from '../lib/app-context'
import { ApiError, api } from '../lib/api'

export default function ExercisePage() {
  const { id } = useParams()
  const { handbook, refreshHandbook, refreshProfile } = useApp()
  const exercise = handbook?.exercises.find((e) => e.id === id)

  const [reflection, setReflection] = useState('')
  const [busy, setBusy] = useState<'save' | 'complete' | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (exercise) {
      setReflection(exercise.reflection)
      setMessage('')
      setError('')
    }
    // 只在切换练习时重新初始化，不覆盖正在输入的内容
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exercise?.id])

  useEffect(() => {
    if (exercise) document.title = `${exercise.title} · 晚风每日一练`
    return () => {
      document.title = '晚风 · 今晚的风，替你把话说软一点'
    }
  }, [exercise])

  if (!handbook) return <HandbookLoading text="正在打开今天的练习…" />
  if (!exercise) {
    return (
      <div className="empty-card">
        <h2>没有找到这个练习</h2>
        <Link to="/handbook?tab=exercise" className="btn btn-ghost">
          <ArrowLeft size={16} /> 回到每日一练
        </Link>
      </div>
    )
  }

  const isToday = exercise.id === handbook.todayExerciseId

  async function save(nextCompleted?: boolean) {
    if (!exercise) return
    setError('')
    setBusy(nextCompleted === undefined ? 'save' : 'complete')
    try {
      const payload: Record<string, unknown> = { reflection }
      if (nextCompleted !== undefined) payload.completed = nextCompleted
      await api(`/api/handbook/exercises/${exercise.id}`, { method: 'PUT', body: payload })
      await Promise.all([refreshHandbook(), refreshProfile()])
      setMessage(nextCompleted === true ? '完成啦，已保存练习进度。' : nextCompleted === false ? '已标记为还没完成。' : '回答已保存。')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '保存没成功，请再试一次。')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="detail-page exercise-detail">
      <div className="detail-topbar">
        <Link to="/handbook?tab=exercise" className="back-link">
          <ArrowLeft size={16} /> 每日一练
        </Link>
        <span className="meta-row muted-text">
          <span>
            <Clock size={14} /> {exercise.minutes} 分钟
          </span>
          <span>{exercise.category}</span>
        </span>
      </div>

      <header className="exercise-head">
        <div className="tag-row">
          {isToday && <span className="soft-tag">今日一练</span>}
          {exercise.completed && (
            <span className="done-text">
              <Check size={14} /> 已完成
            </span>
          )}
        </div>
        <h1 className="article-title">{exercise.title}</h1>
      </header>

      <HandbookArticleBody article={exercise} className="article-card exercise-task card" />

      <section className="exercise-write card">
        <label htmlFor="reflection" className="field-label">
          写下你的回答
        </label>
        <textarea
          id="reflection"
          className="textarea reflection-textarea"
          value={reflection}
          onChange={(e) => {
            setReflection(e.target.value)
            setMessage('')
          }}
          placeholder="不用写得完美，写你真实会说的那句就好…"
          rows={6}
          maxLength={3000}
        />
        <div className="exercise-write-foot">
          <span className="muted-tiny">{reflection.length} / 3000 · 只有你自己能看见</span>
          <div className="exercise-buttons">
            <button className="btn btn-ghost btn-small" onClick={() => save()} disabled={busy !== null}>
              <Save size={15} /> {busy === 'save' ? '保存中…' : '保存回答'}
            </button>
            <button
              className={`btn ${exercise.completed ? 'btn-ghost' : 'btn-primary'} btn-small`}
              onClick={() => save(!exercise.completed)}
              disabled={busy !== null}
            >
              <Check size={15} /> {busy === 'complete' ? '保存中…' : exercise.completed ? '标记为未完成' : '完成这个练习'}
            </button>
          </div>
        </div>
        {message && <p className="saved-message">{message}</p>}
        {error && <p className="form-error">{error}</p>}
      </section>

      <div className="article-nav exercise-nav">
        <Link to="/handbook?tab=exercise" className="text-link text-link-small">
          <ArrowLeft size={14} /> 回练习库
        </Link>
        <Link to="/advisor" state={{ draft: exercise.situation }} className="text-link text-link-small">
          带着这个情境去问军师 →
        </Link>
      </div>
    </div>
  )
}
