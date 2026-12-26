import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  Clock,
  ExternalLink,
  KeyRound,
  Lock,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { api } from '../lib/api'
import { useApp } from '../lib/app-context'
import type { AiPublicStatus, AiSettingsResponse } from '../lib/types'

function formatWhen(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(d)
}

export default function AiSettingsPage() {
  const { profile, refreshAll } = useApp()
  const [data, setData] = useState<AiSettingsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState('deepseek-flash')
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    document.title = '模型设置 · 晚风'
    return () => {
      document.title = '晚风 · 今晚的风，替你把话说软一点'
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    api<AiSettingsResponse>('/api/ai-settings')
      .then((d) => {
        if (cancelled) return
        setData(d)
        setModel(d.ai.model || d.ai.defaultModel || 'deepseek-flash')
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : '模型设置没有加载出来。')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const status: AiPublicStatus | null = data?.ai ?? null
  const configured = !!status?.configured
  const online = configured
  const canSave = !!status?.encryptionReady && !busy

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setError('')
    setNotice('')
    const trimmed = apiKey.trim()
    if (!trimmed) {
      setError('请先粘贴你的 DeepSeek API Key。')
      return
    }
    setBusy(true)
    try {
      const res = await api<{ ai: AiPublicStatus }>('/api/ai-settings', { method: 'PUT', body: { apiKey: trimmed, model } })
      setData((prev) => ({ ...(prev ?? { ai: res.ai }), ai: res.ai }))
      setApiKey('')
      setNotice('保存并验证成功。现在 AI 功能使用你的 Key 与你的 DeepSeek 额度。')
      await refreshAll().catch(() => {})
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存没有成功，请再试一次。')
    } finally {
      setBusy(false)
    }
  }

  async function onDelete() {
    if (!configured || deleting) return
    if (!window.confirm('删除保存的 DeepSeek API Key 吗？删除后，军师、演练和形象诊断会回到演示模式。')) return
    setError('')
    setNotice('')
    setDeleting(true)
    try {
      const res = await api<{ ai: AiPublicStatus }>('/api/ai-settings', { method: 'DELETE' })
      setData((prev) => ({ ...(prev ?? { ai: res.ai }), ai: res.ai }))
      setApiKey('')
      setNotice('已删除保存的 API Key。以后可以在需要时重新配置。')
      await refreshAll().catch(() => {})
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除没有成功，请稍后再试。')
    } finally {
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div className="ai-settings-page">
        <div className="page-loading">
          <span className="spinner spinner-small" /> 正在读模型设置…
        </div>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="ai-settings-page">
        <Link to="/me" className="ai-back-link">
          <ArrowLeft size={15} /> 回到我的档案
        </Link>
        <div className="style-inline-error" role="alert">
          <TriangleAlert size={16} /> {loadError}
        </div>
      </div>
    )
  }

  return (
    <div className="ai-settings-page">
      <Link to="/me" className="ai-back-link">
        <ArrowLeft size={15} /> 回到我的档案
      </Link>

      <header className="ai-settings-hero card">
        <div className="ai-settings-hero-copy">
          <p className="eyebrow">
            <KeyRound size={14} /> 自带模型 Key · 用自己的额度
          </p>
          <h1 className="page-title ai-settings-title">
            你的 AI，<em>用你的 Key 和额度。</em>
          </h1>
          <p className="page-lead">
            晚风不再使用站长的公共 API Key。填入你自己的 DeepSeek API Key 后，恋爱军师、沉浸式演练、故事续写和照片形象诊断都会使用你的模型额度。
          </p>
          <div className="ai-settings-hero-tags">
            <span>
              <ShieldCheck size={13} /> 加密保存
            </span>
            <span>
              <Lock size={13} /> 不显示完整 Key
            </span>
            <span>
              <Sparkles size={13} /> 随时可删除
            </span>
          </div>
        </div>
        <div className={`ai-status-card ${online ? 'is-online' : 'is-offline'}`}>
          <span className="ai-status-dot" aria-hidden="true" />
          <div>
            <small>当前状态</small>
            <strong>{online ? '你的模型已接通' : '还没有配置模型'}</strong>
            <span>{online ? `正在使用 ${status?.model || profile?.ai?.model || 'deepseek-flash'}` : '当前使用演示模式'}</span>
          </div>
        </div>
      </header>

      <div className="ai-settings-layout">
        <div className="ai-settings-main">
          {(notice || error) && (
            <div className={notice ? 'ai-settings-notice is-ok' : 'style-inline-error'} role={error ? 'alert' : 'status'}>
              {notice ? <Check size={16} /> : <TriangleAlert size={16} />}
              <span>{notice || error}</span>
            </div>
          )}

          {status && !status.encryptionReady && (
            <div className="style-inline-error" role="alert">
              <TriangleAlert size={16} />
              <span>站点还没有配置 WANFENG_BYOK_SECRET 加密主密钥，暂时不能保存个人的 API Key。请联系站点管理员。</span>
            </div>
          )}

          {configured && (
            <section className="ai-saved-card card">
              <div className="ai-saved-mark" aria-hidden="true">
                <Check size={22} />
              </div>
              <div className="ai-saved-copy">
                <p className="eyebrow">已保存的模型</p>
                <h2>{status?.model || 'deepseek-flash'}</h2>
                <p>
                  API Key：<code>{status?.keyHint || '已加密保存'}</code>
                  {status?.updatedAt && (
                    <>
                      {' '}
                      · 更新于 {formatWhen(status.updatedAt)}
                    </>
                  )}
                </p>
                <p className="muted-tiny">只显示掩码；完整 Key 不会回传给浏览器。要更换 Key 或模型，请在下面重新填入。 </p>
              </div>
              <button type="button" className="btn btn-ghost btn-small ai-delete-btn" onClick={() => void onDelete()} disabled={deleting}>
                <Trash2 size={14} /> {deleting ? '正在删除…' : '删除 Key'}
              </button>
            </section>
          )}

          <form className="ai-settings-form card" onSubmit={onSubmit}>
            <div className="ai-settings-block">
              <div className="ai-settings-block-head">
                <span className="style-step-no">01</span>
                <div>
                  <h2>{configured ? '更换你的 DeepSeek API Key' : '填入你的 DeepSeek API Key'}</h2>
                  <p>去 DeepSeek 开放平台 → API keys 创建一个 Key。建议为晚风单独创建一个，随时可以在 DeepSeek 那边撤销。</p>
                </div>
              </div>
              <label className="ai-key-field">
                <span>DeepSeek API Key</span>
                <span className="ai-key-input-wrap">
                  <KeyRound size={17} aria-hidden="true" />
                  <input
                    type="password"
                    name="deepseek-api-key"
                    autoComplete="off"
                    spellCheck={false}
                    autoCapitalize="none"
                    placeholder="粘贴你的 API Key（sk-...）"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    disabled={busy || deleting}
                  />
                </span>
                <small>保存前会先向 DeepSeek 验证这个 Key。验证通过后使用 AES-256-GCM 加密存库，不再出现在页面或日志里。</small>
              </label>
              <p className="ai-key-help">
                还没有 Key？
                <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noreferrer">
                  去 DeepSeek 开放平台创建 <ExternalLink size={12} />
                </a>
                {' '}· 账户余额/额度在你自己的 DeepSeek 控制台查看和充值。
              </p>
            </div>

            <div className="ai-settings-block ai-model-block">
              <div className="ai-settings-block-head">
                <span className="style-step-no">02</span>
                <div>
                  <h2>选择模型</h2>
                  <p>推荐 deepseek-flash：文字和图片理解都支持，照片形象诊断需要它。</p>
                </div>
              </div>
              <div className="ai-model-options" role="radiogroup" aria-label="选择 DeepSeek 模型">
                {(status?.allowedModels || [{ id: 'deepseek-flash', label: 'deepseek-flash', note: '推荐 · 文本 + 图片理解（形象诊断可用）' }]).map((item) => {
                  const checked = model === item.id
                  return (
                    <label key={item.id} className={`ai-model-option ${checked ? 'is-checked' : ''}`}>
                      <input type="radio" name="ai-model" value={item.id} checked={checked} onChange={() => setModel(item.id)} disabled={busy || deleting} />
                      <span className="ai-model-radio" aria-hidden="true">{checked && <Check size={13} />}</span>
                      <span className="ai-model-copy">
                        <strong>{item.label}</strong>
                        <small>{item.note}</small>
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="ai-settings-block ai-usage-note">
              <div>
                <strong>今天在晚风里用了 {profile?.ai?.usedToday ?? 0} 次 AI 互动</strong>
                <p>
                  晚风本地只做防误触计数（当前上限 {profile?.ai?.dailyLimit ?? data?.usage?.dailyLimit ?? 120} 次/天）。它不是你 DeepSeek 账户的额度；
                  你真正的余额、速率限制和每 token 费用都以你的 DeepSeek 账户为准。
                </p>
              </div>
            </div>

            <div className="ai-settings-actions">
              <button type="submit" className="btn btn-primary ai-save-btn" disabled={!canSave}>
                {busy ? (
                  <>
                    <span className="spinner spinner-small" /> 正在验证你的 Key…
                  </>
                ) : (
                  <>
                    <Save size={16} /> {configured ? '保存新的 Key 与模型' : '保存并验证 Key'}
                  </>
                )}
              </button>
              <span className="muted-tiny">保存成功之前不会修改已有配置。</span>
            </div>
          </form>
        </div>

        <aside className="ai-settings-side">
          <section className="ai-guide-card card">
            <p className="eyebrow">
              <Sparkles size={13} /> 3 步就能开始
            </p>
            <h2>怎么拿自己的 Key？</h2>
            <ol>
              <li>
                打开 <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noreferrer">DeepSeek 开放平台 <ExternalLink size={11} /></a>，登录你的账号。
              </li>
              <li>在 API keys 里创建一个 Key（建议命名为“晚风”）；确认账户里已有余额或赠送额度。</li>
              <li>把 Key 粘贴到左侧，选 <code>deepseek-flash</code>，点击「保存并验证」。</li>
            </ol>
            <p className="ai-guide-tip">完成后回到恋爱军师、演练场或形象诊断，页面会自动切换成你的模型在线状态。</p>
          </section>

          <section className="ai-privacy-card card">
            <h2>
              <ShieldCheck size={17} /> 你的 Key 怎么处理？
            </h2>
            <ul>
              <li>只有你的登录会话能让服务器在调用模型时解密使用；接口和页面只返回掩码。</li>
              <li>保存前向 DeepSeek 官方接口验证；之后每次 AI 互动由服务器用你的 Key 发出请求，费用与额度计入你的 DeepSeek 账号。</li>
              <li>站长的 Key 不参与任何用户请求；不配置 Key 时，AI 功能只显示演示提示。</li>
              <li>可在左侧随时删除 Key；删除后 AI 互动会停止，历史记录不会被清空。</li>
              <li>仍然不要把 Key 发给别人或贴到 Issue 里。若怀疑泄露，请立刻去 DeepSeek 控制台撤销。</li>
            </ul>
          </section>

          <section className="ai-quick-links card">
            <p className="eyebrow">配置好后</p>
            <Link to="/advisor"><span>去恋爱军师试试</span><span aria-hidden="true">→</span></Link>
            <Link to="/style"><span>做一次照片形象诊断</span><span aria-hidden="true">→</span></Link>
            <Link to="/home"><span>回到今晚</span><span aria-hidden="true">→</span></Link>
          </section>
        </aside>
      </div>
    </div>
  )
}
