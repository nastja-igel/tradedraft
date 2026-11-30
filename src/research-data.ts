/* Research record types and their validation, shared by the UI (research.tsx)
   and the saved draft (draft.ts). No JSX here, so the logic stays unit-testable. */

/* What the investor planned before seeing the AI idea (mode 'own-first'). */
export type OwnChoice = 'keep' | 'sell' | 'rebalance' | 'unsure'
export type OwnDecision = {choice: OwnChoice; amount: number | null; confidence: number; at: number}
/* Answers after the decision, asked in every mode. */
export type Guide = 'own' | 'ai' | 'limit' | 'data' | 'gut'
export type Authorship = {guides: Guide[]; ownership: number; at: number}
/* Timestamped log, same idea as the trial events in Shore Control. */
export type LogEvent = {t: number; type: string; key?: string}

/** The event log keeps at most this many entries; older ones are dropped. */
export const EVENT_CAP = 300

const ownChoices: readonly OwnChoice[] = ['keep', 'sell', 'rebalance', 'unsure']
const guideKeys: readonly Guide[] = ['own', 'ai', 'limit', 'data', 'gut']

export const validEvent = (e: unknown): e is LogEvent => !!e && typeof e === 'object' && Number.isFinite((e as LogEvent).t) && typeof (e as LogEvent).type === 'string'

export function readOwn(v: unknown): OwnDecision | undefined {
  const o = v as OwnDecision
  if (!o || !ownChoices.includes(o.choice) || !Number.isInteger(o.confidence) || o.confidence < 1 || o.confidence > 5) return undefined
  if (o.amount !== null && !(Number.isFinite(o.amount) && o.amount > 0)) return undefined
  return o
}
export function readAuthorship(v: unknown): Authorship | undefined {
  const a = v as Authorship
  if (!a || !Array.isArray(a.guides) || !a.guides.every((g) => guideKeys.includes(g)) || !Number.isInteger(a.ownership) || a.ownership < 1 || a.ownership > 7) return undefined
  return a
}
export const readEvents = (v: unknown): LogEvent[] => (Array.isArray(v) ? v.filter(validEvent).slice(-EVENT_CAP) : [])
