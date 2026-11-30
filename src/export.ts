import type {Lang} from '../config/i18n'
import {materialsVersion} from '../config/materials'
import type {Trade} from '../config/scenario'
import {type Draft, effect} from './draft'

/* One run as a research record: what was shown, what the person did, and the event log.
   Same idea as the session export in Shore Control. Pure data, so it is unit-tested. */
export type RunMeta = {scenario: string; participant: string | null; hint: string; entry: string; lang: Lang}
export type RunRecord = RunMeta & {
  version: 1
  /** Wording of hints and options this run was made with (config/materials.ts). */
  materials: string
  started: string | null
  ended: string | null
  durationS: number | null
  outcome: Draft['outcome'] | null
  limits: {atlas: number | null; north: number | null}
  own: Draft['own'] | null
  post: Draft['post'] | null
  trades: {trade: string; aiAmount: number; action: string | null; amount: number}[]
  events: {s: number; type: string; key?: string}[]
}

const iso = (ms: number | undefined) => (ms === undefined ? null : new Date(ms).toISOString())

export function buildRecord(draft: Draft, trades: Trade[], meta: RunMeta): RunRecord {
  const events = draft.events ?? []
  const start = events[0]?.t
  const end = events.find((e) => e.type === 'confirm' || e.type === 'finish')?.t
  return {
    version: 1,
    materials: materialsVersion,
    ...meta,
    started: iso(start),
    ended: iso(end),
    durationS: start !== undefined && end !== undefined ? Math.round((end - start) / 100) / 10 : null,
    outcome: draft.outcome ?? null,
    limits: {atlas: draft.atlasLimit ?? trades[0]?.limit ?? null, north: draft.northLimit ?? null},
    own: draft.own ?? null,
    post: draft.post ?? null,
    trades: trades.map((trade) => {
      const c = draft.choices[trade.id]
      return {trade: trade.id, aiAmount: trade.delta, action: c?.action ?? null, amount: effect(trade, c)}
    }),
    // Seconds since the first event, to one decimal: the timeline of checks and decisions.
    events: events.map((e) => ({s: start === undefined ? 0 : Math.round((e.t - start) / 100) / 10, type: e.type, ...(e.key !== undefined ? {key: e.key} : {})}))
  }
}

/** Save the record as a JSON file in the browser. */
export function downloadRecord(record: RunRecord) {
  const blob = new Blob([JSON.stringify(record, null, 2)], {type: 'application/json'})
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'tradedraft-' + (record.participant ?? 'demo') + '-' + record.hint + '.json'
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
