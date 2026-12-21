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
          {meta?.aiEnabled ? '晚风已接通模型' : '演示模式'}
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
        </details>
      </div>
    </form>
  )
}
