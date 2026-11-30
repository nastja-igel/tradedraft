import {beforeEach, describe, expect, it, vi} from 'vitest'

describe('i18n', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.resetModules()
  })
  it('defaults to English formatting', async () => {
    const {lang, money, pc, pp} = await import('../config/i18n')
    expect(lang).toBe('en')
    expect(money(1850)).toBe('€1,850')
    expect(money(-5)).toBe('−€5')
    expect(pc(18.5)).toBe('18.5%')
    expect(pp(1.5)).toBe('1.5 pp')
  })
  it('honours the saved German choice', async () => {
    localStorage.setItem('td-lang', 'de')
    const {lang, money, pc, pp, t} = await import('../config/i18n')
    const spaces = (v: string) => v.replace(/[\u00a0\u202f\u200b]/g, ' ')
    expect(lang).toBe('de')
    expect(spaces(money(1850))).toBe('1.850 €')
    expect(spaces(pc(18.5))).toBe('18,5 %')
    expect(spaces(pp(1.5))).toBe('1,5 Pp.')
    expect(t('Accept', 'Annehmen')).toBe('Annehmen')
  })
  it('ignores a saved value that is not a language', async () => {
    localStorage.setItem('td-lang', 'fr')
    const {lang} = await import('../config/i18n')
    expect(lang).toBe('en')
  })
})
