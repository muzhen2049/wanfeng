import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Clock, Image as ImageIcon, Link as LinkIcon } from 'lucide-react'
import Markdown from '../components/Markdown'
import { api } from '../lib/api'
import type { GrowthData } from '../lib/types'
import { growthColorClass, growthReadingMinutes, growthRootIcon } from '../lib/growth-ui'

function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value)
}

export default function GrowthArticlePage() {
  const { id } = useParams()
  const [data, setData] = useState<GrowthData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    api<GrowthData>('/api/growth')
      .then((d) => {
        if (!cancelled) setData(d)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : '文章没加载出来。')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const article = data?.articles.find((a) => a.id === id)

  useEffect(() => {
    if (article) document.title = `${article.title} · 晚风成长知识库`
    return () => {
      document.title = '晚风 · 今晚的风，替你把话说软一点'
    }
  }, [article])

  const related = useMemo(() => {
    if (!data || !article) return []
    return data.articles
      .filter(
        (a) =>
          a.id !== article.id &&
          (a.categoryId === article.categoryId || a.moduleId === article.moduleId),
      )
      .slice(0, 4)
  }, [data, article])

  if (loading) {
    return (
      <div className="page-loading">
        <span className="spinner" /> 正在从 Supabase 打开这一篇…
      </div>
    )
  }
  if (!data || !article) {
    return (
      <div className="empty-card">
        <h2>没有找到这篇文章</h2>
        <p>{error || '它可能已从 Supabase 成长库中移除。'}</p>
        <Link to="/growth?tab=articles" className="btn btn-ghost">
          <ArrowLeft size={16} /> 回到成长知识库
        </Link>
      </div>
    )
  }

  const color = growthColorClass(article.chapterId)
  const Icon = growthRootIcon(article.chapterId)
  const index = data.articles.findIndex((a) => a.id === article.id)
  const prev = data.articles[index - 1]
  const next = data.articles[index + 1]
  const sources = article.sourceIds
    .map((sid) => data.sources.find((s) => s.id === sid))
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
  const images = article.imageIds
    .map((iid) => data.images.find((i) => i.id === iid))
    .filter((i): i is NonNullable<typeof i> => Boolean(i))
  const anyStoredImage = images.some((i) => i.hasStoredAsset)

  return (
    <div className="detail-page growth-article-page">
      <div className="detail-topbar">
        <Link to="/growth?tab=articles" className="back-link">
          <ArrowLeft size={16} /> 成长知识库
        </Link>
        <span className="muted-text">
          第 {index + 1} / {data.articles.length} 篇
        </span>
      </div>

      <header className="article-head">
        <div className="tag-row">
          <span className={`growth-dim-inline ${color}`}>
            <Icon size={13} /> {article.categoryPath[0] ?? article.chapterId}
          </span>
          {article.categoryPath.slice(1).map((path) => (
            <span key={path} className="claim-subcategory">
              {path}
            </span>
          ))}
          {article.contentType && <span className="soft-tag soft-tag-quiet">{article.contentType}</span>}
        </div>
        <h1 className="article-title">{article.title}</h1>
        <div className="meta-row article-meta">
          <span>
            <Clock size={14} /> {growthReadingMinutes(article.hanCount)} 分钟读完
          </span>
          <span>{article.hanCount.toLocaleString('zh-CN')} 字</span>
          <span>{article.sourceIds.length > 0 ? `${sources.length} 个来源` : '未附来源'}</span>
          {article.edition && <span>{article.edition}</span>}
        </div>
      </header>

      {article.exampleType && (
        <section className="growth-example-note card">
          <strong>示例性质：</strong>
          {article.exampleType}
        </section>
      )}

      <article className="card article-card growth-read-article">
        <Markdown>{article.content}</Markdown>
      </article>

      {article.tags.length > 0 && (
        <div className="growth-tag-row">
          {article.tags.map((tag) => (
            <span key={tag} className="soft-tag soft-tag-quiet">
              # {tag}
            </span>
          ))}
        </div>
      )}

      {images.length > 0 && (
        <section className="growth-refs">
          <div className="section-heading-row">
            <div>
              <p className="eyebrow eyebrow-warm">文中的图示</p>
              <h2 className="growth-block-title">配图说明</h2>
            </div>
            <span className="muted-tiny">{images.length} 条</span>
          </div>
          <div className="growth-image-list">
            {images.map((image) => (
              <div key={image.id} className="growth-image-card card">
                <span className="growth-image-icon">
                  <ImageIcon size={16} />
                </span>
                <div>
                  <strong>{image.caption || image.id}</strong>
                  <span className="muted-tiny">
                    {image.imageType ?? '未标注类型'} · {image.license ?? '未标注许可'}
                    {image.width && image.height ? ` · ${image.width}×${image.height}` : ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
          {!anyStoredImage && (
            <p className="growth-copyright-note">
              这些图示目前只有 Supabase 里的图注与许可元数据，图片文件尚未上传到 Storage，因此这里只展示说明文字。
            </p>
          )}
        </section>
      )}

      <section className="growth-refs">
        <div className="section-heading-row">
          <div>
            <p className="eyebrow eyebrow-warm">参考来源</p>
            <h2 className="growth-block-title">这篇内容参考了什么</h2>
          </div>
          <Link to="/growth?tab=sources" className="text-link text-link-small">
            全部来源 <ArrowRight size={14} />
          </Link>
        </div>
        {sources.length === 0 ? (
          <div className="growth-no-source card">
            这篇文章在 Supabase 中没有登记外部来源，属于一般经验参考；请结合自己的情况判断，必要时咨询专业人员。
          </div>
        ) : (
          <div className="growth-source-ref-list">
            {sources.map((source) => {
              const inner = (
                <>
                  <div className="growth-source-ref-top">
                    <span className="claim-subcategory">来源</span>
                    <strong>{source.title}</strong>
                    <span className="muted-tiny">{source.checked ? `核验 ${source.checked}` : '未标注日期'}</span>
                  </div>
                  <p>{source.type ?? '未标注来源类型'}</p>
                  {isHttpUrl(source.url) && (
                    <span className="text-link text-link-small">查看原文 ↗</span>
                  )}
                </>
              )
              return isHttpUrl(source.url) ? (
                <a
                  key={source.id}
                  href={source.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="growth-source-ref card"
                >
                  {inner}
                </a>
              ) : (
                <div key={source.id} className="growth-source-ref card">
                  {inner}
                </div>
              )
            })}
          </div>
        )}
        <p className="growth-copyright-note">
          来源标题、链接与核验日期来自 Supabase 记录；核验日期不代表平台对链接内容的再次背书。重要健康或心理问题请咨询专业人员。
        </p>
      </section>

      {related.length > 0 && (
        <section className="growth-related">
          <div className="section-heading-row">
            <div>
              <p className="eyebrow eyebrow-warm">同主题继续读</p>
              <h2 className="growth-block-title">相关文章</h2>
            </div>
            <Link to="/growth?tab=articles" className="text-link text-link-small">
              全部文章 <ArrowRight size={14} />
            </Link>
          </div>
          <div className="growth-related-list">
            {related.map((item) => (
              <Link key={item.id} to={`/growth/library/${item.id}`} className="growth-related-row card">
                <span className={`growth-related-icon ${color}`}>
                  <LinkIcon size={15} />
                </span>
                <div>
                  <strong>{item.title}</strong>
                  <span className="muted-tiny">{item.categoryPath.join(' / ')}</span>
                </div>
                <ArrowRight size={15} className="row-arrow" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {data.articles.length > 1 && (
        <div className="article-nav">
          {prev ? (
            <Link to={`/growth/library/${prev.id}`} className="text-link text-link-small">
              <ArrowLeft size={14} /> 上一篇：{prev.title}
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link to={`/growth/library/${next.id}`} className="text-link text-link-small">
              下一篇：{next.title} <ArrowRight size={14} />
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
