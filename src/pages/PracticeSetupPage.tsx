import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react'
import { useApp } from '../lib/app-context'
import { ApiError, api } from '../lib/api'
import type { PracticeSessionDetail } from '../lib/types'

export default function PracticeSetupPage() {
  const { meta } = useApp()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const presetParam = searchParams.get('preset') ?? 'custom'

  const preset = useMemo(
    () => (presetParam !== 'custom' ? meta?.presets.find((p) => p.id === presetParam) : undefined),
    [meta, presetParam],
  )

  const [name, setName] = useState('')
  const [personalityId, setPersonalityId] = useState('slow')
  const [customDesc, setCustomDesc] = useState('')
  const [stage, setStage] = useState('new')
  const [difficulty, setDifficulty] = useState('normal')
  const [mood, setMood] = useState('')
  const [goal, setGoal] = useState('')
  const [scenario, setScenario] = useState('')
  const [opening, setOpening] = useState('')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!meta) return
    setError('')
    if (preset) {
      setName(preset.personaName)
      setPersonalityId(preset.personalityId)
      setCustomDesc('')
      setStage(preset.stage)
      setDifficulty(preset.difficulty)
      setMood(preset.mood)
      setGoal(preset.goal)
      setScenario(preset.scenario)
      setOpening(preset.opening)
    } else {
      setName('')
      setPersonalityId('slow')
      setCustomDesc('')
      setStage('new')
      setDifficulty('normal')
      setMood('')
      setGoal('')
      setScenario('')
      setOpening('')
    }
    setShowAdvanced(false)
  }, [preset, meta])

  if (!meta) return null

  const selectedPersona = meta.personas.find((p) => p.id === personalityId)
  const stageOption = meta.practiceStages.find((s) => s.id === stage)
  const difficultyOption = meta.difficulties.find((d) => d.id === difficulty)
  const isCustomPersonality = personalityId === 'custom'

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setError('')
    if (!name.trim()) {
      setError('先给她一个称呼吧。')
      return
    }
    if (isCustomPersonality && !customDesc.trim()) {
      setError('用一两句话描述一下她的性格，或者直接选一个预设性格。')
      return
    }
    setBusy(true)
    try {
      const data = await api<{ session: PracticeSessionDetail }>('/api/practice/sessions', {
        method: 'POST',
        body: {
          presetId: preset?.id,
          name: name.trim(),
          personalityId,
          personalityName: isCustomPersonality ? '自定义性格' : undefined,
          personalityDescription: isCustomPersonality ? customDesc.trim() : undefined,
          stage,
          difficulty,
          mood: mood.trim(),
          goal: goal.trim(),
          scenario: scenario.trim(),
          opening: opening.trim(),
        },
      })
      navigate(`/practice/${data.session.id}`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '没能开始演练，请稍后再试。')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="practice-setup">
      <div className="detail-topbar">
        <Link to="/practice" className="back-link">
          <ArrowLeft size={16} /> 演练场
        </Link>
        <span className="muted-text">{preset ? '预设情境 · 可自由修改' : '自定义情境'}</span>
      </div>

      <header className="setup-head">
        <p className="eyebrow eyebrow-warm">
          <Sparkles size={14} /> {preset ? preset.subtitle : 'DIY 你的练习'}
        </p>
        <h1 className="article-title">{preset ? preset.title : '写一个只属于你的情境'}</h1>
        <p className="article-subtitle">
          {preset
            ? preset.description
            : '她是什么性格、你们到哪一步了、哪里让你为难。把背景写清楚一点，晚风来搭戏。'}
        </p>
      </header>

      <form className="setup-layout" onSubmit={handleSubmit}>
        <div className="setup-form">
          <section className="setup-section card">
            <div className="setup-section-head">
              <span className="setup-step">01</span>
              <h2>先认识一下今天的「她」</h2>
            </div>
            <label className="field">
              <span className="field-label">她的称呼</span>
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="比如：小满"
                maxLength={20}
              />
            </label>
            <div className="field">
              <span className="field-label">她的性格</span>
              <div className="persona-grid">
                {meta.personas.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`persona-option${personalityId === p.id ? ' is-active' : ''}`}
                    onClick={() => setPersonalityId(p.id)}
                  >
                    <strong>{p.name}</strong>
                    <span>{p.tagline}</span>
                  </button>
                ))}
                <button
                  type="button"
                  className={`persona-option${personalityId === 'custom' ? ' is-active' : ''}`}
                  onClick={() => setPersonalityId('custom')}
                >
                  <strong>自定义</strong>
                  <span>写一个你心里具体的人</span>
                </button>
              </div>
              {selectedPersona && <p className="persona-desc">{selectedPersona.description}</p>}
              {isCustomPersonality && (
                <textarea
                  className="textarea"
                  value={customDesc}
                  onChange={(e) => setCustomDesc(e.target.value)}
                  rows={3}
                  maxLength={600}
                  placeholder="用你自己的话描述：她平时话多吗？遇到不开心会直说还是憋着？她最讨厌什么？"
                />
              )}
            </div>
          </section>

          <section className="setup-section card">
            <div className="setup-section-head">
              <span className="setup-step">02</span>
              <h2>你们现在到哪一步了</h2>
            </div>
            <div className="form-two-col">
              <label className="field">
                <span className="field-label">关系阶段</span>
                <select className="select" value={stage} onChange={(e) => setStage(e.target.value)}>
                  {meta.practiceStages.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                {stageOption && <span className="field-help">{stageOption.description}</span>}
              </label>
              <div className="field">
                <span className="field-label">难度</span>
                <div className="difficulty-options">
                  {meta.difficulties.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      className={`difficulty-pill${difficulty === d.id ? ' is-active' : ''}`}
                      onClick={() => setDifficulty(d.id)}
                      title={d.description}
                    >
                      {d.name}
                    </button>
                  ))}
                </div>
                {difficultyOption && <span className="field-help">{difficultyOption.description}</span>}
              </div>
            </div>
          </section>

          <section className="setup-section card">
            <div className="setup-section-head">
              <span className="setup-step">03</span>
              <h2>把此刻的处境说清楚</h2>
            </div>
            <label className="field">
              <span className="field-label">她此刻的心情</span>
              <input
                className="input"
                value={mood}
                onChange={(e) => setMood(e.target.value)}
                placeholder="比如：有点累，但还想跟你聊两句"
                maxLength={200}
              />
            </label>
            <label className="field">
              <span className="field-label">背景 / 刚刚发生了什么</span>
              <textarea
                className="textarea"
                value={scenario}
                onChange={(e) => setScenario(e.target.value)}
                rows={4}
                maxLength={1200}
                placeholder="比如：昨天约好一起看展，我临时爽约了……"
              />
            </label>
            <label className="field">
              <span className="field-label">这场练习，你想练什么？</span>
              <input
                className="input"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="比如：察觉她的情绪，真诚地道一次歉"
                maxLength={300}
              />
            </label>

            <button
              type="button"
              className="advanced-toggle"
              onClick={() => setShowAdvanced((v) => !v)}
              aria-expanded={showAdvanced}
            >
              {showAdvanced ? '收起' : '更多'}：她的第一句话、开场白设置
            </button>
            {showAdvanced && (
              <label className="field">
                <span className="field-label">她的第一句话（可留空，由晚风生成）</span>
                <textarea
                  className="textarea"
                  value={opening}
                  onChange={(e) => setOpening(e.target.value)}
                  rows={2}
                  maxLength={500}
                  placeholder="留空的话，晚风会根据前面的设定帮你写一句自然的开场白。"
                />
              </label>
            )}
          </section>

          {error && <div className="form-error">{error}</div>}

          <div className="setup-submit-row">
            <Link to="/practice" className="btn btn-ghost">
              再想想
            </Link>
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? '正在布置场景…' : '开始演练'}
              {!busy && <ArrowRight size={17} />}
            </button>
          </div>
        </div>

        <aside className="setup-preview">
          <div className="setup-preview-card card">
            <p className="eyebrow eyebrow-warm">开演之前</p>
            <h2>{name.trim() || '她'}</h2>
            <div className="preview-tags">
              <span className="soft-tag">{selectedPersona?.name ?? '自定义性格'}</span>
              <span className="soft-tag soft-tag-quiet">{stageOption?.name ?? '刚认识'}</span>
              <span className="soft-tag soft-tag-quiet">{difficultyOption?.name ?? '标准'}</span>
            </div>
            <dl className="preview-list">
              <div>
                <dt>她此刻的心情</dt>
                <dd>{mood.trim() || '有点好奇'}</dd>
              </div>
              <div>
                <dt>你的练习目标</dt>
                <dd>{goal.trim() || '把这次聊天练得自然一点'}</dd>
              </div>
            </dl>
            <div className="preview-opening">
              <span className="field-label">她大概会先开口</span>
              <p>{opening.trim() ? `「${opening.trim()}」` : '（留空了，晚风会根据设定生成一句自然的开场白）'}</p>
            </div>
            <p className="preview-warning">
              <Sparkles size={14} /> 这是 AI 模拟演练，不是真实人物。她的话只是练习素材，不代表真实女生。
            </p>
          </div>
        </aside>
      </form>
    </div>
  )
}
