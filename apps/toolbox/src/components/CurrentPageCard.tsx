import { pageTitle, type CurrentPage } from '../lib/pageLink'
import { Icon } from './Icon'

// Source attribution for side-panel tools that act on the active tab.
export function CurrentPageCard({
  page,
  loadError,
}: {
  page: CurrentPage | null
  loadError: string
}) {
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
      {loadError && (
        <p className="hint">
          Open the Toolbox toolbar popup on this tab to grant page access, then return here.
        </p>
      )}
    </div>
  )
}
