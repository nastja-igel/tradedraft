import {describe, expect, it} from 'vitest'
import {materialsVersion} from '../config/materials'
import {scenario as s} from '../config/scenario'
import type {Draft} from './draft'
import {buildRecord} from './export'

const meta = {scenario: 'rebalance-01', participant: 'P07', hint: 'percent', entry: 'manual', lang: 'en' as const}

describe('buildRecord', () => {
  it('turns a finished trade run into a record with relative event times', () => {
    const draft: Draft = {
      choices: {atlas: {action: 'edit', amount: 250}, north: {action: 'reject', amount: 0}, line: {action: 'later', amount: 0}},
      max: 4,
      done: true,
      outcome: 'trades',
      northLimit: null,
      events: [
        {t: 1000, type: 'enter', key: 'manual'},
        {t: 4500, type: 'view', key: 'idea'},
        {t: 12000, type: 'confirm', key: '1'}
      ]
    }
    const r = buildRecord(draft, s.trades, meta)
    expect(r.participant).toBe('P07')
    expect(r.materials).toBe(materialsVersion)
    expect(r.durationS).toBe(11)
    expect(r.events.map((e) => e.s)).toEqual([0, 3.5, 11])
    expect(r.trades).toEqual([
      {trade: 'atlas', aiAmount: -300, action: 'edit', amount: -250},
      {trade: 'north', aiAmount: 200, action: 'reject', amount: 0},
      {trade: 'line', aiAmount: 100, action: 'later', amount: 0}
    ])
    expect(r.limits).toEqual({atlas: 20, north: null})
  })
  it('records a run that ended without trades and has no end yet', () => {
    const r = buildRecord({choices: {}, max: 0, done: false, events: []}, s.trades, {...meta, participant: null})
    expect(r.started).toBeNull()
    expect(r.durationS).toBeNull()
    expect(r.trades.every((x) => x.action === null)).toBe(true)
  })
})
