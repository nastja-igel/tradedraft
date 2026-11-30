import {useEffect, useRef, useState} from 'react'
import {lang, money, num, pc, shortDate, t} from '../config/i18n'

// Fictional daily closing balances of both demo portfolios; dates run back from today, so the demo never looks stale.
const history = [
  12860, 12843, 12891, 12902, 12876, 12832, 12871, 12909, 12934, 12918, 12980, 12962, 12945, 12983, 12959, 12917, 12926, 12974, 12989, 12966, 13008, 13023, 12995, 13036, 13076, 13045, 13118, 13094, 13152, 13135, 13200
]
const day = (offset: number) => shortDate(Date.now() - offset * 86_400_000)
export function PortfolioHistory() {
  const [days, setDays] = useState(30)
  const [point, setPoint] = useState<number | null>(null)
  const values = history.slice(-days - 1)
  const index = point ?? days
  const value = values[index]
  const delta = value - values[0]
  const sign = delta > 0 ? '+' : ''
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current!
    function draw() {
      const ctx = el.getContext('2d')
      if (!ctx) return
      const {width: w, height: h} = el.getBoundingClientRect()
      const ratio = window.devicePixelRatio || 1
      el.width = Math.round(w * ratio)
      el.height = Math.round(h * ratio)
      ctx.scale(ratio, ratio)
      const series = history.slice(-days - 1)
      const lo = Math.min(...series),
        hi = Math.max(...series)
      const x = (i: number) => 5 + (i * (w - 12)) / days
      const y = (n: number) => h - 10 - ((n - lo) * (h - 22)) / (hi - lo || 1)
      ctx.strokeStyle = '#273139'
      ctx.lineWidth = 1
      ctx.setLineDash([2, 5])
      for (const v of [lo, (lo + hi) / 2, hi]) {
        ctx.beginPath()
        ctx.moveTo(0, y(v))
        ctx.lineTo(w, y(v))
        ctx.stroke()
      }
      ctx.setLineDash([])
      const line = new Path2D()
      series.forEach((n, i) => {
        if (i === 0) line.moveTo(x(i), y(n))
        else line.lineTo(x(i), y(n))
      })
      const area = new Path2D(line)
      area.lineTo(x(days), h)
      area.lineTo(x(0), h)
      area.closePath()
      const grad = ctx.createLinearGradient(0, 0, 0, h)
      grad.addColorStop(0, '#58e5bd3b')
      grad.addColorStop(1, '#58e5bd00')
      ctx.fillStyle = grad
      ctx.fill(area)
      ctx.strokeStyle = '#77e6bd'
      ctx.lineWidth = 2.4
      ctx.lineJoin = 'round'
      ctx.stroke(line)
      const px = x(index),
        py = y(series[index])
      if (point !== null) {
        ctx.strokeStyle = '#82988f'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(px, 0)
        ctx.lineTo(px, h)
        ctx.stroke()
      }
      ctx.fillStyle = '#93f5cc'
      ctx.beginPath()
      ctx.arc(px, py, 4, 0, 2 * Math.PI)
      ctx.fill()
    }
    draw()
    const ro = new ResizeObserver(draw)
    ro.observe(el)
    return () => ro.disconnect()
  }, [days, index, point])
  return (
    <section className="history" aria-label={t('Total value history', 'Verlauf des Gesamtwerts')}>
      <div className="history-caption">{point === null ? t('Total value', 'Gesamtwert') : t('Value · ', 'Wert · ') + day(days - index)}</div>
      <div className="history-number">
        {lang === 'en' ? (
          <>
            <span>€</span>
            {num(value)}
          </>
        ) : (
          <>
            {num(value)} <span>€</span>
          </>
        )}
      </div>
      <div className="movement">
        <b>
          {sign}
          {money(delta)} ({sign}
          {pc((delta / values[0]) * 100)})
        </b>
        <span>{point === null ? (days === 7 ? t('this week', 'diese Woche') : t('this month', 'diesen Monat')) : t('since the start of the period', 'seit Beginn des Zeitraums')}</span>
      </div>
      <div className="plot">
        {/* biome-ignore lint/a11y/noAriaHiddenOnFocusable: the canvas is decorative; the range input next to it is the accessible control */}
        <canvas ref={canvas} aria-hidden="true" />
        <input
          type="range"
          aria-label={t('Value by date', 'Wert nach Datum')}
          aria-valuetext={day(days - index) + ', ' + money(value)}
          min={0}
          max={days}
          value={index}
          onChange={(e) => setPoint(Number(e.target.value))}
          onBlur={() => setPoint(null)}
          onPointerUp={() => setPoint(null)}
        />
      </div>
      <div className="history-foot">
        <span>
          {day(days)} — {day(0)}
        </span>
        <div className="periods" role="group" aria-label={t('Chart period', 'Zeitraum')}>
          {[7, 30].map((d) => (
            <button
              type="button"
              key={d}
              aria-pressed={d === days}
              onClick={() => {
                setPoint(null)
                setDays(d)
              }}
            >
              {d === 7 ? t('Week', 'Woche') : t('Month', 'Monat')}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
