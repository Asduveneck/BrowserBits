import { addExceptionRules } from './blocking-exception-rules'
import { compileToDnr } from '@browserbits/blocker-core'
import { toDnrRules } from '@browserbits/blocker-dnr'
import type { Grant } from '@browserbits/blocker-core'
import { gateUnmet } from '../lib/blocking'
import type {
  BlockingSettings,
  BlockingProgress,
  BlockingMode,
  blockingSnapshot,
} from '../lib/blocking'

export function dnrRules(
  settings: BlockingSettings,
  progress: BlockingProgress,
  snapshot: ReturnType<typeof blockingSnapshot>,
  grants: readonly Grant[],
  blockedPage: string,
) {
  const compiled = compileToDnr(snapshot.policy, snapshot.context, grants, {
    hardRedirectUrl: blockedPage,
    softRedirectUrl: blockedPage,
  })
  // Core exceptions have global prefix semantics; Focus Flow uses list-local subtrees.
  const base = {
    dynamic: compiled.dynamic.filter((rule) => rule.metadata.mode !== 'allow'),
    session: compiled.session,
  }
  const maxPriority = Math.max(
    0,
    ...base.dynamic.map((rule) => rule.priority),
    ...base.session.map((rule) => rule.priority),
  )
  const prioritize = (template: (typeof base.dynamic)[number]) => ({
    ...template,
    priority:
      template.priority +
      (gateUnmet(settings, progress, template.metadata.match.listId as BlockingMode)
        ? maxPriority + 1
        : 0),
  })
  const plan = addExceptionRules(
    { dynamic: base.dynamic.map(prioritize), session: base.session.map(prioritize) },
    snapshot.policy,
    snapshot.context,
  )
  return toDnrRules(plan)
}
