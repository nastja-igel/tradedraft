// Interface language: English or German. One choice for the landing and the prototype:
// ?lang=en|de wins, otherwise the last choice saved on this device, otherwise English.
export type Lang = 'en' | 'de'
export const langs: readonly Lang[] = ['en', 'de']
export const langStorageKey = 'td-lang' // src/landing.ts repeats this key on purpose; see the comment there

function detect(): Lang {
  const asked = new URLSearchParams(location.search).get('lang')
  if (asked === 'en' || asked === 'de') {
    try {
      localStorage.setItem(langStorageKey, asked)
    } catch {
      /* storage may be blocked */
    }
    return asked
  }
  try {
    const saved = localStorage.getItem(langStorageKey)
    if (saved === 'en' || saved === 'de') return saved
  } catch {
    /* storage may be blocked */
  }
  return 'en'
}
export const lang: Lang = detect()
const locale = lang === 'de' ? 'de-DE' : 'en-IE'

/** Pick the string for the current language. Both versions stay side by side in the code. */
export const t = (en: string, de: string) => (lang === 'de' ? de : en)

/** Number in the current locale: 18.5 / 18,5; 10,000 / 10.000. */
export const num = (n: number, digits = 2) => n.toLocaleString(locale, {maximumFractionDigits: digits})

/** Euro amount: €1,850 in English, 1.850 € in German. */
export const money = (n: number, digits = 2) => {
  const sign = n < 0 ? '−' : ''
  const abs = num(Math.abs(n), digits)
  return lang === 'de' ? sign + abs + ' €' : sign + '€' + abs
}

/** Percentage: 18.5% / 18,5 %. */
export const pc = (n: number) => num(n) + (lang === 'de' ? ' %' : '%')

/** Percentage points: pp / Pp. */
export const pp = (n: number) => num(n) + (lang === 'de' ? ' Pp.' : ' pp')

/** Short date in the current locale. */
export const shortDate = (ms: number) => new Intl.DateTimeFormat(locale, {day: 'numeric', month: 'short', timeZone: 'UTC'}).format(ms)

if (typeof document !== 'undefined') document.documentElement.lang = lang
