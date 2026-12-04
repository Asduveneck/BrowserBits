import { pageTitle } from '../lib/pageLink'
import { Icon } from './Icon'
import { StatusMessage } from './StatusMessage'
import type { CurrentPageState } from './useCurrentPage'

// Source attribution for side-panel tools that act on the active tab, with the
// opt-in to follow every tab switch (optional `tabs` permission).
export function CurrentPageCard({ current }: { current: CurrentPageState }) {
  const { page, loadError, followsTabs, accessError, followTabs, stopFollowingTabs } = current
  return (
    <div className="page-card">
      <div className="page-card-heading">
        <Icon name="link" />
        <span>Current page</span>
      </div>
      {page ? (
        <>
          <p className="page-title">{pageTitle(page)}</p>
          <p className="page-url">{page.url}</p>
        </>
      ) : (
        <p className="empty-state" role="status">
          {loadError || 'Reading current page…'}
        </p>
      )}
      {loadError && followsTabs === false && (
        <>
          <p className="hint">
            Open the Toolbox toolbar popup on this tab to grant page access, then return here. Or
            let the panel follow every tab you switch to.
          </p>
          <button className="page-card-action" onClick={followTabs}>
            Follow tabs automatically
          </button>
          <p className="page-card-note">
            Your browser will ask to let Toolbox read your browsing history. Toolbox reads only the
            active tab’s title and URL, and nothing leaves your device.
          </p>
        </>
      )}
      {followsTabs && (
        <p className="page-card-note">
          Following the active tab.{' '}
          <button className="page-card-link" onClick={stopFollowingTabs}>
            Stop following
          </button>
        </p>
      )}
      {accessError && <StatusMessage tone="error">{accessError}</StatusMessage>}
    </div>
  )
}
