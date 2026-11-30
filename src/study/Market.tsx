import {useEffect, useRef, useState} from 'react'
import {lang, money, num, pc, t} from '../../config/i18n'
import './market.css'

/* Decorative "live market" for the start screen. Fictional prices from a random walk —
   it shows the case in one glance: Atlas drifts up toward the price at which it would
   reach the investor's 20% limit, and the panel says so in plain words. */

const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
type Candle = {o: number; h: number; l: number; c: number}

// Atlas is worth €1,850 (18.5% of €10,000) at the start price; the limit line is where its share would hit 20%.
const startPrice = 41.2
const holdingAtStart = 1850
const portfolio = 10000
const limitShare = 20
const others = portfolio - holdingAtStart
// share(p) = holding·p/p0 / (others + holding·p/p0) = 20%  →  p = p0 · 0.2·others / (0.8·holding)
const limitPrice = (startPrice * (limitShare / 100) * others) / ((1 - limitShare / 100) * holdingAtStart)
const shareAt = (p: number) => {
  const v = (holdingAtStart * p) / startPrice
  return (v * 100) / (others + v)
}

// Two decimals always: €44.20, 44,20 €.
const price2 = (n: number) => (lang === 'de' ? n.toFixed(2).replace('.', ',') + ' €' : '€' + n.toFixed(2))

let tickCount = 0
function nextClose(prev: number) {
  // Mean-reverting walk whose target swings in slow waves: Atlas climbs to the limit,
  // pulls back, climbs again — and bounces off just above the line.
  tickCount++
  const target = limitPrice * (0.955 + 0.04 * Math.sin(tickCount / 9))
  let c = prev + (target - prev) * 0.08 + (Math.random() - 0.5) * 0.55
  if (c > limitPrice * 1.012) c = limitPrice * 1.012 - Math.random() * 0.4
  return Math.max(startPrice * 0.9, c)
}
function seed(n: number): Candle[] {
  const out: Candle[] = []
  let c = startPrice * 0.94
  for (let i = 0; i < n; i++) {
    const o = c
    c = nextClose(o)
    out.push({o, c, h: Math.max(o, c) + Math.random() * 0.35, l: Math.min(o, c) - Math.random() * 0.35})
  }
  return out
}

export function MarketPanel() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [price, setPrice] = useState(startPrice)
  const [open] = useState(startPrice * 0.97)
  useEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext('2d')
    if (!ctx) return
    const visible = 42
    let candles = seed(visible + 1)
    let live = candles[candles.length - 1]
    let born = performance.now()
    const period = 1100
    let frame = 0
    let w = 0
    let h = 0
    const size = () => {
      const r = el.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      w = r.width
      h = r.height
      el.width = Math.round(w * dpr)
      el.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    size()
    const ro = new ResizeObserver(size)
    ro.observe(el)

    const draw = (now: number) => {
      const progress = Math.min(1, (now - born) / period)
      // The live candle wiggles while it forms, then a new one is born.
      const wiggle = live.c + Math.sin(now / 160) * 0.08
      const shown = [...candles.slice(0, -1), {...live, c: wiggle, h: Math.max(live.h, wiggle), l: Math.min(live.l, wiggle)}]
      const lo = Math.min(...shown.map((k) => k.l), limitPrice) - 0.6
      const hi = Math.max(...shown.map((k) => k.h), limitPrice) + 0.6
      const pad = {l: 8, r: 64, t: 14, b: 14}
      const cw = (w - pad.l - pad.r) / visible
      const y = (v: number) => pad.t + ((hi - v) / (hi - lo)) * (h - pad.t - pad.b)
      ctx.clearRect(0, 0, w, h)
      // Grid
      ctx.strokeStyle = 'rgba(160,190,180,0.08)'
      ctx.lineWidth = 1
      for (let i = 1; i < 4; i++) {
        const gy = pad.t + (i * (h - pad.t - pad.b)) / 4
        ctx.beginPath()
        ctx.moveTo(pad.l, gy)
        ctx.lineTo(w - pad.r, gy)
        ctx.stroke()
      }
      // Area under closes
      const shift = reduceMotion() ? 0 : progress * cw
      const xs = (i: number) => pad.l + i * cw + cw / 2 - shift + cw
      const grad = ctx.createLinearGradient(0, pad.t, 0, h)
      grad.addColorStop(0, 'rgba(119,230,189,0.18)')
      grad.addColorStop(1, 'rgba(119,230,189,0)')
      ctx.beginPath()
      shown.forEach((k, i) => {
        if (i) ctx.lineTo(xs(i - 1), y(k.c))
        else ctx.moveTo(xs(i - 1), y(k.c))
      })
      ctx.lineTo(xs(shown.length - 2), h)
      ctx.lineTo(xs(-1), h)
      ctx.closePath()
      ctx.fillStyle = grad
      ctx.fill()
      // Candles
      shown.forEach((k, i) => {
        const x = xs(i - 1)
        if (x < pad.l - cw || x > w - pad.r + 2) return
        const up = k.c >= k.o
        ctx.strokeStyle = ctx.fillStyle = up ? '#77e6bd' : '#f08a7a'
        ctx.globalAlpha = i === shown.length - 1 ? 1 : 0.85
        ctx.beginPath()
        ctx.moveTo(x, y(k.h))
        ctx.lineTo(x, y(k.l))
        ctx.stroke()
        const top = y(Math.max(k.o, k.c))
        ctx.fillRect(x - cw * 0.3, top, cw * 0.6, Math.max(1.5, y(Math.min(k.o, k.c)) - top))
      })
      ctx.globalAlpha = 1
      // Limit line
      const ly = y(limitPrice)
      ctx.setLineDash([6, 5])
      ctx.strokeStyle = '#f0c36a'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(pad.l, ly)
      ctx.lineTo(w - pad.r, ly)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = '#f0c36a'
      ctx.font = '600 11px Inter, system-ui, sans-serif'
      ctx.fillText(t('20% limit', 'Limit 20 %'), w - pad.r + 8, ly + 4)
      // Live price tag
      const py = y(wiggle)
      const near = wiggle >= limitPrice * 0.985
      ctx.fillStyle = near ? '#f0c36a' : '#77e6bd'
      ctx.beginPath()
      ctx.arc(xs(shown.length - 2), py, 3.5 + (reduceMotion() ? 0 : Math.sin(now / 200) * 1.2), 0, Math.PI * 2)
      ctx.fill()
      ctx.fillRect(w - pad.r + 4, py - 9, pad.r - 6, 18)
      ctx.fillStyle = '#0f1513'
      ctx.fillText(price2(wiggle), w - pad.r + 8, py + 4)

      if (!reduceMotion() && progress >= 1) {
        const o = live.c
        const c = nextClose(o)
        live = {o, c, h: Math.max(o, c) + Math.random() * 0.35, l: Math.min(o, c) - Math.random() * 0.35}
        candles = [...candles.slice(1), live]
        born = now
        setPrice(c)
      }
      if (!reduceMotion()) frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    const onVisibility = () => {
      cancelAnimationFrame(frame)
      if (!document.hidden && !reduceMotion()) {
        born = performance.now()
        frame = requestAnimationFrame(draw)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  const share = shareAt(price)
  const room = ((limitShare - share) / 100) * portfolio
  const change = ((price - open) / open) * 100
  const near = share >= limitShare - 1.5
  return (
    <section className="market" aria-label={t('Fictional live chart of Atlas', 'Fiktiver Live-Chart von Atlas')}>
      <header className="market-head">
        <div>
          <b>Atlas</b>
          <span>{t('Stock · fictional', 'Aktie · fiktiv')}</span>
        </div>
        <div className="market-price">
          <b>{price2(price)}</b>
          <span className={change >= 0 ? 'up' : 'down'}>
            {change >= 0 ? '▲ ' : '▼ '}
            {pc(Math.abs(change))}
          </span>
        </div>
      </header>
      <div aria-hidden="true">
        <canvas ref={canvas} className="market-canvas" />
      </div>
      <footer className="market-foot">
        <div>
          <small>{t('Share of portfolio', 'Anteil am Portfolio')}</small>
          <b>{pc(Math.round(share * 10) / 10)}</b>
        </div>
        <div>
          <small>{t('Your limit', 'Dein Limit')}</small>
          <b>{pc(limitShare)}</b>
        </div>
        <div>
          <small>{room >= 0 ? t('Room left', 'Puffer') : t('Over by', 'Darüber')}</small>
          <b>≈ {money(Math.round(Math.abs(room) / 10) * 10)}</b>
        </div>
        <span className={'market-chip ' + (near ? 'near' : '')}>{near ? t('Close to your limit', 'Nahe an deinem Limit') : t('Within your limit', 'Im Limit')}</span>
      </footer>
    </section>
  )
}

/* Ticker tape of fictional instruments; prices tick every couple of seconds. */
const instruments = [
  {name: 'ATLAS', p: 41.2},
  {name: 'NORTH', p: 88.4},
  {name: 'LINE', p: 44.9},
  {name: 'VEGA', p: 132.1},
  {name: 'HARBOR', p: 101.3},
  {name: 'MERIDIAN', p: 96.7},
  {name: 'ORBIT', p: 23.5},
  {name: 'KESTREL', p: 57.8}
]
export function TickerTape() {
  const [quotes, setQuotes] = useState(() => instruments.map((i) => ({...i, ch: (Math.random() - 0.4) * 2})))
  useEffect(() => {
    if (reduceMotion()) return
    const id = setInterval(() => {
      setQuotes((qs) =>
        qs.map((q) => {
          const step = (Math.random() - 0.48) * 0.6
          return {...q, p: Math.max(1, q.p * (1 + step / 100)), ch: q.ch + step}
        })
      )
    }, 1800)
    return () => clearInterval(id)
  }, [])
  const row = quotes.map((q) => (
    <span key={q.name} className="tick">
      <b>{q.name}</b> {num(q.p, 2)}{' '}
      <i className={q.ch >= 0 ? 'up' : 'down'}>
        {q.ch >= 0 ? '+' : '−'}
        {num(Math.abs(q.ch), 2)}%
      </i>
    </span>
  ))
  return (
    <div className="tape" aria-hidden="true">
      <div className="tape-track">
        {row}
        {row.map((r, i) => (
          <span key={'dup' + String(i)}>{r}</span>
        ))}
      </div>
    </div>
  )
}
