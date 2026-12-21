import { useApp } from '../lib/app-context'

export default function HandbookLoading({ text }: { text: string }) {
  const { handbookError, refreshHandbook } = useApp()
  if (handbookError) {
    return (
      <div className="empty-card" role="alert">
        <p>{handbookError}</p>
        <button className="btn btn-ghost" onClick={() => void refreshHandbook().catch(() => {})}>
          再试一次
        </button>
      </div>
    )
  }
  return <div className="page-loading"><span className="spinner" /> {text}</div>
}
