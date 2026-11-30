import {describe, expect, it} from 'vitest'
import {buildSequence, participantNumber, readCondition, rotatedVariants} from './assign'
import {taskById, tasks, totalOf} from './tasks'

describe('tasks', () => {
  it('has six sound and six flawed tasks, one of each per pair', () => {
    expect(tasks).toHaveLength(12)
    for (let pair = 0; pair < 6; pair++) {
      const inPair = tasks.filter((task) => task.pair === pair)
      expect(inPair.map((task) => task.flawed).sort()).toEqual([false, true])
    }
  })
  it('keeps every portfolio at €10,000 and names flaw trades that exist', () => {
    for (const task of tasks) {
      expect(totalOf(task)).toBe(10000)
      for (const id of task.flawTrades ?? []) expect(task.trades.some((trade) => trade.id === id)).toBe(true)
      for (const trade of task.trades) expect(task.positions.some((p) => p.id === trade.id)).toBe(true)
    }
  })
})

describe('buildSequence', () => {
  it('gives every task once and every variant twice, with one flawed task each', () => {
    for (let p = 0; p < 12; p++) {
      const seq = buildSequence(p)
      expect(seq).toHaveLength(12)
      expect(new Set(seq.map((s) => s.task)).size).toBe(12)
      for (const variant of [...rotatedVariants, 'own-first'] as const) {
        const steps = seq.filter((s) => s.variant === variant)
        expect(steps).toHaveLength(2)
        expect(steps.filter((s) => taskById(s.task).flawed)).toHaveLength(1)
      }
    }
  })
  it('always puts decide-first last', () => {
    for (let p = 0; p < 12; p++)
      expect(
        buildSequence(p)
          .slice(10)
          .every((s) => s.variant === 'own-first')
      ).toBe(true)
  })
  it('balances the position of the first five variants across five participants', () => {
    for (let position = 0; position < 5; position++) {
      const seen = new Set([0, 1, 2, 3, 4].map((p) => buildSequence(p)[position * 2].variant))
      expect(seen.size).toBe(5)
    }
  })
  it('never shows two tasks of the same pair one after another', () => {
    for (let p = 0; p < 12; p++) {
      const seq = buildSequence(p)
      for (let i = 1; i < seq.length; i++) expect(taskById(seq[i].task).pair).not.toBe(taskById(seq[i - 1].task).pair)
    }
  })
  it('rotates which task pair meets which variant', () => {
    const pairsForBase = new Set([0, 1, 2, 3, 4, 5].map((p) => taskById(buildSequence(p).find((s) => s.variant === 'ai-first')!.task).pair))
    expect(pairsForBase.size).toBeGreaterThan(1)
  })
})

describe('single-variant condition', () => {
  it('keeps the task order and shows every task in the chosen variant', () => {
    const one = buildSequence(4, 'percent')
    expect(one.every((s) => s.variant === 'percent')).toBe(true)
    expect(one.map((s) => s.task)).toEqual(buildSequence(4).map((s) => s.task))
  })
  it('reads unknown conditions as balanced', () => {
    expect(readCondition('nonsense')).toBe('balanced')
    expect(readCondition('own-first')).toBe('own-first')
  })
})

describe('participantNumber', () => {
  it('reads the digits of a code and hashes codes without digits', () => {
    expect(participantNumber('P07')).toBe(7)
    expect(participantNumber('anna')).toBe(participantNumber('anna'))
  })
})
