import HandbookArticleBody from '../components/HandbookArticle'
import HandbookLoading from '../components/HandbookLoading'
import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useApp } from '../lib/app-context'

export default function ScenarioPage() {
  const { id } = useParams()
  const { handbook } = useApp()
  const scenario = handbook?.scenarios.find((s) => s.id === id)

  useEffect(() => {
    if (scenario) document.title = `${scenario.title} · 晚风秘籍`
    return () => {
      document.title = '晚风 · 今晚的风，替你把话说软一点'
    }
  }, [scenario])

  if (!handbook) return <HandbookLoading text="正在翻到这张速查卡…" />
  if (!scenario) {
    return (
      <div className="empty-card">
        <h2>没有找到这张速查卡</h2>
        <Link to="/handbook?tab=scenario" className="btn btn-ghost">
          <ArrowLeft size={16} /> 回到情境速查
        </Link>
      </div>
    )
  }

  const list = handbook.scenarios
  const index = list.findIndex((s) => s.id === scenario.id)
  const prev = list[index - 1]
  const next = list[index + 1]

  return (
    <div className="detail-page scenario-detail">
      <div className="detail-topbar">
        <Link to="/handbook?tab=scenario" className="back-link">
          <ArrowLeft size={16} /> 情境速查
        </Link>
        <span className="muted-text">
          第 {index + 1} / {list.length} 张
        </span>
      </div>

      <header className="scenario-head">
        <div className="tag-row">
          <span className="soft-tag">{scenario.category}</span>
        </div>
        <h1 className="article-title scenario-title">{scenario.title}</h1>
        <p className="scenario-read-lead">{scenario.subtitle}</p>
      </header>

      <HandbookArticleBody article={scenario} className="article-card scenario-section card" />

      <div className="article-nav scenario-nav">
        {prev ? (
          <Link to={`/handbook/scenario/${prev.id}`} className="text-link text-link-small">
            <ArrowLeft size={14} /> 上一张：{prev.title}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link to={`/handbook/scenario/${next.id}`} className="text-link text-link-small">
            下一张：{next.title} <ArrowRight size={14} />
          </Link>
        )}
      </div>
    </div>
  )
}
