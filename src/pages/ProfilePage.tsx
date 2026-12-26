import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  Clock,
  Heart,
  KeyRound,
  LogOut,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useApp } from '../lib/app-context'
import { ApiError, api, formatDate } from '../lib/api'
import type { Relationship } from '../lib/types'

interface RelationshipForm {
  name: string
  stage: string
  personality: string
  notes: string
}

const emptyForm: RelationshipForm = { name: '', stage: 'ambiguous', personality: '', notes: '' }

export default function ProfilePage() {
  const { profile, meta, refreshProfile, refreshHandbook, logout } = useApp()
  const navigate = useNavigate()
  const [aboutMe, setAboutMe] = useState('')
  const [patterns, setPatterns] = useState('')
  const [goals, setGoals] = useState('')
  const [meBusy, setMeBusy] = useState(false)
  const [meMessage, setMeMessage] = useState('')
  const [meError, setMeError] = useState('')

  const [relNotice, setRelNotice] = useState('')
  const [relError, setRelError] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [relForm, setRelForm] = useState<RelationshipForm>(emptyForm)
  const [relBusy, setRelBusy] = useState(false)
  const [relFormError, setRelFormError] = useState('')

  const [loggingOut, setLoggingOut] = useState(false)

  useEffect(() => {
    if (!profile) return
    setAboutMe(profile.myProfile.aboutMe)
    setPatterns(profile.myProfile.patterns)
    setGoals(profile.myProfile.goals)
  }, [profile?.myProfile.updatedAt, profile])

  if (!profile || !meta) return null

  const stats = profile.growth.stats
  const usedPct = profile.ai.dailyLimit ? Math.min(100, Math.round((profile.ai.usedToday / profile.ai.dailyLimit) * 100)) : 0

  async function saveMe(event: FormEvent) {
    event.preventDefault()
    if (meBusy) return
    setMeBusy(true)
    setMeMessage('')
    setMeError('')
    try {
      await api('/api/profile/me', { method: 'PUT', body: { aboutMe, patterns, goals } })
      await refreshProfile()
      setMeMessage('档案已保存，晚风记住了。')
    } catch (err) {
      setMeError(err instanceof ApiError ? err.message : '保存没成功，请再试一次。')
    } finally {
      setMeBusy(false)
    }
  }

  function openAdd() {
    setEditingId(null)
    setRelForm({ ...emptyForm, stage: 'new' })
    setRelFormError('')
    setRelNotice('')
    setRelError('')
    setEditorOpen(true)
  }

  function openEdit(rel: Relationship) {
    setEditingId(rel.id)
    setRelForm({ name: rel.name, stage: rel.stage, personality: rel.personality, notes: rel.notes })
    setRelFormError('')
    setRelNotice('')
    setRelError('')
    setEditorOpen(true)
  }

  function closeEditor() {
    if (relBusy) return
    setEditorOpen(false)
    setRelFormError('')
  }

  async function saveRelationship(event: FormEvent) {
    event.preventDefault()
    if (relBusy) return
    if (!relForm.name.trim()) {
      setRelFormError('先给她一个称呼吧。')
      return
    }
    setRelBusy(true)
    setRelFormError('')
    try {
      if (editingId === null) {
        await api('/api/profile/relationships', { method: 'POST', body: relForm })
        setRelNotice('她的档案已经收好了。')
      } else {
        await api(`/api/profile/relationships/${editingId}`, { method: 'PUT', body: relForm })
        setRelNotice('档案已更新。')
      }
      await refreshProfile()
      setEditorOpen(false)
    } catch (err) {
      setRelFormError(err instanceof ApiError ? err.message : '保存没成功，请再试一次。')
    } finally {
      setRelBusy(false)
    }
  }

  async function deleteRelationship(rel: Relationship) {
    if (relBusy) return
    if (!window.confirm(`删除「${rel.name}」的档案吗？军师将不再记得你们之间的事。`)) return
    setRelBusy(true)
    setRelError('')
    setRelNotice('')
    try {
      await api(`/api/profile/relationships/${rel.id}`, { method: 'DELETE' })
      await refreshProfile()
      setRelNotice('已删除这个关系档案。')
    } catch (err) {
      setRelError(err instanceof ApiError ? err.message : '删除没成功，请再试一次。')
    } finally {
      setRelBusy(false)
    }
  }

  async function handleLogout() {
    if (loggingOut) return
    setLoggingOut(true)
    try {
      await logout()
      navigate('/login', { replace: true })
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <div className="profile-page">
      <header className="page-head">
        <div>
          <p className="eyebrow">
            <Heart size={14} /> 我的档案
          </p>
          <h1 className="page-title">
            让晚风，<em>慢慢认识你。</em>
          </h1>
          <p className="page-lead">
            你写下的会进入军师的上下文和演练复盘里，不会被其他人看见。写得真实一点，不用写给谁看。
          </p>
        </div>
        <div className="profile-identity card-mini">
          <span className="avatar-ring">{Array.from(profile.user.nickname)[0] ?? '你'}</span>
          <div>
            <strong>{profile.user.nickname}</strong>
            <span>晚风的朋友</span>
          </div>
        </div>
      </header>

      <section className="card profile-section">
        <div className="section-heading-row">
          <div>
            <p className="eyebrow eyebrow-warm">关于我</p>
            <h2 className="today-title">先让我认识你</h2>
          </div>
          <span className="muted-tiny">只有你可见</span>
        </div>
        <p className="section-desc">
          这些不是写给别人看的简历。写你真实的样子：遇到她时容易紧张的地方、以前踩过的坑、这次想练成什么样。
        </p>
        <form onSubmit={saveMe}>
          <div className="profile-form-grid">
            <label className="field">
              <span className="field-label">我的性格 / 现状</span>
              <textarea
                className="textarea"
                value={aboutMe}
                onChange={(e) => {
                  setAboutMe(e.target.value)
                  setMeMessage('')
                }}
                rows={4}
                maxLength={2000}
                placeholder="比如：27 岁，做产品，恋爱经验不多，遇到喜欢的人反而容易想太多……"
              />
            </label>
            <label className="field">
              <span className="field-label">我常犯的错 / 惯性模式</span>
              <textarea
                className="textarea"
                value={patterns}
                onChange={(e) => {
                  setPatterns(e.target.value)
                  setMeMessage('')
                }}
                rows={4}
                maxLength={2000}
                placeholder="比如：她一冷淡我就忍不住连发消息；一着急就讲道理，忘了先听她说……"
              />
            </label>
            <label className="field field-wide">
              <span className="field-label">我的目标 / 我想成为什么样的人</span>
              <textarea
                className="textarea"
                value={goals}
                onChange={(e) => {
                  setGoals(e.target.value)
                  setMeMessage('')
                }}
                rows={3}
                maxLength={2000}
                placeholder="比如：先学会接住情绪，再表达自己；尊重她的节奏，也不委屈自己。"
              />
            </label>
          </div>
          {meError && <div className="form-error">{meError}</div>}
          <div className="profile-form-foot">
            <span className={meMessage ? 'saved-message' : 'muted-text'}>
              {meMessage || '保存后，军师会参考这份档案来回答你。'}
            </span>
            <button className="btn btn-primary btn-small" type="submit" disabled={meBusy}>
              <Save size={15} /> {meBusy ? '正在保存…' : '保存我的档案'}
            </button>
          </div>
        </form>
      </section>

      <section className="profile-section">
        <div className="section-heading-row">
          <div>
            <p className="eyebrow eyebrow-warm">她和我们的关系</p>
            <h2 className="today-title">把她在的故事，也讲给晚风听</h2>
          </div>
          <button className="btn btn-ghost btn-small" onClick={openAdd}>
            <Plus size={15} /> 添加一个她
          </button>
        </div>
        <p className="section-desc">
          记录关系阶段、她的性格和你了解到的她在意什么。不用一次写全，相处中慢慢补。
        </p>

        {relError && <div className="form-error">{relError}</div>}
        {relNotice && <p className="saved-message">{relNotice}</p>}

        {profile.relationships.length === 0 ? (
          <div className="empty-card profile-empty">
            <p>还没有她的档案。添加之后，军师可以在对话里关联她，给出的建议会更贴近你们的处境。</p>
            <button className="btn btn-ghost btn-small" onClick={openAdd}>
              <Plus size={15} /> 添加第一个她
            </button>
          </div>
        ) : (
          <div className="rel-grid">
            {profile.relationships.map((rel) => (
              <article key={rel.id} className="rel-card card">
                <div className="rel-top">
                  <div className="rel-name-line">
                    <span className="rel-avatar">{Array.from(rel.name)[0] ?? '她'}</span>
                    <div>
                      <h3>{rel.name}</h3>
                      <span className="soft-tag soft-tag-quiet">{rel.stageName}</span>
                    </div>
                  </div>
                  <div className="rel-actions">
                    <button
                      className="icon-btn"
                      onClick={() => openEdit(rel)}
                      aria-label={`编辑 ${rel.name} 的档案`}
                      title="编辑"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      className="icon-btn"
                      onClick={() => void deleteRelationship(rel)}
                      aria-label={`删除 ${rel.name} 的档案`}
                      title="删除"
                      disabled={relBusy}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                {rel.personality && (
                  <div className="rel-field">
                    <span className="field-label">她在我眼里</span>
                    <p>{rel.personality}</p>
                  </div>
                )}
                {rel.notes && (
                  <div className="rel-field">
                    <span className="field-label">背景 / 最近发生的事</span>
                    <p>{rel.notes}</p>
                  </div>
                )}
                <p className="rel-date">更新于 {formatDate(rel.updatedAt)}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="profile-section">
        <div className="section-heading-row">
          <div>
            <p className="eyebrow eyebrow-warm">成长记录</p>
            <h2 className="today-title">你走过的，都算数</h2>
          </div>
          <Link to="/handbook" className="text-link text-link-small">
            去学一篇 <ArrowRight size={14} />
          </Link>
        </div>

        <div className="profile-stats">
          <div className="profile-stat card">
            <strong>
              {stats.coursesDone}
              <small>/{stats.coursesTotal}</small>
            </strong>
            <span>学完的短课</span>
          </div>
          <div className="profile-stat card">
            <strong>
              {stats.exercisesDone}
              <small>/{stats.exercisesTotal}</small>
            </strong>
            <span>每日一练</span>
          </div>
          <div className="profile-stat card">
            <strong>{stats.practiceCount}</strong>
            <span>完成演练</span>
          </div>
          <div className="profile-stat card">
            <strong>{stats.avgScore ?? '—'}</strong>
            <span>演练平均分</span>
          </div>
        </div>

        <div className="growth-columns">
          <div className="growth-col">
            <h3 className="growth-subtitle">最近演练复盘</h3>
            {profile.growth.practiceHistory.length === 0 ? (
              <div className="empty-card">
                <p>还没有复盘。去演练场挑一个情境，和 AI 模拟的她聊几句吧。</p>
                <Link to="/practice" className="btn btn-ghost btn-small">
                  去演练场 <ArrowRight size={14} />
                </Link>
              </div>
            ) : (
              <div className="growth-list">
                {profile.growth.practiceHistory.map((p) => (
                  <Link key={p.id} to={`/practice/${p.id}`} className="growth-row card">
                    <span className="score-badge">{p.overall}</span>
                    <div>
                      <strong>{p.title}</strong>
                      <p>{p.summary}</p>
                      <span className="muted-tiny">
                        {formatDate(p.updatedAt, true)}
                        {p.demo ? ' · 演示模式' : ''}
                      </span>
                    </div>
                    <ArrowRight size={15} className="row-arrow" />
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="growth-col">
            <h3 className="growth-subtitle">学习与练习</h3>
            {profile.growth.exerciseHistory.length === 0 && profile.growth.courseHistory.length === 0 ? (
              <div className="empty-card">
                <p>还没有学习记录。从一篇 5 分钟的短课，或者今天的每日一练开始。</p>
              </div>
            ) : (
              <div className="learning-log card">
                {profile.growth.exerciseHistory.map((e) => (
                  <div key={`e-${e.id}`} className="learning-row">
                    <span className="learning-dot learning-dot-exercise">
                      <Check size={12} />
                    </span>
                    <div>
                      <strong>{e.title}</strong>
                      <span className="muted-tiny">
                        每日一练 · {e.category} · {formatDate(e.completedAt)}
                      </span>
                    </div>
                  </div>
                ))}
                {profile.growth.courseHistory.map((c) => (
                  <div key={`c-${c.id}`} className="learning-row">
                    <span className="learning-dot">
                      <Check size={12} />
                    </span>
                    <div>
                      <strong>{c.title}</strong>
                      <span className="muted-tiny">体系短课 · {formatDate(c.completedAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="card account-card">
        <div className="account-info">
          <p className="eyebrow">账号与隐私</p>
          <p>
            <strong>{profile.user.nickname}</strong>，欢迎来晚风坐坐。你的对话与档案保存在部署这台晚风的服务器上，只有用你的昵称进入后能看到。
          </p>
          <p className="muted-text">
            聊天内容会发送给所配置的模型服务来生成回复。请不要填写真实全名、电话、住址等敏感信息。截图识别在浏览器本地完成，不上传图片。
          </p>
          <div className="ai-usage">
            <span>
              {profile.ai.enabled
                ? `今天在晚风里的 AI 互动 ${profile.ai.usedToday} / ${profile.ai.dailyLimit} 次（本站防刷上限；DeepSeek 额度以你自己的账号为准）`
                : '还没有配置模型 Key，当前是演示模式；去配置后可解锁真实 AI 与你自己的额度。'}
            </span>
            {profile.ai.enabled && profile.ai.dailyLimit && (
              <div className="usage-bar">
                <span style={{ width: `${usedPct}%` }} />
              </div>
            )}
          </div>
        </div>
        <div className="account-actions">
          <Link to="/ai-settings" className="btn btn-ghost btn-small">
            <KeyRound size={15} /> {profile.ai.enabled ? `模型设置 · ${profile.ai.model || 'DeepSeek'}` : '配置我的模型 Key'}
          </Link>
          <button className="btn btn-ghost btn-small" onClick={() => void handleLogout()} disabled={loggingOut}>
            <LogOut size={15} /> {loggingOut ? '正在离开…' : '退出登录'}
          </button>
        </div>
      </section>

      <p className="home-footnote">
        晚风不是心理咨询或医疗诊断。如果遇到威胁、暴力、自伤或严重心理困扰，请联系可信任的人或专业机构；紧急情况请拨打 110 / 120。
      </p>

      {editorOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeEditor()
          }}
        >
          <form
            className="modal-card card"
            role="dialog"
            aria-modal="true"
            aria-label={editingId === null ? '添加她的档案' : '编辑她的档案'}
            onSubmit={saveRelationship}
          >
            <div className="modal-head">
              <div>
                <p className="eyebrow eyebrow-warm">{editingId === null ? '新的一张档案' : '修改档案'}</p>
                <h2>{editingId === null ? '添加一个她' : `编辑「${relForm.name || '她'}」`}</h2>
              </div>
              <button type="button" className="icon-btn" onClick={closeEditor} aria-label="关闭">
                <X size={18} />
              </button>
            </div>
            <label className="field">
              <span className="field-label">她的称呼</span>
              <input
                className="input"
                value={relForm.name}
                onChange={(e) => setRelForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="比如：小满"
                maxLength={24}
                autoFocus
              />
            </label>
            <label className="field">
              <span className="field-label">你们的关系阶段</span>
              <select
                className="select"
                value={relForm.stage}
                onChange={(e) => setRelForm((f) => ({ ...f, stage: e.target.value }))}
              >
                {meta.stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {s.description}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">她在我眼里（性格、在意什么、讨厌什么）</span>
              <textarea
                className="textarea"
                value={relForm.personality}
                onChange={(e) => setRelForm((f) => ({ ...f, personality: e.target.value }))}
                rows={3}
                maxLength={600}
                placeholder="比如：慢热内向，需要安全感；嘴上说没事，其实希望被认真问一句。"
              />
            </label>
            <label className="field">
              <span className="field-label">背景 / 最近发生的事</span>
              <textarea
                className="textarea"
                value={relForm.notes}
                onChange={(e) => setRelForm((f) => ({ ...f, notes: e.target.value }))}
                rows={4}
                maxLength={3000}
                placeholder="比如：朋友聚会认识；最近聊得不错，但上次临时爽约后她回消息变短了。"
              />
            </label>
            {relFormError && <div className="form-error">{relFormError}</div>}
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost btn-small" onClick={closeEditor} disabled={relBusy}>
                取消
              </button>
              <button type="submit" className="btn btn-primary btn-small" disabled={relBusy}>
                {relBusy ? '正在保存…' : editingId === null ? '收好她的档案' : '保存修改'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
