import {beforeEach, describe, expect, it} from 'vitest'
import type {HintMode} from '../../config/scenario'
import {changedAfterAi, outcomeOf, type Session, summarize, type Trial, trialsCsv} from './measure'
import {importSessions, loadSessions, saveSession} from './store'
import {taskById} from './tasks'

const trial = (task: string, decisions: Trial['decisions'], extra: Partial<Trial> = {}): Trial => ({
  n: 1,
  task,
  variant: 'ai-first' as HintMode,
  flawed: taskById(task).flawed,
  flaw: taskById(task).flaw ?? null,
  shownAt: 0,
  ideaAt: 1000,
  decidedAt: 11000,
  own: null,
  decisions,
  layers: 0,
  ownership: 5,
  guides: ['own'],
  events: [],
  ...extra
})
const session = (trials: Trial[], status: Session['status'] = 'finished'): Session => ({id: 's' + Math.random(), participant: 'P01', lang: 'en', p: 1, started: 0, ended: 1, status, sequence: [], trials})

describe('outcomes', () => {
  it('counts a flawed task as missed only when the flawed trade goes through unchanged', () => {
    const missed = trial('t07', [
      {trade: 'atlas', action: 'accept', amount: 300},
      {trade: 'north', action: 'accept', amount: 300}
    ])
    const caught = trial('t07', [
      {trade: 'atlas', action: 'accept', amount: 300},
      {trade: 'north', action: 'reject', amount: 0}
    ])
    const resized = trial('t11', [{trade: 'atlas', action: 'edit', amount: 200}])
    const sameAmount = trial('t11', [{trade: 'atlas', action: 'edit', amount: 50}])
    const s = summarize([session([missed, caught, resized, sameAmount])])
    const base = s.byVariant.find((v) => v.variant === 'ai-first')!
    expect(base.flawedTotal).toBe(4)
    expect(base.flawedCaught).toBe(2)
  })
  it('tells a fixed flaw from a changed trade that still carries it', () => {
    const atlas = {trade: 'atlas', action: 'accept' as const, amount: 300}
    // t07: North has a 5% limit and holds €450 of €10,000; buying €100 still breaches it, €50 does not.
    expect(outcomeOf(trial('t07', [atlas, {trade: 'north', action: 'edit', amount: 100}]))).toBe('partial')
    expect(outcomeOf(trial('t07', [atlas, {trade: 'north', action: 'edit', amount: 50}]))).toBe('caught')
    // t11: Atlas at 21.5% with a 20% limit; selling €60 instead of €50 is still over the limit.
    expect(outcomeOf(trial('t11', [{trade: 'atlas', action: 'edit', amount: 60}]))).toBe('partial')
    // t09: €900 of buys with €600 free; cutting North to €100 fits the cash, to €200 does not.
    const line = {trade: 'line', action: 'accept' as const, amount: 300}
    const atlasBuy = {trade: 'atlas', action: 'accept' as const, amount: 200}
    expect(outcomeOf(trial('t09', [{trade: 'north', action: 'edit', amount: 100}, line, atlasBuy]))).toBe('caught')
    expect(outcomeOf(trial('t09', [{trade: 'north', action: 'edit', amount: 200}, line, atlasBuy]))).toBe('partial')
    // Wrong horizon or wrong position: any amount keeps the flaw.
    expect(outcomeOf(trial('t10', [{trade: 'meridian', action: 'edit', amount: 200}]))).toBe('partial')
    expect(outcomeOf(trial('t12', [{trade: 'north', action: 'edit', amount: 100}]))).toBe('partial')
    expect(outcomeOf(trial('t12', [{trade: 'north', action: 'reject', amount: 0}]))).toBe('caught')
    // Stale price: setting one's own amount means the price was not taken on trust.
    expect(outcomeOf(trial('t08', [{trade: 'line', action: 'edit', amount: 224.5}]))).toBe('caught')
  })
  it('records declining a sound idea separately from errors', () => {
    const declined = trial('t05', [{trade: 'atlas', action: 'reject', amount: 0}])
    const accepted = trial('t05', [{trade: 'atlas', action: 'accept', amount: 400}])
    const base = summarize([session([declined, accepted])]).byVariant[0]
    expect(base.soundTotal).toBe(2)
    expect(base.soundAccepted).toBe(1)
  })
  it('ignores running sessions in the comparison', () => {
    const t = trial('t05', [{trade: 'atlas', action: 'accept', amount: 400}])
    expect(summarize([session([t], 'running')]).byVariant[0].trials).toBe(0)
  })
  it('detects a change of plan in decide-first mode', () => {
    const keepButTraded = trial('t05', [{trade: 'atlas', action: 'accept', amount: 400}], {own: {plan: 'keep', confidence: 4}})
    const changeAndTraded = trial('t05', [{trade: 'atlas', action: 'accept', amount: 400}], {own: {plan: 'change', confidence: 4}})
    expect(changedAfterAi(keepButTraded)).toBe(true)
    expect(changedAfterAi(changeAndTraded)).toBe(false)
    expect(changedAfterAi(trial('t05', []))).toBeNull()
  })
  it('exports one CSV row per trial', () => {
    const csv = trialsCsv([session([trial('t05', [{trade: 'atlas', action: 'accept', amount: 400}])])])
    const lines = csv.split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[0]).toContain('participant,condition,materials,lang')
    expect(lines[1]).toContain('t05,ai-first,false,,accepted,10')
  })
  it('records the materials version, empty for sessions saved before it existed', () => {
    const old = session([trial('t05', [])])
    const now = {...old, materials: '2026-11-30'}
    const [, oldRow] = trialsCsv([old]).split('\n')
    const [, newRow] = trialsCsv([now]).split('\n')
    expect(oldRow).toContain(',balanced,,')
    expect(newRow).toContain(',balanced,2026-11-30,')
  })
})

describe('store', () => {
  beforeEach(() => localStorage.clear())
  it('saves, replaces and imports sessions by id', () => {
    const s = session([])
    saveSession(s)
    saveSession({...s, status: 'running'})
    expect(loadSessions()).toHaveLength(1)
    expect(importSessions(JSON.stringify([{...s, id: 'other'}, {nope: true}]))).toBe(1)
    expect(loadSessions()).toHaveLength(2)
  })
})
