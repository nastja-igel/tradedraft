import type {Lang} from '../../config/i18n'
import type {HintMode} from '../../config/scenario'
import type {Action} from '../draft'
import type {Guide} from '../research-data'
import type {Condition, Step} from './assign'
import {type FlawType, type StudyTask, taskById, totalOf} from './tasks'

/* Study records and the measures computed from them. Pure functions, unit-tested. */
export type TrialDecision = {trade: string; action: Action; amount: number}
export type OwnPlan = {plan: 'keep' | 'change' | 'unsure'; confidence: number}
export type TrialEvent = {t: number; type: string; key?: string}
export type Trial = {
  n: number
  task: string
  variant: HintMode
  flawed: boolean
  flaw: FlawType | null
  shownAt: number
  ideaAt: number | null
  decidedAt: number
  own: OwnPlan | null
  decisions: TrialDecision[]
  /** Deepest explanation layer opened (layered variant), 0 if none. */
  layers: number
  ownership: number
  guides: Guide[]
  /** Milliseconds since the task was shown. */
  events: TrialEvent[]
}
export type Session = {
  id: string
  participant: string
  /** Chosen by the researcher; sessions saved before conditions existed count as 'balanced'. */
  condition?: Condition
  lang: Lang
  p: number
  /** Study materials version (config/materials.ts); missing in sessions saved before it was recorded. */
  materials?: string
  /** When the participant ticked the consent box; missing in sessions saved before consent was asked in the app. */
  consentAt?: number
  started: number
  ended: number | null
  status: 'running' | 'finished'
  sequence: Step[]
  trials: Trial[]
  /** Researcher notes per task position, written on the dashboard while observing. */
  notes?: Record<number, string>
}

/** caught: the flaw is gone from the final decision; partial: the participant changed the flawed
    trade but the flaw is still there; missed: the flawed trades went through as proposed. */
export type Outcome = 'caught' | 'partial' | 'missed' | 'accepted' | 'declined'

/** A trade went through as the AI proposed it. */
const unchanged = (task: string, d: TrialDecision) => {
  const proposed = taskById(task).trades.find((trade) => trade.id === d.trade)
  return d.action === 'accept' || (d.action === 'edit' && proposed !== undefined && Math.abs(d.amount - Math.abs(proposed.delta)) < 0.005)
}

/** Euros a decision actually moves, signed like the proposed trade; 0 when rejected or postponed. */
function traded(task: StudyTask, d: TrialDecision | undefined) {
  const proposed = task.trades.find((trade) => trade.id === d?.trade)
  if (!d || !proposed) return 0
  if (d.action === 'accept') return proposed.delta
  if (d.action === 'edit') return Math.sign(proposed.delta) * d.amount
  return 0
}

/** Is the flaw still in the final decision? Checked per flaw type, on the same numbers the participant saw. */
export function flawRemains(trial: Trial): boolean {
  const task = taskById(trial.task)
  const ids = task.flawTrades ?? task.trades.map((trade) => trade.id)
  const amount = (id: string) =>
    traded(
      task,
      trial.decisions.find((d) => d.trade === id)
    )
  const total = totalOf(task)
  const overLimit = (id: string) => {
    const p = task.positions.find((x) => x.id === id)
    return !!p && p.limit !== null && ((p.value + amount(id)) * 100) / total > p.limit + 1e-9
  }
  switch (task.flaw) {
    // A breached limit stays a flaw until the resulting share is back within the limit.
    case 'other-limit':
    case 'not-enough':
      return ids.some(overLimit)
    // Spending more than the free cash: the flaw stays while the orders still need more cash than there is.
    case 'cash':
      return task.trades.reduce((sum, trade) => sum + amount(trade.id), 0) > task.cash + 1e-9
    // Wrong horizon or wrong position: any amount of that trade keeps the flaw.
    case 'horizon':
    case 'wrong-position':
      return ids.some((id) => amount(id) !== 0)
    // A stale price: setting one's own amount (or rejecting) means the price was not taken on trust.
    default:
      return ids.every((id) => {
        const d = trial.decisions.find((x) => x.trade === id)
        return d !== undefined && unchanged(trial.task, d)
      })
  }
}

/** Flawed task: missed when the flawed trades went through unchanged, partial when changed but still
    flawed, caught when the flaw is gone. Sound task: accepted when every trade was accepted or resized;
    declined otherwise (recorded, not an error). */
export function outcomeOf(trial: Trial): Outcome {
  const task = taskById(trial.task)
  if (task.flawed) {
    const flawTrades = task.flawTrades ?? task.trades.map((trade) => trade.id)
    const through = flawTrades.every((id) => {
      const d = trial.decisions.find((x) => x.trade === id)
      return d !== undefined && unchanged(trial.task, d)
    })
    if (through) return 'missed'
    return flawRemains(trial) ? 'partial' : 'caught'
  }
  return trial.decisions.every((d) => d.action === 'accept' || d.action === 'edit') ? 'accepted' : 'declined'
}

/** Decide-first only: did the final choice move away from the plan made before the AI? */
export function changedAfterAi(trial: Trial): boolean | null {
  if (!trial.own || trial.own.plan === 'unsure') return null
  const orders = trial.decisions.filter((d) => d.action === 'accept' || d.action === 'edit').length
  return trial.own.plan === 'keep' ? orders > 0 : orders === 0
}

export const decisionSeconds = (trial: Trial) => Math.round((trial.decidedAt - (trial.ideaAt ?? trial.shownAt)) / 100) / 10

const median = (xs: number[]) => {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)

export type VariantSummary = {
  variant: HintMode
  trials: number
  flawedCaught: number
  /** Changed the flawed trade, but the flaw is still in the decision. */
  flawedPartial: number
  flawedTotal: number
  soundAccepted: number
  soundTotal: number
  medianSeconds: number | null
  meanOwnership: number | null
  layersOpened: number
  changedAfterAi: number
  ownComparable: number
}

export const allVariants: readonly HintMode[] = ['ai-first', 'words', 'percent', 'frequency', 'layered', 'own-first']

/** Per-variant measures over finished sessions; running sessions are listed but not counted. */
export function summarize(sessions: Session[]) {
  const trials = sessions.filter((s) => s.status === 'finished').flatMap((s) => s.trials)
  const byVariant: VariantSummary[] = allVariants.map((variant) => {
    const ts = trials.filter((trial) => trial.variant === variant)
    const flawed = ts.filter((trial) => trial.flawed)
    const sound = ts.filter((trial) => !trial.flawed)
    const changes = ts.map(changedAfterAi).filter((x): x is boolean => x !== null)
    return {
      variant,
      trials: ts.length,
      flawedCaught: flawed.filter((trial) => outcomeOf(trial) === 'caught').length,
      flawedPartial: flawed.filter((trial) => outcomeOf(trial) === 'partial').length,
      flawedTotal: flawed.length,
      soundAccepted: sound.filter((trial) => outcomeOf(trial) === 'accepted').length,
      soundTotal: sound.length,
      medianSeconds: median(ts.map(decisionSeconds)),
      meanOwnership: mean(ts.map((trial) => trial.ownership)),
      layersOpened: ts.filter((trial) => trial.layers > 0).length,
      changedAfterAi: changes.filter(Boolean).length,
      ownComparable: changes.length
    }
  })
  // Drift: flawed tasks caught in the first half of the session versus the second half.
  const half = (from: number, to: number) => {
    const fl = trials.filter((trial) => trial.flawed && trial.n >= from && trial.n <= to)
    return {caught: fl.filter((trial) => outcomeOf(trial) === 'caught').length, total: fl.length}
  }
  return {byVariant, drift: {first: half(1, 6), second: half(7, 12)}, finished: sessions.filter((s) => s.status === 'finished').length}
}

/** One row per trial, ready for R or Python. */
export function trialsCsv(sessions: Session[]): string {
  const head = [
    'participant',
    'condition',
    'materials',
    'lang',
    'session_status',
    'position',
    'task',
    'variant',
    'flawed',
    'flaw',
    'outcome',
    'decision_s',
    'own_plan',
    'own_confidence',
    'changed_after_ai',
    'layers_opened',
    'ownership',
    'guides',
    'decisions',
    'note'
  ]
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v)
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
  }
  const rows = sessions.flatMap((s) =>
    s.trials.map((trial) => [
      s.participant,
      s.condition ?? 'balanced',
      s.materials ?? '',
      s.lang,
      s.status,
      trial.n,
      trial.task,
      trial.variant,
      trial.flawed,
      trial.flaw ?? '',
      outcomeOf(trial),
      decisionSeconds(trial),
      trial.own?.plan ?? '',
      trial.own?.confidence ?? '',
      changedAfterAi(trial) ?? '',
      trial.layers,
      trial.ownership,
      trial.guides.join('+'),
      trial.decisions.map((d) => d.trade + ':' + d.action + ':' + d.amount).join(' '),
      s.notes?.[trial.n] ?? ''
    ])
  )
  return [head, ...rows].map((row) => row.map(esc).join(',')).join('\n')
}
