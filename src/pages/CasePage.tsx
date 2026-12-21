import HandbookArticleBody from '../components/HandbookArticle'
import HandbookLoading from '../components/HandbookLoading'
import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, MessageCircle } from 'lucide-react'
import { useApp } from '../lib/app-context'
export default function CasePage() {
  const { id } = useParams()
  const { handbook } = useApp()
  const chatCase = handbook?.cases.find((c) => c.id === id)

  useEffect(() => {
    if (chatCase) document.title = `${chatCase.title} · 晚风秘籍`
    return () => {
      document.title = '晚风 · 今晚的风，替你把话说软一点'
    }
  }, [chatCase])

  if (!handbook) return <HandbookLoading text="正在翻开这段聊天…" />
  if (!chatCase) {
    return (
      <div className="empty-card">
        <h2>没有找到这个案例</h2>
        <Link to="/handbook?tab=case" className="btn btn-ghost">
          <ArrowLeft size={16} /> 回到聊天拆解
        </Link>
      </div>
    )
  }

  const list = handbook.cases
  const index = list.findIndex((c) => c.id === chatCase.id)
  const prev = list[index - 1]
  const next = list[index + 1]

  return (
    <div className="detail-page case-detail">
      <div className="detail-topbar">
        <Link to="/handbook?tab=case" className="back-link">
          <ArrowLeft size={16} /> 聊天拆解
        </Link>
        <span className="muted-text">
          案例 {index + 1} / {list.length}
        </span>
      </div>

      <header className="case-head">
        <div className="tag-row">
          <span className="soft-tag">{chatCase.category}</span>
        </div>
        <h1 className="article-title">{chatCase.title}</h1>
        <p className="article-subtitle">{chatCase.subtitle}</p>
      </header>

      <HandbookArticleBody article={chatCase} className="article-card case-transcript card" />

      <section className="ask-card card">
        <Link to="/advisor" state={{ draft: chatCase.excerpt }} className="text-link text-link-small">
          <MessageCircle size={15} /> 带着这个情境去问军师 <ArrowRight size={14} />
        </Link>
      </section>

      <div className="article-nav">
        {prev ? (
          <Link to={`/handbook/case/${prev.id}`} className="text-link text-link-small">
            <ArrowLeft size={14} /> 上一个案例
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link to={`/handbook/case/${next.id}`} className="text-link text-link-small">
            下一个案例：{next.title} <ArrowRight size={14} />
          </Link>
        )}
      </div>
    </div>
  )
}
