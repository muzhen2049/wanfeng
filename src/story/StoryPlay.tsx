import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, BookOpen, GitFork, History, MapPin, Send, Smartphone, X } from 'lucide-react'
import { api, ApiError } from '../lib/api'
import { faces, places, skills, type Branch, type Moment, type Place, type StorySummary } from '../../server/story/model'
import { Back, endpoint, requestId, Scenery } from './Story'
import { Postcard } from './Postcard'

type Command = { type:'act'; action:string } | { type:'next'; place?:Place } |
  { type:'rewind' | 'parallel'; index:number; requestId:string }

function Sheet({ title, close, children }: { title:string; close:()=>void; children:ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog className="story-sheet story-paper" ref={ref} aria-label={title} onCancel={close}>
      <header><h2>{title}</h2><button aria-label="关闭" onClick={close}><X size={22}/></button></header>
      {children}
    </dialog>
  )
}

function Phone({ branch }: { branch:Branch }) {
  const messages = branch.moments.filter(m => m.channel === '手机')
  return (
    <div className="story-phone">
      {!messages.length && <p>暂时没有消息。</p>}
      {messages.map((m,i) => (
        <section key={i}>
          <small>第 {m.day} 天 · {m.period} · {branch.background.name}</small>
          <p>{m.line}</p>
          {m.action && <p className="mine">{m.action}</p>}
          {m.result && <p>{m.result.reaction}</p>}
        </section>
      ))}
    </div>
  )
}

function Timeline({ branch, fork }: { branch:Branch; fork?:(command:Command)=>void }) {
  return (
    <div className="story-timeline">
      {branch.moments.map((m,index) => (
        <article key={index}>
          {branch.moments[index-1]?.day !== m.day && (
            <div className="story-day">
              <strong>第 {m.day} 天</strong>
            </div>
          )}
          <small>{m.period} · {m.place} · {m.title}</small>
          <p>{m.narration}</p>
          <p>{m.channel === '独处' ? '自问' : branch.background.name}：{m.line}</p>
          {m.result && <>
            <p className="chosen">我：{m.action}</p>
            <p>{m.result.reaction}</p>
            <small>{m.result.skill} · {m.result.feedback}</small>
          </>}
          {fork && <div className="story-fork">
            {m.result && <button onClick={() => fork({type:'rewind',index,requestId:requestId()})}>回到那一刻</button>}
            <button onClick={() => fork({ type:'parallel', index, requestId:requestId() })}>开启平行世界</button>
          </div>}
        </article>
      ))}
    </div>
  )
}

function Compare({ branch }: { branch:Branch }) {
  const [others, setOthers] = useState<StorySummary[]>()
  const [other, setOther] = useState<Branch>()
  const [id, setId] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    api<{stories:StorySummary[]}>(endpoint, { signal:controller.signal }).then(({stories}) => {
      const siblings = stories.filter(s => s.root === branch.root && s.id !== branch.id)
      setOthers(siblings)
      setId(siblings[0]?.id ?? '')
    }).catch(err => { if (!controller.signal.aborted) setError(err.message) })
    return () => controller.abort()
  }, [branch])
  useEffect(() => {
    if (!id) return
    const controller = new AbortController()
    setOther(undefined)
    setError('')
    api<{branch:Branch}>(endpoint + '/' + id, {signal:controller.signal}).then(data => setOther(data.branch))
      .catch(err => { if (!controller.signal.aborted) setError(err.message) })
    return () => controller.abort()
  }, [id])
  if (others?.length === 0) return <p>在「回溯」里尝试另一种选择，就能把两个故事放在一起看。</p>
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <select aria-label="选择对比分支" value={id} onChange={e => setId(e.target.value)}>
        {others?.map((s,i) => <option value={s.id} key={s.id}>{i+1}. {s.label} · {s.ending ?? s.title}</option>)}
      </select>
      {other && <div className="story-split">
        <div><strong>当前故事</strong><Timeline branch={branch} /></div>
        <div><Link to={'/practice/story/' + other.id}>切换到这个分支 →</Link><Timeline branch={other} /></div>
      </div>}
    </>
  )
}

function Journal({ branch }: { branch:Branch }) {
  const last = branch.moments.at(-1)!
  const end = last.result?.ending
  return (
    <>
      {end && <Postcard branch={branch} ending={end} />}
      <p>{last.result?.review ?? '这次想练习「' + branch.background.goal + '」'}</p>
      {last.result?.agreement && <p>记下的约定 · {last.result.agreement}</p>}
      <h3>练习足迹</h3>
      <div className="story-skills">
        {skills.map(skill => <span key={skill}>{skill} · {branch.moments.filter(m => m.result?.skill === skill).length} 次</span>)}
      </div>
      {branch.moments.filter(m => m.result?.diary).map(m => (
        <article key={m.day}>
          <h3>第 {m.day} 天</h3>
          <p>{m.result?.diary}</p>
          <details><summary>选择与反馈</summary>
            {branch.moments.filter(t => t.day === m.day).map((t,i) => (
              <div key={i}><p>「{t.action}」</p><p>{t.result?.feedback}</p></div>
            ))}
          </details>
        </article>
      ))}
      <small>模拟结果只供练习，现实中的感受需要双方沟通确认。</small>
      {end && <Link className="story-primary" to="/practice/album">成长相册</Link>}
    </>
  )
}

const panels = [
  { name:'手机', Icon:Smartphone }, { name:'日记', Icon:BookOpen }, { name:'回溯', Icon:History }, { name:'对比', Icon:GitFork }
] as const
type Panel = typeof panels[number]['name'] | '地点'

function Portrait({ moment }: { moment:Moment }) {
  const face = moment.result?.face ?? moment.face
  const index = faces.indexOf(face)
  return <div role="img" aria-label={face} className="story-face"
    style={{backgroundPosition:(index%3*50) + '% ' + (index >= 3 ? 100 : 0) + '%'}} />
}

function Game({ id }: { id:string }) {
  const { state } = useLocation()
  const [branch, setBranch] = useState<Branch>()
  const [panel, setPanel] = useState<Panel | undefined>(state?.album ? '日记' : undefined)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState<Command>()
  const [read, setRead] = useState(0)
  const navigate = useNavigate()
  const url = endpoint + '/' + id
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    const controller = new AbortController()
    setError('')
    setRetry(undefined)
    api<{branch:Branch}>(url, {signal:controller.signal}).then(data => setBranch(data.branch))
      .catch(err => { if (!controller.signal.aborted) setError(err.message) })
    return () => {
      mounted.current = false
      controller.abort()
    }
  }, [url,read])

  async function play(command:Command) {
    if (!branch || busy) return
    setBusy(true)
    setError('')
    setPanel(undefined)
    setRetry(undefined)
    try {
      const data = await api<{branch:Branch}>(url, {method:'POST',body:{...command,version:branch.version}})
      if (!mounted.current) return
      if (data.branch.id !== id) {
        navigate('/practice/story/' + data.branch.id)
        return
      }
      setBranch(data.branch)
      setDraft('')
      if (data.branch.moments.at(-1)?.result?.ending) setPanel('日记')
    } catch (err) {
      setError(err instanceof Error ? err.message : '连接中断，请重试。')
      if (!(err instanceof ApiError && err.status === 409)) setRetry(command)
    } finally {
      setBusy(false)
    }
  }

  function submit(event:FormEvent) {
    event.preventDefault()
    if (draft.trim()) void play({type:'act',action:draft.trim()})
  }

  const notice = error && <div role="alert">{error}
    {retry && <button onClick={() => play(retry)}>重试</button>}
    <button onClick={() => setRead(read+1)}>读取最新进度</button>
  </div>
  if (!branch) return <section className="story-scroll"><Scenery/><Back/><div className="story-paper">{notice || '翻开故事…'}</div></section>

  const current = branch.moments.at(-1)!
  const { result, day } = current
  const agreement = result?.agreement ?? branch.moments.at(-2)?.result?.agreement
  const solo = current.channel === '独处'
  return (
    <section className="story-game">
      <Scenery moment={current} />
      <Back />
      <div className="story-clock">
        <strong>第 {day} 天</strong> · {current.period} · {current.place}{current.rain && ' · 雨'}
        {branch.demo && ' · 演示'}
      </div>
      <nav className="story-tools">
        {panels.map(({name,Icon}) => <button key={name} disabled={busy} onClick={() => setPanel(name)}><Icon size={18} />{name}</button>)}
      </nav>
      <div className="story-dialog story-paper" key={branch.version}>
        <div className="story-talk" aria-live="polite">
          {!solo && <Portrait moment={current} />}
          <div>
            <small>{current.title} · {current.channel} · 第 {branch.moments.filter(m => m.day === day).length} 幕</small>
            <p>{result ? '你选择了「' + current.action + '」' : current.narration}</p>
            <h2>{solo ? '此刻的你' : branch.background.name}</h2>
            <p className="story-line">{result?.reaction ?? current.line}</p>
          </div>
        </div>
        {notice}
        {busy ? <p className="story-wait" role="status">晚风正写下这一幕…</p> :
          result ? <>
            {result.diary && <p className="story-diary">今日手记 · {result.diary}</p>}
            <div className="story-next">
              {result.ending ? <button className="story-primary" onClick={() => setPanel('日记')}>查看结局与复盘</button> :
                <>
                  <button onClick={() => setPanel('地点')}><MapPin size={18}/>选择地点</button>
                  <button className="story-primary" onClick={() => play({ type:'next' })}>{result.diary ? '进入第 ' + (day+1) + ' 天' : '下一幕'}<ArrowRight size={18}/></button>
                </>}
            </div>
          </> : <>
            <div className="story-choices">
              {current.choices.map(action => <button key={action} onClick={() => play({type:'act',action})}>{action}</button>)}
            </div>
            <form className="story-compose" onSubmit={submit}>
              <input aria-label="自由输入" placeholder="写下你想说的话，或想做的事…" value={draft} maxLength={500} onChange={e => setDraft(e.target.value)} />
              <button type="submit" disabled={!draft.trim()} aria-label="提交行动"><Send size={18}/></button>
            </form>
          </>}
      </div>
      {panel && <Sheet title={panel === '日记' && result?.ending ? '七日回望' : panel} close={() => setPanel(undefined)}>
        {panel === '手机' && <Phone branch={branch} />}
        {panel === '回溯' && <>
          <p>「回到那一刻」保留原场景，让你换一种表达。「开启平行世界」从选中的这一幕开始，重新抽取当天剩余事件。两种方式都会保留此前经历和原存档。</p>
          <Timeline branch={branch} fork={play} />
        </>}
        {panel === '对比' && <Compare branch={branch} />}
        {panel === '日记' && <Journal branch={branch}/>}
        {panel === '地点' && <div className="story-map">
          <p>{result?.diary ? '明天想去哪里？' : '接下来想去哪里？'}{agreement && ' 已有约定优先 · ' + agreement}</p>
          {places.map(place => <button key={place} onClick={() => play({ type:'next', place })}><MapPin size={16}/>{place}</button>)}
        </div>}
      </Sheet>}
    </section>
  )
}

export default function StoryPlay() {
  const {id} = useParams()
  return <Game key={id} id={id!} />
}
