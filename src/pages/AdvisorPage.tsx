import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  Check,
  Copy,
  History,
  ImagePlus,
  LoaderCircle,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import Markdown from '../components/Markdown'
import { useApp } from '../lib/app-context'
import { ApiError, api, formatDate, streamSse } from '../lib/api'
import { recognizeChatImage } from '../lib/ocr'
import type {
  AdvisorConversationDetail,
  AdvisorConversationSummary,
  ChatMessage,
  SseEvent,
  ToneId,
} from '../lib/types'

const QUICK_PROMPTS = [
  '她回消息很慢，我该不该再发一条？',
  '她生气了，我该怎么哄？',
  '刚加上好友，第一句话说什么？',
  '她突然只回「嗯」，是什么意思？',
]

const STREAM_TEMP_ID = -999999

export default function AdvisorPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { meta, profile } = useApp()
  const activeId = id ?? null

  const [list, setList] = useState<AdvisorConversationSummary[]>([])
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [tone, setTone] = useState<ToneId>('coach')
  const [relationshipId, setRelationshipId] = useState<number | null>(null)
  const [input, setInput] = useState('')
  const [loadingConv, setLoadingConv] = useState(false)
  const [sending, setSending] = useState(false)
  const [streaming, setStreaming] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [copiedId, setCopiedId] = useState<number | null>(null)
  const [ocrBusy, setOcrBusy] = useState(false)
  const [ocrStatus, setOcrStatus] = useState('')
  const [ocrNotice, setOcrNotice] = useState('')
  const [ocrError, setOcrError] = useState('')

  const chatScrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const skipLoadRef = useRef<string | null>(null)
  const appliedDraftRef = useRef(false)

  const loadList = useCallback(async () => {
    try {
      const data = await api<{ conversations: AdvisorConversationSummary[] }>('/api/advisor/conversations')
      setList(data.conversations)
    } catch {
      // 历史列表加载失败不阻断主对话
    }
  }, [])

  const loadConversation = useCallback(async (conversationId: string) => {
    setLoadingConv(true)
    setError('')
    try {
      const data = await api<AdvisorConversationDetail>(`/api/advisor/conversations/${conversationId}`)
      setMessages(data.messages)
      setTone(data.conversation.tone)
      setRelationshipId(data.conversation.relationshipId)
      setStreaming(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '这段对话暂时打不开。')
    } finally {
      setLoadingConv(false)
    }
  }, [])

  useEffect(() => {
    void loadList()
  }, [loadList])

  useEffect(() => {
    setHistoryOpen(false)
    setError('')
    setCopiedId(null)
    setOcrError('')
    setOcrNotice('')
    setStreaming(null)
    if (!id) {
      setMessages([])
      setTone('coach')
      setRelationshipId(null)
      setLoadingConv(false)
      return
    }
    if (skipLoadRef.current === id) {
      skipLoadRef.current = null
      setLoadingConv(false)
      return
    }
    void loadConversation(id)
  }, [id, loadConversation])

  // 从首页 / 案例 / 练习带来的预填文字（只在新建对话时使用一次）
  useEffect(() => {
    const state = location.state as { draft?: string } | null
    if (state?.draft && !activeId && !appliedDraftRef.current) {
      appliedDraftRef.current = true
      setInput(state.draft)
      navigate(location.pathname, { replace: true, state: null })
      window.setTimeout(() => textareaRef.current?.focus(), 60)
    }
  }, [location.state, location.pathname, activeId, navigate])

  useEffect(() => {
    const el = chatScrollRef.current
    if (!el) return
    if (messages.length === 0 && streaming === null) {
      el.scrollTop = 0
      return
    }
    el.scrollTop = el.scrollHeight
  }, [messages, streaming, loadingConv])

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`
  }, [input])

  const currentTone = meta?.tones.find((t) => t.id === tone) ?? meta?.tones[0]

  async function changeTone(next: ToneId) {
    if (sending || next === tone) return
    setTone(next)
    if (activeId) {
      try {
        await api(`/api/advisor/conversations/${activeId}`, { method: 'PATCH', body: { tone: next } })
        setList((prev) => prev.map((c) => (c.id === activeId ? { ...c, tone: next } : c)))
      } catch {
        // 下次发送时会带上当前选择，不阻断
      }
    }
  }

  async function changeRelationship(value: string) {
    if (sending) return
    const next = value ? Number(value) : null
    setRelationshipId(next)
    if (activeId) {
      try {
        await api(`/api/advisor/conversations/${activeId}`, { method: 'PATCH', body: { relationshipId: next } })
      } catch {
        // 下次发送时会带上当前选择
      }
    }
  }

  async function send() {
    const text = input.trim()
    if (!text || sending || ocrBusy) return
    if (text.length > 4000) {
      setError('内容有点长，删减到 4000 字以内再发吧。')
      return
    }
    const tempUserId = -Date.now()
    let convId: string | null = activeId
    let gotMeta = false
    let answer = ''
    let sseError = ''

    setError('')
    setSending(true)
    setStreaming('')
    setInput('')
    setOcrNotice('')
    setMessages((prev) => [...prev, { id: tempUserId, role: 'user', content: text }])

    const handleEvent = (event: SseEvent) => {
      if (event.type === 'meta') {
        gotMeta = true
        convId = event.conversationId
        if (event.userMessageId) {
          const realId = event.userMessageId
          setMessages((prev) => prev.map((m) => (m.id === tempUserId ? { ...m, id: realId } : m)))
        }
      } else if (event.type === 'delta') {
        answer += event.text
        setStreaming(answer)
      } else if (event.type === 'done') {
        setMessages((prev) => [
          ...prev,
          { id: event.messageId ?? STREAM_TEMP_ID, role: 'assistant', content: answer, createdAt: event.createdAt },
        ])
        setStreaming(null)
      } else if (event.type === 'error') {
        sseError = event.message
      }
    }

    try {
      await streamSse(
        '/api/advisor/chat',
        {
          message: text,
          conversationId: activeId ?? undefined,
          tone,
          relationshipId,
        },
        handleEvent,
      )
      if (sseError) throw new Error(sseError)
      if (convId && convId !== activeId) {
        skipLoadRef.current = convId
        navigate(`/advisor/${convId}`, { replace: true })
      }
      await loadList()
    } catch (err) {
      const message = err instanceof ApiError || err instanceof Error ? err.message : '发送失败了，请稍后再试。'
      setError(message)
      setStreaming(null)
      if (!gotMeta) {
        setInput(text)
        setMessages((prev) => prev.filter((m) => m.id !== tempUserId))
      } else if (convId) {
        if (convId !== activeId) {
          navigate(`/advisor/${convId}`, { replace: true })
        } else {
          void loadConversation(convId)
        }
      }
    } finally {
      setSending(false)
    }
  }

  function onComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      void send()
    }
  }

  async function copyMessage(message: ChatMessage) {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopiedId(message.id)
      window.setTimeout(() => setCopiedId(null), 1500)
    } catch {
      setError('复制没成功，可以手动选中文字复制。')
    }
  }

  async function deleteConversation(event: React.MouseEvent, conversationId: string) {
    event.preventDefault()
    event.stopPropagation()
    if (sending) return
    if (!window.confirm('删除这段对话吗？删除后无法恢复。')) return
    try {
      await api(`/api/advisor/conversations/${conversationId}`, { method: 'DELETE' })
      setList((prev) => prev.filter((c) => c.id !== conversationId))
      if (activeId === conversationId) navigate('/advisor', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '删除没成功，请再试一次。')
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || ocrBusy || sending) return
    setOcrError('')
    setOcrNotice('')
    setOcrBusy(true)
    setOcrStatus('正在准备识别…')
    try {
      const text = await recognizeChatImage(file, (message, percent) => {
        setOcrStatus(percent !== undefined ? `${message} ${percent}%` : message)
      })
      setInput((prev) => `${prev.trim() ? `${prev}\n\n` : ''}【聊天截图识别内容，可能有误，请核对】\n${text}`)
      setOcrNotice(`已识别出 ${text.length} 个字，放进输入框了。请核对一下错别字再发送。`)
      window.setTimeout(() => textareaRef.current?.focus(), 50)
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      setOcrError(
        msg
          ? `截图识别没成功：${msg}`
          : '截图识别没成功。可以把聊天文字直接复制粘贴进来，或者换一张清晰的截图。',
      )
    } finally {
      setOcrBusy(false)
      setOcrStatus('')
    }
  }

  if (!meta || !profile) return null

  return (
    <div className="advisor-page">
      <div className="advisor-top">
        <div>
          <p className="eyebrow">
            <Sparkles size={14} /> 晚风军师
          </p>
          <h1 className="page-title page-title-small">
            先把情况说清楚，<em>再决定怎么回。</em>
          </h1>
        </div>
        <div className="advisor-top-actions">
          <button className="btn btn-ghost btn-small history-toggle" onClick={() => setHistoryOpen(true)}>
            <History size={16} /> 历史
          </button>
          <Link
            to="/advisor"
            className="btn btn-primary btn-small"
            onClick={(e) => {
              if (sending) e.preventDefault()
            }}
          >
            <Plus size={16} /> 新对话
          </Link>
        </div>
      </div>

      {!profile?.ai?.enabled && (
        <div className="demo-banner">
          <Sparkles size={15} />
          <span>
            <strong>演示模式：</strong>还没有配置你自己的 DeepSeek Key。下面是内置示例思路；配置后会用你的额度、结合档案与秘籍给出更具体的建议。{' '}
            <Link to="/ai-settings" className="demo-banner-link">去模型设置 →</Link>
          </span>
        </div>
      )}

      <div className="advisor-layout">
        {historyOpen && <div className="history-backdrop" onClick={() => setHistoryOpen(false)} />}
        <aside className={`advisor-history card${historyOpen ? ' is-open' : ''}`}>
          <div className="history-head">
            <span className="eyebrow">对话记录</span>
            <button className="icon-btn history-close" onClick={() => setHistoryOpen(false)} aria-label="关闭历史">
              <X size={16} />
            </button>
          </div>
          <Link to="/advisor" className="history-new" onClick={() => setHistoryOpen(false)}>
            <Plus size={15} /> 新的对话
          </Link>
          <div className="history-list">
            {list.length === 0 && <p className="history-empty">还没有对话。把你的处境说给晚风听吧。</p>}
            {list.map((c) => (
              <div key={c.id} className={`history-item${activeId === c.id ? ' is-active' : ''}`}>
                <Link to={`/advisor/${c.id}`} className="history-main" onClick={() => setHistoryOpen(false)}>
                  <span className="history-title">{c.title}</span>
                  <span className="history-preview">{c.lastMessage || '还没有消息'}</span>
                  <span className="history-meta">
                    {formatDate(c.updatedAt)} · {Math.max(0, Math.round(c.messageCount / 2))} 轮
                    {c.relationshipName ? ` · ${c.relationshipName}` : ''}
                  </span>
                </Link>
                <button
                  className="history-del icon-btn"
                  aria-label={`删除对话：${c.title}`}
                  title="删除对话"
                  onClick={(e) => void deleteConversation(e, c.id)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </aside>

        <div className="advisor-main">
          <div className="advisor-settings card">
            <div className="setting-group">
              <span className="setting-label">军师语气</span>
              <div className="tone-options" role="group" aria-label="军师语气">
                {meta.tones.map((t) => (
                  <button
                    key={t.id}
                    className={`tone-pill${tone === t.id ? ' is-active' : ''}`}
                    disabled={sending}
                    title={t.description}
                    onClick={() => void changeTone(t.id)}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="setting-group setting-relationship">
              <label className="setting-label" htmlFor="relationship-select">
                关联她的档案
              </label>
              <select
                id="relationship-select"
                className="select"
                value={relationshipId === null ? '' : String(relationshipId)}
                disabled={sending}
                onChange={(e) => void changeRelationship(e.target.value)}
              >
                <option value="">不关联</option>
                {profile.relationships.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} · {r.stageName}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {currentTone && <p className="tone-description">{currentTone.description}</p>}

          <div className="chat-shell card">
            <div className="chat-scroll" ref={chatScrollRef}>
              {loadingConv ? (
                <div className="chat-loading">
                  <span className="spinner" /> 正在翻开对话…
                </div>
              ) : messages.length === 0 && streaming === null ? (
                <div className="welcome-block">
                  <div className="mentor-avatar mentor-avatar-big">晚</div>
                  <h2>晚上好，我是晚风。</h2>
                  <p className="welcome-lead">
                    把她的原话、之前发生了什么、你们的关系阶段告诉我。也可以把聊天记录直接粘进来，我陪你先把事实和猜测分开，再看怎么回。
                  </p>
                  <div className="welcome-prompts">
                    {QUICK_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        className="welcome-prompt"
                        onClick={() => {
                          setInput(prompt)
                          window.setTimeout(() => textareaRef.current?.focus(), 30)
                        }}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                  <p className="welcome-note">不教套路，只练真诚与分寸。信息越具体，帮助越贴近你的处境。</p>
                </div>
              ) : (
                <div className="message-list">
                  {messages.map((m) => (
                    <div key={m.id} className={`msg-row msg-row-${m.role}`}>
                      {m.role === 'assistant' && <div className="mentor-avatar">晚</div>}
                      <div className="msg-body">
                        <div className={`msg-bubble msg-bubble-${m.role}`}>
                          {m.role === 'assistant' ? <Markdown>{m.content}</Markdown> : <p>{m.content}</p>}
                        </div>
                        {m.role === 'assistant' && (
                          <div className="msg-actions">
                            <button className="msg-action" onClick={() => void copyMessage(m)}>
                              {copiedId === m.id ? <Check size={13} /> : <Copy size={13} />}
                              {copiedId === m.id ? '已复制' : '复制'}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {streaming !== null && (
                    <div className="msg-row msg-row-assistant">
                      <div className="mentor-avatar">晚</div>
                      <div className="msg-body">
                        <div className="msg-bubble msg-bubble-assistant">
                          {streaming ? (
                            <>
                              <Markdown>{streaming}</Markdown>
                              <span className="stream-cursor" aria-hidden="true" />
                            </>
                          ) : (
                            <span className="typing-dots" aria-label="晚风正在想">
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
              )}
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
            {ocrNotice && <div className="ocr-notice">{ocrNotice}</div>}
            {ocrError && (
              <div className="chat-error" role="alert">
                <AlertCircle size={16} />
                <span>{ocrError}</span>
                <button className="icon-btn" onClick={() => setOcrError('')} aria-label="关闭识别错误提示">
                  <X size={14} />
                </button>
              </div>
            )}

            <div className="composer">
              {ocrBusy && (
                <div className="ocr-status">
                  <LoaderCircle size={15} className="spin" /> {ocrStatus || '正在识别截图文字…'}
                  <span className="muted-tiny">· 在本地浏览器完成，不上传图片</span>
                </div>
              )}
              <div className="composer-box">
                <textarea
                  ref={textareaRef}
                  className="composer-input"
                  placeholder="说说她的原话、之前发生了什么…（Ctrl / ⌘ + Enter 发送）"
                  value={input}
                  rows={1}
                  disabled={sending}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={onComposerKeyDown}
                  aria-label="给晚风军师的消息"
                />
                <div className="composer-buttons">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="visually-hidden"
                    onChange={(e) => void handleFileChange(e)}
                  />
                  <button
                    className="icon-btn composer-icon"
                    title="上传聊天截图（本地识别文字）"
                    aria-label="上传聊天截图"
                    disabled={sending || ocrBusy}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <ImagePlus size={20} />
                  </button>
                  <button
                    className="send-btn"
                    disabled={sending || ocrBusy || !input.trim()}
                    onClick={() => void send()}
                    aria-label="发送"
                    title="发送（Ctrl / ⌘ + Enter）"
                  >
                    {sending ? <LoaderCircle size={18} className="spin" /> : <Send size={18} />}
                  </button>
                </div>
              </div>
              <p className="composer-hint">
                她原话 + 之前发生了什么 + 你想要的结果，信息越全越贴近你的处境。聊天截图会在本地识别成文字，不会上传图片。
              </p>
            </div>
          </div>

          <p className="advisor-footnote">
            晚风的回答基于你提供的信息与常见沟通原则，不是读心术，也不替代专业心理咨询。如果关系里出现威胁、暴力或严重伤害，请先保护自己的安全，必要时拨打 110 / 120。
          </p>
        </div>
      </div>
    </div>
  )
}
