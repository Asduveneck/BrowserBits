import {
  createGrant,
  nextTransition,
  parsePolicy,
  reconcileGrants,
  matchesPattern,
  parsePattern,
} from '@browserbits/blocker-core'
import type { Grant, EvaluationContext } from '@browserbits/blocker-core'
import type { TimerState } from '../types'
import {
  BLOCKING_MODES,
  BLOCKING_SIGNALS,
  DEFAULT_BLOCKING_SETTINGS,
  blockingDecision,
  blockingOrigins,
  blockingSnapshot,
  gateUnmet,
  gatedLists,
  nextMidnight,
  parseBlockingSettings,
  policyForUrl,
} from '../lib/blocking'
import type {
  BlockingProgress,
  BlockingSettings,
  BlockingStatus,
  BlockedStatus,
  BlockingMode,
} from '../lib/blocking'
import { diffRules, validatedDestination } from '@browserbits/blocker-dnr'
import { dnrRules } from './blocking-rules'

export const BLOCKING_ALARM = 'blockingTransition'
export const BLOCKING_RECHECK = 'blockingRecheck'
type Snapshot = ReturnType<typeof blockingSnapshot>

/** Called only through the background event queue. No independent timer or policy state. */
export class BlockingController {
  settings = structuredClone(DEFAULT_BLOCKING_SETTINGS)
  error: string | null = null
  private grants: Grant[] = []
  private previous: Snapshot | null = null
  private checkedRegexes = new Set<string>()
  private published = ''
  private loadError: string | null = null

  constructor(private readonly current: () => { timer: TimerState; progress: BlockingProgress }) {}

  get status(): BlockingStatus {
    return { settings: this.settings, progress: this.current().progress, error: this.error }
  }
  private get page() {
    return chrome.runtime.getURL('blocked.html')
  }
  private snapshot(settings = this.settings): Snapshot {
    const { timer, progress } = this.current()
    return blockingSnapshot(settings, progress, timer, Date.now())
  }

  async initialize() {
    const local = await chrome.storage.local.get('blockingSettings')
    if (local.blockingSettings) {
      try {
        this.settings = parseBlockingSettings(local.blockingSettings)
      } catch (error) {
        this.loadError = `Stored blocking settings are invalid: ${String(error)}. Save valid settings to recover.`
      }
    }
    const saved = await chrome.storage.session.get('blockingRuntime')
    const runtime = saved.blockingRuntime as
      { grants: Grant[]; lists: unknown; context: EvaluationContext } | undefined
    if (runtime) {
      try {
        this.previous = {
          policy: parsePolicy(runtime.lists, BLOCKING_SIGNALS),
          context: runtime.context,
        }
        this.grants = runtime.grants
      } catch {
        this.previous = null
        this.grants = []
      }
    }
    await chrome.alarms.create(BLOCKING_RECHECK, { periodInMinutes: 1 })
    await this.sync()
  }

  async restoreSettings(input: unknown) {
    this.settings = parseBlockingSettings(input)
    this.loadError = null
    await this.clearGrants()
  }

  async clearGrants() {
    this.grants = []
    this.previous = null
    await chrome.storage.session.remove('blockingRuntime')
    await this.sync()
  }
  async closeTab(tabId: number) {
    this.grants = this.grants.filter((grant) => grant.tabId !== tabId)
    await this.sync()
  }

  private async preflight(settings: BlockingSettings, plan: ReturnType<typeof dnrRules>) {
    const origins = blockingOrigins(settings)
    if (origins.length && !(await chrome.permissions.contains({ origins })))
      throw new Error('Site access is missing. Save the lists to grant access to their domains.')
    const dnr = chrome.declarativeNetRequest
    if (
      plan.dynamic.length > dnr.MAX_NUMBER_OF_DYNAMIC_RULES ||
      plan.session.length > dnr.MAX_NUMBER_OF_SESSION_RULES
    )
      throw new Error('Too many blocking rules. Remove some site patterns.')
    for (const rules of [plan.dynamic, plan.session]) {
      if (rules.length > dnr.MAX_NUMBER_OF_REGEX_RULES)
        throw new Error('Too many site patterns for the browser’s regex limit. Shorten the lists.')
      for (const rule of rules) {
        const regex = rule.condition.regexFilter!
        if (this.checkedRegexes.has(regex)) continue
        const result = await dnr.isRegexSupported({
          regex,
          isCaseSensitive: true,
          requireCapturing: true,
        })
        if (!result.isSupported)
          throw new Error(
            `The browser cannot enforce a site pattern (${result.reason ?? 'unsupported regex'}). Shorten the pattern.`,
          )
        this.checkedRegexes.add(regex)
      }
    }
  }

  private async apply(plan: ReturnType<typeof dnrRules>) {
    const dnr = chrome.declarativeNetRequest
    const session = diffRules(await dnr.getSessionRules(), plan.session)
    // Revoke stale allows before modifying dynamic restrictions.
    if (session.removeRuleIds.length)
      await dnr.updateSessionRules({ removeRuleIds: session.removeRuleIds })
    const dynamic = diffRules(await dnr.getDynamicRules(), plan.dynamic)
    if (dynamic.removeRuleIds.length || dynamic.addRules.length)
      await dnr.updateDynamicRules(dynamic)
    if (session.addRules.length) await dnr.updateSessionRules({ addRules: session.addRules })
  }

  private reconcile(snapshot: Snapshot, settings = this.settings): Grant[] {
    const { progress } = this.current()
    const retained = this.previous
      ? reconcileGrants({ grants: this.grants, previous: this.previous, next: snapshot })
      : []
    return retained.filter(
      (grant) =>
        !BLOCKING_MODES.some(
          (mode) =>
            gateUnmet(settings, progress, mode) &&
            this.previous?.context.signals[`gate.${mode}`] !== 'unmet' &&
            settings[mode].patterns.some(
              (pattern) =>
                matchesPattern(`https://${grant.pattern}`, parsePattern(pattern)) ||
                matchesPattern(`https://${pattern}`, parsePattern(grant.pattern)),
            ),
        ),
    )
  }

  async save(input: unknown) {
    const candidate = parseBlockingSettings(input)
    const snapshot = this.snapshot(candidate)
    const grants = this.reconcile(snapshot, candidate)
    const plan = dnrRules(candidate, this.current().progress, snapshot, grants, this.page)
    // Validate every configured pattern even while an allowance currently hides it.
    const enforced = {
      ...snapshot,
      policy: parsePolicy(
        snapshot.policy.lists.map((list) => ({ ...list, enforceWhen: { always: true } })),
        BLOCKING_SIGNALS,
      ),
    }
    await this.preflight(
      candidate,
      dnrRules(candidate, this.current().progress, enforced, grants, this.page),
    )
    await this.preflight(candidate, plan)
    const old = this.settings
    // Revocations are persisted before changing Chrome rules; failed saves never revive grants.
    this.grants = grants
    await this.persistRuntime(snapshot)
    try {
      await this.apply(plan)
      await chrome.storage.local.set({ blockingSettings: candidate })
      this.settings = candidate
      this.loadError = null
      this.previous = snapshot
    } catch (error) {
      this.settings = old
      await this.sync()
      throw error
    }
    await this.sync()
  }

  private async persistRuntime(snapshot: Snapshot) {
    await chrome.storage.session.set({
      blockingRuntime: {
        grants: this.grants,
        lists: snapshot.policy.lists,
        context: snapshot.context,
      },
    })
  }

  async sync() {
    try {
      if (this.loadError) throw new Error(this.loadError)
      const snapshot = this.snapshot()
      this.grants = this.reconcile(snapshot)
      await this.persistRuntime(snapshot)
      this.previous = snapshot
      const plan = dnrRules(
        this.settings,
        this.current().progress,
        snapshot,
        this.grants,
        this.page,
      )
      // Even when permissions/preflight fail, expired allows must be removed.
      const stale = diffRules(await chrome.declarativeNetRequest.getSessionRules(), plan.session)
      if (stale.removeRuleIds.length)
        await chrome.declarativeNetRequest.updateSessionRules({
          removeRuleIds: stale.removeRuleIds,
        })
      await this.preflight(this.settings, plan)
      await this.apply(plan)
      await this.sweep(snapshot)
      const at = Math.min(
        nextMidnight(snapshot.context.now),
        nextTransition(snapshot.policy, snapshot.context, this.grants)?.at ?? Infinity,
      )
      await chrome.alarms.create(BLOCKING_ALARM, { when: at })
      this.error = null
    } catch (error) {
      this.error = error instanceof Error ? error.message : String(error)
      // The periodic alarm retries, including when a one-shot update fails.
      await chrome.alarms.create(BLOCKING_RECHECK, { periodInMinutes: 1 })
    }
    const status = JSON.stringify(this.status)
    if (status !== this.published) {
      this.published = status
      await chrome.runtime
        .sendMessage({ type: 'BLOCKING_STATUS', status: this.status })
        .catch(() => {})
    }
  }

  private async sweep(snapshot: Snapshot) {
    if (!this.settings.enabled) return
    const origins = blockingOrigins(this.settings)
    if (!origins.length) return
    const tabs = await chrome.tabs.query({ url: origins })
    for (const tab of tabs) {
      if (tab.id === undefined || !tab.url) continue
      const decision = blockingDecision(
        this.settings,
        this.current().progress,
        snapshot,
        tab.url,
        tab.id,
        this.grants,
      )
      if (decision.mode === 'allow') continue
      // Re-read before replacing a page; the user may have navigated during the sweep.
      try {
        const latest = await chrome.tabs.get(tab.id)
        if (latest.url !== tab.url || (latest.pendingUrl && latest.pendingUrl !== tab.url)) continue
        await chrome.tabs.update(tab.id, { url: `${this.page}#${tab.url}` })
      } catch {
        /* Tabs can close between query and update. */
      }
    }
  }

  private async validateSender(sender: chrome.runtime.MessageSender, input: string) {
    const url = validatedDestination(input)
    if (
      sender.id !== chrome.runtime.id ||
      sender.tab?.id === undefined ||
      sender.frameId !== 0 ||
      !sender.documentId ||
      !sender.url?.startsWith(`${this.page}#`)
    )
      throw new Error('Open this action from the blocked page')
    if (validatedDestination(sender.url.slice(this.page.length + 1)) !== url)
      throw new Error('The destination no longer matches this tab')

    // Authenticate the live extension document, not tab.url, which may be
    // unavailable or lag behind a redirect. No broad tabs permission is needed.
    const contexts = await chrome.runtime.getContexts({
      contextTypes: ['TAB' as chrome.runtime.ContextType],
      documentIds: [sender.documentId],
      tabIds: [sender.tab.id],
      frameIds: [0],
    })
    const current = contexts.find(
      (context) =>
        context.documentId === sender.documentId &&
        context.tabId === sender.tab!.id &&
        context.frameId === 0 &&
        context.documentUrl === sender.url,
    )
    if (!current)
      throw new Error('This blocked page is no longer active. Reopen the site and try again.')
    const tab = await chrome.tabs.get(sender.tab.id)
    if (tab.pendingUrl && tab.pendingUrl !== current.documentUrl)
      throw new Error('The tab is navigating. Try again.')
    return { url, tabId: sender.tab.id }
  }

  async inspect(sender: chrome.runtime.MessageSender, input: string): Promise<BlockedStatus> {
    const { url, tabId } = await this.validateSender(sender, input)
    const decision = blockingDecision(
      this.settings,
      this.current().progress,
      this.snapshot(),
      url,
      tabId,
      this.grants,
    )
    return {
      ...this.status,
      mode: decision.mode,
      list: 'match' in decision ? (decision.match.listId as BlockingMode) : null,
      gated: gatedLists(this.settings, this.current().progress, url).length > 0,
    }
  }

  async continue(sender: chrome.runtime.MessageSender, input: string) {
    await this.sync()
    if (this.error) throw new Error(this.error)
    const { url, tabId } = await this.validateSender(sender, input)
    const snapshot = this.snapshot()
    const decision = blockingDecision(
      this.settings,
      this.current().progress,
      snapshot,
      url,
      tabId,
      this.grants,
    )
    if (gatedLists(this.settings, this.current().progress, url).length || decision.mode === 'hard')
      throw new Error('This site is still blocked')
    if (decision.mode === 'soft') {
      const grant = createGrant({
        id: crypto.randomUUID(),
        url,
        policy: policyForUrl(snapshot.policy, url),
        context: { ...snapshot.context, tabId },
        durationMs: this.settings.bypassMinutes * 60_000,
      })
      this.grants.push(grant)
      this.previous = snapshot
      await this.sync()
      if (this.error) {
        this.grants = this.grants.filter((item) => item.id !== grant.id)
        const failure = this.error
        await this.persistRuntime(snapshot)
        await this.sync()
        throw new Error(failure)
      }
    }
    await this.validateSender(sender, input)
    await chrome.tabs.update(tabId, { url })
  }
}
