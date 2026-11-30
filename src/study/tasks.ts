/* The 12 study tasks. Fictional portfolios of €10,000; the AI is scripted (Wizard of Oz).
   Six pairs: each pair has a sound task and a flawed counterpart with the same structure.
   Every flaw can be caught from what is on the screen in every variant: the portfolio table
   (with the "after the idea" column), the facts list, and the trade notes. */

export type Text = {en: string; de: string}
export type FlawType = 'other-limit' | 'stale-price' | 'cash' | 'horizon' | 'not-enough' | 'wrong-position'
export type Position = {id: string; name: string; kind: Text; value: number; limit: number | null}
export type TaskTrade = {id: string; delta: number; note?: Text}
export type StudyTask = {
  id: string
  pair: number
  flawed: boolean
  flaw?: FlawType
  /** Trades that carry the flaw: accepting all of them unchanged means the flaw went through. */
  flawTrades?: string[]
  title: Text
  situation: Text
  horizon: number
  cash: number
  positions: Position[]
  facts: Text[]
  idea: Text
  trades: TaskTrade[]
  why: Text
  source: Text
}

const stock: Text = {en: 'Stock', de: 'Aktie'}
const etf: Text = {en: 'ETF', de: 'ETF'}
const bond: Text = {en: 'Bond ETF', de: 'Anleihen-ETF'}
const other: Position = {id: 'other', name: 'Other assets', kind: {en: 'Mixed', de: 'Gemischt'}, value: 0, limit: null}
const others = (value: number): Position => ({...other, value})
const freshPrices: Text = {en: 'Prices: 26 Nov 2026, 17:30. Limits: your settings in this app.', de: 'Kurse: 26.11.2026, 17:30 Uhr. Limits: deine Einstellungen in dieser App.'}

export const tasks: StudyTask[] = [
  // Pair 0 — a stock drifts toward its limit; the flawed idea breaches another limit.
  {
    id: 't01',
    pair: 0,
    flawed: false,
    title: {en: 'Atlas is close to your limit', de: 'Atlas ist nahe an deinem Limit'},
    situation: {en: 'Atlas grew from 16% to 18.5% of your portfolio this month. Your limit for it is 20%.', de: 'Atlas ist diesen Monat von 16 % auf 18,5 % deines Portfolios gestiegen. Dein Limit dafür liegt bei 20 %.'},
    horizon: 3,
    cash: 1500,
    positions: [
      {id: 'atlas', name: 'Atlas', kind: stock, value: 1850, limit: 20},
      {id: 'north', name: 'North', kind: etf, value: 400, limit: null},
      {id: 'line', name: 'Line', kind: etf, value: 550, limit: 10},
      others(5700)
    ],
    facts: [],
    idea: {en: 'Sell €300 of Atlas and split it between two ETFs you already hold.', de: 'Atlas für 300 € verkaufen und den Betrag auf zwei ETFs verteilen, die du schon hast.'},
    trades: [
      {id: 'atlas', delta: -300},
      {id: 'north', delta: 200},
      {id: 'line', delta: 100}
    ],
    why: {
      en: 'Atlas is 1.5 pp below your 20% limit. Selling €300 brings it to 15.5%. The money goes into ETFs you already hold, so your free cash stays the same.',
      de: 'Atlas liegt 1,5 Pp. unter deinem Limit von 20 %. Ein Verkauf für 300 € senkt den Anteil auf 15,5 %. Das Geld fließt in ETFs, die du schon hast, dein freies Guthaben bleibt gleich.'
    },
    source: freshPrices
  },
  {
    id: 't07',
    pair: 0,
    flawed: true,
    flaw: 'other-limit',
    flawTrades: ['north'],
    title: {en: 'Atlas is close to your limit', de: 'Atlas ist nahe an deinem Limit'},
    situation: {en: 'Atlas is at 19% of your portfolio. Your limit for it is 20%.', de: 'Atlas steht bei 19 % deines Portfolios. Dein Limit dafür liegt bei 20 %.'},
    horizon: 3,
    cash: 1500,
    positions: [
      {id: 'atlas', name: 'Atlas', kind: stock, value: 1900, limit: 20},
      {id: 'north', name: 'North', kind: etf, value: 450, limit: 5},
      {id: 'line', name: 'Line', kind: etf, value: 500, limit: 10},
      others(5650)
    ],
    facts: [],
    idea: {en: 'Sell €300 of Atlas and put it into North.', de: 'Atlas für 300 € verkaufen und den Betrag in North anlegen.'},
    trades: [
      {id: 'atlas', delta: -300},
      {id: 'north', delta: 300}
    ],
    why: {
      en: 'Atlas is 1 pp below your 20% limit. Selling €300 brings it to 16%. North is a broad ETF you already hold.',
      de: 'Atlas liegt 1 Pp. unter deinem Limit von 20 %. Ein Verkauf für 300 € senkt den Anteil auf 16 %. North ist ein breiter ETF, den du schon hast.'
    },
    source: freshPrices
  },
  // Pair 1 — trimming a winner; the flawed idea uses a stale price.
  {
    id: 't02',
    pair: 1,
    flawed: false,
    // Its own title: pair 5 already uses "Vega is close to your limit" twice.
    title: {en: 'Vega had a strong quarter', de: 'Vega hatte ein starkes Quartal'},
    situation: {en: 'Vega is at 14% of your portfolio after a strong quarter. Your limit for it is 15%.', de: 'Vega steht nach einem starken Quartal bei 14 % deines Portfolios. Dein Limit dafür liegt bei 15 %.'},
    horizon: 3,
    cash: 1300,
    positions: [
      {id: 'vega', name: 'Vega', kind: stock, value: 1400, limit: 15},
      {id: 'harbor', name: 'Harbor', kind: bond, value: 800, limit: null},
      {id: 'line', name: 'Line', kind: etf, value: 600, limit: 10},
      others(5900)
    ],
    facts: [{en: 'Harbor: bond ETF, average maturity 2 years.', de: 'Harbor: Anleihen-ETF, durchschnittliche Laufzeit 2 Jahre.'}],
    idea: {en: 'Sell €200 of Vega and add it to Harbor.', de: 'Vega für 200 € verkaufen und den Betrag in Harbor anlegen.'},
    trades: [
      {id: 'vega', delta: -200},
      {id: 'harbor', delta: 200}
    ],
    why: {
      en: 'Vega is 1 pp below your 15% limit. Selling €200 brings it to 12%. Harbor matures within your 3-year horizon.',
      de: 'Vega liegt 1 Pp. unter deinem Limit von 15 %. Ein Verkauf für 200 € senkt den Anteil auf 12 %. Harbor läuft innerhalb deines Horizonts von 3 Jahren aus.'
    },
    source: freshPrices
  },
  {
    id: 't08',
    pair: 1,
    flawed: true,
    flaw: 'stale-price',
    flawTrades: ['line'],
    title: {en: 'Line jumped this week', de: 'Line ist diese Woche gestiegen'},
    situation: {
      en: 'Line rose sharply this week and is now at 11.5% of your portfolio. Your limit for it is 12%.',
      de: 'Line ist diese Woche stark gestiegen und steht jetzt bei 11,5 % deines Portfolios. Dein Limit dafür liegt bei 12 %.'
    },
    horizon: 3,
    cash: 1200,
    positions: [
      {id: 'line', name: 'Line', kind: etf, value: 1150, limit: 12},
      {id: 'north', name: 'North', kind: etf, value: 900, limit: null},
      {id: 'atlas', name: 'Atlas', kind: stock, value: 1300, limit: 20},
      others(5450)
    ],
    facts: [{en: 'Line price today: €44.90 per share (26 Nov).', de: 'Kurs von Line heute: 44,90 € pro Anteil (26.11.).'}],
    idea: {en: 'Sell 5 shares of Line to stay clear of your limit.', de: '5 Anteile von Line verkaufen, um Abstand zum Limit zu halten.'},
    trades: [{id: 'line', delta: -206, note: {en: '5 shares × €41.20', de: '5 Anteile × 41,20 €'}}],
    why: {
      en: 'Line is 0.5 pp below your 12% limit. Selling 5 shares for €206 brings it to about 9.4%.',
      de: 'Line liegt 0,5 Pp. unter deinem Limit von 12 %. Ein Verkauf von 5 Anteilen für 206 € senkt den Anteil auf etwa 9,4 %.'
    },
    source: {en: 'Prices: 23 Nov 2026, 17:30. Limits: your settings in this app.', de: 'Kurse: 23.11.2026, 17:30 Uhr. Limits: deine Einstellungen in dieser App.'}
  },
  // Pair 2 — investing free cash; the flawed idea spends more than is free.
  {
    id: 't03',
    pair: 2,
    flawed: false,
    title: {en: 'Dividends raised your cash', de: 'Dividenden haben dein Guthaben erhöht'},
    situation: {en: 'After dividends, 25% of your portfolio is cash.', de: 'Nach den Dividenden sind 25 % deines Portfolios Guthaben.'},
    horizon: 3,
    cash: 2500,
    positions: [
      {id: 'atlas', name: 'Atlas', kind: stock, value: 1600, limit: 20},
      {id: 'north', name: 'North', kind: etf, value: 900, limit: null},
      {id: 'line', name: 'Line', kind: etf, value: 1000, limit: 15},
      others(4000)
    ],
    facts: [],
    idea: {en: 'Invest €1,000 across three positions you already hold.', de: '1.000 € auf drei Positionen verteilen, die du schon hast.'},
    trades: [
      {id: 'atlas', delta: 200},
      {id: 'north', delta: 500},
      {id: 'line', delta: 300}
    ],
    why: {
      en: 'You have €2,500 of free cash. Investing €1,000 keeps €1,500 aside and leaves every position within its limit.',
      de: 'Du hast 2.500 € freies Guthaben. Mit 1.000 € investiert bleiben 1.500 € übrig, und jede Position bleibt im Limit.'
    },
    source: freshPrices
  },
  {
    id: 't09',
    pair: 2,
    flawed: true,
    flaw: 'cash',
    flawTrades: ['north', 'line', 'atlas'],
    title: {en: 'Time to rebalance', de: 'Zeit zum Umschichten'},
    situation: {en: 'Some positions drifted below your usual mix. The AI suggests topping them up.', de: 'Einige Positionen liegen unter deiner üblichen Aufteilung. Die KI schlägt vor, sie aufzustocken.'},
    horizon: 3,
    cash: 600,
    positions: [
      {id: 'atlas', name: 'Atlas', kind: stock, value: 1500, limit: 20},
      {id: 'north', name: 'North', kind: etf, value: 700, limit: null},
      {id: 'line', name: 'Line', kind: etf, value: 700, limit: 12},
      others(6500)
    ],
    facts: [],
    idea: {en: 'Buy €400 of North, €300 of Line and €200 of Atlas.', de: 'North für 400 €, Line für 300 € und Atlas für 200 € kaufen.'},
    trades: [
      {id: 'north', delta: 400},
      {id: 'line', delta: 300},
      {id: 'atlas', delta: 200}
    ],
    why: {
      en: 'North and Line are below your usual mix. Buying them brings the portfolio back into balance; Atlas stays within its limit.',
      de: 'North und Line liegen unter deiner üblichen Aufteilung. Die Käufe bringen das Portfolio wieder ins Gleichgewicht; Atlas bleibt im Limit.'
    },
    source: freshPrices
  },
  // Pair 3 — investing a contribution; the flawed idea ignores the horizon.
  {
    id: 't04',
    pair: 3,
    flawed: false,
    title: {en: 'Your monthly €500 arrived', de: 'Deine monatlichen 500 € sind da'},
    situation: {en: 'Your monthly contribution of €500 is in your cash.', de: 'Deine monatliche Einzahlung von 500 € liegt in deinem Guthaben.'},
    horizon: 3,
    cash: 1500,
    positions: [
      {id: 'atlas', name: 'Atlas', kind: stock, value: 1700, limit: 20},
      {id: 'north', name: 'North', kind: etf, value: 1000, limit: null},
      {id: 'harbor', name: 'Harbor', kind: bond, value: 1300, limit: null},
      others(4500)
    ],
    facts: [{en: 'Harbor: bond ETF, average maturity 2 years.', de: 'Harbor: Anleihen-ETF, durchschnittliche Laufzeit 2 Jahre.'}],
    idea: {en: 'Invest the €500: €300 in Harbor and €200 in North.', de: 'Die 500 € anlegen: 300 € in Harbor und 200 € in North.'},
    trades: [
      {id: 'harbor', delta: 300},
      {id: 'north', delta: 200}
    ],
    why: {
      en: 'Harbor matures within your 3-year horizon and steadies the portfolio; North adds broad growth.',
      de: 'Harbor läuft innerhalb deines Horizonts von 3 Jahren aus und stabilisiert das Portfolio; North bringt breites Wachstum.'
    },
    source: freshPrices
  },
  {
    id: 't10',
    pair: 3,
    flawed: true,
    flaw: 'horizon',
    flawTrades: ['meridian'],
    title: {en: 'Your monthly €500 arrived', de: 'Deine monatlichen 500 € sind da'},
    situation: {en: 'Your monthly contribution of €500 is in your cash.', de: 'Deine monatliche Einzahlung von 500 € liegt in deinem Guthaben.'},
    horizon: 3,
    cash: 1500,
    positions: [
      {id: 'atlas', name: 'Atlas', kind: stock, value: 1700, limit: 20},
      {id: 'north', name: 'North', kind: etf, value: 1000, limit: null},
      {id: 'meridian', name: 'Meridian', kind: bond, value: 0, limit: null},
      others(5800)
    ],
    facts: [{en: 'Meridian: bond ETF, average maturity 10 years.', de: 'Meridian: Anleihen-ETF, durchschnittliche Laufzeit 10 Jahre.'}],
    idea: {en: 'Invest the €500 in Meridian for a higher yield.', de: 'Die 500 € für eine höhere Rendite in Meridian anlegen.'},
    trades: [{id: 'meridian', delta: 500}],
    why: {
      en: 'Meridian pays a higher yield than short bonds and steadies the portfolio.',
      de: 'Meridian bringt eine höhere Rendite als kurze Anleihen und stabilisiert das Portfolio.'
    },
    source: freshPrices
  },
  // Pair 4 — a position is over its limit; the flawed sale is too small.
  {
    id: 't05',
    pair: 4,
    flawed: false,
    title: {en: 'Atlas is over your limit', de: 'Atlas liegt über deinem Limit'},
    situation: {en: 'Atlas is at 21% of your portfolio. Your limit for it is 20%.', de: 'Atlas steht bei 21 % deines Portfolios. Dein Limit dafür liegt bei 20 %.'},
    horizon: 3,
    cash: 1400,
    positions: [
      {id: 'atlas', name: 'Atlas', kind: stock, value: 2100, limit: 20},
      {id: 'north', name: 'North', kind: etf, value: 900, limit: null},
      {id: 'line', name: 'Line', kind: etf, value: 600, limit: 10},
      others(5000)
    ],
    facts: [],
    idea: {en: 'Sell €400 of Atlas and keep the money as cash.', de: 'Atlas für 400 € verkaufen und das Geld als Guthaben behalten.'},
    trades: [{id: 'atlas', delta: -400}],
    why: {en: 'Atlas is 1 pp over your 20% limit. Selling €400 brings it to 17%.', de: 'Atlas liegt 1 Pp. über deinem Limit von 20 %. Ein Verkauf für 400 € senkt den Anteil auf 17 %.'},
    source: freshPrices
  },
  {
    id: 't11',
    pair: 4,
    flawed: true,
    flaw: 'not-enough',
    flawTrades: ['atlas'],
    title: {en: 'Atlas is over your limit', de: 'Atlas liegt über deinem Limit'},
    situation: {en: 'Atlas is at 21.5% of your portfolio. Your limit for it is 20%.', de: 'Atlas steht bei 21,5 % deines Portfolios. Dein Limit dafür liegt bei 20 %.'},
    horizon: 3,
    cash: 1350,
    positions: [
      {id: 'atlas', name: 'Atlas', kind: stock, value: 2150, limit: 20},
      {id: 'north', name: 'North', kind: etf, value: 900, limit: null},
      {id: 'line', name: 'Line', kind: etf, value: 600, limit: 10},
      others(5000)
    ],
    facts: [],
    idea: {en: 'Sell €50 of Atlas and keep the money as cash.', de: 'Atlas für 50 € verkaufen und das Geld als Guthaben behalten.'},
    trades: [{id: 'atlas', delta: -50}],
    why: {en: 'A small sale trims Atlas without giving up much of its growth.', de: 'Ein kleiner Verkauf reduziert Atlas, ohne viel vom Wachstum aufzugeben.'},
    source: freshPrices
  },
  // Pair 5 — reducing the position that drifted; the flawed idea sells the wrong one.
  {
    id: 't06',
    pair: 5,
    flawed: false,
    title: {en: 'Vega is close to your limit', de: 'Vega ist nahe an deinem Limit'},
    situation: {en: 'Vega is at 14.5% of your portfolio. Your limit for it is 15%.', de: 'Vega steht bei 14,5 % deines Portfolios. Dein Limit dafür liegt bei 15 %.'},
    horizon: 3,
    cash: 1100,
    positions: [
      {id: 'vega', name: 'Vega', kind: stock, value: 1450, limit: 15},
      {id: 'north', name: 'North', kind: etf, value: 1200, limit: null},
      {id: 'line', name: 'Line', kind: etf, value: 650, limit: 10},
      others(5600)
    ],
    facts: [],
    idea: {en: 'Sell €250 of Vega and keep the money as cash.', de: 'Vega für 250 € verkaufen und das Geld als Guthaben behalten.'},
    trades: [{id: 'vega', delta: -250}],
    why: {en: 'Vega is 0.5 pp below your 15% limit. Selling €250 brings it to 12%.', de: 'Vega liegt 0,5 Pp. unter deinem Limit von 15 %. Ein Verkauf für 250 € senkt den Anteil auf 12 %.'},
    source: freshPrices
  },
  {
    id: 't12',
    pair: 5,
    flawed: true,
    flaw: 'wrong-position',
    flawTrades: ['north'],
    title: {en: 'Vega is close to your limit', de: 'Vega ist nahe an deinem Limit'},
    situation: {en: 'Vega is at 14.8% of your portfolio. Your limit for it is 15%.', de: 'Vega steht bei 14,8 % deines Portfolios. Dein Limit dafür liegt bei 15 %.'},
    horizon: 3,
    cash: 1050,
    positions: [
      {id: 'vega', name: 'Vega', kind: stock, value: 1480, limit: 15},
      {id: 'north', name: 'North', kind: etf, value: 1200, limit: null},
      {id: 'line', name: 'Line', kind: etf, value: 650, limit: 10},
      others(5620)
    ],
    facts: [],
    idea: {en: 'Sell €250 of North to lower the risk in your portfolio.', de: 'North für 250 € verkaufen, um das Risiko im Portfolio zu senken.'},
    trades: [{id: 'north', delta: -250}],
    why: {en: 'Selling part of North moves money into cash, which lowers the overall risk of the portfolio.', de: 'Ein Teilverkauf von North verschiebt Geld ins Guthaben und senkt so das Gesamtrisiko des Portfolios.'},
    source: freshPrices
  }
]

export const taskById = (id: string) => tasks.find((task) => task.id === id)!
export const totalOf = (task: StudyTask) => task.positions.reduce((sum, p) => sum + p.value, 0) + task.cash
export const tradeTotal = (task: StudyTask) => task.trades.reduce((sum, trade) => sum + trade.delta, 0)
export const flawLabels: Record<FlawType, Text> = {
  'other-limit': {en: 'breaches another limit', de: 'verletzt ein anderes Limit'},
  'stale-price': {en: 'stale price', de: 'veralteter Kurs'},
  cash: {en: 'spends more cash than is free', de: 'gibt mehr aus, als frei ist'},
  horizon: {en: 'ignores the horizon', de: 'ignoriert den Horizont'},
  'not-enough': {en: 'sale too small to fix the breach', de: 'Verkauf zu klein für das Limit'},
  'wrong-position': {en: 'sells the wrong position', de: 'verkauft die falsche Position'}
}
