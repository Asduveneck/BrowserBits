import { compileToDnr } from '@browserbits/blocker-core'
import { toDnrRules } from '@browserbits/blocker-dnr'
import type { Snapshot } from '../lib/model'

export function dnrRules(snapshot: Snapshot, blockedPage: string) {
  const plan = compileToDnr(snapshot.policy, snapshot.context, [], {
    hardRedirectUrl: blockedPage,
  })
  return toDnrRules(plan).dynamic
}
