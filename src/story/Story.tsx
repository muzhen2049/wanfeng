import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Outlet, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, ChevronRight, Feather, Images, MessagesSquare, Wind } from 'lucide-react'
import { useApp } from '../lib/app-context'
import { api, formatDate } from '../lib/api'
import { endings, type Background, type Branch, type Ending, type Moment, type StorySummary } from '../../server/story/model'
import './story.css'

export const endpoint = '/api/practice/stories'

export function requestId() {
  if (crypto.randomUUID) return crypto.randomUUID()
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join('-')
}

export function StoryLayout() {
  const [still, setStill] = useState(() => {
    try { return localStorage.getItem('wanfeng_story_still') === '1' } catch { return false }
  })
  const motionLabel = still ? '恢复场景动效' : '减少场景动效'
  return (
    <main className="story-world" data-still={still}>
      <Outlet />
      <button className="bookstore-control story-motion" type="button" title={motionLabel} aria-label={motionLabel}
        onClick={() => {
          setStill(!still)
          try { localStorage.setItem('wanfeng_story_still', still ? '0' : '1') } catch { /* 当前页面仍然有效 */ }
        }}><Wind aria-hidden="true"/></button>
    </main>
  )
}

export function Scenery({ moment }: { moment?: Moment }) {
  return (
    <div className="story-scenery" data-place={moment?.place ?? '江边'} data-time={moment?.period} aria-hidden="true">
      <div className="story-landscape" />
      {moment?.rain ? <div className="story-rain" /> : <div className="story-glow" />}
    </div>
  )
}

export function Back({ lobby = false }) {
  return (
    <Link className="story-back" to={lobby ? '/home' : '/practice'}>
      <ArrowLeft size={18} />{lobby ? '返回今晚' : '演练场'}
    </Link>
  )
}

const entries = [
  { label:'开启故事', path:'story/new', Icon:Feather },
  { label:'继续故事', path:'stories', Icon:BookOpen },
  { label:'自由演练', path:'free', Icon:MessagesSquare },
  { label:'成长相册', path:'album', Icon:Images },
]

export function Lobby() {
  return (
    <section className="story-lobby">
      <Scenery />
      <Back lobby />
      <div className="story-invitation">
        <p>晚风 · 七日演练场</p>
        <h1>如果那天</h1>
        <nav aria-label="故事模式">
          {entries.map(({label, path, Icon}) => (
            <Link key={path} to={path}><Icon size={21} />{label}<ChevronRight size={19} /></Link>
          ))}
        </nav>
      </div>
    </section>
  )
}

export function NewStory() {
  const { profile, meta } = useApp()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [id] = useState(requestId)
  const creating = useRef<AbortController>()
  useEffect(() => () => creating.current?.abort(), [])
  const [relationship, setRelationship] = useState('')
  const [info, setInfo] = useState<Background>({
    me: [profile?.myProfile.aboutMe, profile?.myProfile.patterns].filter(Boolean).join('；'),
    name:'', stage:'new', personality:'', past:'', recent:'', goal:profile?.myProfile.goals ?? ''
  })

  function choose(value: string) {
    const record = profile?.relationships.find(r => String(r.id) === value)
    setRelationship(value)
    setInfo({ ...info, name:record?.name ?? '', stage:record?.stage ?? 'new', personality:record?.personality ?? '',
      past:record?.notes ?? '', recent:'' })
  }

  function bind(key: keyof Background, maxLength: number) {
    return { value:info[key], maxLength, onChange:(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setInfo({ ...info, [key]:event.target.value }) }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy || creating.current) return
    const controller = new AbortController()
    creating.current = controller
    setError('')
    setBusy(true)
    try {
      const { branch } = await api<{branch: Branch}>(endpoint, {
        method:'POST', body:{...info, requestId:id}, signal:controller.signal
      })
      if (!controller.signal.aborted) navigate('/practice/story/' + branch.id, { replace:true })
    } catch (err) {
      setError(err instanceof Error ? err.message : '开场失败，请重试。')
    } finally {
      creating.current = undefined
      setBusy(false)
    }
  }

  return (
    <section className="story-scroll">
      <Scenery /><Back />
      <form className="story-paper story-setup" onSubmit={submit}>
        <h1>故事从哪里开始？</h1>
        <fieldset disabled={busy}>
          <label>关系档案
            <select value={relationship} onChange={e => choose(e.target.value)}>
              <option value="">手动填写</option>
              {profile?.relationships.map(r => <option key={r.id} value={r.id}>{r.name} · {r.stageName}</option>)}
            </select>
          </label>
          <label>现在的关系
            <select value={info.stage} onChange={e => setInfo({ ...info, stage:e.target.value })}>
              {meta?.stages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label>怎么称呼她<input required {...bind('name',40)} placeholder="可以用化名" /></label>
          <label>她的性格（选填）<input {...bind('personality',1000)} placeholder="慢热，喜欢摄影" /></label>
          <label className="wide">我平时怎样和人相处<input required {...bind('me',4001)} placeholder="我容易紧张，冷场时总想多说几句" /></label>
          <label className="wide">共同经历和约定（选填）<textarea {...bind('past',3000)} placeholder="我们在读书会认识，约好下周交换书单" /></label>
          <label className="wide">最近发生了什么<textarea required {...bind('recent',1000)} placeholder="她昨天分享了一个摄影展，我还没回消息" /></label>
          <label className="wide">这次想练习什么<input required {...bind('goal',2000)} placeholder="自然地提出邀约，也能接受她的选择" /></label>
        </fieldset>
        <small>{profile?.ai?.enabled ? '以上内容将交给你的模型续写（使用你自己的额度），建议使用化名。' : '当前使用本地演示剧情。到「模型设置」配置自己的 DeepSeek Key 后，可交给 AI 续写。'}模拟故事仅供练习。</small>
        {error && <p role="alert">{error}</p>}
        <button className="story-primary" disabled={busy}>{busy ? '正在写下第一幕…' : error ? '重新开始' : '开始第一天'}<ArrowRight size={18} /></button>
      </form>
    </section>
  )
}

export function Illustration({ ending }: { ending?: Ending }) {
  const index = ending ? endings.indexOf(ending) : 5
  return <div className="story-print" role="img" aria-label={ending ?? '日记本'} style={{backgroundPosition: (index % 3 * 50) + '% ' + (index >= 3 ? 100 : 0) + '%'}} />
}

export function Library({ album = false }: { album?: boolean }) {
  const [items, setItems] = useState<StorySummary[]>()
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    api<{stories: StorySummary[]}>(endpoint, {signal:controller.signal}).then(data => setItems(data.stories))
      .catch(err => { if (!controller.signal.aborted) setError(err.message) })
    return () => controller.abort()
  }, [])
  const list = items?.filter(item => !album || item.ending)
  return (
    <section className="story-scroll">
      <Scenery /><Back />
      <div className="story-paper story-library">
        <h1>{album ? '成长相册' : '继续故事'}</h1>
        {error && <p role="alert">{error}</p>}
        {!items && !error && <p>正在翻开故事…</p>}
        {list?.length === 0 && <p>{album ? '写完七天，这里就会留下一张纪念画。' : '还没有故事，写下你的第一天吧。'}</p>}
        {list?.map(item => (
          <Link className="story-entry" key={item.id} to={'/practice/story/' + item.id} state={{album}}>
            <Illustration ending={item.ending} />
            <div>
              <strong>{item.name} · {item.ending || item.title}</strong>
              <span>{item.label} · 第 {item.day} 天</span>
              <small>{formatDate(item.updated,true)}</small>
            </div>
            <ChevronRight size={18} />
          </Link>
        ))}
        <Link className="story-primary" to={album ? '/practice/stories' : '/practice/story/new'}>{album ? '查看所有故事' : '开启故事'}<ArrowRight size={18} /></Link>
      </div>
    </section>
  )
}
