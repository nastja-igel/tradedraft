import {beforeEach, describe, expect, it} from 'vitest'
import {scenario as s} from '../config/scenario'
import {type Choice, type Draft, effect, fresh, restore, stages, storageKey, withEvent} from './draft'
import {EVENT_CAP} from './research-data'

const acceptAll = (): Draft => ({
  choices: Object.fromEntries(s.trades.map((trade) => [trade.id, {action: 'accept', amount: Math.abs(trade.delta)}])) as Draft['choices'],
  max: stages.length - 1,
  done: true,
  events: []
})
const save = (d: unknown) => localStorage.setItem(storageKey, JSON.stringify(d))

beforeEach(() => localStorage.clear())

describe('restore', () => {
  it('returns a fresh draft when nothing is saved', () => {
    expect(restore()).toEqual(fresh())
  })
  it('returns a fresh draft on broken JSON', () => {
    localStorage.setItem(storageKey, '{oops')
    expect(restore()).toEqual(fresh())
  })
  it('rejects an out-of-range step counter', () => {
    save({...acceptAll(), max: stages.length})
    expect(restore()).toEqual(fresh())
  })
  it('rejects choices for unknown trades or unknown actions', () => {
    const d = acceptAll()
    save({...d, choices: {...d.choices, mars: {action: 'accept', amount: 10}}})
    expect(restore()).toEqual(fresh())
    save({...d, choices: {...d.choices, atlas: {action: 'yolo', amount: 10}}})
    expect(restore()).toEqual(fresh())
  })
  it('rejects a finished draft that is missing decisions', () => {
    const d = acceptAll()
    delete d.choices[s.trades[0].id]
    save(d)
    expect(restore()).toEqual(fresh())
  })
  it('restores a valid finished draft', () => {
    const d = acceptAll()
    save(d)
    const r = restore()
    expect(r.done).toBe(true)
    expect(r.choices[s.trades[0].id]).toEqual({action: 'accept', amount: 300})
  })
  it('migrates drafts saved before the North limit existed', () => {
    save(acceptAll())
    expect(restore().northLimit).toBe(5)
  })
  it('keeps an explicitly saved North limit', () => {
    save({...acceptAll(), northLimit: null})
    expect(restore().northLimit).toBeNull()
  })
  it('keeps "no North limit" for a run saved and reloaded mid-way', () => {
    // A fresh run stores northLimit: null, so a reload must not turn it into 5%.
    save({...fresh(), max: 2})
    expect(restore().northLimit).toBeNull()
  })
  it('restores runs that ended without trades', () => {
    save({...fresh(), max: stages.length - 1, done: true, outcome: 'keep'})
    expect(restore().outcome).toBe('keep')
    save({...fresh(), max: stages.length - 1, done: true, outcome: 'limit', atlasLimit: 30})
    expect(restore().atlasLimit).toBe(30)
  })
  it('treats older finished drafts as trade runs and rejects unknown outcomes', () => {
    save(acceptAll())
    expect(restore().outcome).toBe('trades')
    save({...acceptAll(), outcome: 'moon'})
    expect(restore()).toEqual(fresh())
  })
  it('drops invalid research records but keeps the draft', () => {
    save({...acceptAll(), own: {choice: 'yolo', amount: null, confidence: 9, at: 1}, post: {guides: ['ai'], ownership: 3, at: 1}})
    const r = restore()
    expect(r.own).toBeUndefined()
    expect(r.post).toEqual({guides: ['ai'], ownership: 3, at: 1})
    expect(r.done).toBe(true)
  })
})

describe('withEvent', () => {
  it('appends timestamped events and caps the log', () => {
    let d = fresh()
    for (let i = 0; i < EVENT_CAP + 20; i++) d = withEvent(d, 'view', String(i))
    expect(d.events).toHaveLength(EVENT_CAP)
    expect(d.events![EVENT_CAP - 1].key).toBe(String(EVENT_CAP + 19))
  })
})

describe('effect', () => {
  const atlas = s.trades[0] // delta -300 (sell)
  const north = s.trades[1] // delta +200 (buy)
  it('counts accept and edit, ignores reject and later', () => {
    const c = (action: Choice['action'], amount: number): Choice => ({action, amount})
    expect(effect(atlas, c('accept', 300))).toBe(-300)
    expect(effect(north, c('edit', 150))).toBe(150)
    expect(effect(atlas, c('reject', 0))).toBe(0)
    expect(effect(north, c('later', 0))).toBe(0)
    expect(effect(atlas, undefined)).toBe(0)
  })
})
