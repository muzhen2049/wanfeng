import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Lightbulb,
  MessageCircle,
  RotateCcw,
  Sparkles,
  Target,
} from 'lucide-react'
import RadarChart from './RadarChart'
import { formatDate } from '../lib/api'
import type { PracticeSessionDetail } from '../lib/types'

export default function PracticeReport({ session }: { session: PracticeSessionDetail }) {
  const report = session.report
  const persona = session.persona
  if (!report) return null

  const circumference = 2 * Math.PI * 52
  const safeScore = Math.max(0, Math.min(100, report.overall))
  const ringDash = `${(circumference * safeScore) / 100} ${circumference}`
  const replayHref = `/practice/new?preset=${persona.presetId ?? 'custom'}`

  return (
    <div className="report-page">
      <div className="detail-topbar">
        <Link to="/practice" className="back-link">
          <ArrowLeftIcon /> 演练场
        </Link>
        <span className="muted-text">复盘报告 · {formatDate(report.generatedAt, true)}</span>
      </div>

      <header className="report-head">
        <p className="eyebrow eyebrow-warm">
          <Sparkles size={14} /> 晚风复盘 · {session.title}
        </p>
        <h1 className="article-title">这一场，练得怎么样？</h1>
        <p className="report-setup-line">
          演练角色：{persona.name} · {persona.personalityName} · {persona.stageName} · 难度 {persona.difficultyName}
        </p>
      </header>

      {report.demo && (
        <div className="demo-banner">
          <Sparkles size={15} />
          <span>
            <strong>演示模式复盘：</strong>这是内置的示例评分与建议，不是真实模型给出的个性化分析。配置 DeepSeek Key 后，复盘会真正结合你们的对话内容。
          </span>
        </div>
      )}

      <section className="report-hero card">
        <div className="score-ring" aria-label={`总分 ${report.overall} 分`}>
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle className="score-track" cx="60" cy="60" r="52" />
            <circle
              className="score-value"
              cx="60"
              cy="60"
              r="52"
              strokeDasharray={ringDash}
            />
          </svg>
          <div className="score-center">
            <strong>{report.overall}</strong>
            <span>分</span>
          </div>
        </div>
        <div className="report-hero-text">
          <p className="eyebrow">总评</p>
          <p className="report-summary">{report.summary}</p>
          <div className="tag-row">
            <span className="soft-tag">{persona.personalityName}</span>
            <span className="soft-tag soft-tag-quiet">{persona.stageName}</span>
            <span className="soft-tag soft-tag-quiet">{session.title}</span>
            <span className="soft-tag soft-tag-warm">{report.demo ? '练习示例' : '练习反馈'}</span>
          </div>
          <p className="report-mini-note">这是练习反馈，不是科学测评，更不代表真实女生的想法。</p>
        </div>
      </section>

      <section className="report-dims card">
        <div className="report-section-head">
          <div>
            <p className="eyebrow">五维能力反馈</p>
            <h2>这一场的沟通雷达</h2>
          </div>
          <span className="muted-tiny">分数越高，说明这一项越稳</span>
        </div>
        <div className="report-dims-grid">
          <RadarChart dimensions={report.dimensions.map((d) => ({ name: d.name, score: d.score }))} />
          <div className="dim-list">
            {report.dimensions.map((d) => (
              <div className="dim-row" key={d.key}>
                <div className="dim-top">
                  <span>{d.name}</span>
                  <strong>{d.score}</strong>
                </div>
                <div className="dim-bar">
                  <span style={{ width: `${Math.max(0, Math.min(100, d.score))}%` }} />
                </div>
                <p>{d.comment}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="report-section">
        <div className="report-section-head">
          <div>
            <p className="eyebrow eyebrow-warm">先看做得好的地方</p>
            <h2>这一轮的亮点</h2>
          </div>
          <span className="report-section-icon">
            <Sparkles size={20} />
          </span>
        </div>
        {report.highlights.length === 0 ? (
          <div className="empty-inline">
            这一轮还没有特别明显的亮点——没关系，亮点是练出来的。下一轮先只练好一个动作：先接住她的感受。
          </div>
        ) : (
          <div className="highlight-list">
            {report.highlights.map((h, i) => (
              <div className="highlight-card card" key={`${i}-${h.quote.slice(0, 12)}`}>
                <div className="quote-mark">“</div>
                <p className="highlight-quote">{h.quote}</p>
                <p className="highlight-why">{h.why}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="report-section">
        <div className="report-section-head">
          <div>
            <p className="eyebrow eyebrow-warm">如果重来一次，可以怎么说</p>
            <h2>逐句点评 &amp; 高情商改写</h2>
          </div>
          <span className="report-section-icon">
            <MessageCircle size={20} />
          </span>
        </div>
        {report.improvements.length === 0 ? (
          <div className="empty-inline">这一轮没有特别明显的失误。可以回看亮点，或者换一个更难的预设再练一次。</div>
        ) : (
          <div className="improve-list">
            {report.improvements.map((imp, i) => (
              <article className="improve-card card" key={`${i}-${imp.issue.slice(0, 10)}`}>
                {imp.quote && (
                  <div className="improve-quote">
                    <span>你说了</span>
                    <p>「{imp.quote}」</p>
                  </div>
                )}
                <p className="improve-issue">
                  <strong>可以更好：</strong>
                  {imp.issue}
                </p>
                <div className="improve-better">
                  <span className="improve-label">
                    <Sparkles size={14} /> 试试换成
                  </span>
                  <p>{imp.better}</p>
                </div>
                {imp.why && <p className="improve-why">{imp.why}</p>}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="report-section">
        <div className="report-section-head">
          <div>
            <p className="eyebrow eyebrow-warm">模拟推测 · 不是读心术</p>
            <h2>她的内心独白回放</h2>
          </div>
          <span className="report-section-icon">
            <Lightbulb size={20} />
          </span>
        </div>
        <p className="report-section-note">下面是演练视角对她可能感受的推测，帮助你看懂互动，不代表真实女生会这么想。</p>
        <div className="mono-grid">
          {report.innerMonologue.map((m, i) => (
            <article className="mono-card card" key={`${i}-${m.moment.slice(0, 10)}`}>
              <div className="mono-top">
                <span className="mono-index">{String(i + 1).padStart(2, '0')}</span>
                <span className="mono-emotion">{m.emotion}</span>
              </div>
              <p className="mono-moment">「{m.moment}」</p>
              <p className="mono-thought">{m.thought}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="nextplan-card card">
        <div className="report-section-head">
          <div>
            <p className="eyebrow eyebrow-warm">下一步，只练一个点</p>
            <h2>你的练习计划</h2>
          </div>
          <span className="report-section-icon">
            <Target size={20} />
          </span>
        </div>
        <ol className="nextplan-list">
          {report.nextPlan.map((item, i) => (
            <li key={`${i}-${item.slice(0, 12)}`}>
              <span>{String(i + 1).padStart(2, '0')}</span>
              <p>{item}</p>
            </li>
          ))}
        </ol>
      </section>

      <details className="report-transcript card">
        <summary>回看这次对话（{session.messages.length} 条）</summary>
        <div className="report-chat">
          {session.messages.map((m) => (
            <div key={m.id} className={`report-msg report-msg-${m.role}`}>
              <span className="report-msg-who">{m.role === 'user' ? '我' : persona.name}</span>
              <div className="report-msg-bubble">{m.content}</div>
            </div>
          ))}
        </div>
      </details>

      <div className="report-actions">
        <Link to={replayHref} className="btn btn-primary">
          <RotateCcw size={17} /> 再练一次
        </Link>
        <Link to="/practice" className="btn btn-ghost">
          回到演练场 <ArrowRight size={16} />
        </Link>
      </div>

      <p className="report-footnote">
        评分和她的内心独白是练习反馈和模拟推测，不是科学测评，也不是真实女生的想法。别用一场练习给自己下定义。
      </p>
    </div>
  )
}

function ArrowLeftIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
    </svg>
  )
}
