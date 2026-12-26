import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  Camera,
  Check,
  History,
  Info,
  Lock,
  Ruler,
  ScanFace,
  Shirt,
  Sparkles,
  Trash2,
  TriangleAlert,
  Upload,
  X,
} from 'lucide-react'
import { api } from '../lib/api'
import { useApp } from '../lib/app-context'
import type { StyleAnalysisRecord } from '../lib/types'

const STYLE_GOALS = ['干净清爽', '温和斯文', '文艺感', '通勤可靠', '运动活力', '潮流街头', '约会用心', '正式场合'] as const
const FACE_SHAPES = ['不确定', '鹅蛋脸', '圆脸', '方脸', '长脸', '心形脸', '菱形脸'] as const

type PhotoKind = 'face' | 'body'
interface PhotoState {
  dataUrl: string
  width: number
  height: number
  kb: number
}
type NumberKey = 'heightCm' | 'weightKg' | 'shoulderWidthCm' | 'chestCm' | 'waistCm' | 'hipCm'
const NUMBER_FIELDS: Array<{ key: NumberKey; label: string; unit: string; placeholder: string; min: number; max: number }> = [
  { key: 'heightCm', label: '身高', unit: 'cm', placeholder: '例如 175', min: 120, max: 230 },
  { key: 'weightKg', label: '体重', unit: 'kg', placeholder: '例如 68', min: 30, max: 250 },
  { key: 'shoulderWidthCm', label: '肩宽', unit: 'cm', placeholder: '两侧肩峰距离', min: 25, max: 75 },
  { key: 'chestCm', label: '胸围', unit: 'cm', placeholder: '水平一圈', min: 50, max: 180 },
  { key: 'waistCm', label: '腰围', unit: 'cm', placeholder: '肚脐上方一圈', min: 45, max: 180 },
  { key: 'hipCm', label: '臀围', unit: 'cm', placeholder: '臀部最宽一圈', min: 50, max: 180 },
]
const EMPTY_NUMBERS: Record<NumberKey, string> = {
  heightCm: '',
  weightKg: '',
  shoulderWidthCm: '',
  chestCm: '',
  waistCm: '',
  hipCm: '',
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('图片读取失败，请重新选择。'))
    reader.readAsDataURL(file)
  })
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('这张图片无法解码，请换成 JPG、PNG 或 WebP 原图再试。'))
    image.src = src
  })
}

/** 浏览器端把照片缩小并转成 JPEG，避免原图过大；原图不会直接上传，也不会被保存。 */
async function compressPhoto(file: File, maxSide: number): Promise<PhotoState> {
  if (file.size > 30 * 1024 * 1024) throw new Error('原图超过 30MB 了，请先压缩或截图后再上传。')
  const accepted =
    ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name)
  if (!accepted) throw new Error('目前只支持 JPG、PNG、WebP 图片；iPhone 的 HEIC 可以先截图再上传。')
  const dataUrl = await readAsDataUrl(file)
  const image = await loadImage(dataUrl)
  const width = image.naturalWidth || image.width
  const height = image.naturalHeight || image.height
  if (width < 220 || height < 220) throw new Error('图片分辨率有点低，请换一张更清晰的照片。')
  const scale = Math.min(1, maxSide / Math.max(width, height))
  const outWidth = Math.max(1, Math.round(width * scale))
  const outHeight = Math.max(1, Math.round(height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = outWidth
  canvas.height = outHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('浏览器不支持图片压缩，请换个浏览器再试。')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, outWidth, outHeight)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, 0, 0, outWidth, outHeight)
  const compressed = canvas.toDataURL('image/jpeg', maxSide <= 1100 ? 0.86 : 0.84)
  return { dataUrl: compressed, width: outWidth, height: outHeight, kb: Math.max(1, Math.round((compressed.length * 3) / 4 / 1024)) }
}

function formatWhen(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(d)
}

function TextList({ items }: { items: string[] }) {
  if (!items.length) return null
  return (
    <ul className="style-text-list">
      {items.map((item, index) => (
        <li key={`${index}-${item.slice(0, 12)}`}>{item}</li>
      ))}
    </ul>
  )
}

function MiniBlock({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null
  return (
    <div className="style-mini-block">
      <h4>{title}</h4>
      <TextList items={items} />
    </div>
  )
}

function ResultView({ analysis }: { analysis: StyleAnalysisRecord }) {
  const { report, input } = analysis
  const face = report.face
  const body = report.body
  return (
    <section className="style-result" aria-label="形象诊断报告">
      <div className="style-result-heading">
        <p className="eyebrow">
          <Sparkles size={14} /> 你的形象诊断
        </p>
        <h2 className="style-result-title">把建议变成下一步</h2>
        <p className="muted-tiny">
          {formatWhen(analysis.createdAt)} · 基于你本次提供的照片和资料生成
        </p>
      </div>

      <div className="style-result-summary card">
        <p className="style-summary-label">总体方向</p>
        <p className="style-summary-text">{report.summary}</p>
        <div className="style-input-pills" aria-label="本次参考的资料">
          {input.facePhoto && (
            <span>
              <ScanFace size={12} /> 面部照
            </span>
          )}
          {input.bodyPhoto && (
            <span>
              <Shirt size={12} /> 全身照
            </span>
          )}
          {input.heightCm !== null && <span>身高 {input.heightCm} cm</span>}
          {input.weightKg !== null && <span>体重 {input.weightKg} kg</span>}
          {input.shoulderWidthCm !== null && <span>肩宽 {input.shoulderWidthCm} cm</span>}
          {input.chestCm !== null && <span>胸围 {input.chestCm} cm</span>}
          {input.waistCm !== null && <span>腰围 {input.waistCm} cm</span>}
          {input.hipCm !== null && <span>臀围 {input.hipCm} cm</span>}
          {input.faceShape && input.faceShape !== '不确定' && <span>{input.faceShape}</span>}
          {input.styleGoals.map((goal) => (
            <span key={goal}>{goal}</span>
          ))}
        </div>
      </div>

      {report.photoAssessment && (
        <div className="style-note-card">
          <Info size={18} aria-hidden="true" />
          <div>
            <strong>照片质量说明</strong>
            <p>{report.photoAssessment}</p>
          </div>
        </div>
      )}

      {report.caveats.length > 0 && (
        <div className="style-warning-card">
          <TriangleAlert size={18} aria-hidden="true" />
          <div>
            <strong>看报告前请知道</strong>
            <TextList items={report.caveats} />
          </div>
        </div>
      )}

      {face && (
        <section className="style-result-section card">
          <div className="style-result-section-head">
            <div className="style-result-icon" aria-hidden="true">
              <ScanFace size={24} />
            </div>
            <div>
              <p className="eyebrow">面部 · 发型 · 眉形 · 可选淡妆</p>
              <h3>把眉眼和发型理清楚</h3>
            </div>
          </div>

          {face.observed.length > 0 && (
            <div className="style-observed">
              <h4>照片里看到的</h4>
              <div className="style-observed-tags">
                {face.observed.map((item, index) => (
                  <span key={index}>{item}</span>
                ))}
              </div>
            </div>
          )}

          {face.hair.length > 0 && (
            <div className="style-subsection">
              <h4>适合你的发型方向</h4>
              <div className="style-hair-grid">
                {face.hair.map((hair, index) => (
                  <article className="style-hair-card" key={`${index}-${hair.style}`}>
                    <div className="style-hair-index">0{index + 1}</div>
                    <h5>{hair.style}</h5>
                    {hair.why && <p>{hair.why}</p>}
                    {hair.barberNote && (
                      <div className="style-barber-note">
                        <span>跟理发师说</span>
                        <p>{hair.barberNote}</p>
                      </div>
                    )}
                    {hair.maintenance && <p className="style-maintenance">日常打理：{hair.maintenance}</p>}
                  </article>
                ))}
              </div>
            </div>
          )}

          {(face.brows.advice || face.makeup.steps.length > 0 || face.makeup.level) && (
            <div className="style-two-col">
              <article className="style-mini-card">
                <h4>眉毛</h4>
                {face.brows.advice && <p>{face.brows.advice}</p>}
                {face.brows.steps.length > 0 && (
                  <ol className="style-step-list">
                    {face.brows.steps.map((step, index) => (
                      <li key={index}>{step}</li>
                    ))}
                  </ol>
                )}
                {face.brows.caution && <p className="style-caution">{face.brows.caution}</p>}
              </article>

              <article className="style-mini-card">
                <h4>
                  淡妆 <span className="style-soft-tag">{face.makeup.level || '可选'}</span>
                </h4>
                {face.makeup.steps.length > 0 && (
                  <ol className="style-step-list">
                    {face.makeup.steps.map((step, index) => (
                      <li key={index}>
                        <strong>{step.step}</strong>
                        {step.why && <span>{step.why}</span>}
                      </li>
                    ))}
                  </ol>
                )}
                {face.makeup.caution && <p className="style-caution">{face.makeup.caution}</p>}
              </article>
            </div>
          )}

          {(face.palette.length > 0 || face.avoid.length > 0) && (
            <div className="style-two-col style-two-col-last">
              {face.palette.length > 0 && (
                <div className="style-mini-block">
                  <h4>靠近脸的颜色</h4>
                  <div className="style-palette">
                    {face.palette.map((color, index) => (
                      <span key={`${index}-${color}`}>{color}</span>
                    ))}
                  </div>
                </div>
              )}
              {face.avoid.length > 0 && <MiniBlock title="尽量避开" items={face.avoid} />}
            </div>
          )}
        </section>
      )}

      {body && (
        <section className="style-result-section card">
          <div className="style-result-section-head">
            <div className="style-result-icon style-result-icon-shirt" aria-hidden="true">
              <Shirt size={24} />
            </div>
            <div>
              <p className="eyebrow">身材 · 比例 · 配色 · 穿搭公式</p>
              <h3>把比例和衣服连起来</h3>
            </div>
          </div>

          {body.proportion && <p className="style-body-proportion">{body.proportion}</p>}

          <div className="style-advice-grid">
            <MiniBlock title="适合的廓形" items={body.silhouettes} />
            <MiniBlock title="上衣" items={body.tops} />
            <MiniBlock title="裤装" items={body.bottoms} />
            <MiniBlock title="外套" items={body.outerwear} />
            <MiniBlock title="鞋" items={body.shoes} />
            <MiniBlock title="配色" items={body.colors} />
            <MiniBlock title="面料" items={body.fabrics} />
            <MiniBlock title="容易踩的坑" items={body.avoid} />
          </div>

          {body.outfits.length > 0 && (
            <div className="style-subsection style-outfit-section">
              <h4>可以直接照着穿的搭配</h4>
              <div className="style-outfit-grid">
                {body.outfits.map((outfit, index) => (
                  <article className="style-outfit-card" key={`${index}-${outfit.name}`}>
                    <div className="style-outfit-top">
                      <span>方案 0{index + 1}</span>
                      {outfit.occasion && <em>{outfit.occasion}</em>}
                    </div>
                    <h5>{outfit.name}</h5>
                    {outfit.items.length > 0 && (
                      <div className="style-outfit-items">
                        {outfit.items.map((item, i) => (
                          <span key={i}>{item}</span>
                        ))}
                      </div>
                    )}
                    {outfit.why && <p>{outfit.why}</p>}
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {report.nextSteps.length > 0 && (
        <section className="style-result-section style-next-steps card">
          <p className="eyebrow">按这个顺序做</p>
          <h3>接下来最值得做的几件事</h3>
          <ol className="style-next-list">
            {report.nextSteps.map((step, index) => (
              <li key={index}>
                <span>{index + 1}</span>
                <p>{step}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <p className="style-disclaimer">
        这只是造型参考，不是医学诊断，也不评价你的颜值。照片的光线、角度和滤镜都会影响判断，最终以你照镜子、试穿后的感受为准。
      </p>
    </section>
  )
}

export default function StylePage() {
  const { profile } = useApp()
  const aiConfigured = !!profile?.ai?.enabled
  const online = aiConfigured && profile?.ai?.model === 'deepseek-flash'
  const dailyLimit = profile?.ai?.dailyLimit
  const [analyses, setAnalyses] = useState<StyleAnalysisRecord[]>([])
  const [current, setCurrent] = useState<StyleAnalysisRecord | null>(null)
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyError, setHistoryError] = useState('')

  const [facePhoto, setFacePhoto] = useState<PhotoState | null>(null)
  const [bodyPhoto, setBodyPhoto] = useState<PhotoState | null>(null)
  const [photoBusy, setPhotoBusy] = useState<PhotoKind | ''>('')
  const [photoError, setPhotoError] = useState('')
  const [numbers, setNumbers] = useState<Record<NumberKey, string>>(EMPTY_NUMBERS)
  const [faceShape, setFaceShape] = useState('不确定')
  const [styleGoals, setStyleGoals] = useState<string[]>([])
  const [notes, setNotes] = useState('')
  const [consent, setConsent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const resultRef = useRef<HTMLDivElement | null>(null)
  const formRef = useRef<HTMLFormElement | null>(null)

  useEffect(() => {
    document.title = '形象诊断 · 晚风'
    return () => {
      document.title = '晚风 · 今晚的风，替你把话说软一点'
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    api<{ analyses: StyleAnalysisRecord[] }>('/api/style')
      .then((data) => {
        if (!cancelled) setAnalyses(data.analyses || [])
      })
      .catch((err) => {
        if (!cancelled) setHistoryError(err instanceof Error ? err.message : '历史诊断没有加载出来。')
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!current) return
    const timer = window.setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80)
    return () => window.clearTimeout(timer)
  }, [current?.id])

  async function handlePhoto(kind: PhotoKind, file: File) {
    setPhotoError('')
    setPhotoBusy(kind)
    try {
      const photo = await compressPhoto(file, kind === 'face' ? 1100 : 1400)
      if (kind === 'face') setFacePhoto(photo)
      else setBodyPhoto(photo)
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : '图片处理失败，换一张再试。')
    } finally {
      setPhotoBusy('')
    }
  }

  function onPhotoChange(kind: PhotoKind, event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (file) void handlePhoto(kind, file)
  }

  function toggleGoal(goal: string) {
    setStyleGoals((prev) => {
      if (prev.includes(goal)) return prev.filter((g) => g !== goal)
      if (prev.length >= 4) return prev
      return [...prev, goal]
    })
  }

  const hasInput = !!facePhoto || !!bodyPhoto || Object.values(numbers).some((v) => v.trim() !== '') ||
    faceShape !== '不确定' || styleGoals.length > 0 || notes.trim() !== ''

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    setError('')
    if (!online) {
      setError(aiConfigured ? '照片诊断需要支持图片理解的 deepseek-flash，请到「模型设置」切换模型后再试。' : '照片诊断需要你自己的 DeepSeek Key，请先到「模型设置」配置。')
      return
    }
    if (!consent) {
      setError('请先勾选同意，确认你已满 18 岁并同意把照片发送给模型处理。')
      return
    }
    if (!hasInput) {
      setError('至少上传一张照片；也可以填写脸型、身材数据或风格目标，再用文字生成建议。')
      return
    }
    const numeric: Partial<Record<NumberKey, number>> = {}
    for (const field of NUMBER_FIELDS) {
      const raw = numbers[field.key].trim()
      if (!raw) continue
      const value = Number(raw)
      if (!Number.isFinite(value) || value < field.min || value > field.max) {
        setError(`${field.label}请填写 ${field.min}–${field.max} 之间的数字，或留空。`)
        return
      }
      numeric[field.key] = value
    }
    setSubmitting(true)
    try {
      const result = await api<{ analysis: StyleAnalysisRecord }>('/api/style/analyze', {
        method: 'POST',
        body: {
          faceImage: facePhoto?.dataUrl,
          bodyImage: bodyPhoto?.dataUrl,
          ...numeric,
          faceShape,
          styleGoals,
          notes: notes.trim(),
        },
      })
      setAnalyses((prev) => [result.analysis, ...prev.filter((x) => x.id !== result.analysis.id)].slice(0, 10))
      setCurrent(result.analysis)
    } catch (err) {
      setError(err instanceof Error ? err.message : '这次诊断没有完成，请稍后再试。')
    } finally {
      setSubmitting(false)
    }
  }

  async function onDelete(id: string) {
    if (!window.confirm('删除这条形象诊断记录吗？删除后无法恢复。')) return
    try {
      await api(`/api/style/${id}`, { method: 'DELETE' })
      setAnalyses((prev) => prev.filter((x) => x.id !== id))
      setCurrent((prev) => (prev?.id === id ? null : prev))
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除没有成功，请稍后再试。')
    }
  }

  function loadHistoryRecord(record: StyleAnalysisRecord) {
    setCurrent(record)
  }

  function scrollToForm() {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="style-page">
      <header className="style-hero card">
        <div className="style-hero-copy">
          <p className="eyebrow">
            <ScanFace size={14} /> 晚风 · 形象诊断
            <span className="style-live-badge">
              <Sparkles size={11} /> 视觉模型
            </span>
          </p>
          <h1 className="page-title style-title">
            先看清自己，
            <br />
            <em>再穿得更像自己。</em>
          </h1>
          <p className="page-lead">
            上传正面面部照和全身照，再补充一点身材数据。晚风会结合照片与数据，给你适合的发型、眉形、可选淡妆，以及能直接照着穿的搭配方案。
          </p>
          <div className="style-hero-pills">
            <span>
              <Lock size={13} /> 照片不保存
            </span>
            <span>
              <Shirt size={13} /> 不做颜值打分
            </span>
            <span>
              <Ruler size={13} /> 建议可执行
            </span>
          </div>
        </div>
        <div className="style-hero-side" aria-hidden="true">
          <div className="style-hero-orbit style-hero-orbit-face">
            <ScanFace size={26} />
          </div>
          <div className="style-hero-orbit style-hero-orbit-shirt">
            <Shirt size={26} />
          </div>
          <div className="style-hero-line">
            <span>FACE</span>
            <em>发型 · 眉眼 · 淡妆</em>
          </div>
          <div className="style-hero-line">
            <span>BODY</span>
            <em>比例 · 版型 · 配色</em>
          </div>
        </div>
      </header>

      <div className="style-layout">
        <div className="style-main">
          <form className="style-form card" ref={formRef} onSubmit={onSubmit} noValidate>
            <section className="style-form-block">
              <div className="style-block-heading">
                <span className="style-step-no">01</span>
                <div>
                  <h2>上传照片</h2>
                  <p>至少一张即可开始；两张都有，建议会更完整。所有照片只在你点击“开始诊断”后才会发送。</p>
                </div>
              </div>
              {photoError && (
                <p className="style-inline-error" role="alert">
                  <TriangleAlert size={15} /> {photoError}
                </p>
              )}
              <div className="style-upload-grid">
                <div className="style-upload-wrap">
                  <label htmlFor="style-face-input" className={`style-upload ${facePhoto ? 'has-photo' : ''}`}>
                    {facePhoto ? (
                      <>
                        <img src={facePhoto.dataUrl} alt="面部照预览" />
                        <span className="style-upload-change">
                          <Camera size={14} /> 更换面部照
                        </span>
                      </>
                    ) : (
                      <span className="style-upload-empty">
                        <span className="style-upload-icon">
                          {photoBusy === 'face' ? <span className="spinner" /> : <ScanFace size={27} />}
                        </span>
                        <strong>面部照</strong>
                        <small>{photoBusy === 'face' ? '正在处理图片…' : '正脸、自然光、不遮眉眼'}</small>
                        <span className="style-upload-btn">
                          <Upload size={13} /> 选择照片
                        </span>
                      </span>
                    )}
                  </label>
                  <input
                    id="style-face-input"
                    className="visually-hidden"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => onPhotoChange('face', e)}
                    disabled={submitting || !!photoBusy}
                  />
                  {facePhoto && (
                    <div className="style-photo-meta">
                      <span>
                        已压缩 · {facePhoto.kb} KB · {facePhoto.width}×{facePhoto.height}
                      </span>
                      <button type="button" className="style-remove" onClick={() => setFacePhoto(null)} disabled={submitting}>
                        <X size={13} /> 移除
                      </button>
                    </div>
                  )}
                </div>

                <div className="style-upload-wrap">
                  <label htmlFor="style-body-input" className={`style-upload ${bodyPhoto ? 'has-photo' : ''}`}>
                    {bodyPhoto ? (
                      <>
                        <img src={bodyPhoto.dataUrl} alt="全身照预览" />
                        <span className="style-upload-change">
                          <Camera size={14} /> 更换全身照
                        </span>
                      </>
                    ) : (
                      <span className="style-upload-empty">
                        <span className="style-upload-icon">
                          {photoBusy === 'body' ? <span className="spinner" /> : <Shirt size={27} />}
                        </span>
                        <strong>全身照</strong>
                        <small>{photoBusy === 'body' ? '正在处理图片…' : '从头到鞋入镜、正面站立'}</small>
                        <span className="style-upload-btn">
                          <Upload size={13} /> 选择照片
                        </span>
                      </span>
                    )}
                  </label>
                  <input
                    id="style-body-input"
                    className="visually-hidden"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => onPhotoChange('body', e)}
                    disabled={submitting || !!photoBusy}
                  />
                  {bodyPhoto && (
                    <div className="style-photo-meta">
                      <span>
                        已压缩 · {bodyPhoto.kb} KB · {bodyPhoto.width}×{bodyPhoto.height}
                      </span>
                      <button type="button" className="style-remove" onClick={() => setBodyPhoto(null)} disabled={submitting}>
                        <X size={13} /> 移除
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <details className="style-photo-tips">
                <summary>怎么拍，建议会更靠谱？</summary>
                <ul>
                  <li>面部照：自然光下正对镜头，头发别遮住眉毛和耳朵轮廓，不用重度美颜滤镜；手机离脸一臂左右。</li>
                  <li>全身照：头顶到鞋底都入镜，正面自然站立，穿平时常穿或想改善的衣服，手机放在腰部高度。</li>
                  <li>只提供一张也能用：有面部照就先看发型眉眼；有全身照和身材数据就先看比例穿搭。</li>
                </ul>
              </details>
            </section>

            <section className="style-form-block">
              <div className="style-block-heading">
                <span className="style-step-no">02</span>
                <div>
                  <h2>
                    身材数据 <span className="style-optional">选填</span>
                  </h2>
                  <p>只填你知道的，或者只想按照片看也可以。体重仅用于判断衣服版型，不评价健康或身材好坏。</p>
                </div>
              </div>
              <div className="style-number-grid">
                {NUMBER_FIELDS.map((field) => (
                  <label className="style-number-field" key={field.key}>
                    <span>{field.label}</span>
                    <span className="style-input-unit">
                      <input
                        className="input"
                        type="number"
                        inputMode="decimal"
                        min={field.min}
                        max={field.max}
                        step="0.5"
                        placeholder={field.placeholder}
                        value={numbers[field.key]}
                        onChange={(e) => setNumbers((prev) => ({ ...prev, [field.key]: e.target.value }))}
                        disabled={submitting}
                      />
                      <em>{field.unit}</em>
                    </span>
                  </label>
                ))}
                <label className="style-number-field">
                  <span>你的脸型（不一定准）</span>
                  <select className="select" value={faceShape} onChange={(e) => setFaceShape(e.target.value)} disabled={submitting}>
                    {FACE_SHAPES.map((shape) => (
                      <option key={shape} value={shape}>
                        {shape}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </section>

            <section className="style-form-block">
              <div className="style-block-heading">
                <span className="style-step-no">03</span>
                <div>
                  <h2>
                    风格目标 <span className="style-optional">选填 · 最多 4 个</span>
                  </h2>
                  <p>不选的话，我会优先给干净、日常、低门槛的方向。</p>
                </div>
              </div>
              <div className="style-goal-chips" role="group" aria-label="风格目标">
                {STYLE_GOALS.map((goal) => {
                  const active = styleGoals.includes(goal)
                  const atLimit = styleGoals.length >= 4 && !active
                  return (
                    <button
                      key={goal}
                      type="button"
                      className={`style-goal-chip ${active ? 'is-active' : ''}`}
                      aria-pressed={active}
                      disabled={submitting || atLimit}
                      onClick={() => toggleGoal(goal)}
                    >
                      {active && <Check size={13} />}
                      {goal}
                    </button>
                  )
                })}
              </div>
              <label className="style-notes-field">
                <span>补充你的日常、偏好或限制</span>
                <textarea
                  className="textarea"
                  maxLength={500}
                  rows={3}
                  placeholder="例如：大二，日常上课和偶尔约会；不想染发；不喜欢厚刘海；预算一般，希望用现有衣服多搭几套…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  disabled={submitting}
                />
                <small>{notes.length}/500</small>
              </label>
            </section>

            <div className="style-consent-box">
              <label>
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} disabled={submitting} />
                <span>
                  我确认已满 <strong>18 岁</strong>，上传的是我本人的照片或已获得本人同意；我知道照片会被发送给 DeepSeek 模型处理，用于生成这次形象建议。晚风不把照片写入数据库或磁盘。
                </span>
              </label>
            </div>

            {!online && (
              <div className="style-inline-error" role="status">
                <TriangleAlert size={15} />
                <span>
                  {aiConfigured
                    ? '照片形象诊断需要支持图片理解的 deepseek-flash，请到「模型设置」切换模型。'
                    : '照片形象诊断需要配置你自己的 DeepSeek Key（推荐 deepseek-flash）。'}{' '}
                  <Link to="/ai-settings" className="demo-banner-link">去模型设置 →</Link>
                </span>
              </div>
            )}
            {error && (
              <div className="style-inline-error style-submit-error" role="alert">
                <TriangleAlert size={16} />
                <span>{error}</span>
              </div>
            )}
            <div className="style-submit-row">
              <button className="btn btn-primary style-submit" type="submit" disabled={submitting || !consent || !online || !hasInput}>
                {submitting ? (
                  <>
                    <span className="spinner spinner-small" /> 正在看照片，整理建议…
                  </>
                ) : (
                  <>
                    <Sparkles size={17} /> 开始我的形象诊断
                  </>
                )}
              </button>
              <p className="muted-tiny">
                {submitting ? '通常需要 10–30 秒，请先别关页面。' : `每次约 10–30 秒 · 使用你自己的模型额度${dailyLimit ? ` · 本站每日防刷 ${dailyLimit} 次` : ''}`}
              </p>
            </div>
            {submitting && (
              <div className="style-thinking" role="status" aria-live="polite">
                <span className="spinner" />
                <div>
                  <strong>正在读照片里的线索</strong>
                  <p>先看面部与比例，再把建议收成能执行的发型、眉眼与穿搭步骤。</p>
                </div>
              </div>
            )}
          </form>

          <div ref={resultRef}>
            {current ? (
              <>
                <div className="style-result-actions">
                  <button type="button" className="btn btn-ghost btn-small" onClick={scrollToForm}>
                    <X size={14} /> 收起报告 / 重新诊断
                  </button>
                </div>
                <ResultView analysis={current} />
              </>
            ) : analyses.length > 0 ? (
              <div className="style-empty card">
                <div className="style-empty-icon" aria-hidden="true">
                  <Sparkles size={24} />
                </div>
                <div>
                  <h2>想回看上次的建议？</h2>
                  <p>在「最近诊断」里点一份报告；也可以修改上面的照片、身材数据或风格目标，再做一次新的诊断。</p>
                </div>
              </div>
            ) : (
              <div className="style-empty card">
                <div className="style-empty-icon" aria-hidden="true">
                  <Sparkles size={24} />
                </div>
                <div>
                  <h2>你的第一份形象报告会出现在这里</h2>
                  <p>不是“你该变成谁”，而是从你已有的脸型、发型、比例和衣服出发，告诉你先改哪一两步最有效。</p>
                </div>
              </div>
            )}
          </div>
        </div>

        <aside className="style-side">
          <section className="style-privacy card">
            <h2>
              <Lock size={17} /> 关于你的照片
            </h2>
            <ul>
              <li>照片只在这个页面中选中并压缩；点击“开始诊断”后，会随请求发送给 <strong>DeepSeek 视觉模型</strong>处理。</li>
              <li>晚风应用<strong>不把照片写入数据库、磁盘或诊断报告</strong>，也不把照片放进历史记录。</li>
              <li>只保存文字建议与你自己填写的身材数据、偏好；历史里的每条记录都可以删除。</li>
              <li>请仅上传你本人、且已满 18 岁的照片；不要上传他人隐私照或儿童照片。</li>
            </ul>
            <p className="style-privacy-note">AI 的观察可能受光线、角度和滤镜影响。它不评价你的颜值，也不替代医生、理发师或造型师的专业判断。</p>
          </section>

          <section className="style-history card">
            <div className="style-history-head">
              <h2>
                <History size={17} /> 最近诊断
              </h2>
              {!historyLoading && analyses.length > 0 && <span>{analyses.length} 条</span>}
            </div>
            {historyLoading && (
              <p className="style-history-empty">
                <span className="spinner spinner-small" /> 正在读记录…
              </p>
            )}
            {historyError && (
              <p className="style-history-empty">
                <TriangleAlert size={14} /> {historyError}
              </p>
            )}
            {!historyLoading && !historyError && analyses.length === 0 && (
              <p className="style-history-empty">还没有诊断记录。完成第一次后，文字建议会留在这里；照片不会保存。</p>
            )}
            {analyses.length > 0 && (
              <ul className="style-history-list">
                {analyses.map((item) => (
                  <li key={item.id} className={current?.id === item.id ? 'is-current' : ''}>
                    <button type="button" className="style-history-open" onClick={() => loadHistoryRecord(item)}>
                      <span className="style-history-date">{formatWhen(item.createdAt)}</span>
                      <span className="style-history-summary">{item.summary}</span>
                      <span className="style-history-tags">
                        {item.input.facePhoto && '面部照'}
                        {item.input.facePhoto && item.input.bodyPhoto && ' · '}
                        {item.input.bodyPhoto && '全身照'}
                        {!item.input.facePhoto && !item.input.bodyPhoto && '文字资料'}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="style-history-delete"
                      onClick={() => void onDelete(item.id)}
                      aria-label="删除这条形象诊断"
                      title="删除这条记录"
                    >
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="style-links card">
            <p className="eyebrow">还想再看一点？</p>
            <Link to="/growth?tab=articles">
              <span>去成长知识库找穿搭、护肤与审美文章</span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link to="/advisor">
              <span>有具体约会场景？去问恋爱军师</span>
              <span aria-hidden="true">→</span>
            </Link>
          </section>
        </aside>
      </div>
    </div>
  )
}
