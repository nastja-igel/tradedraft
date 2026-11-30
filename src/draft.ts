import {t} from '../config/i18n'
import {scenario as s, type Trade} from '../config/scenario'
import {type Authorship, EVENT_CAP, type LogEvent, type OwnDecision, readAuthorship, readEvents, readOwn} from './research-data'

/* The run of the prototype, saved in localStorage between visits. */
export const stages: string[] = ['portfolio', 'idea', 'decision', 'review', 'journal']
export type Action = 'accept' | 'edit' | 'reject' | 'later'
export const actions: readonly Action[] = ['accept', 'edit', 'reject', 'later']
export type Choice = {action: Action; amount: number}
/** How the run ended: decisions on the AI trades, keeping the portfolio, or only changing the limit. */
export type Outcome = 'trades' | 'keep' | 'limit'
export const outcomes: readonly Outcome[] = ['trades', 'keep', 'limit']
export type Draft = {
  choices: Record<string, Choice | undefined>
  max: number
  done: boolean
  outcome?: Outcome
  hintSeen?: boolean
  northLimit?: number | null
  atlasLimit?: number
  own?: OwnDecision
  post?: Authorship
  events?: LogEvent[]
}

export const storagePrefix = 'tradedraft:'
export const storageKey = storagePrefix + s.id + ':v1'

// northLimit is stored explicitly as null: "no limit for North" is the scenario's starting point,
// so the base AI idea (North 4% → 6%) does not breach anything.
export const fresh = (): Draft => ({choices: {}, max: 0, done: false, northLimit: null, events: []})
export const withEvent = (d: Draft, type: string, key?: string): Draft => ({...d, events: [...(d.events ?? []), {t: Date.now(), type, ...(key !== undefined ? {key} : {})}].slice(-EVENT_CAP)})

export const direction = (trade: Trade) => (trade.delta < 0 ? t('Sell', 'Verkauf') : t('Buy', 'Kauf'))
export function effect(trade: Trade, d?: Choice) {
  return d && (d.action === 'accept' || d.action === 'edit') ? d.amount * Math.sign(trade.delta) : 0
}

export function restore(): Draft {
  try {
    const d = JSON.parse(localStorage.getItem(storageKey) || 'null')
    if (!d || typeof d.choices !== 'object' || !d.choices || !Number.isInteger(d.max) || d.max < 0 || d.max > stages.length - 1 || typeof d.done !== 'boolean') return fresh()
    for (const [id, value] of Object.entries(d.choices)) {
      const c = value as Choice
      if (!c || !s.trades.some((trade) => trade.id === id) || !actions.includes(c.action) || !Number.isFinite(c.amount) || c.amount < 0) return fresh()
    }
    if (d.outcome !== undefined && !outcomes.includes(d.outcome)) return fresh()
    const outcome: Outcome | undefined = d.outcome ?? (d.done ? 'trades' : undefined)
    // A run that ended with trades needs a decision on every trade; keep and limit runs have none.
    if (d.done && outcome === 'trades' && !s.trades.every((trade) => d.choices[trade.id])) return fresh()
    return {
      ...d,
      outcome,
      // Drafts saved before the North limit existed had no key at all; they ran with a 5% limit.
      northLimit: d.northLimit === undefined && (d.max > 0 || d.done) ? 5 : (d.northLimit ?? null),
      own: readOwn(d.own),
      post: readAuthorship(d.post),
      events: readEvents(d.events)
    }
  } catch {
    return fresh()
  }
}
