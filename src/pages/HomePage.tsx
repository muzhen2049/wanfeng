import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  Clock,
  KeyRound,
  MessageCircle,
  ScanFace,
  Sparkles,
  Sprout,
  Wind,
} from 'lucide-react'
import { useApp } from '../lib/app-context'
import { greetingByHour, todayLabel } from '../lib/api'

const quickPrompts = [
  '她回消息很慢，我该不该再发一条？',
  '她生气了，我该怎么哄？',
  '刚加上好友，第一句话说什么？',
  '她突然只回「嗯」，是什么意思？',
]

export default function HomePage() {
  const { profile, handbook, meta } = useApp()
  if (!profile) return null
  const nickname = profile.user.nickname
  const stats = profile.growth.stats
  const latest = profile.growth.practiceHistory[0]
  const todayExercise = handbook?.exercises.find((e) => e.id === handbook.todayExerciseId)
  const courseProgress = handbook?.progress.coursesDone ?? stats.coursesDone
  const courseTotal = handbook?.progress.coursesTotal ?? stats.coursesTotal

  return (
    <div className="home-page">
      <section className="home-hero">
        <div className="home-hero-copy">
          <p className="eyebrow">
            <Wind size={14} /> {todayLabel()}
          </p>
          <h1 className="home-greeting">
            {greetingByHour()}，{nickname}。
          </h1>
          <p className="home-lead">
            今晚想从哪儿开始？
            <br />
            想明白一点，或者只是想把那句话说得好听一点。
          </p>
          <div className="home-hero-actions">
            <Link to="/advisor" className="btn btn-primary">
              <MessageCircle size={17} />
              找军师聊聊
            </Link>
            <Link to="/handbook" className="btn btn-ghost">
              <BookOpen size={17} />
              翻一页秘籍
            </Link>
          </div>
        </div>
      </section>

      {!profile.ai.enabled && (
        <Link to="/ai-settings" className="ai-onboard-banner card">
          <div className="ai-onboard-icon" aria-hidden="true">
            <KeyRound size={22} />
          </div>
          <div className="ai-onboard-copy">
            <p className="eyebrow eyebrow-warm">自带模型 Key · 用自己的额度</p>
            <h2>想和军师聊、做照片诊断？先填你自己的 DeepSeek Key。</h2>
            <p>晚风不再使用站长公共 Key；配置后，军师、演练和形象诊断就会使用你的模型额度。</p>
          </div>
          <span className="ai-onboard-cta">
            去配置 <ArrowRight size={14} />
          </span>
        </Link>
      )}

      <section className="module-grid" aria-label="三个入口">
        <Link to="/advisor" className="module-card card module-advisor">
          <div className="module-icon">
            <MessageCircle size={22} />
          </div>
          <div>
            <p className="module-kicker">问一句</p>
            <h2>恋爱军师</h2>
            <p>把处境说细一点。它帮你分清事实和猜测，再给能直接用的回复。</p>
          </div>
          <ArrowRight size={18} className="module-arrow" />
        </Link>
        <Link to="/practice" className="module-card card module-practice">
          <div className="module-icon">
            <Sparkles size={22} />
          </div>
          <div>
            <p className="module-kicker">练一遍</p>
            <h2>沉浸演练场</h2>
            <p>把真实经历写进七日故事，回到关键时刻尝试另一种选择。也可以自由演练，逐句复盘。</p>
          </div>
          <ArrowRight size={18} className="module-arrow" />
        </Link>
        <Link to="/handbook" className="module-card card module-handbook">
          <div className="module-icon">
            <BookOpen size={22} />
          </div>
          <div>
            <p className="module-kicker">学一点</p>
            <h2>恋爱秘籍</h2>
            <p>情绪价值、聊天实战、送命题速查。科学打底，不是套路。</p>
          </div>
          <ArrowRight size={18} className="module-arrow" />
        </Link>
      </section>

      <Link to="/growth" className="growth-home-banner card">
        <div className="growth-home-icon">
          <Sprout size={24} />
        </div>
        <div className="growth-home-copy">
          <p className="eyebrow eyebrow-warm">成长知识库 · 成为更好的自己</p>
          <h2>喜欢一个人，也成为更好的自己。</h2>
          <p>{`个人形象 · 护肤 · 发型 · 衣品 · 气质 · 审美 —— ${meta?.growth?.articles ?? '—'} 篇实操文章，按 ${meta?.growth?.topCategories ?? '—'} 个主题收好。`}</p>
        </div>
        <div className="growth-home-side">
          <span className="muted-tiny">成长知识库 · Supabase</span>
          <strong>
            {meta?.growth?.articles ?? '—'}
            <small> 篇</small>
          </strong>
          <span className="text-link text-link-small">
            去看看 <ArrowRight size={14} />
          </span>
        </div>
      </Link>

      <Link to="/style" className="growth-home-banner style-home-banner card">
        <div className="growth-home-icon">
          <ScanFace size={24} />
        </div>
        <div className="growth-home-copy">
          <p className="eyebrow eyebrow-warm">形象诊断 · AI 看照片</p>
          <h2>上传两张照片，知道什么发型、眉眼和穿搭更适合你。</h2>
          <p>面部照看发型、眉形与可选淡妆；全身照和身材数据看比例、版型与配色。照片不保存。</p>
        </div>
        <div className="growth-home-side">
          <span className="muted-tiny">约 10–30 秒出建议</span>
          <span className="text-link text-link-small">
            去诊断 <ArrowRight size={14} />
          </span>
        </div>
      </Link>

      <div className="home-lower">
        <section className="card today-card">
          <div className="section-heading-row">
            <div>
              <p className="eyebrow eyebrow-warm">
                <Clock size={13} /> 每日一练 · {todayExercise?.minutes ?? 3} 分钟
              </p>
              <h2 className="today-title">{todayExercise?.title ?? '今天的练习正在准备中'}</h2>
            </div>
            <span className="soft-tag">{todayExercise?.category ?? '练习'}</span>
          </div>
          {todayExercise ? (
            <>
              <p className="today-situation">{todayExercise.situation}</p>
              <p className="today-task">{todayExercise.task}</p>
              <div className="today-foot">
                <span className="muted-text">
                  {todayExercise.completed ? '今天已经练过啦，随时可以再写一遍。' : '不用写得很漂亮，写下你真实会说的那句。'}
                </span>
                <Link to={`/handbook/exercise/${todayExercise.id}`} className="text-link">
                  {todayExercise.completed ? '再看一遍' : '去做今天的练习'} <ArrowRight size={15} />
                </Link>
              </div>
            </>
          ) : (
            <p className="muted-text">正在加载今日内容…</p>
          )}
        </section>

        <section className="card growth-card">
          <div className="section-heading-row">
            <div>
              <p className="eyebrow eyebrow-warm">一点一点，也是进步</p>
              <h2 className="today-title">你的晚风记录</h2>
            </div>
            <Link to="/me" className="text-link text-link-small">
              档案 <ArrowRight size={14} />
            </Link>
          </div>
          <div className="growth-stats">
            <div className="stat">
              <strong>
                {courseProgress}
                <small>/{courseTotal}</small>
              </strong>
              <span>短课</span>
            </div>
            <div className="stat">
              <strong>{stats.exercisesDone}</strong>
              <span>每日一练</span>
            </div>
            <div className="stat">
              <strong>{stats.practiceCount}</strong>
              <span>演练复盘</span>
            </div>
            <div className="stat">
              <strong>{stats.avgScore ?? '—'}</strong>
              <span>演练均分</span>
            </div>
          </div>
          {latest ? (
            <div className="latest-growth">
              <span className="score-badge">{latest.overall}</span>
              <div>
                <strong>{latest.title}</strong>
                <p>{latest.summary}</p>
              </div>
            </div>
          ) : (
            <p className="muted-text">
              还没有演练记录。学完一小篇，或者先找军师聊一句，都算开始。
            </p>
          )}
        </section>
      </div>

      <section className="quick-ask">
        <div className="section-heading-row">
          <div>
            <p className="eyebrow">今晚，很多人也在想这些</p>
            <h2 className="today-title">如果你不知道从哪句问起</h2>
          </div>
        </div>
        <div className="quick-prompts">
          {quickPrompts.map((prompt) => (
            <Link key={prompt} to="/advisor" state={{ draft: prompt }} className="quick-prompt">
              {prompt}
              <ArrowRight size={14} />
            </Link>
          ))}
        </div>
      </section>

      <p className="home-footnote">
        {profile.ai.enabled
          ? '现在使用你自己的模型额度。它的分析只是参考，不是读心术，也不能替代专业心理咨询。'
          : '当前是演示模式：还没有配置你自己的 DeepSeek Key。去「模型设置」后，军师、演练与形象诊断才会真正调用模型。'}
      </p>
    </div>
  )
}
