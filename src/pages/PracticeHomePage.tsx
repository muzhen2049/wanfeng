import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Clock, Plus } from 'lucide-react'
import { useApp } from '../lib/app-context'
import { api, formatDate } from '../lib/api'
import type { PracticeSessionSummary } from '../lib/types'

export default function PracticeHomePage() {
  const { meta } = useApp()
  const [sessions, setSessions] = useState<PracticeSessionSummary[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    api<{ sessions: PracticeSessionSummary[] }>('/api/practice/sessions')
      .then((data) => {
        if (!cancelled) setSessions(data.sessions)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (!meta) return null

  return (
    <div className="practice-home">
      <header className="page-head">
        <div>
          <p className="eyebrow">
            <Link to="/practice">← 演练场</Link> · 自由演练
          </p>
          <h1 className="page-title">
            把难说的话，<em>先在这里练一遍。</em>
          </h1>
          <p className="page-lead">
            这里的「她」由 AI 扮演，不是真实人物。你可以安全地试错、重来，结束后晚风会给你一份复盘。
          </p>
        </div>
      </header>

      <div className="practice-flow card">
        <div className="practice-flow-step">
          <span className="flow-num">1</span>
          <div>
            <strong>选一场情境</strong>
            <span>也可以自己设定她的性格和你们的处境</span>
          </div>
        </div>
        <span className="flow-arrow">→</span>
        <div className="practice-flow-step">
          <span className="flow-num">2</span>
          <div>
            <strong>和她聊几句</strong>
            <span>卡住了，随时点「军师救场」</span>
          </div>
        </div>
        <span className="flow-arrow">→</span>
        <div className="practice-flow-step">
          <span className="flow-num">3</span>
          <div>
            <strong>拿到一份复盘</strong>
            <span>雷达评分 · 逐句改写 · 她的内心独白 · 下一步</span>
          </div>
        </div>
      </div>

      <div className="section-band">
        <span>挑一个今晚想练的情境</span>
        <span className="muted-text">共 {meta.presets.length} 个预设</span>
      </div>
      <div className="preset-grid">
        {meta.presets.map((preset) => (
          <Link key={preset.id} to={`/practice/new?preset=${preset.id}`} className="preset-card card">
            <div className="preset-emoji" aria-hidden="true">
              {preset.emoji}
            </div>
            <div className="preset-content">
              <span className="soft-tag">{preset.subtitle}</span>
              <h2>{preset.title}</h2>
              <p>{preset.description}</p>
              <div className="preset-meta">
                <span>她：{preset.personaName}</span>
                <span>{preset.personalityName}</span>
                <span>{preset.stageName}</span>
                <span>难度 · {preset.difficultyName}</span>
              </div>
            </div>
            <span className="round-arrow">
              <ArrowRight size={18} />
            </span>
          </Link>
        ))}
        <Link to="/practice/new?preset=custom" className="preset-card card preset-custom">
          <div className="preset-emoji preset-emoji-plus" aria-hidden="true">
            <Plus size={26} />
          </div>
          <div className="preset-content">
            <span className="soft-tag">自定义</span>
            <h2>写一个只属于你的情境</h2>
            <p>她是什么性格、你们到哪一步了、哪里让你为难——你来说，晚风来搭戏。</p>
            <div className="preset-meta">
              <span>自选性格</span>
              <span>自选阶段</span>
              <span>自定义心情和场景</span>
            </div>
          </div>
          <span className="round-arrow">
            <ArrowRight size={18} />
          </span>
        </Link>
      </div>

      <section className="practice-history">
        <div className="section-band">
          <span>练过的场次</span>
          <span className="muted-text">每一次复盘，都会留在成长记录里</span>
        </div>
        {loading ? (
          <div className="page-loading">
            <span className="spinner" /> 正在翻记录…
          </div>
        ) : sessions.length === 0 ? (
          <div className="empty-card">
            <p>还没有演练记录。挑上面任意一场，从一句「你好」开始。</p>
          </div>
        ) : (
          <div className="practice-history-list">
            {sessions.map((s) => (
              <Link key={s.id} to={`/practice/${s.id}`} className="practice-history-row card">
                {s.overall !== null ? (
                  <span className="score-badge score-badge-lg">{s.overall}</span>
                ) : (
                  <span className="score-badge score-badge-lg score-badge-live">…</span>
                )}
                <div className="practice-history-main">
                  <h3>{s.title}</h3>
                  <p>
                    {s.personaName ? `${s.personaName} · ${s.personalityName} · ${s.stageName}` : s.stageName}
                    {s.overall === null ? ' · 这一场还没复盘' : s.summary ? ` · ${s.summary}` : ''}
                  </p>
                  <div className="meta-row">
                    <span>
                      <Clock size={13} /> {formatDate(s.updatedAt, true)}
                    </span>
                    <span>{s.status === 'ended' ? '已完成' : '进行中，可继续'}</span>
                    {s.demo && <span>演示模式</span>}
                  </div>
                </div>
                <ArrowRight size={17} className="row-arrow" />
              </Link>
            ))}
          </div>
        )}
      </section>

      <p className="home-footnote">
        演练中的「她」是 AI 模拟的角色。评分和「内心独白」只是练习反馈，不是科学测评，更不代表真实女生会怎么想。
      </p>
    </div>
  )
}
