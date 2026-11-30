import {type FormEvent, type ReactNode, useEffect, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {lang, money, num, pc, t as tx} from '../config/i18n'
import {entryMode, hintMode, participant, scenario as s, type Trade} from '../config/scenario'
import {AtlasLimit, type LimitReason, returnSale} from './AtlasLimit'
import {buildRecord, downloadRecord} from './export'
import {Portfolios} from './Portfolios'
import './style.css'
import './invest.css'
import {parseAmount} from './amount'
import {type Action, type Choice, type Draft, direction, effect, fresh, restore, stages, storageKey, withEvent} from './draft'
import {LayoutReview} from './LayoutReview'
import {AuthorshipForm, AuthorshipSummary, DemoSheet, describeOwn, HintBlock, OwnDecisionForm, OwnSummary} from './research'
import type {OwnDecision} from './research-data'
import {Dashboard} from './study/Dashboard'
import {Start} from './study/Start'
import {StudyRun, StudySetup} from './study/Study'
import {journalSummary, summarizeChange} from './verdict'

const titles = [tx('Portfolio', 'Portfolio'), tx('Proposal', 'Vorschlag'), tx('Choose trades', 'Trades auswählen'), tx('Review', 'Prüfen'), tx('Journal', 'Journal')]
// "Postpone" means something concrete: no order now, and the trade comes back as a reminder in a week.
const verbs: Record<Action, string> = {accept: tx('Accept', 'Annehmen'), edit: tx('Amount', 'Betrag'), reject: tx('Reject', 'Ablehnen'), later: tx('Remind me in 7 days', 'In 7 Tagen erinnern')}
const statuses: Record<Action, string> = {
  accept: tx('Accepted', 'Angenommen'),
  edit: tx('Amount changed', 'Betrag geändert'),
  reject: tx('Rejected', 'Abgelehnt'),
  later: tx('Reminder in 7 days', 'Erinnerung in 7 Tagen')
}
const share = (n: number) => pc((n * 100) / s.total)
const limitText = (limit: number | null) => (limit === null ? tx('Not set', 'Nicht festgelegt') : pc(limit))
function Row({label, value}: {label: ReactNode; value: ReactNode}) {
  return (
    <div className="row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
function Stat({label, value}: {label: string; value: string}) {
  return (
    <div>
      <small>{label}</small>
      <b>{value}</b>
    </div>
  )
}
function Asset({trade}: {trade: Trade}) {
  return (
    <span className="asset">
      <i className="dot" style={{background: trade.color}} />
      {trade.name}
    </span>
  )
}
function Portfolio({
  trades,
  limit,
  onLimit,
  readOnly,
  onAtlas,
  onCompare,
  onKeep,
  onLimitDone,
  limitChanged,
  fromNotice
}: {
  fromNotice: boolean
  onAtlas: (value: number, reason?: LimitReason) => void
  onCompare: () => void
  onKeep: () => void
  onLimitDone: () => void
  limitChanged: boolean
  trades: Trade[]
  limit: number | null
  readOnly: boolean
  onLimit: (value: number | null) => void
}) {
  const [editing, setEditing] = useState<'north' | 'atlas' | null>(null)
  const [value, setValue] = useState('')
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const n = Number(value)
    if (value !== '' && (!Number.isFinite(n) || n <= 0 || n > 100)) return
    if (editing === 'atlas') {
      if (!value) return
      onAtlas(n)
    } else onLimit(value === '' ? null : n)
    setEditing(null)
  }
  return (
    <>
      <AtlasLimit
        fromNotice={fromNotice}
        northLimit={limit}
        onNorth={onLimit}
        limit={trades[0].limit!}
        onLimit={onAtlas}
        onCompare={onCompare}
        onKeep={onKeep}
        onLimitDone={onLimitDone}
        limitChanged={limitChanged}
        readOnly={readOnly}
      />
      <details className="allocation">
        <summary>{tx('Limits and horizon', 'Limits und Horizont')}</summary>
        <section className="card limits">
          <Row
            label={
              <span className="limit-label">
                <i className="coin clock" aria-hidden="true" />
                {tx('Horizon', 'Horizont')}
              </span>
            }
            value={s.horizon}
          />
          {trades.map((trade) => (
            <Row
              key={trade.id}
              label={
                <span className="limit-label">
                  <i className={'coin ' + trade.id} aria-hidden="true">
                    {trade.name[0]}
                  </i>
                  <span>
                    {trade.name}
                    <small>
                      {tx('Position limit · ', 'Positionslimit · ')}
                      {trade.kind}
                    </small>
                  </span>
                </span>
              }
              value={
                readOnly ? (
                  limitText(trade.limit)
                ) : trade.id === 'north' || trade.id === 'atlas' ? (
                  <button
                    type="button"
                    className="limit-edit"
                    onClick={() => {
                      setValue(trade.limit === null ? '' : String(trade.limit))
                      setEditing(trade.id === 'atlas' ? 'atlas' : 'north')
                    }}
                  >
                    {trade.limit === null ? tx('Set a limit', 'Limit festlegen') : pc(trade.limit) + tx(' · Change', ' · Ändern')}
                  </button>
                ) : (
                  pc(trade.limit!)
                )
              }
            />
          ))}
        </section>
      </details>
      {editing && (
        <form className="card limit-form" onSubmit={save}>
          <label>
            {editing === 'atlas' ? tx('Maximum share of Atlas stock, %', 'Maximaler Anteil der Aktie Atlas, %') : tx('Maximum share of North ETF, %', 'Maximaler Anteil des ETF North, %')}
            <input required={editing === 'atlas'} autoFocus type="number" min="0.1" max="100" step="0.1" value={value} onChange={(e) => setValue(e.target.value)} />
          </label>
          <small>
            {tx('You set the upper bound yourself. ', 'Die Obergrenze legst du selbst fest. ')}
            {editing === 'north' ? tx('Leave it empty if you don’t need a limit.', 'Lass das Feld leer, wenn du kein Limit brauchst.') : ''}
          </small>
          <button type="submit" className="btn primary">
            {tx('Save limit', 'Limit speichern')}
          </button>
          <button type="button" className="text-action" onClick={() => setEditing(null)}>
            {tx('Cancel', 'Abbrechen')}
          </button>
        </form>
      )}
    </>
  )
}
function AmountSheet({trade, d, cash, close, save}: {trade: Trade; d?: Choice; cash: number; close: () => void; save: (value: number) => void}) {
  const sheet = useRef<HTMLDialogElement>(null)
  const [raw, setRaw] = useState(String(d?.action === 'edit' ? d.amount : Math.abs(trade.delta)))
  const [error, setError] = useState('')
  const parsed = parseAmount(raw)
  const amount = parsed ?? 0
  const max = trade.delta < 0 ? trade.holding : cash + effect(trade, d)
  const valid = parsed !== null && amount <= max
  useEffect(() => {
    const el = sheet.current!
    el.showModal()
    return () => el.close()
  }, [])
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!valid) {
      setError(tx('Enter an amount from ' + money(0.01) + ' to ' + money(max) + ', to the cent.', 'Gib einen Betrag von ' + money(0.01) + ' bis ' + money(max) + ' auf den Cent genau ein.'))
      return
    }
    save(amount)
  }
  return (
    <dialog
      className="sheet"
      ref={sheet}
      aria-labelledby="amount-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === sheet.current) close()
      }}
    >
      <form className="sheet-body" onSubmit={submit}>
        <div className="grab" />
        <div className="sheet-head">
          {/* Same word as the button that opens it. */}
          <h2 id="amount-title">{tx('Amount', 'Betrag')}</h2>
          <button className="round" type="button" aria-label={tx('Close', 'Schließen')} onClick={close}>
            ×
          </button>
        </div>
        <p>
          {direction(trade)} · {trade.name}
        </p>
        <label>
          {tx('Trade amount, €', 'Orderbetrag, €')}
          <input
            autoFocus
            inputMode="decimal"
            value={raw}
            onChange={(e) => {
              setRaw(e.target.value)
              setError('')
            }}
          />
        </label>
        <Row label={tx('Share after the trade', 'Anteil nach der Order')} value={valid ? share(trade.holding + Math.sign(trade.delta) * amount) : '—'} />
        <Row label={tx('Your limit', 'Dein Limit')} value={limitText(trade.limit)} />
        {error && (
          <p className="warn" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn primary">
          {tx('Apply', 'Übernehmen')}
        </button>
      </form>
    </dialog>
  )
}
function TradeCard({trade, d, onChoice, editing, onEdit, cash}: {trade: Trade; d?: Choice; onChoice: (choice: Choice) => void; editing: boolean; onEdit: (v: boolean) => void; cash: number}) {
  // Once decided, the card folds into one line; "Change" opens it again for another choice.
  const [open, setOpen] = useState(!d)
  if (d && !open && !editing) {
    const moved = effect(trade, d)
    return (
      <article className="card trade-done">
        <i aria-hidden="true" className={'coin ' + trade.id}>
          {trade.name[0]}
        </i>
        <span>
          <b>{trade.name}</b>
          <small>{moved ? direction(trade) + ' ' + money(Math.abs(moved)) : tx('No order', 'Keine Order')}</small>
        </span>
        <span className={'status ' + d.action}>{statuses[d.action]}</span>
        <button type="button" className="text-action" onClick={() => setOpen(true)} aria-label={tx('Change the decision on ', 'Entscheidung ändern für ') + trade.name}>
          {tx('Change', 'Ändern')}
        </button>
      </article>
    )
  }
  return (
    <article className="card trade">
      <div className="instrument">
        <i aria-hidden="true" className={'coin ' + trade.id}>
          {trade.name[0]}
        </i>
        <div>
          <h2>{trade.name}</h2>
          <small>
            {trade.kind} · {direction(trade)}
          </small>
        </div>
        {/* After a changed amount the header shows both, so the AI amount is never mistaken for the order. */}
        {d?.action === 'edit' ? (
          <strong className="amount-changed">
            <span className="sr-only">{tx('AI amount ', 'KI-Betrag ')}</span>
            <s>{money(Math.abs(trade.delta))}</s>
            <span className="sr-only">{tx(', your amount ', ', dein Betrag ')}</span> {money(d.amount)}
          </strong>
        ) : (
          <strong>{money(Math.abs(trade.delta))}</strong>
        )}
      </div>
      <div className="stats">
        <Stat label={tx('Now', 'Jetzt')} value={share(trade.holding)} />
        <Stat label={tx('AI proposal', 'KI-Vorschlag')} value={share(trade.holding + trade.delta)} />
        <Stat label={tx('Your limit', 'Dein Limit')} value={limitText(trade.limit)} />
        <Stat label={tx('Your choice', 'Deine Wahl')} value={d ? share(trade.holding + effect(trade, d)) : '—'} />
      </div>
      <div className="choices">
        {(Object.keys(verbs) as Action[]).map((action) => (
          <button
            type="button"
            key={action}
            className="choice"
            data-id={trade.id}
            data-act={action}
            aria-pressed={d?.action === action}
            onClick={() => {
              if (action === 'edit') onEdit(true)
              else {
                onChoice({action, amount: action === 'accept' ? Math.abs(trade.delta) : 0})
                setOpen(false)
              }
            }}
          >
            {verbs[action]}
          </button>
        ))}
      </div>
      {editing && (
        <AmountSheet
          trade={trade}
          d={d}
          cash={cash}
          close={() => onEdit(false)}
          save={(amount) => {
            onChoice({action: 'edit', amount})
            setOpen(false)
          }}
        />
      )}
    </article>
  )
}
function Report({trade, d}: {trade: Trade; d: Choice}) {
  const delta = effect(trade, d)
  return (
    <article className="card">
      <div className="headrow">
        <h3>
          <Asset trade={trade} />
        </h3>
        <span className={'status ' + d.action}>{statuses[d.action]}</span>
      </div>
      <div className="stats">
        <Stat label={tx('AI proposal', 'KI-Vorschlag')} value={direction(trade) + ' ' + money(Math.abs(trade.delta))} />
        <Stat
          label={tx('Your action', 'Deine Aktion')}
          value={delta ? direction(trade) + ' ' + money(Math.abs(delta)) : d.action === 'later' ? tx('No order for now', 'Vorerst keine Order') : tx('No order', 'Keine Order')}
        />
        <Stat label={tx('Share before / after', 'Anteil vorher / nachher')} value={share(trade.holding) + ' / ' + share(trade.holding + delta)} />
      </div>
      {trade.limit !== null && (100 * (trade.holding + delta)) / s.total > trade.limit && (
        <p className="warn">{tx('The chosen share exceeds your ' + pc(trade.limit) + ' limit.', 'Der gewählte Anteil überschreitet dein Limit von ' + pc(trade.limit) + '.')}</p>
      )}
    </article>
  )
}
/* Own-first mode: what changed between the plan made before the AI idea and the final choice. */
function ChangeCard({own, trades, c}: {own: OwnDecision; trades: Trade[]; c: Draft['choices']}) {
  const change = summarizeChange(own, trades, c)
  return (
    <section className="card change">
      <h2>{tx('Before and after the AI idea', 'Vor und nach der KI-Idee')}</h2>
      <div className="change-row">
        <small>{tx('Your plan before the AI · confidence ' + own.confidence + ' of 5', 'Dein Plan vor der KI · Sicherheit ' + own.confidence + ' von 5')}</small>
        <b>{describeOwn(own)}</b>
      </div>
      <div className="change-row">
        <small>{tx('AI idea', 'KI-Idee')}</small>
        <b>{change.idea}</b>
      </div>
      <div className="change-row">
        <small>{tx('Your result', 'Dein Ergebnis')}</small>
        <b>{change.final}</b>
      </div>
      <p className={'change-verdict' + (change.moved.length ? ' moved' : '')}>{change.verdict}</p>
    </section>
  )
}
/* The "done" moment after confirming: a check, how many practice orders were placed and what they were. */
function Placed({trades, c}: {trades: Trade[]; c: Draft['choices']}) {
  const placedOrders = trades.filter((trade) => effect(trade, c[trade.id]) !== 0)
  const n = placedOrders.length
  return (
    <section className="placed" role="status">
      <span className="placed-mark" aria-hidden="true">
        <svg viewBox="0 0 52 52" width="64" height="64">
          <circle cx="26" cy="26" r="24" />
          <path d="M15 27l7 7 15-16" />
        </svg>
      </span>
      <h2>{n === 0 ? tx('Finished without orders', 'Ohne Orders abgeschlossen') : n === 1 ? tx('1 practice order placed', '1 Übungsorder erteilt') : tx(n + ' practice orders placed', n + ' Übungsorders erteilt')}</h2>
      {n > 0 && (
        <ul>
          {placedOrders.map((trade) => (
            <li key={trade.id}>
              <span>
                {direction(trade)} {trade.name}
              </span>
              <b>{money(Math.abs(effect(trade, c[trade.id])))}</b>
            </li>
          ))}
        </ul>
      )}
      <p>{tx('Practice orders only: no real money moves.', 'Nur Übungsorders: Es wird kein echtes Geld bewegt.')}</p>
    </section>
  )
}
/* Journal at a glance: the investor's result next to the AI idea, in one card at the top. */
function JournalSummary({trades, c}: {trades: Trade[]; c: Draft['choices']}) {
  const s = journalSummary(trades, c)
  // Deciding differently from the AI is the point of the product, so it is stated neutrally, never as a warning.
  const adjusted = trades.filter((trade) => effect(trade, c[trade.id]) !== trade.delta).length
  return (
    <section className="card change">
      <h2>{tx('Your decision at a glance', 'Deine Entscheidung auf einen Blick')}</h2>
      <div className="change-row">
        <small>{tx('Your result', 'Dein Ergebnis')}</small>
        <b>{s.final}</b>
      </div>
      <div className="change-row">
        <small>{tx('AI idea', 'KI-Idee')}</small>
        <b>{s.idea}</b>
      </div>
      <p className="change-verdict own">
        {s.same
          ? tx('You followed the AI idea as it was.', 'Du bist der KI-Idee unverändert gefolgt.')
          : tx('You adjusted ' + adjusted + ' of ' + trades.length + ' trades.', 'Du hast ' + adjusted + ' von ' + trades.length + ' Trades angepasst.')}
      </p>
    </section>
  )
}
/* Journal entry for runs that ended without the AI trades: keeping the portfolio or changing the limit. */
function OutcomeCard({outcome, atlas, aiSeen}: {outcome: 'keep' | 'limit'; atlas: Trade; aiSeen: boolean}) {
  const now = (atlas.holding * 100) / s.total
  const limit = atlas.limit ?? 0
  const room = limit - now
  const roomText =
    room >= 0 ? tx(pc(room) + ' left, about ' + money((s.total * room) / 100), 'noch ' + pc(room) + ', etwa ' + money((s.total * room) / 100)) : tx(pc(-room) + ' over the limit', pc(-room) + ' über dem Limit')
  return (
    <section className="card change">
      <h2>{outcome === 'keep' ? tx('You kept the portfolio as it is', 'Du hast das Portfolio so gelassen') : tx('You changed the Atlas limit', 'Du hast das Limit für Atlas geändert')}</h2>
      <div className="change-row">
        <small>{tx('Atlas now', 'Atlas jetzt')}</small>
        <b>
          {pc(now)} {tx('of', 'von')} {pc(limit)} · {roomText}
        </b>
      </div>
      {outcome === 'limit' && (
        <div className="change-row">
          <small>{tx('Limit', 'Limit')}</small>
          <b>
            {pc(scenarioAtlasLimit)} → {pc(limit)}
          </b>
        </div>
      )}
      <p className="change-verdict">
        {aiSeen
          ? tx('No orders. You looked at the AI idea and decided without it.', 'Keine Orders. Du hast dir die KI-Idee angesehen und ohne sie entschieden.')
          : tx('No orders. You decided without opening the AI idea.', 'Keine Orders. Du hast entschieden, ohne die KI-Idee zu öffnen.')}
      </p>
    </section>
  )
}
const scenarioAtlasLimit = s.trades[0].limit
/** First layer of the layered explanation for the Atlas trade. */
function atlasWhy(trades: Trade[]) {
  const atlas = trades[0]
  const now = (atlas.holding * 100) / s.total
  const after = ((atlas.holding + atlas.delta) * 100) / s.total
  const limit = atlas.limit ?? 0
  const cashAfter = s.cash - trades.reduce((sum, trade) => sum + trade.delta, 0)
  return tx(
    atlas.name +
      ' is ' +
      pc(limit - now) +
      ' from your ' +
      pc(limit) +
      ' limit. Selling ' +
      money(-atlas.delta) +
      ' brings it to ' +
      pc(after) +
      '. The money goes to two ETFs you already hold, so free cash stays at ' +
      money(cashAfter) +
      '.',
    atlas.name +
      ' liegt ' +
      pc(limit - now) +
      ' unter deinem Limit von ' +
      pc(limit) +
      '. Ein Verkauf für ' +
      money(-atlas.delta) +
      ' senkt den Anteil auf ' +
      pc(after) +
      '. Das Geld fließt in zwei ETFs, die du schon hast, das freie Guthaben bleibt bei ' +
      money(cashAfter) +
      '.'
  )
}
const headings = [tx('Long-term', 'Langfristig'), tx('AI proposal', 'KI-Vorschlag'), tx('Choose trades', 'Trades auswählen'), tx('Review your choice', 'Auswahl prüfen'), tx('Decision journal', 'Entscheidungsjournal')]
const descriptions = [
  tx('Stocks and ETFs · Horizon ' + s.horizon, 'Aktien und ETFs · Horizont ' + s.horizon),
  tx(
    'If you want to reduce Atlas, one option is to sell part of the stock and split the amount between two ETFs you already hold.',
    'Wenn du den Anteil von Atlas senken willst, kannst du zum Beispiel einen Teil der Aktie verkaufen und den Betrag auf zwei ETFs verteilen, die du schon hast.'
  ),
  tx(
    'Check that each trade fits your limits. You can change the amount, reject a trade or postpone the decision.',
    'Prüfe, ob jeder Trade zu deinen Limits passt. Du kannst den Betrag ändern, einen Trade ablehnen oder die Entscheidung verschieben.'
  ),
  tx('Check the amounts and the effect on the portfolio. Until you confirm, any decision can be changed.', 'Prüfe die Beträge und die Wirkung auf das Portfolio. Bis zur Bestätigung kannst du jede Entscheidung ändern.'),
  tx('Your decision next to the AI idea, and two short questions about it.', 'Deine Entscheidung neben der KI-Idee und zwei kurze Fragen dazu.')
]
function App() {
  const [fromNotice, setFromNotice] = useState<boolean>(history.state?.fromNotice ?? entryMode === 'notice')
  const [draft, setDraft] = useState(restore)
  const [route, setRoute] = useState(location.hash.slice(1))
  const [editor, setEditor] = useState<string | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const [demo, setDemo] = useState(false)
  const screen = useRef<HTMLDivElement>(null)
  const home = !route || route === 'portfolios' || route === 'mandate'
  const limit = draft.northLimit ?? null
  const trades: Trade[] = s.trades.map((trade) => (trade.id === 'north' ? {...trade, limit} : trade.id === 'atlas' ? {...trade, limit: draft.atlasLimit ?? trade.limit} : trade))
  const c = draft.choices
  const cash = s.cash - s.trades.reduce((a, trade) => a + effect(trade, c[trade.id]), 0)
  const count = s.trades.filter((trade) => c[trade.id]).length
  const orders = s.trades.filter((trade) => effect(trade, c[trade.id]) !== 0).length
  const ready = count === s.trades.length && cash >= 0
  const page = draft.done && route !== 'portfolio' ? 4 : Math.max(0, Math.min(stages.indexOf(route), draft.max, ready ? 3 : 2))
  // Own-first: the AI idea stays hidden until the investor has stated a plan and a confidence.
  const gate = page === 1 && hintMode === 'own-first' && !draft.own && !draft.done
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(draft))
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }, [draft])
  useEffect(() => {
    const update = () => {
      setRoute(location.hash.slice(1))
      setEditor(null)
    }
    addEventListener('hashchange', update)
    return () => removeEventListener('hashchange', update)
  }, [])
  // biome-ignore lint/correctness/useExhaustiveDependencies: route changes between the two home routes (#portfolios/#mandate) must re-run the hash normalisation
  useEffect(() => {
    const hash = home ? '#portfolios' : '#' + stages[page]
    if (location.hash !== hash) history.replaceState(null, '', hash)
    screen.current?.focus({preventScroll: true})
    screen.current?.scrollTo(0, 0)
  }, [page, route, home])
  function go(i: number) {
    setEditor(null)
    setDraft((d) => withEvent({...d, max: Math.max(i, d.max)}, 'view', stages[i]))
    setRoute(stages[i])
    history.pushState(null, '', '#' + stages[i])
  }
  function showPortfolios() {
    setEditor(null)
    setRoute('portfolios')
    history.pushState(null, '', '#portfolios')
  }
  function openPortfolio(notice: boolean) {
    setFromNotice(notice)
    setDraft((d) => withEvent({...d, hintSeen: true}, 'enter', notice ? 'notice' : 'manual'))
    go(0)
    history.replaceState({fromNotice: notice}, '', location.href)
  }
  // Starting over asks in place, not with a browser dialog: it reads the same on every device and in embedded browsers.
  const [askReset, setAskReset] = useState(false)
  function reset() {
    setAskReset(false)
    setDraft(fresh())
    setRoute('portfolios')
    history.replaceState(null, '', '#portfolios')
  }
  // A short "done" moment after confirming, before the journal: the orders are placed, then the reflection.
  const [placed, setPlaced] = useState(false)
  // The journal's main action saves the two answers; only then does it offer a new run.
  const [answersReady, setAnswersReady] = useState(false)
  function confirmChoice() {
    setDraft((d) => withEvent({...d, done: true, outcome: 'trades', max: stages.length - 1}, 'confirm', String(orders)))
    setPlaced(true)
    setRoute(stages[4])
    history.pushState(null, '', '#journal')
  }
  // Ending without the AI trades: keep the portfolio, or keep a changed limit.
  function finishWithout(outcome: 'keep' | 'limit') {
    setEditor(null)
    setDraft((d) => withEvent({...d, done: true, outcome, max: stages.length - 1}, 'finish', outcome))
    setRoute(stages[4])
    history.pushState(null, '', '#journal')
  }
  const limitChanged = draft.atlasLimit !== undefined && draft.atlasLimit !== s.trades[0].limit
  const record = () => buildRecord(draft, trades, {scenario: s.id, participant, hint: hintMode, entry: entryMode, lang})
  const tradeRun = draft.outcome === undefined || draft.outcome === 'trades'
  // The journal itself, once the "done" moment has been dismissed (or there was none).
  const journal = page === 4 && !(placed && tradeRun)
  // The portfolio screen (step 0) has no bottom bar, so it needs no label.
  const actions = [
    '',
    tx('Review trades', 'Trades bewerten'),
    tx('Check my choice', 'Auswahl prüfen'),
    orders ? tx('Confirm in simulation', 'In der Simulation bestätigen') : tx('Finish without orders', 'Ohne Orders abschließen'),
    tx('Start a new run', 'Neuen Durchlauf starten')
  ]
  return (
    <main className={'phone' + (!home && page === 0 ? ' portfolio-detail' : '')}>
      <header className="appbar">
        {!home ? (
          <button type="button" className="round back" onClick={() => (page === 0 || page === 4 ? showPortfolios() : go(page - 1))} aria-label={tx('Back', 'Zurück')}>
            <i />
          </button>
        ) : (
          <span className="app-mark" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        )}
        <strong>TradeDraft</strong>
        {/* In a study session (?pid=…) the settings are fixed by the link, so the participant cannot switch the variant. */}
        {participant ? (
          <span className="demo">{participant}</span>
        ) : (
          <button type="button" className="demo settings-btn" onClick={() => setDemo(true)} aria-label={tx('Prototype settings', 'Einstellungen des Prototyps')}>
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
              <path
                fill="currentColor"
                d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.4-2.5 1a7.4 7.4 0 0 0-1.7-1l-.4-2.7h-4l-.4 2.7a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.4L4.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.4 2.5-1c.5.4 1.1.7 1.7 1l.4 2.7h4l.4-2.7c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.4zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"
              />
            </svg>
            {tx('Settings', 'Einstellungen')}
          </button>
        )}
      </header>
      {demo && <DemoSheet close={() => setDemo(false)} onExport={draft.done ? () => downloadRecord(record()) : undefined} />}
      {home ? (
        <Portfolios
          open={openPortfolio}
          seen={!!draft.hintSeen}
          dismiss={() => setDraft((d) => ({...d, hintSeen: true}))}
          hasJournal={draft.done}
          openJournal={() => go(4)}
          reminders={draft.done ? trades.filter((trade) => c[trade.id]?.action === 'later').map((trade) => trade.name) : []}
          decidedAt={[...(draft.events ?? [])].reverse().find((e) => e.type === 'confirm')?.t}
        />
      ) : (
        <>
          <div className="screen" id="screen" tabIndex={-1} ref={screen}>
            <div
              className="progress"
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={stages.length}
              aria-valuenow={page + 1}
              aria-label={tx('Step ', 'Schritt ') + (page + 1) + tx(' of 5 · ', ' von 5 · ') + titles[page]}
            >
              {stages.map((stage, i) => (
                <i key={stage} className={i <= page ? 'filled' : ''} />
              ))}
            </div>
            {!(page === 4 && !journal) && <h1>{gate ? tx('Your decision first', 'Zuerst deine Entscheidung') : headings[page]}</h1>}
            <p className="intro" hidden={page === 4 && !journal}>
              {gate
                ? tx('What would you do with Atlas without a hint? Pick an action and rate how sure you are.', 'Was würdest du ohne Hinweis mit Atlas tun? Wähle eine Aktion und schätze ein, wie sicher du bist.')
                : page === 4 && draft.post
                  ? // Once the answers are saved, the subtitle no longer promises questions.
                    tradeRun
                    ? tx('Your decision next to the AI idea.', 'Deine Entscheidung neben der KI-Idee.')
                    : tx('Your decision and your answers.', 'Deine Entscheidung und deine Antworten.')
                  : page === 4 && !tradeRun
                    ? tx('Your decision, and two short questions about it.', 'Deine Entscheidung und zwei kurze Fragen dazu.')
                    : descriptions[page]}
            </p>
            {page === 0 && (
              <Portfolio
                fromNotice={fromNotice}
                onAtlas={(atlasLimit, reason) => setDraft((d) => withEvent({...d, atlasLimit}, 'limit', 'atlas:' + atlasLimit + (reason ? ':' + reason : '')))}
                onCompare={() => go(draft.done ? 4 : 1)}
                onKeep={() => finishWithout('keep')}
                onLimitDone={() => finishWithout('limit')}
                limitChanged={limitChanged}
                trades={trades}
                limit={limit}
                readOnly={draft.done}
                onLimit={(northLimit) => setDraft((d) => withEvent({...d, northLimit}, 'limit', 'north:' + (northLimit ?? 'none')))}
              />
            )}
            {gate && <OwnDecisionForm holding={trades[0].holding} total={s.total} onSubmit={(own) => setDraft((d) => withEvent({...d, own}, 'own', own.choice + ':' + (own.amount ?? '') + ':' + own.confidence))} />}
            {(page === 1 || page === 2) && !gate && draft.own && <OwnSummary own={draft.own} />}
            {page === 1 && !gate && (
              <HintBlock
                mode={hintMode}
                why={atlasWhy(trades)}
                rows={trades.map((trade) => ({name: trade.name, now: (trade.holding * 100) / s.total, after: ((trade.holding + trade.delta) * 100) / s.total, limit: trade.limit}))}
                source={tx(
                  'Prices: practice prices from 26 Nov 2026, 17:30. Limits: your settings in this app. The idea is scripted for the study, not live advice.',
                  'Kurse: Übungskurse vom 26.11.2026, 17:30 Uhr. Limits: deine Einstellungen in dieser App. Die Idee ist für die Studie vorgegeben und keine echte Beratung.'
                )}
                onLayer={(layer) => setDraft((d) => withEvent(d, 'layer', String(layer)))}
              />
            )}
            {page === 1 && !gate && (
              <section className="card">
                {/* The orders in euros first: what would actually happen, before the effect on the shares. */}
                <h2>{tx('Trades in the idea', 'Trades in der Idee')}</h2>
                <ul className="idea-trades">
                  {trades.map((trade) => (
                    <li key={trade.id}>
                      <span>
                        {direction(trade)} {trade.name}
                      </span>
                      <b>{money(Math.abs(trade.delta))}</b>
                    </li>
                  ))}
                </ul>
                <h2>{tx('Shares in the portfolio', 'Anteile im Portfolio')}</h2>
                {/* The limit sits next to the result in every variant: it is the check the idea has to pass. */}
                <table className="idea-compare">
                  <thead>
                    <tr>
                      <th scope="col">{tx('Asset', 'Position')}</th>
                      <th scope="col">{tx('Now', 'Jetzt')}</th>
                      <th scope="col">{tx('With AI idea', 'Mit KI-Idee')}</th>
                      <th scope="col">{tx('Limit', 'Limit')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trades.map((trade) => (
                      <tr key={trade.id}>
                        <th scope="row">
                          <Asset trade={trade} />
                        </th>
                        <td>{share(trade.holding)}</td>
                        <td>{share(trade.holding + trade.delta)}</td>
                        <td>{trade.limit === null ? '—' : pc(trade.limit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Row label={tx('Free cash after trades', 'Freies Guthaben nach den Trades')} value={money(s.cash - trades.reduce((sum, trade) => sum + trade.delta, 0))} />
                <p className="note">
                  {tx(
                    'Calculated at current practice prices. You can pick individual trades or keep the portfolio as it is.',
                    'Berechnet mit aktuellen Übungskursen. Du kannst einzelne Trades auswählen oder das Portfolio unverändert lassen.'
                  )}
                </p>
                {/* The shortcut only pre-fills the Atlas amount. The ETF trades stay undecided, so no choice is
                    recorded that the investor did not make, and every trade still passes the choice screen. */}
                <button
                  type="button"
                  className="text-action"
                  onClick={() => {
                    setDraft((d) => withEvent({...d, choices: {...d.choices, atlas: {action: 'edit', amount: returnSale}}}, 'shortcut', 'return16'))
                    go(2)
                  }}
                >
                  {tx('Start from a return to ' + pc(16) + ' · sell ' + money(returnSale), 'Mit einer Rückkehr zu ' + pc(16) + ' beginnen · Verkauf für ' + money(returnSale))}
                </button>
              </section>
            )}
            {page === 2 && (
              <div className="cards">
                {trades.map((trade) => (
                  <TradeCard
                    key={trade.id}
                    trade={trade}
                    d={c[trade.id]}
                    editing={editor === trade.id}
                    onEdit={(v) => setEditor(v ? trade.id : null)}
                    cash={cash}
                    onChoice={(d) => {
                      setEditor(null)
                      setDraft((old) => withEvent({...old, choices: {...old.choices, [trade.id]: d}}, 'choice', trade.id + ':' + d.action + (d.action === 'edit' ? ':' + d.amount : '')))
                    }}
                  />
                ))}
              </div>
            )}
            {page === 4 && placed && tradeRun && <Placed trades={trades} c={c} />}
            {/* Journal: the result always comes first, then the questions about it, in every kind of run. */}
            {journal && tradeRun && !draft.own && <JournalSummary trades={trades} c={c} />}
            {journal && draft.own && tradeRun && <ChangeCard own={draft.own} trades={trades} c={c} />}
            {journal && !tradeRun && <OutcomeCard outcome={draft.outcome as 'keep' | 'limit'} atlas={trades[0]} aiSeen={(draft.events ?? []).some((e) => e.type === 'view' && e.key === 'idea')} />}
            {journal && participant && draft.post && (
              <section className="card study-end">
                <h2>{tx('Thank you, that’s all', 'Danke, das war’s')}</h2>
                <p>{tx('Please download your answers and send the file to the researcher.', 'Bitte lade deine Antworten herunter und schicke die Datei an das Forschungsteam.')}</p>
                <button type="button" className="btn primary" onClick={() => downloadRecord(record())}>
                  {tx('Download my answers', 'Meine Antworten herunterladen')}
                </button>
              </section>
            )}
            {journal &&
              (draft.post ? (
                <AuthorshipSummary a={draft.post} />
              ) : (
                <AuthorshipForm id="authorship" onReady={setAnswersReady} onSubmit={(post) => setDraft((d) => withEvent({...d, post}, 'authorship', post.guides.join('+') + ':' + post.ownership))} />
              ))}
            {/* The trade-by-trade report belongs to the review; the journal keeps only its summary at the top. */}
            {page === 3 && tradeRun && (
              <>
                <div className="cards">
                  {trades.map((trade) => (
                    <Report key={trade.id} trade={trade} d={c[trade.id]!} />
                  ))}
                </div>
                <div className="summary">
                  <Row label={tx('Selected orders', 'Ausgewählte Orders')} value={orders} />
                  <Row label={tx('Free cash after your choice', 'Freies Guthaben nach deiner Wahl')} value={money(cash)} />
                  <p className="note">
                    {tx(
                      'In the simulation the price is fixed, and costs and platform fees are ' + money(0) + '. All orders are practice orders.',
                      'In der Simulation ist der Kurs fest, Kosten und Plattformgebühren betragen ' + money(0) + '. Alle Orders sind Übungsorders.'
                    )}
                  </p>
                </div>
              </>
            )}
            {saveFailed && (
              <p className="note">
                {tx('Browser storage is unavailable. This journal is kept until you close the page.', 'Der Browserspeicher ist nicht verfügbar. Dieses Journal bleibt bis zum Schließen der Seite erhalten.')}
              </p>
            )}
          </div>
          {page !== 0 && !gate && (
            <footer className="dock">
              {/* The running total sits above the button, where the decision is confirmed. */}
              {page === 2 && (
                <div className="summary dock-summary" role="status">
                  {tx('Decisions ', 'Entscheidungen ')}
                  {num(count)}
                  {tx(' of ', ' von ')}
                  {num(s.trades.length)}
                  {tx(' · Cash after your choice ', ' · Guthaben nach deiner Wahl ')}
                  {money(cash)}
                  {cash < 0 ? tx(' · Not enough cash for the purchase.', ' · Nicht genug Guthaben für den Kauf.') : ''}
                </div>
              )}
              {page === 3 && (
                <button type="button" className="text-action" onClick={() => go(2)}>
                  {tx('Change choice', 'Auswahl ändern')}
                </button>
              )}
              {/* Saying no to the whole idea is one tap away, not only via the back arrow. */}
              {page === 1 && !draft.done && (
                <button type="button" className="btn secondary" onClick={() => finishWithout('keep')}>
                  {tx('Keep as is, no trades', 'So lassen, keine Trades')}
                </button>
              )}
              {journal && !draft.post && (
                <button type="submit" form="authorship" className="btn primary" disabled={!answersReady}>
                  {tx('Save and finish', 'Speichern und abschließen')}
                </button>
              )}
              {page === 4 && askReset && (
                <p className="dock-ask" role="alert">
                  {tx('Start over? This journal will be replaced.', 'Neu beginnen? Dieses Journal wird ersetzt.')}
                </p>
              )}
              {page === 4 && askReset && (
                <button type="button" className="text-action" onClick={() => setAskReset(false)}>
                  {tx('Cancel', 'Abbrechen')}
                </button>
              )}
              {!(journal && !draft.post) && (
                <button
                  type="button"
                  className="btn primary"
                  disabled={page === 2 && (!ready || !!editor)}
                  onClick={() => {
                    if (page === 4 && placed) setPlaced(false)
                    else if (page === 4) askReset ? reset() : setAskReset(true)
                    else if (draft.done) go(4)
                    else if (page === 3) confirmChoice()
                    else go(page + 1)
                  }}
                >
                  {page === 4 && placed ? tx('Open the journal', 'Zum Journal') : page === 4 && askReset ? tx('Yes, start over', 'Ja, neu beginnen') : actions[page]}
                </button>
              )}
            </footer>
          )}
        </>
      )}
    </main>
  )
}
/* Which part of the prototype to show, as in Shore Control:
   - ?study=1&pid=… → a participant's study session;
   - any explore setting in the link (hint, entry, pid) or an app screen in the hash → the explorable app;
   - #study → researcher setup, #dashboard or #session=… → researcher dashboard;
   - otherwise the start screen with the three doors. */
const params = new URLSearchParams(location.search)
const showLayouts = params.has('layouts') || location.pathname.endsWith('/layouts.html')
const appRoutes = /^#(portfolios|mandate|portfolio|idea|decision|review|journal)$/
const explore = params.has('hint') || params.has('entry') || (params.has('pid') && !params.has('study'))
function Root() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const update = () => setHash(location.hash)
    addEventListener('hashchange', update)
    return () => removeEventListener('hashchange', update)
  }, [])
  if (showLayouts) return <LayoutReview />
  if (params.has('study')) return <StudyRun />
  if (explore || appRoutes.test(hash)) return <App />
  if (hash === '#study') return <StudySetup />
  if (hash.startsWith('#dashboard') || hash.startsWith('#session=')) return <Dashboard hash={hash} />
  return <Start />
}
if (!showLayouts) document.title = tx('TradeDraft — prototype', 'TradeDraft — Prototyp')
createRoot(document.getElementById('root')!).render(<Root />)
