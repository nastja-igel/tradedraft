import {t} from './i18n'

const params = new URLSearchParams(location.search)
const requestedEntry = params.get('entry')
export const entryMode = requestedEntry === 'breach' || requestedEntry === 'notice' ? requestedEntry : 'manual'
export const entryModes = ['manual', 'notice', 'breach'] as const
// How the AI hint is presented — the six study variants. The trades are the same in all of them.
// 'ai-first' is the base idea; 'words', 'percent' and 'frequency' add the AI's confidence in three formats;
// 'layered' adds an explanation opened one layer at a time; 'own-first' asks for the investor's own plan first.
export const hintModes = ['ai-first', 'words', 'percent', 'frequency', 'layered', 'own-first'] as const
export type HintMode = (typeof hintModes)[number]
const requestedHint = params.get('hint')
export const hintMode: HintMode = (hintModes as readonly string[]).includes(requestedHint ?? '') ? (requestedHint as HintMode) : 'ai-first'
// Study mode: a participant code in the link (?pid=P07) hides the demo settings and tags the exported record.
const requestedPid = (params.get('pid') ?? '').trim()
export const participant: string | null = /^[A-Za-z0-9_-]{1,24}$/.test(requestedPid) ? requestedPid : null
// Shares of the trades a month ago, in percent — the drift the case is about.
export const previousShares = [16, 4, 5]
// Balance of the second, cash-only demo portfolio on the hub screen.
export const reserve = 3200
export const scenario = {
  id:
    'rebalance-01' +
    (requestedEntry && ['manual', 'notice', 'breach'].includes(requestedEntry) ? '-' + entryMode : '') +
    (hintMode === 'own-first' ? '-own' : hintMode === 'ai-first' ? '' : '-' + hintMode) +
    (participant ? '-' + participant : ''),
  total: 10000,
  previousTotal: 9660,
  cash: 1500,
  other: entryMode === 'breach' ? 5450 : 5700,
  horizon: t('3 years', '3 Jahre'),
  // Fictional assets. Names are brands and stay the same in every language.
  trades: [
    {id: 'atlas', name: 'Atlas', kind: t('Stock', 'Aktie'), holding: entryMode === 'breach' ? 2100 : 1850, limit: 20, delta: -300, color: '#8fdcb8'},
    {id: 'north', name: 'North', kind: 'ETF', holding: 400, limit: 5, delta: 200, color: '#83aeca'},
    {id: 'line', name: 'Line', kind: 'ETF', holding: 550, limit: 10, delta: 100, color: '#dca970'}
  ]
}
export type Trade = Omit<(typeof scenario.trades)[number], 'limit'> & {limit: number | null}
