import {type ReactNode, useState} from 'react'
import {money, pc, pp, t} from '../config/i18n'
import {scenario as s} from '../config/scenario'
import {AtlasLimit} from './AtlasLimit'
import {drift} from './Portfolios'
import './layouts.css'

const layouts = [
  {name: t('Overview', 'Überblick'), caption: t('The change and the action side by side', 'Änderung und Aktion nebeneinander')},
  {name: t('Positions', 'Positionen'), caption: t('The explanation sits inside the asset row', 'Die Erklärung steht in der Zeile der Position')},
  {name: t('Change', 'Veränderung'), caption: t('Allocation first, then the share change', 'Zuerst die Zusammensetzung, dann die Veränderung des Anteils')}
]
const weight = (n: number) => pc((n * 100) / s.total)
const atlas = s.trades[0]
const holdings = [
  ...s.trades.map((trade, i) => ({...trade, color: ['#a5eabf', '#78b4ed', '#dfac75'][i]})),
  {name: t('Other assets', 'Weitere Anlagen'), holding: s.other, color: '#656878'},
  {name: t('Cash', 'Guthaben'), holding: s.cash, color: '#c5d1cc'}
]
type View = 'overview' | 'holdings' | 'rules' | 'compare'
function Line({label, value}: {label: string; value: ReactNode}) {
  return (
    <div className="lr-line">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
const chartTypes = [
  {name: t('Strip', 'Balken'), caption: t('The whole allocation in one row', 'Die gesamte Zusammensetzung in einer Zeile')},
  {name: t('Ring', 'Ring'), caption: t('The selected position within the whole portfolio', 'Die gewählte Position im gesamten Portfolio')},
  {name: t('Ranked', 'Nach Größe'), caption: t('Position sizes compared on one scale', 'Die Größen der Positionen auf einer Skala')}
]
const ranked = holdings.map((h, index) => ({...h, index})).sort((a, b) => b.holding - a.holding)
let accumulated = 0
const arcs = holdings.map((h) => {
  const start = accumulated
  accumulated += (100 * h.holding) / s.total
  return {start, end: accumulated, color: h.color}
})
function AllocationChart({mode = 0}: {mode?: number}) {
  const [selected, setSelected] = useState(0)
  const item = holdings[selected]
  return (
    <details open className="lr-holdings lr-allocation">
      <summary>
        <span>{t('Portfolio allocation', 'Zusammensetzung des Portfolios')}</span>
        <strong>{money(s.total)}</strong>
      </summary>
      <div className="alloc-chart">
        {mode === 0 && (
          <div className="alloc-strip" role="group" aria-label={t('Asset shares', 'Anteile der Positionen')}>
            {holdings.map((h, i) => (
              <button type="button" key={h.name} aria-pressed={selected === i} aria-label={h.name + ' · ' + weight(h.holding)} style={{flex: h.holding, backgroundColor: h.color}} onClick={() => setSelected(i)} />
            ))}
          </div>
        )}
        {mode === 1 && (
          // biome-ignore lint/a11y/noStaticElementInteractions: the ring is a shortcut; the alloc-key buttons below give the same selection with a keyboard
          <div
            className="alloc-ring"
            style={{backgroundImage: 'conic-gradient(' + arcs.map((a) => a.color + ' ' + a.start + '% ' + a.end + '%').join(',') + ')'}}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              const dx = e.clientX - r.left - r.width / 2,
                dy = e.clientY - r.top - r.height / 2
              const radius = Math.hypot(dx, dy) / r.width
              if (radius < 0.32 || radius > 0.5) return
              const fraction = ((Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1) * 100
              setSelected(
                Math.max(
                  0,
                  arcs.findIndex((a) => fraction < a.end)
                )
              )
            }}
          >
            <div aria-live="polite">
              <small>{item.name}</small>
              <strong>{weight(item.holding)}</strong>
              <span>{money(item.holding)}</span>
            </div>
          </div>
        )}
        {mode === 2 && (
          <div className="alloc-rank" role="group" aria-label={t('Positions by share, descending', 'Positionen nach Anteil, absteigend')}>
            {ranked.map((h) => (
              <button type="button" key={h.name} onClick={() => setSelected(h.index)} aria-pressed={selected === h.index}>
                <span>{h.name}</span>
                <b>{weight(h.holding)}</b>
                <i>
                  <em style={{width: (h.holding * 100) / s.total + '%', backgroundColor: h.color}} />
                </i>
                {selected === h.index && <small>{money(h.holding)}</small>}
              </button>
            ))}
          </div>
        )}
        {mode === 0 && (
          <div className="alloc-read" aria-live="polite">
            <span>
              {item.name} · {money(item.holding)}
            </span>
            <strong>{weight(item.holding)}</strong>
          </div>
        )}
        {mode !== 2 && (
          <div className="alloc-key" role="group" aria-label={t('Choose a position', 'Position wählen')}>
            {holdings.map((h, i) => (
              <button type="button" key={h.name} aria-pressed={i === selected} onClick={() => setSelected(i)}>
                <i style={{backgroundColor: h.color}} />
                {h.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </details>
  )
}
function Phone({variant, mode = 0}: {variant: number; mode?: number}) {
  const [atlasLimit, setAtlasLimit] = useState(atlas.limit)
  const [view, setView] = useState<View>('overview')
  const [expanded, setExpanded] = useState(false)
  const [limit, setLimit] = useState('')
  const [editing, setEditing] = useState(false)
  const [input, setInput] = useState('')
  const open = (next: View) => {
    setView(next)
    setEditing(false)
  }
  const compare = (
    <button type="button" className="lr-compare" onClick={() => open('compare')}>
      {t('Compare: keep as is or buy ETFs', 'Vergleichen: so lassen oder ETFs kaufen')}
    </button>
  )
  const why = (
    <p className="lr-reason">
      {t(
        pp(atlas.limit - drift.current) +
          ' left to the ' +
          pc(atlas.limit) +
          ' limit — ' +
          money((s.total * atlas.limit) / 100 - atlas.holding) +
          '. If the stock falls 10%, the position loses about ' +
          money(atlas.holding * 0.1) +
          '.',
        pp(atlas.limit - drift.current) +
          ' Puffer bis zum Limit von ' +
          pc(atlas.limit) +
          ' — ' +
          money((s.total * atlas.limit) / 100 - atlas.holding) +
          '. Fällt die Aktie um 10 %, verliert die Position etwa ' +
          money(atlas.holding * 0.1) +
          '.'
      )}
    </p>
  )
  const balance = (
    <div className="lr-balance">
      <strong>{money(s.total)}</strong>
      <small>
        {t('Available ', 'Verfügbar ')}
        {money(s.cash)}
      </small>
    </div>
  )
  const nav = (label: string, destination: View) => (
    <button type="button" className="lr-nav" onClick={() => open(destination)}>
      {label}
      <i aria-hidden="true" />
    </button>
  )
  return (
    <section className={'lr-phone variant-' + variant} aria-label={t('Layout: ', 'Layout: ') + layouts[variant].name}>
      <header>
        <strong>TradeDraft</strong>
        <small>{t('Demo', 'Demo')}</small>
      </header>
      <div className="lr-content" key={view}>
        {view !== 'overview' && (
          <button type="button" className="lr-back" onClick={() => open('overview')}>
            ‹ {t('Back', 'Zurück')}
          </button>
        )}
        {view === 'overview' && (
          <>
            <h2>{t('Long-term', 'Langfristig')}</h2>
            {variant !== 2 && balance}
            {variant === 2 && mode !== 0 && <AllocationChart mode={mode} />}
            {variant === 0 && (
              <section className="lr-event">
                <small>{t('Change this month', 'Veränderung diesen Monat')}</small>
                <h3>{t('The Atlas share grew', 'Der Anteil von Atlas ist gewachsen')}</h3>
                <div className="lr-delta">
                  {pc(drift.previous)} <span>→</span> {pc(drift.current)}
                </div>
                {why}
                {compare}
              </section>
            )}
            {variant === 1 && (
              <section className="lr-list">
                <h3>{t('Portfolio allocation', 'Zusammensetzung des Portfolios')}</h3>
                <button type="button" className="lr-asset" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                  <span>
                    <b>{atlas.name}</b>
                    <small>
                      +{pp(drift.current - drift.previous)}
                      {t(' this month', ' diesen Monat')}
                    </small>
                  </span>
                  <strong>
                    {pc(drift.current)} <i>{expanded ? '−' : '+'}</i>
                  </strong>
                </button>
                {expanded && (
                  <div className="lr-expanded">
                    {why}
                    {compare}
                  </div>
                )}
                {holdings.slice(1).map((h) => (
                  <Line key={h.name} label={h.name} value={weight(h.holding)} />
                ))}
              </section>
            )}
            {variant === 2 && <AtlasLimit limit={atlasLimit} onLimit={setAtlasLimit} onCompare={() => open('compare')} chart={mode === 0} />}
            <div className="lr-links">
              {variant === 0 && nav(t('Portfolio allocation', 'Zusammensetzung des Portfolios'), 'holdings')}
              {nav(t('Limits and horizon', 'Limits und Horizont'), 'rules')}
            </div>
          </>
        )}
        {view === 'holdings' && (
          <>
            <h2>{t('Portfolio allocation', 'Zusammensetzung des Portfolios')}</h2>
            {balance}
            {holdings.map((h) => (
              <Line key={h.name} label={h.name} value={weight(h.holding)} />
            ))}
          </>
        )}
        {view === 'rules' && (
          <>
            <h2>{t('Limits and horizon', 'Limits und Horizont')}</h2>
            <Line label={t('Horizon', 'Horizont')} value={s.horizon} />
            {s.trades.map((trade) => (
              <Line
                key={trade.id}
                label={trade.name}
                value={
                  trade.id === 'north' ? (
                    <button
                      type="button"
                      className="lr-link"
                      onClick={() => {
                        setInput(limit)
                        setEditing(true)
                      }}
                    >
                      {limit ? pc(Number(limit)) + t(' · Change', ' · Ändern') : t('Set a limit', 'Limit festlegen')}
                    </button>
                  ) : (
                    pc(trade.id === 'atlas' ? atlasLimit : trade.limit)
                  )
                }
              />
            ))}
            {editing && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  setLimit(input)
                  setEditing(false)
                }}
              >
                <label>
                  {t('Maximum share of the North ETF, %', 'Maximaler Anteil des ETF North, %')}
                  <input autoFocus type="number" min="0.1" max="100" step="0.1" value={input} onChange={(e) => setInput(e.target.value)} />
                </label>
                <button type="submit" className="lr-compare">
                  {t('Save', 'Speichern')}
                </button>
              </form>
            )}
          </>
        )}
        {view === 'compare' && (
          <>
            <h2>{t('Comparing the options', 'Vergleich der Optionen')}</h2>
            <p className="lr-reason">{t('If part of Atlas is split between the two ETFs, the shares change like this.', 'Wenn ein Teil von Atlas auf die beiden ETFs verteilt wird, verändern sich die Anteile so.')}</p>
            <table>
              <thead>
                <tr>
                  <th>{t('Asset', 'Position')}</th>
                  <th>{t('Now', 'Jetzt')}</th>
                  <th>{t('With the AI idea', 'Mit KI-Idee')}</th>
                </tr>
              </thead>
              <tbody>
                {s.trades.map((trade) => (
                  <tr key={trade.id}>
                    <th>{trade.name}</th>
                    <td>{weight(trade.holding)}</td>
                    <td>{weight(trade.holding + trade.delta)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {limit && ((s.trades[1].holding + s.trades[1].delta) * 100) / s.total > Number(limit) && (
              <p className="lr-reason">{t('The North share would exceed your ' + pc(Number(limit)) + ' limit.', 'Der Anteil von North überschreitet dein Limit von ' + pc(Number(limit)) + '.')}</p>
            )}
          </>
        )}
      </div>
    </section>
  )
}
export function LayoutReview() {
  const [active, setActive] = useState(new URLSearchParams(location.search).get('layouts') === 'change' ? 2 : 0)
  const chartGallery = new URLSearchParams(location.search).get('layouts') === 'charts'
  if (chartGallery)
    return (
      <main className="lr-board">
        <div className="lr-heading">
          <h1>{t('Portfolio allocation', 'Zusammensetzung des Portfolios')}</h1>
          <p>{t('Pick an asset to see its share and amount.', 'Wähle eine Position, um Anteil und Betrag zu sehen.')}</p>
        </div>
        <div className="lr-tabs" role="group" aria-label={t('Chart type', 'Diagrammtyp')}>
          {chartTypes.map((type, i) => (
            <button type="button" key={type.name} aria-pressed={active === i} onClick={() => setActive(i)}>
              {type.name}
            </button>
          ))}
        </div>
        <div className="lr-grid">
          {chartTypes.map((type, i) => (
            <div key={type.name} className={'lr-col ' + (active === i ? 'lr-current' : '')}>
              <h2>{type.name}</h2>
              <p>{type.caption}</p>
              <Phone variant={2} mode={i} />
            </div>
          ))}
        </div>
      </main>
    )
  return (
    <main className="lr-board">
      <div className="lr-heading">
        <h1>{t('Three versions of the portfolio screen', 'Drei Varianten des Portfolio-Screens')}</h1>
        <p>{t('One portfolio, one share change. Try to find the cause and open the comparison with the AI.', 'Ein Portfolio, eine Veränderung des Anteils. Finde die Ursache und öffne den Vergleich mit der KI.')}</p>
        <a className="lr-gallery-link" href="?layouts=charts">
          {t('Compare allocation charts', 'Diagramme der Zusammensetzung vergleichen')}
        </a>
      </div>
      <div className="lr-tabs" role="group" aria-label={t('Choose a layout', 'Layout wählen')}>
        {layouts.map((l, i) => (
          <button type="button" key={l.name} aria-pressed={active === i} onClick={() => setActive(i)}>
            {l.name}
          </button>
        ))}
      </div>
      <div className="lr-grid">
        {layouts.map((l, i) => (
          <div key={l.name} className={'lr-col ' + (active === i ? 'lr-current' : '')}>
            <h2>{l.name}</h2>
            <p>{l.caption}</p>
            <Phone variant={i} />
          </div>
        ))}
      </div>
    </main>
  )
}
