import {type ReactNode, useRef, useState} from 'react'
import {lang, money, pc, t} from '../config/i18n'
import {entryMode, previousShares, scenario as s} from '../config/scenario'
import './atlas-detail.css'

const previous = previousShares
export const returnSale = Math.round((s.trades[0].holding - (s.total * previous[0]) / 100) * 100) / 100
const parts = [...s.trades.map((t) => ({name: t.name, amount: t.holding})), {name: t('Other assets', 'Weitere Anlagen'), amount: s.other}, {name: t('Cash', 'Guthaben'), amount: s.cash}]
const colors = ['#8fdcb8', '#83aeca', '#b7bf90', '#718d92', '#d1beaa']
const ranges = parts.map((_, i) => ({start: (parts.slice(0, i).reduce((n, x) => n + x.amount, 0) * 100) / s.total, end: (parts.slice(0, i + 1).reduce((n, x) => n + x.amount, 0) * 100) / s.total}))
const share = (i: number) => (parts[i].amount * 100) / s.total
const tag = (g: number) => (g < 0 ? t('Over limit', 'Über Limit') : g === 0 ? t('At limit', 'Limit erreicht') : g <= 2 ? t('Near limit', 'Nahe am Limit') : '')
const atlas = s.trades[0].name
/* Raising a limit silences the warning without changing the portfolio ("moving the goalposts").
   That is a legitimate choice, so it is not blocked — but the old limit stays visible and the
   investor can say why, which the study records next to the change. */
export const limitReasons = {
  plans: t('My plans or situation changed', 'Meine Pläne oder Lage haben sich geändert'),
  strict: t('The old limit was too strict', 'Das alte Limit war zu streng'),
  alerts: t('I want fewer warnings', 'Ich möchte weniger Warnungen'),
  other: t('Another reason', 'Ein anderer Grund')
}
export type LimitReason = keyof typeof limitReasons
const startLimit = s.trades[0].limit as number

type Props = {
  limit: number
  /** reason: why the investor changed the Atlas limit, when they said so. */
  onLimit: (n: number, reason?: LimitReason) => void
  onCompare: () => void
  readOnly?: boolean
  chart?: boolean
  fromNotice?: boolean
  northLimit?: number | null
  onNorth?: (n: number) => void
  /** Finish without trades. When given (the main prototype), Atlas shows all three ways out. */
  onKeep?: () => void
  /** Finish after changing the Atlas limit. */
  onLimitDone?: () => void
  /** The Atlas limit differs from the one the scenario started with. */
  limitChanged?: boolean
}
export function AtlasLimit({limit, onLimit, onCompare, readOnly = false, chart = true, fromNotice = entryMode === 'notice', northLimit = null, onNorth, onKeep, onLimitDone, limitChanged = false}: Props) {
  const [selected, setSelected] = useState<number | null>(() => (fromNotice || share(0) > limit ? 0 : null))
  const [editing, setEditing] = useState(false)
  const [raw, setRaw] = useState('')
  const [reason, setReason] = useState<LimitReason | null>(null)
  const detail = useRef<HTMLDivElement>(null)
  const limits = [limit, northLimit, s.trades[2].limit]
  const atlasGap = limit - share(0)
  const over = atlasGap < 0
  const chosen = selected === null ? null : parts[selected]
  const gradient = ranges
    .map((r, i) => {
      const c = selected === null || selected === i ? colors[i] : 'color-mix(in srgb, ' + colors[i] + ' 66%, #192223)'
      return c + ' ' + (r.start + 0.2) + '% ' + (r.end - 0.2) + '%, #192223 ' + (r.end - 0.2) + '% ' + r.end + '%'
    })
    .join(',')
  function toggle(i: number) {
    setEditing(false)
    setSelected(selected === i ? null : i)
  }
  function reveal() {
    setEditing(false)
    setSelected(0)
    requestAnimationFrame(() => {
      detail.current?.focus({preventScroll: true})
      detail.current?.scrollIntoView({block: 'nearest'})
    })
  }
  function analysis(i: number) {
    const p = parts[i]
    if (i >= s.trades.length)
      return (
        <p className="ad-other">
          {i === 3 ? t('Group of other assets', 'Gruppe weiterer Anlagen') : t('Free cash', 'Freies Guthaben')} · {money(p.amount)}.{' '}
          {t('No limit is set for this category.', 'Für diese Kategorie ist kein Limit festgelegt.')}
        </p>
      )
    const cap = limits[i],
      value = share(i),
      old = previous[i]
    const gap = cap === null ? null : Math.round((cap - value) * 100) / 100
    const status = gap === null ? '' : tag(gap)
    const end = Math.min(100, Math.ceil((Math.max(cap ?? 0, value, old) + 2) / 5) * 5)
    const x = (n: number) => (n / end) * 100 + '%'
    const change = value - old
    return (
      <>
        <div
          className={'ad-gauge ' + (gap !== null && gap < 0 ? 'breached' : '')}
          role="img"
          aria-label={t('A month ago ', 'Vor einem Monat ') + pc(old) + t(', now ', ', jetzt ') + pc(value) + '. ' + (cap === null ? t('No limit set', 'Kein Limit festgelegt') : t('Limit ', 'Limit ') + pc(cap))}
        >
          <div className="ad-gap">
            {/* Plain percentages, not "pp": the share of the portfolio that is left or over. */}
            {gap === null ? t('No limit', 'Ohne Limit') : gap < 0 ? t(pc(-gap) + ' over', pc(-gap) + ' darüber') : gap === 0 ? t('At the limit', 'Genau am Limit') : t(pc(gap) + ' left', 'noch ' + pc(gap))}
          </div>
          <div className="ad-track">
            {cap !== null && <div className="ad-over" style={{left: x(cap)}} />}
            <div className="ad-fill" style={{width: x(value), backgroundColor: colors[i]}} />
            {cap !== null && value > cap && <div className="ad-excess" style={{left: x(cap), width: x(value - cap)}} />}
            <i className="old" style={{left: x(old)}} />
            {cap !== null && <i className="bound" style={{left: x(cap)}} />}
          </div>
          <div className="ad-ticks">
            <span>{pc(0)}</span>
            {cap !== null && cap < end && <b style={{left: 'clamp(17px,' + x(cap) + ',calc(100% - 22px))'}}>{pc(cap)}</b>}
            <span>{pc(end)}</span>
          </div>
        </div>
        <div className="ad-legend">
          <span>
            {t('A month ago ', 'Vor einem Monat ')}
            {pc(old)}
          </span>
          {cap !== null && (
            <span>
              {t('Your limit ', 'Dein Limit ')}
              {pc(cap)}
              {i === 0 && cap !== startLimit && t(' (was ' + pc(startLimit) + ')', ' (vorher ' + pc(startLimit) + ')')}
            </span>
          )}
        </div>
        <div className="ad-metrics">
          {gap !== null && (
            <div>
              <small>{gap < 0 ? t('Over the limit', 'Über dem Limit') : t('Room to limit', 'Puffer bis zum Limit')}</small>
              <strong>≈ {money(Math.abs((s.total * gap) / 100))}</strong>
              <small>{t(pc(Math.abs(gap)) + ' of the portfolio', pc(Math.abs(gap)) + ' des Portfolios')}</small>
            </div>
          )}
          <div>
            <small>{t('This month', 'Diesen Monat')}</small>
            <strong>
              {change > 0 ? '+' : ''}
              {pc(change)}
            </strong>
            <small>{change === 0 ? t('No change', 'Unverändert') : t('of the portfolio', 'des Portfolios')}</small>
          </div>
        </div>
        <div className="ad-meaning">
          <small>{t('What this means', 'Was das bedeutet')}</small>
          <p>
            {/* The month-ago comparison only when the share itself moved; otherwise the difference
                comes from the whole portfolio growing and reads like a change in this position. */}
            {lang2(
              <>
                If {p.name} falls 10%, the portfolio loses about <b>{money(p.amount * 0.1)}</b>.
                {Math.abs(change) >= 0.5 && (
                  <>
                    {' '}
                    A month ago, with the portfolio at {money(s.previousTotal)}, it would have been {money(Math.round(((s.previousTotal * old) / 100) * 0.1))}.
                  </>
                )}
              </>,
              <>
                Fällt {p.name} um 10&nbsp;%, verliert das Portfolio etwa <b>{money(p.amount * 0.1)}</b>.
                {Math.abs(change) >= 0.5 && (
                  <>
                    {' '}
                    Vor einem Monat, bei einem Portfolio von {money(s.previousTotal)}, wären es {money(Math.round(((s.previousTotal * old) / 100) * 0.1))} gewesen.
                  </>
                )}
              </>
            )}
          </p>
        </div>
        {i === 0 && !readOnly && (onKeep || onLimitDone) ? (
          /* Atlas: three equal ways out — ask the AI, keep the portfolio, or change the limit.
             Each one ends the run with a journal entry, so the AI path is not the only finish. */
          <>
            {limitChanged ? (
              <button type="button" className="ad-main" onClick={onLimitDone}>
                {t('Done: keep the new limit', 'Fertig: neues Limit behalten')}
              </button>
            ) : (
              <button type="button" className="ad-main" onClick={onCompare}>
                {t('See options', 'Optionen ansehen')}
                <small>{t('AI', 'KI')}</small>
              </button>
            )}
            {limitChanged && (
              <button type="button" className="ad-secondary" onClick={onCompare}>
                {t('See AI options instead', 'Stattdessen KI-Optionen ansehen')}
              </button>
            )}
            <button
              type="button"
              className="ad-secondary"
              onClick={() => {
                setRaw(String(cap))
                setEditing(!editing)
              }}
              aria-expanded={editing}
            >
              {t('Change limit', 'Limit ändern')}
            </button>
            {editing && !readOnly && limitForm(i)}
            {!limitChanged && (
              <button type="button" className="ad-secondary" onClick={onKeep}>
                {t('Keep as is, no trades', 'So lassen, keine Trades')}
              </button>
            )}
          </>
        ) : (
          status && (
            <>
              <button type="button" className="ad-main" onClick={onCompare}>
                {readOnly ? t('Open journal', 'Journal öffnen') : t('See options', 'Optionen ansehen')}
                {!readOnly && <small>{t('AI', 'KI')}</small>}
              </button>
              {!readOnly && (i === 0 || (i === 1 && onNorth)) && (
                <button
                  type="button"
                  className="ad-secondary"
                  onClick={() => {
                    setRaw(String(cap))
                    setEditing(!editing)
                  }}
                  aria-expanded={editing}
                >
                  {t('Change limit', 'Limit ändern')}
                </button>
              )}
              {editing && !readOnly && limitForm(i)}
            </>
          )
        )}
      </>
    )
  }
  /* The limit form opens right under the "Change limit" button and says what the new value would change. */
  function limitForm(i: number) {
    const p = parts[i]
    const value = share(i)
    const n = Number(raw)
    const valid = raw !== '' && n > 0 && n <= 100
    const nextGap = n - value
    return (
      <form
        className="atlas-form"
        onSubmit={(e) => {
          e.preventDefault()
          const n = Number(raw)
          if (n > 0 && n <= 100) {
            if (i === 0) onLimit(n, reason ?? undefined)
            else onNorth?.(n)
            setEditing(false)
            setReason(null)
          }
        }}
      >
        <label>
          {t('Your limit for ', 'Dein Limit für ')}
          {p.name}, %<input autoFocus required type="number" inputMode="decimal" min=".1" max="100" step=".1" value={raw} onChange={(e) => setRaw(e.target.value)} />
        </label>
        {valid && (
          <p className="atlas-form-preview" aria-live="polite">
            {nextGap < 0
              ? t('With ' + pc(n) + ': ' + p.name + ' would be ' + pc(-nextGap) + ' over the limit.', 'Mit ' + pc(n) + ': ' + p.name + ' läge ' + pc(-nextGap) + ' über dem Limit.')
              : t(
                  'With ' + pc(n) + ': ' + pc(nextGap) + ' left, about ' + money((s.total * nextGap) / 100) + (tag(nextGap) ? ' · ' + tag(nextGap).toLowerCase() : ' · no warning'),
                  'Mit ' + pc(n) + ': noch ' + pc(nextGap) + ', etwa ' + money((s.total * nextGap) / 100) + (tag(nextGap) ? ' · ' + tag(nextGap) : ' · keine Warnung')
                )}
          </p>
        )}
        {i === 0 && (
          <>
            {n > startLimit && n > value && (
              <p className="atlas-form-note">
                {t(
                  'A higher limit removes the warning, but ' + p.name + ' stays at ' + pc(value) + ' of the portfolio.',
                  'Ein höheres Limit entfernt die Warnung, aber ' + p.name + ' bleibt bei ' + pc(value) + ' des Portfolios.'
                )}
              </p>
            )}
            <fieldset className="atlas-reasons">
              <legend>{t('Why are you changing it? · optional', 'Warum änderst du es? · freiwillig')}</legend>
              {(Object.keys(limitReasons) as LimitReason[]).map((key) => (
                <button key={key} type="button" aria-pressed={reason === key} onClick={() => setReason(reason === key ? null : key)}>
                  {limitReasons[key]}
                </button>
              ))}
            </fieldset>
          </>
        )}
        <button type="submit">{t('Save limit', 'Limit speichern')}</button>
      </form>
    )
  }
  const room = money(Math.abs((s.total * atlasGap) / 100))
  return (
    <section className="ad">
      {tag(atlasGap) && (!fromNotice || over) && (
        <button type="button" className={'ad-alert ' + (over ? 'breached' : '')} onClick={reveal}>
          <i aria-hidden="true">!</i>
          <span>
            <b>
              {over
                ? t(atlas + ' is over your limit', atlas + ' liegt über deinem Limit')
                : atlasGap === 0
                  ? t(atlas + ' has reached your limit', atlas + ' hat dein Limit erreicht')
                  : t(atlas + ' is close to your limit', atlas + ' ist nahe an deinem Limit')}
            </b>
            <small>
              {over
                ? t(pc(share(0)) + ' with a ' + pc(limit) + ' limit · ≈ ' + room + ' over', pc(share(0)) + ' bei einem Limit von ' + pc(limit) + ' · ≈ ' + room + ' darüber')
                : t(pc(share(0)) + ' of ' + pc(limit) + ' · ≈ ' + room + ' left', pc(share(0)) + ' von ' + pc(limit) + ' · noch ≈ ' + room)}
            </small>
          </span>
          <em aria-hidden="true">›</em>
        </button>
      )}
      <section className="ad-card">
        <div className="ad-title">
          <b>{t('Allocation', 'Zusammensetzung')}</b>
          <b>{money(s.total)}</b>
        </div>
        {chart && (
          <div
            className="ad-ring"
            style={{background: 'conic-gradient(' + gradient + ')'}}
            role="img"
            aria-label={chosen ? chosen.name + ' ' + pc(share(selected!)) : t('Whole portfolio ', 'Gesamtes Portfolio ') + money(s.total)}
          >
            <div className="ad-ring-center">
              <strong>{chosen ? pc(share(selected!)) : money(s.total)}</strong>
              <small>{chosen?.name ?? t('whole portfolio', 'gesamtes Portfolio')}</small>
              {chosen && <small>{money(chosen.amount)}</small>}
            </div>
            {selected === 0 && <i style={{transform: 'rotate(' + limit * 3.6 + 'deg)'}} />}
          </div>
        )}
        {parts.map((p, i) => {
          const cap = limits[i],
            status = cap == null ? '' : tag(cap - share(i))
          return (
            <div key={p.name} className={'ad-item ' + (selected === i ? 'active ' : '') + (cap != null && share(i) > cap ? 'breached' : '')} ref={i === 0 ? detail : undefined} tabIndex={-1}>
              <button type="button" className="ad-row" onClick={() => toggle(i)} aria-expanded={selected === i}>
                <i style={{backgroundColor: colors[i]}} />
                <b>{p.name}</b>
                {status && <small>{status}</small>}
                <strong>{pc(share(i))}</strong>
              </button>
              {selected === i && analysis(i)}
            </div>
          )
        })}
      </section>
    </section>
  )
}
// Variant of t() for sentences with markup inside.
function lang2(en: ReactNode, de: ReactNode) {
  return lang === 'de' ? de : en
}
