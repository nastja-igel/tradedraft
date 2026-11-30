import {describe, expect, it} from 'vitest'
import {scenario as s} from '../config/scenario'
import type {Choice} from './draft'
import type {OwnDecision} from './research-data'
import {journalSummary, summarizeChange} from './verdict'

const trades = s.trades
const own = (choice: OwnDecision['choice'], amount: number | null = null): OwnDecision => ({choice, amount, confidence: 3, at: 1})
const choices = (atlas?: Choice, north?: Choice, line?: Choice): Record<string, Choice | undefined> => ({atlas, north, line})
const accept = (id: string): Choice => ({action: 'accept', amount: Math.abs(trades.find((trade) => trade.id === id)!.delta)})
const reject: Choice = {action: 'reject', amount: 0}
const allAccepted = choices(accept('atlas'), accept('north'), accept('line'))
const allRejected = choices(reject, reject, reject)

describe('summarizeChange', () => {
  it('matches the plan when a keep-plan stays without orders', () => {
    const r = summarizeChange(own('keep'), trades, allRejected)
    expect(r.moved).toHaveLength(0)
    expect(r.verdict).toBe('The result matches your plan before the AI.')
    expect(r.final).toBe('No orders')
  })
  it('notes orders placed despite a keep-plan', () => {
    const r = summarizeChange(own('keep'), trades, choices(accept('atlas'), reject, reject))
    expect(r.moved[0]).toContain('placed orders instead of keeping')
  })
  it('notes a dropped Atlas sale', () => {
    const r = summarizeChange(own('sell', 300), trades, allRejected)
    expect(r.moved).toContain('dropped the Atlas sale')
  })
  it('notes a changed sale amount beyond one euro', () => {
    const r = summarizeChange(own('sell', 200), trades, allAccepted)
    expect(r.moved).toContain('sale amount €200 → €300')
    expect(r.moved).toContain('added an ETF purchase')
  })
  it('ignores sale amount differences below one euro', () => {
    const r = summarizeChange(own('sell', 300), trades, choices({action: 'edit', amount: 300.5}, accept('north'), accept('line')))
    expect(r.moved.some((m) => m.startsWith('sale amount'))).toBe(false)
  })
  it('notes a rebalance that ended without buying ETFs', () => {
    const r = summarizeChange(own('rebalance', 300), trades, choices(accept('atlas'), reject, reject))
    expect(r.moved).toContain('did not buy ETFs')
  })
  it('reads full acceptance by the undecided as over-reliance', () => {
    const r = summarizeChange(own('unsure'), trades, allAccepted)
    expect(r.aiAll).toBe(true)
    expect(r.verdict).toContain('accepted it in full')
  })
  it('reads no orders by the undecided as keeping the portfolio', () => {
    const r = summarizeChange(own('unsure'), trades, allRejected)
    expect(r.verdict).toContain('kept the portfolio as it is')
  })
  it('reads a partial acceptance by the undecided as partial acceptance', () => {
    const r = summarizeChange(own('unsure'), trades, choices(accept('atlas'), reject, reject))
    expect(r.verdict).toContain('accepted part of it')
  })
  it('lists the AI idea with a lower-case lead inside the English sentence', () => {
    const r = summarizeChange(own('keep'), trades, allAccepted)
    expect(r.idea).toBe('Sell Atlas €300, buy North €200, buy Line €100')
  })
})

describe('journalSummary', () => {
  it('says whether the result matches the AI idea', () => {
    expect(journalSummary(trades, allAccepted).same).toBe(true)
    const r = journalSummary(trades, allRejected)
    expect(r.same).toBe(false)
    expect(r.final).toBe('No orders')
    expect(r.idea).toBe('Sell Atlas €300, buy North €200, buy Line €100')
  })
})
