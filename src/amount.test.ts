import {describe, expect, it} from 'vitest'
import {parseAmount} from './amount'

describe('parseAmount', () => {
  it('accepts plain integers and both decimal separators', () => {
    expect(parseAmount('250')).toBe(250)
    expect(parseAmount('250,5')).toBe(250.5)
    expect(parseAmount('250.50')).toBe(250.5)
    expect(parseAmount('0.01')).toBe(0.01)
  })
  it('rejects zero, negatives and non-numbers', () => {
    expect(parseAmount('0')).toBeNull()
    expect(parseAmount('0.00')).toBeNull()
    expect(parseAmount('-5')).toBeNull()
    expect(parseAmount('abc')).toBeNull()
    expect(parseAmount('')).toBeNull()
  })
  it('rejects more than two decimals and thousand separators', () => {
    expect(parseAmount('1.234')).toBeNull()
    expect(parseAmount('1 000')).toBeNull()
    expect(parseAmount('1.000,50')).toBeNull()
  })
  it('ignores surrounding whitespace', () => {
    expect(parseAmount(' 250 ')).toBe(250)
  })
})
