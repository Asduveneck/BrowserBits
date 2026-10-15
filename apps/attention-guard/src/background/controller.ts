import { nextTransition } from '@browserbits/blocker-core'
import {
  DEFAULT_RUNTIME,
  DEFAULT_SETTINGS,
  decisionForUrl,
  originsFor,
  parseRuntime,
  parseSettings,
  snapshot,
  statusFor,
  targetKey,
} from '../lib/model'
import type { RuntimeState, Settings, Status } from '../lib/model'
import { diffRules, validatedDestination } from '@browserbits/blocker-dnr'
import { dnrRules } from './rules'

export const TRANSITION_ALARM = 'attention-guard-transition'
const SETTINGS_KEY = 'attentionGuardSettings'
const RUNTIME_KEY = 'attentionGuardRuntime'
const ACCESS_MINUTES = new Set([5, 10, 15])

export class AttentionGuardController {
  private settings: Settings = DEFAULT_SETTINGS
  private runtime: RuntimeState = DEFAULT_RUNTIME
  private error: string | null = null
  private published = ''
  private checkedRegexes = new Set<string>()

  private get blockedPage() {
    return chrome.runtime.getURL('blocked.html')
  }

  get status(): Status {
    return statusFor(this.settings, this.runtime, Date.now(), this.error)
  }

  async initialize() {
    const stored = await chrome.storage.local.get([SETTINGS_KEY, RUNTIME_KEY])
    if (stored[SETTINGS_KEY]) this.settings = parseSettings(stored[SETTINGS_KEY])
    this.runtime = parseRuntime(stored[RUNTIME_KEY], Date.now())
    await this.sync()
  }

  private async preflight(rules: chrome.declarativeNetRequest.Rule[], settings: Settings) {
    const origins = settings.enabled ? originsFor(settings) : []
    if (origins.length && !(await chrome.permissions.contains({ origins }))) {
      throw new Error('Site access is missing. Open Settings and save the rules to grant access.')
    }
    const dnr = chrome.declarativeNetRequest
    if (rules.length > dnr.MAX_NUMBER_OF_DYNAMIC_RULES) {
      throw new Error('Too many blocking rules. Remove some sites.')
    }
    if (rules.length > dnr.MAX_NUMBER_OF_REGEX_RULES) {
      throw new Error('Too many site patterns for Chrome’s regex limit.')
    }
    for (const rule of rules) {
      const regex = rule.condition.regexFilter
      if (!regex || this.checkedRegexes.has(regex)) continue
      const result = await dnr.isRegexSupported({
        regex,
        isCaseSensitive: true,
        requireCapturing: true,
      })
      if (!result.isSupported) {
        throw new Error(
          `Chrome cannot enforce a site rule: ${result.reason ?? 'unsupported regex'}`,
        )
      }
      this.checkedRegexes.add(regex)
    }
  }

  private async apply(rules: chrome.declarativeNetRequest.Rule[]) {
    const previous = await chrome.declarativeNetRequest.getDynamicRules()
    const diff = diffRules(previous, rules)
    if (diff.removeRuleIds.length || diff.addRules.length) {
      await chrome.declarativeNetRequest.updateDynamicRules(diff)
    }
  }

  async saveSettings(input: unknown) {
    const candidate = parseSettings(input)
    const current = snapshot(candidate, this.runtime, Date.now())
    const rules = dnrRules(current, this.blockedPage)
    await this.preflight(rules, candidate)
    await this.apply(rules)
    this.settings = candidate
    const validTargets = new Set(candidate.rules.map((rule) => targetKey(rule.target)))
    this.runtime = {
      ...this.runtime,
      overrides: this.runtime.overrides.filter((entry) => validTargets.has(entry.targetKey)),
    }
    await chrome.storage.local.set({
      [SETTINGS_KEY]: this.settings,
      [RUNTIME_KEY]: this.runtime,
    })
    await this.sync()
    return this.status
  }

  async setEnabled(enabled: boolean) {
    return this.saveSettings({ ...this.settings, enabled })
  }

  async startDeepWork(durationMinutes: number) {
    if (!Number.isSafeInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 480) {
      throw new Error('Deep Work must last between 5 minutes and 8 hours')
    }
    this.runtime = {
      ...this.runtime,
      deepWorkEndsAt: Date.now() + durationMinutes * 60_000,
    }
    await chrome.storage.local.set({ [RUNTIME_KEY]: this.runtime })
    await this.sync()
    return this.status
  }

  async stopDeepWork() {
    this.runtime = { ...this.runtime, deepWorkEndsAt: null }
    await chrome.storage.local.set({ [RUNTIME_KEY]: this.runtime })
    await this.sync()
    return this.status
  }

  private async allowRule(ruleId: string, durationMinutes: number) {
    if (!ACCESS_MINUTES.has(durationMinutes)) throw new Error('Choose 5, 10, or 15 minutes')
    const rule = this.settings.rules.find((entry) => entry.id === ruleId)
    if (!rule) throw new Error('That blocking rule no longer exists')
    const key = targetKey(rule.target)
    const override = {
      id: crypto.randomUUID(),
      targetKey: key,
      expiresAt: Date.now() + durationMinutes * 60_000,
    }
    this.runtime = {
      ...this.runtime,
      overrides: [...this.runtime.overrides.filter((entry) => entry.targetKey !== key), override],
    }
    await chrome.storage.local.set({ [RUNTIME_KEY]: this.runtime })
    await this.sync()
    return this.status
  }

  async temporarilyAllow(ruleId: string, durationMinutes: number) {
    return this.allowRule(ruleId, durationMinutes)
  }

  private async validateBlockedSender(sender: chrome.runtime.MessageSender, input: string) {
    const url = validatedDestination(input)
    if (
      sender.id !== chrome.runtime.id ||
      sender.tab?.id === undefined ||
      sender.frameId !== 0 ||
      !sender.documentId ||
      !sender.url?.startsWith(`${this.blockedPage}#`)
    ) {
      throw new Error('Open this action from the Attention Guard blocked page')
    }
    if (validatedDestination(sender.url.slice(this.blockedPage.length + 1)) !== url) {
      throw new Error('The destination no longer matches this tab')
    }
    const contexts = await chrome.runtime.getContexts({
      contextTypes: ['TAB' as chrome.runtime.ContextType],
      documentIds: [sender.documentId],
      tabIds: [sender.tab.id],
      frameIds: [0],
    })
    if (!contexts.some((context) => context.documentUrl === sender.url)) {
      throw new Error('This blocked page is no longer active')
    }
    return { url, tabId: sender.tab.id }
  }

  async inspectBlocked(sender: chrome.runtime.MessageSender, input: string) {
    const { url } = await this.validateBlockedSender(sender, input)
    const current = snapshot(this.settings, this.runtime, Date.now())
    const decision = decisionForUrl(url, current)
    return {
      status: this.status,
      blockedRuleId: decision.mode === 'hard' ? decision.match.listId : undefined,
    }
  }

  async continueBlocked(
    sender: chrome.runtime.MessageSender,
    input: string,
    durationMinutes: number,
  ) {
    await this.sync()
    const { url, tabId } = await this.validateBlockedSender(sender, input)
    const decision = decisionForUrl(url, snapshot(this.settings, this.runtime, Date.now()))
    if (decision.mode === 'hard') await this.allowRule(decision.match.listId, durationMinutes)
    await this.validateBlockedSender(sender, input)
    await chrome.tabs.update(tabId, { url })
    return this.status
  }

  private async sweep() {
    if (!this.settings.enabled) return
    const origins = originsFor(this.settings)
    if (!origins.length || !(await chrome.permissions.contains({ origins }))) return
    const current = snapshot(this.settings, this.runtime, Date.now())
    const tabs = await chrome.tabs.query({ url: origins })
    for (const tab of tabs) {
      if (tab.id === undefined || !tab.url) continue
      if (decisionForUrl(tab.url, current).mode !== 'hard') continue
      try {
        const latest = await chrome.tabs.get(tab.id)
        if (latest.url !== tab.url || (latest.pendingUrl && latest.pendingUrl !== tab.url)) continue
        await chrome.tabs.update(tab.id, { url: `${this.blockedPage}#${tab.url}` })
      } catch {
        // Tabs can disappear while the sweep is running.
      }
    }
  }

  async sync() {
    try {
      const now = Date.now()
      const current = snapshot(this.settings, this.runtime, now)
      this.runtime = current.runtime
      await chrome.storage.local.set({ [RUNTIME_KEY]: this.runtime })
      const rules = dnrRules(current, this.blockedPage)
      await this.preflight(rules, this.settings)
      await this.apply(rules)
      await this.sweep()
      const wakeAt = Math.min(
        current.runtime.deepWorkEndsAt ?? Infinity,
        ...current.runtime.overrides.map((entry) => entry.expiresAt),
        nextTransition(current.policy, current.context)?.at ?? Infinity,
      )
      if (Number.isFinite(wakeAt)) {
        await chrome.alarms.create(TRANSITION_ALARM, { when: wakeAt })
      } else {
        await chrome.alarms.clear(TRANSITION_ALARM)
      }
      this.error = null
    } catch (error) {
      this.error = error instanceof Error ? error.message : String(error)
    }
    await this.publish()
  }

  private async publish() {
    const status = JSON.stringify(this.status)
    if (status === this.published) return
    this.published = status
    await chrome.runtime
      .sendMessage({ type: 'STATUS_CHANGED', status: this.status })
      .catch(() => {})
  }
}
