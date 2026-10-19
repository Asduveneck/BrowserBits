import type { CopyFormat } from '../lib/clipboard'
import { pageTitle, type CurrentPage } from '../lib/pageLink'
import { Icon } from './Icon'

export function QuickActions({
  page,
  loadError,
  copying,
  copied,
  onCopy,
  onOpenPanel,
  canOpenPanel,
}: {
  page: CurrentPage | null
  loadError: string
  copying: boolean
  copied: boolean
  onCopy: (format: CopyFormat, cleanup: boolean) => Promise<void>
  onOpenPanel: () => void
  canOpenPanel: boolean
}) {
  return (
    <>
      <div className="quick-page">
        {page ? (
          <p className="page-title" title={pageTitle(page)}>
            {pageTitle(page)}
          </p>
        ) : (
          <p className="empty-state" role="status">
            {loadError || 'Reading current page…'}
          </p>
        )}
      </div>
      <section className="quick-actions" aria-label="Quick actions">
        <button
          className="quick-action"
          disabled={!page || copying}
          onClick={() => void onCopy('url', false)}
        >
          <Icon name="link" />
          Copy URL
        </button>
        <button
          className="quick-action"
          disabled={!page || copying}
          onClick={() => void onCopy('markdown', false)}
        >
          <Icon name="copy" />
          Copy Markdown
        </button>
        <button
          className="quick-action"
          disabled={!page || copying}
          onClick={() => void onCopy('url', true)}
        >
          <Icon name="link" />
          Copy clean URL
        </button>
      </section>
      <div className="feedback" role="status">
        {copying ? 'Copying…' : copied ? 'Copied ✓' : ''}
      </div>
      <button className="workspace-link" disabled={!canOpenPanel} onClick={onOpenPanel}>
        <Icon name="panel" />
        Open workspace
      </button>
    </>
  )
}
