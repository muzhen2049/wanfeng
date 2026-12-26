import { useEffect, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, ChevronDown, KeyRound, ShieldCheck, UserRound } from 'lucide-react'
import { useApp } from '../lib/app-context'
import { ApiError, api } from '../lib/api'

export default function LoginPage() {
  const { meta, refreshAll } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const [inviteCode, setInviteCode] = useState('')
  const [nickname, setNickname] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    try {
      setNickname(localStorage.getItem('wanfeng_last_nickname') ?? '')
    } catch {
      // 禁用本地存储时，仍可手动填写昵称。
    }
  }, [])

  useEffect(() => {
    // 公开体验码由站点的 WANFENG_PUBLIC_INVITE_CODE 提供，打开登录页就预填；私人码仍可手动覆盖。
    if (meta?.inviteHint) setInviteCode((prev) => prev || meta.inviteHint || '')
  }, [meta?.inviteHint])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setError('')
    if (!inviteCode.trim()) {
      setError('还差一个邀请码。')
      return
    }
    if (nickname.trim().length < 2) {
      setError('昵称至少要有 2 个字。')
      return
    }
    setBusy(true)
    try {
      await api('/api/auth/login', { method: 'POST', body: { inviteCode: inviteCode.trim(), nickname: nickname.trim() } })
      try {
        localStorage.setItem('wanfeng_last_nickname', nickname.trim())
      } catch {
        // 存储不可用时仅跳过昵称记忆。
      }
      await refreshAll()
      const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from
      navigate(`${from?.pathname ?? '/home'}${from?.search ?? ''}`, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '进入失败，请稍后再试。')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="bookstore-login" onSubmit={onSubmit} aria-label="登录晚风">
      <p>首次登录将自动为你创建档案</p>
      <label>
        邀请码
        <span>
          <KeyRound size={18} aria-hidden="true" />
          <input
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            placeholder="例如 WF-XXXX-XXXX"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={80}
          />
        </span>
      </label>
      <label>
        怎么称呼你
        <span>
          <UserRound size={18} aria-hidden="true" />
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="2–20 个字，可以只是一个昵称"
            autoComplete="off"
            maxLength={20}
          />
        </span>
      </label>
      {error && <div role="alert">{error}</div>}
      <button type="submit" disabled={busy}>
        {busy ? '正在登录…' : '进入晚风'}
        {!busy && <ArrowRight size={18} aria-hidden="true" />}
      </button>
      <div className="bookstore-login-info">
        <span className="login-status">
          {meta?.byokRequired ? '自带模型 Key · 登录后配置' : meta?.aiEnabled ? '晚风已接通模型' : '演示模式'}
        </span>
        <details>
          <summary>
            <ShieldCheck size={15} aria-hidden="true" />
            隐私说明
            <ChevronDown size={14} aria-hidden="true" />
          </summary>
          <p>
            聊天内容会发送给所配置的模型服务来生成回复，并保存在你部署的服务器上。请勿填写真实全名、电话、住址等敏感信息。截图识别在你的浏览器本地完成，不会上传图片。
          </p>
          <p>AI 功能需要登录后在「模型设置」里填写你自己的 DeepSeek API Key，费用与额度走你自己的 DeepSeek 账号，不使用站长的公共 Key。</p>
        </details>
      </div>
    </form>
  )
}
