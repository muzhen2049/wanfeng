import type { HandbookArticle } from '../lib/types'
import Markdown from './Markdown'

export default function HandbookArticleBody({ article, className = 'article-card card' }: {
  article: HandbookArticle
  className?: string
}) {
  return (
    <article className={className}>
      <Markdown>{article.body}</Markdown>
      {(article.source || article.sourceUrls.length > 0) && (
        <section aria-label="原始来源">
          {article.source && <Markdown>{article.source}</Markdown>}
          {article.sourceUrls.length > 0 && (
            <ul>
              {article.sourceUrls.map((url, index) => (
                <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">查看原始来源 {index + 1}</a></li>
              ))}
            </ul>
          )}
        </section>
      )}
    </article>
  )
}
