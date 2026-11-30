import {lang, money, t} from '../config/i18n'
import type {Trade} from '../config/scenario'
import {type Choice, direction, effect} from './draft'
import type {OwnDecision} from './research-data'

/* Own-first mode: what changed between the plan made before the AI idea and the final choice.
   Pure strings, so the comparison logic is unit-tested; ChangeCard in main.tsx only renders it. */
export type ChangeSummary = {final: string; idea: string; aiAll: boolean; moved: string[]; verdict: string}

const word = (trade: Trade, i: number) => (i && lang === 'en' ? direction(trade).toLowerCase() : direction(trade))
const list = (items: Trade[], value: (trade: Trade) => number) =>
  items
    .filter((trade) => value(trade) !== 0)
    .map((trade, i) => word(trade, i) + ' ' + trade.name + ' ' + money(Math.abs(value(trade))))
    .join(', ')

/** One-line result for the journal: what the investor ordered, what the AI suggested, and whether they match. */
export function journalSummary(trades: Trade[], c: Record<string, Choice | undefined>) {
  const final = list(trades, (trade) => effect(trade, c[trade.id])) || t('No orders', 'Keine Orders')
  const idea = list(trades, (trade) => trade.delta)
  const same = trades.every((trade) => effect(trade, c[trade.id]) === trade.delta)
  return {final, idea, same}
}

export function summarizeChange(own: OwnDecision, trades: Trade[], c: Record<string, Choice | undefined>): ChangeSummary {
  const amountOf = (trade: Trade) => effect(trade, c[trade.id])
  const sale = -amountOf(trades[0])
  const buys = trades.slice(1).filter((trade) => amountOf(trade) > 0)
  const none = t('No orders', 'Keine Orders')
  const final = list(trades, amountOf) || none
  const idea = list(trades, (trade) => trade.delta)
  const aiAll = trades.every((trade) => c[trade.id]?.action === 'accept')
  const moved: string[] = []
  if (own.choice === 'keep') {
    if (sale > 0 || buys.length) moved.push(t('placed orders instead of keeping the portfolio as it is', 'Orders erteilt, statt das Portfolio unverändert zu lassen'))
  }
  if (own.choice === 'sell' || own.choice === 'rebalance') {
    if (sale <= 0) moved.push(t('dropped the Atlas sale', 'auf den Verkauf von Atlas verzichtet'))
    else if (own.amount && Math.abs(sale - own.amount) >= 1) moved.push(t('sale amount ', 'Verkaufsbetrag ') + money(own.amount) + ' → ' + money(sale))
    if (own.choice === 'sell' && buys.length) moved.push(t('added an ETF purchase', 'einen ETF-Kauf hinzugefügt'))
    if (own.choice === 'rebalance' && sale > 0 && !buys.length) moved.push(t('did not buy ETFs', 'keine ETFs gekauft'))
  }
  const verdict =
    own.choice === 'unsure'
      ? aiAll
        ? t('You were undecided before the AI idea and accepted it in full.', 'Vor der KI-Idee warst du unentschieden und hast sie vollständig übernommen.')
        : final === none
          ? t('You were undecided before the AI idea and in the end kept the portfolio as it is.', 'Vor der KI-Idee warst du unentschieden und hast das Portfolio am Ende unverändert gelassen.')
          : t('You were undecided before the AI idea and accepted part of it.', 'Vor der KI-Idee warst du unentschieden und hast sie teilweise übernommen.')
      : moved.length
        ? t('After the AI idea you changed your plan: ', 'Nach der KI-Idee hast du deinen Plan geändert: ') + moved.join('; ') + '.'
        : t('The result matches your plan before the AI.', 'Das Ergebnis entspricht deinem Plan vor der KI.')
  return {final, idea, aiAll, moved, verdict}
}
