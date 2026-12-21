import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Lightbulb,
  LoaderCircle,
  Send,
  Sparkles,
  X,
} from 'lucide-react'
import Markdown from '../components/Markdown'
import PracticeReport from '../components/PracticeReport'
import { useApp } from '../lib/app-context'
import { ApiError, api, streamSse } from '../lib/api'
import type { PracticeReport as PracticeReportType, PracticeSessionDetail } from '../lib/types'

export default function PracticeSessionPage() {
  const { id } = useParams()
  const { refreshProfile } = useApp()
  const [session, setSession] = useState<PracticeSessionDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [streaming, setStreaming] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [hint, setHint] = useState('')
  const [hintOpen, setHintOpen] = useState(false)
  const [hintLoading, setHintLoading] = useState(false)
  const [hintError, setHintError] = useState('')
  const [reportLoading, setReportLoading] = useState(false)
  const [reportError, setReportError] = useState('')

  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setLoadError('')
    setSession(null)
    setInput('')
    setStreaming(null)
    setError('')
    setHint('')
    setHintOpen(false)
    setHintError('')
    setReportError('')
    api<{ session: PracticeSessionDetail }>(`/api/practice/sessions/${id}`)
      .then((data) => {
        if (!cancelled) setSession(data.session)
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof ApiError ? err.message : '这场演练暂时打不开。')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [session?.messages, streaming])

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`
  }, [input])

  const sendMessage = useCallback(async () => {
    if (!session || sending || reportLoading || session.status !== 'active') return
    const text = input.trim()
    if (!text) return
    if (text.length > 2000) {
      setError('一次最多 2000 字，压缩一下再发吧。')
      return
    }
    const tempId = -Date.now()
    let gotMeta = false
    let answer = ''
    let sseError = ''

    setError('')
    setHintOpen(false)
    setHint('')
    setHintError('')
    setSending(true)
    setStreaming('')
    setInput('')
    setSession((s) =>
      s ? { ...s, messages: [...s.messages, { id: tempId, role: 'user', content: text }] } : s,
    )

    try {
      await streamSse(`/api/practice/sessions/${session.id}/messages`, { message: text }, (event) => {
        if (event.type === 'meta') {
          gotMeta = true
          if (event.userMessageId) {
            const realId = event.userMessageId
            setSession((s) =>
              s
                ? {
                    ...s,
                    messages: s.messages.map((m) => (m.id === tempId ? { ...m, id: realId } : m)),
                  }
                : s,
            )
          }
        } else if (event.type === 'delta') {
          answer += event.text
          setStreaming(answer)
        } else if (event.type === 'done') {
          setSession((s) =>
            s
              ? {
                  ...s,
                  messages: [
                    ...s.messages,
                    {
                      id: event.messageId ?? -999998,
                      role: 'assistant',
                      content: answer,
                      createdAt: event.createdAt,
                    },
                  ],
                }
              : s,
          )
          setStreaming(null)
        } else if (event.type === 'error') {
          sseError = event.message
        }
      })
      if (sseError) throw new Error(sseError)
    } catch (err) {
      const message = err instanceof ApiError || err instanceof Error ? err.message : '发送失败了，请再试一次。'
      setError(message)
      setStreaming(null)
      if (!gotMeta) {
        setInput(text)
        setSession((s) =>
          s ? { ...s, messages: s.messages.filter((m) => m.id !== tempId) } : s,
        )
      } else {
        try {
          const data = await api<{ session: PracticeSessionDetail }>(`/api/practice/sessions/${session.id}`)
          setSession(data.session)
        } catch {
          // 保留当前画面，让用户可以重试
        }
      }
    } finally {
      setSending(false)
    }
  }, [session, input, sending, reportLoading])

  async function requestHint() {
    if (!session || hintLoading || sending || reportLoading) return
    setHintOpen(true)
    setHintLoading(true)
    setHintError('')
    try {
      const data = await api<{ hint: string }>(`/api/practice/sessions/${session.id}/hint`, {
        method: 'POST',
        body: {},
      })
      setHint(data.hint)
    } catch (err) {
      setHintError(err instanceof ApiError ? err.message : '军师暂时没接上话，请再试一次。')
    } finally {
      setHintLoading(false)
    }
  }

  async function finishAndReport() {
    if (!session || reportLoading || sending) return
    const userCount = session.messages.filter((m) => m.role === 'user').length
    if (userCount === 0) {
      setReportError('先跟她说几句，再让晚风帮你复盘吧。')
      return
    }
    setReportError('')
    setError('')
    setReportLoading(true)
    try {
      const data = await api<{ report: PracticeReportType }>(`/api/practice/sessions/${session.id}/report`, {
        method: 'POST',
        body: {},
      })
      setSession((s) => (s ? { ...s, status: 'ended', report: data.report } : s))
      await refreshProfile()
    } catch (err) {
      setReportError(err instanceof ApiError ? err.message : '复盘没有生成成功，请再试一次。')
    } finally {
      setReportLoading(false)
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      void sendMessage()
    }
  }

  if (loading) {
    return (
      <div className="page-loading">
        <span className="spinner" /> 正在推开演练场的门…
      </div>
    )
  }
  if (loadError || !session) {
    return (
      <div className="empty-card">
        <h2>{loadError || '没有找到这场演练'}</h2>
        <Link to="/practice" className="btn btn-ghost">
          <ArrowLeft size={16} /> 回到演练场
        </Link>
      </div>
    )
  }
  if (session.status === 'ended' && session.report) {
    return <PracticeReport session={session} />
  }

  const persona = session.persona
  const userCount = session.messages.filter((m) => m.role === 'user').length
  const busy = sending || reportLoading

  return (
    <div className="practice-session-page">
      <div className="detail-topbar">
        <Link to="/practice" className="back-link">
          <ArrowLeft size={16} /> 先离开，晚点继续
        </Link>
        <span className="muted-text">对话记录会自动保存</span>
      </div>

      <header className="practice-session-head">
        <p className="eyebrow eyebrow-warm">
          <Sparkles size={14} /> 演练场 · {session.title}
        </p>
        <h1 className="article-title practice-title">现在，你是「{persona.name}」的聊天对象。</h1>
      </header>

      <div className="practice-persona-bar card">
        <div className="persona-avatar">{Array.from(persona.name)[0] ?? '她'}</div>
        <div className="persona-bar-text">
          <div className="persona-name-row">
            <h2>{persona.name}</h2>
            <span className="sim-badge">AI 模拟演练 · 不是真实人物</span>
          </div>
          <p>
            {persona.personalityName} · {persona.stageName} · 难度 {persona.difficultyName}
            {persona.mood ? ` · 此刻：${persona.mood}` : ''}
          </p>
        </div>
        <div className="persona-goal">
          <span className="field-label">这场想练</span>
          <p>{persona.goal}</p>
        </div>
      </div>

      <div className="chat-shell card practice-chat-shell">
        <div className="chat-scroll" ref={scrollRef}>
          <div className="message-list">
            {session.messages.map((m) => (
              <div key={m.id} className={`msg-row msg-row-${m.role}`}>
                {m.role === 'assistant' && (
                  <div className="mentor-avatar practice-avatar">{Array.from(persona.name)[0] ?? '她'}</div>
                )}
                <div className="msg-body">
                  <div className={`msg-bubble msg-bubble-${m.role}`}>
                    {m.role === 'assistant' ? <p>{m.content}</p> : <p>{m.content}</p>}
                  </div>
                </div>
              </div>
            ))}
            {streaming !== null && (
              <div className="msg-row msg-row-assistant">
                <div className="mentor-avatar practice-avatar">{Array.from(persona.name)[0] ?? '她'}</div>
                <div className="msg-body">
                  <div className="msg-bubble msg-bubble-assistant">
                    {streaming ? (
                      <p>
                        {streaming}
                        <span className="stream-cursor" aria-hidden="true" />
                      </p>
                    ) : (
                      <span className="typing-dots" aria-label="她正在输入">
                        <i />
                        <i />
                        <i />
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="chat-error" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
            <button className="icon-btn" onClick={() => setError('')} aria-label="关闭错误提示">
              <X size={14} />
            </button>
          </div>
        )}
        {reportError && (
          <div className="chat-error" role="alert">
            <AlertCircle size={16} />
            <span>{reportError}</span>
            <button className="icon-btn" onClick={() => setReportError('')} aria-label="关闭错误提示">
              <X size={14} />
            </button>
          </div>
        )}

        {hintOpen && (
          <div className="hint-panel">
            <div className="hint-head">
              <span className="eyebrow eyebrow-warm">
                <Lightbulb size={14} /> 军师救场
              </span>
              <button className="icon-btn" onClick={() => setHintOpen(false)} aria-label="收起军师提示">
                <X size={15} />
              </button>
            </div>
            {hintLoading ? (
              <div className="hint-loading">
                <span className="spinner spinner-small" /> 军师正在看你们的对话…
              </div>
            ) : hintError ? (
              <div className="hint-error">
                {hintError}
                <button className="text-link text-link-small" onClick={() => void requestHint()}>
                  再试一次
                </button>
              </div>
            ) : (
              <>
                <Markdown>{hint}</Markdown>
                <div className="hint-foot">
                  <span>提示只给思路，回复仍由你自己说。</span>
                  <button className="text-link text-link-small" onClick={() => void requestHint()} disabled={hintLoading}>
                    再给一条提示
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        <div className="composer">
          {reportLoading && (
            <div className="report-loading-line">
              <LoaderCircle size={16} className="spin" />
              晚风正在回看你们的对话，写一份复盘…（大约十几秒，请稍等）
            </div>
          )}
          <div className="composer-box">
            <textarea
              ref={textareaRef}
              className="composer-input"
              placeholder="以你的身份回复她…（Ctrl / ⌘ + Enter 发送）"
              value={input}
              rows={1}
              disabled={busy}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              aria-label="回复她"
            />
            <div className="composer-buttons">
              <button
                className="send-btn"
                disabled={!!busy || !input.trim()}
                onClick={() => void sendMessage()}
                aria-label="发送回复"
                title="发送（Ctrl / ⌘ + Enter）"
              >
                {sending ? <LoaderCircle size={18} className="spin" /> : <Send size={18} />}
              </button>
            </div>
          </div>
          <div className="practice-tools">
            <button
              className="hint-trigger"
              onClick={() => void requestHint()}
              disabled={busy || hintLoading}
            >
              <Lightbulb size={16} /> {hintLoading ? '军师正在看…' : '军师救场'}
            </button>
            <span className="practice-tools-note">卡住了再叫军师，不用每句都问</span>
            <button
              className="finish-btn"
              onClick={() => void finishAndReport()}
              disabled={busy || userCount === 0}
              title={userCount === 0 ? '先跟她说几句，再复盘' : '结束这场演练并生成复盘'}
            >
              <Sparkles size={15} /> {reportLoading ? '正在写复盘…' : '结束并复盘'}
            </button>
          </div>
          <p className="composer-hint">
            这是模拟练习，她说的话只是练习素材。聊到一半可以先离开，历史里可以回来继续；结束后会生成复盘报告。
          </p>
        </div>
      </div>

      <p className="advisor-footnote">
        AI 模拟演练不是真实人物，也不能预测真实女生的想法。练习是为了更真诚、更有分寸地沟通，而不是学会操控。
      </p>
    </div>
  )
}
