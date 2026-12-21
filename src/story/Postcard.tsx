import { useEffect, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { endings, type Branch, type Ending, type Moment } from '../../server/story/model'
import prints from './endings.png'
import landscapes from './places.png'
import bookstore from '../skins/bookstore/glance.png'

const photos = { 校园:0, 咖啡厅:1, 江边:2, 夜晚房间:3 }
const ink = '#4d301f'
const serif = 'KaiTi, STKaiti, "Songti SC", serif'

async function loadPhoto(url: string) {
  const img = new Image()
  img.src = url
  await img.decode()
  return img
}

function excerpt(value: string, length: number) {
  const chars = Array.from(value)
  return chars.length <= length ? value : chars.slice(0, length-1).join('') + '…'
}

function drawCard(canvas: HTMLCanvasElement, images: HTMLImageElement[], branch: Branch,
  ending: Ending, moment: Moment, includeQuote: boolean) {
  const [art, photo] = images
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error()
  const position = endings.indexOf(ending)
  const accent = ['#b04a43','#a76b30','#486b65','#766491','#45738c'][position]
  const width = art.width / 3, height = art.height / 2
  ctx.fillStyle = '#fffcf2'
  ctx.fillRect(0,0,1200,800)
  ctx.drawImage(art, width*(position%3)+3, height*Math.floor(position/3)+3, width-6, height-6, 30,30,740,740)
  ctx.save()
  ctx.translate(953,218)
  ctx.rotate(.045)
  ctx.shadowColor = '#57381554'
  ctx.shadowBlur = 18
  ctx.shadowOffsetY = 6
  ctx.fillStyle = '#fff'
  ctx.fillRect(-221,-139,442,300)
  ctx.shadowColor = 'transparent'
  const index = moment.place === '书店' ? 0 : photos[moment.place]
  const isShop = moment.place === '书店'
  const w = photo.width / (isShop ? 1 : 2), h = photo.height / (isShop ? 1 : 2)
  ctx.drawImage(photo, w*(index%2)+5, h*Math.floor(index/2)+5, w-10,h-10, -210,-128,420,236)
  ctx.fillStyle = moment.rain ? '#34597855' : moment.period === '黄昏' ? '#e3804538' :
    moment.period === '夜晚' && moment.place !== '夜晚房间' ? '#12254b77' : 'transparent'
  ctx.fillRect(-210,-128,420,236)
  ctx.fillStyle = '#dfbc79ac'
  ctx.fillRect(-76,-160,152,40)
  ctx.fillStyle = ink
  ctx.font = '26px ' + serif
  ctx.textAlign = 'center'
  ctx.fillText('第 ' + moment.day + ' 天 · ' + moment.place + ' · ' + moment.period + (moment.rain ? '小雨' : ''),0,144,406)
  ctx.restore()
  ctx.textAlign = 'center'
  ctx.fillStyle = accent
  ctx.font = 'bold 62px ' + serif
  ctx.fillText(ending,975,473)
  ctx.font = '32px ' + serif
  ctx.fillStyle = ink
  const words = includeQuote ? '「' + excerpt(moment.action!, 25) + '」' : moment.title
  const lines = Array.from(words)
  const span = Math.ceil(lines.length / Math.ceil(lines.length / 10))
  for (let i=0; i<lines.length; i+=span) {
    ctx.fillText(lines.slice(i,i+span).join(''),975,542 + i/span*42,360)
  }
  // 七枚小圆点标记七天，雨天留空，选中的一天加圈。
  for (let i=1; i<=7; i++) {
    const x = 975 + (i-4)*42
    ctx.strokeStyle = ctx.fillStyle = accent
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(x,680,6,0,Math.PI*2)
    if (branch.moments.some(m => m.day === i && m.rain)) ctx.stroke()
    else ctx.fill()
    if (moment.day === i) {
      ctx.beginPath()
      ctx.arc(x,680,14,0,Math.PI*2)
      ctx.stroke()
    }
  }
  ctx.font = '25px ' + serif
  ctx.fillText('晚风 · 如果那天   № ' + branch.id.slice(0,6).toUpperCase(),975,745)
}

export function Postcard({ branch, ending }: { branch:Branch; ending:Ending }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const key = 'wanfeng_postcard_' + branch.id
  const [selected, setSelected] = useState(() => {
    try {
      const index = Number(localStorage.getItem(key) ?? -1)
      if (branch.moments[index]?.action) return index
    } catch { /* 不支持本地偏好时仍可保存图片 */ }
    return branch.moments.length - 1
  })
  const [quote, setQuote] = useState(() => {
    try { return localStorage.getItem(key + '_quote') !== 'off' } catch { return true }
  })
  const [state, setState] = useState<'drawing' | 'done' | 'error'>('drawing')
  const [attempt,setAttempt] = useState(0)
  const moment = branch.moments[selected]
  useEffect(() => {
    let active = true
    setState('drawing')
    Promise.all([loadPhoto(prints),loadPhoto(moment.place === '书店' ? bookstore : landscapes)])
      .then(images => {
        if (!active) return
        drawCard(canvas.current!, images, branch, ending, moment, quote)
        setState('done')
      }).catch(() => { if (active) setState('error') })
    return () => { active = false }
  }, [branch, ending, moment, quote, attempt])

  function save() {
    canvas.current?.toBlob(blob => {
      if (!blob) return setState('error')
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = '晚风-' + ending + '-第' + moment.day + '天-' + branch.id.slice(0,6) + '.png'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    })
  }

  return <section className="story-postcard">
    <canvas ref={canvas} width={1200} height={800} role="img" aria-label={ending + ' · ' + moment.place + '纪念画'}
      style={{ visibility:state === 'done' ? 'visible' : 'hidden' }} />
    {state === 'error' && <button onClick={() => setAttempt(attempt+1)}>纪念画加载失败，重新生成</button>}
    <h2>{ending}</h2>
    <small>与{branch.background.name}的七天 · {branch.label}</small>
    <label>想留住哪一刻？
      <select value={selected} onChange={e => {
        setSelected(Number(e.target.value))
        try { localStorage.setItem(key,e.target.value) } catch { /* 仅当前页面生效 */ }
      }}>
        {branch.moments.map((m,i) => <option key={i} value={i}>第{m.day}天 · {m.place} · {excerpt(m.action!,18)}</option>)}
      </select>
    </label>
    <div>
      <label><input type="checkbox" checked={quote} onChange={e => {
        setQuote(e.target.checked)
        try { localStorage.setItem(key + '_quote',e.target.checked ? 'on' : 'off') } catch { /* 仅当前页面生效 */ }
      }}/>附上原话</label>
      <button disabled={state !== 'done'} onClick={save}><Download size={17}/>保存纪念画</button>
    </div>
  </section>
}
