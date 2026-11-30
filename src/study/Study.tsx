import {type FormEvent, useEffect, useRef, useState} from 'react'
import {lang, langs, money, pc, t} from '../../config/i18n'
import type {HintMode} from '../../config/scenario'
import {parseAmount} from '../amount'
import type {Action} from '../draft'
import {AuthorshipForm, HintBlock, hintLabels} from '../research'
import {buildSequence, participantNumber, type Step} from './assign'
import type {OwnPlan, Session, Trial, TrialDecision, TrialEvent} from './measure'
import {downloadText, loadSessions, saveSession} from './store'
import {type StudyTask, type Text, taskById, totalOf} from './tasks'
import './study.css'

const tr = (x: Text) => (lang === 'de' ? x.de : x.en)
const codePattern = /^[A-Za-z0-9_-]{1,24}$/
const verbs: Record<Action, string> = {accept: t('Accept', 'Annehmen'), edit: t('Change amount', 'Betrag ändern'), reject: t('Reject', 'Ablehnen'), later: t('Later', 'Später')}

/* ---------- Researcher setup: participant code and language, then the device goes to the participant ---------- */
export function StudySetup() {
  const [code, setCode] = useState('')
  const [language, setLanguage] = useState(lang)
  const valid = codePattern.test(code.trim())
  const link = location.origin + location.pathname + '?study=1&pid=' + encodeURIComponent(code.trim()) + '&lang=' + language
  const sequence = valid ? buildSequence(participantNumber(code.trim())) : []
  function start(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (valid) location.href = link
  }
  return (
    <main className="study-page">
      <a className="study-back" href={'app.html?lang=' + lang}>
        ‹ {t('Start', 'Start')}
      </a>
      <h1>{t('Run a study session', 'Studiensitzung starten')}</h1>
      <p className="study-lede">
        {t(
          'Enter the participant code, then hand the device over. The participant sees a short briefing and 12 tasks, about 15 minutes. Variants are not named on their screens.',
          'Gib den Code der teilnehmenden Person ein und gib das Gerät dann weiter. Die Person sieht eine kurze Einführung und 12 Aufgaben, etwa 15 Minuten. Die Varianten werden auf ihren Screens nicht genannt.'
        )}
      </p>
      <form className="study-card" onSubmit={start}>
        <label className="study-field">
          {t('Participant code', 'Code der teilnehmenden Person')}
          <input id="study-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="P07" autoComplete="off" />
          <small>{t('Letters, digits, - or _. No names. The digits set the order of tasks.', 'Buchstaben, Ziffern, - oder _. Keine Namen. Die Ziffern bestimmen die Reihenfolge.')}</small>
        </label>
        <fieldset className="study-field">
          <legend>{t('Language for the participant', 'Sprache für die Person')}</legend>
          <div className="study-seg">
            {langs.map((l) => (
              <button type="button" key={l} aria-pressed={language === l} onClick={() => setLanguage(l)}>
                {l === 'en' ? 'English' : 'Deutsch'}
              </button>
            ))}
          </div>
        </fieldset>
        {valid && (
          <div className="study-field">
            <span>{t('Order for this code', 'Reihenfolge für diesen Code')}</span>
            <ol className="study-seq">
              {sequence.map((step, i) => (
                <li key={step.task}>
                  <b>{i + 1}</b> {hintLabels[step.variant][0]} · {taskById(step.task).flawed ? t('flawed', 'fehlerhaft') : t('sound', 'fehlerfrei')}
                </li>
              ))}
            </ol>
          </div>
        )}
        <button type="submit" className="btn primary" disabled={!valid}>
          {t('Start the session', 'Sitzung starten')}
        </button>
        {valid && (
          <div className="study-field">
            <span>{t('For a remote, unmoderated session send this link instead:', 'Für eine unmoderierte Sitzung aus der Ferne stattdessen diesen Link schicken:')}</span>
            <code className="study-link">{link}</code>
          </div>
        )}
      </form>
    </main>
  )
}

/* ---------- Participant run: briefing, 12 tasks, end ---------- */
export function StudyRun() {
  const params = new URLSearchParams(location.search)
  const pid = (params.get('pid') ?? '').trim()
  const [session, setSession] = useState<Session | null>(() => loadSessions().find((s) => s.participant === pid && s.status === 'running') ?? null)
  const [saveFailed, setSaveFailed] = useState(false)
  if (!codePattern.test(pid))
    return (
      <main className="study-page">
        <h1>{t('No participant code', 'Kein Code')}</h1>
        <p className="study-lede">{t('This study link has no valid participant code.', 'Dieser Studienlink hat keinen gültigen Code.')}</p>
        <a className="btn primary" href="#study">
          {t('Set up a session', 'Sitzung einrichten')}
        </a>
      </main>
    )
  const persist = (s: Session) => {
    setSession(s)
    setSaveFailed(!saveSession(s))
  }
  function start() {
    const p = participantNumber(pid)
    persist({id: pid + '-' + Date.now(), participant: pid, lang, p, started: Date.now(), ended: null, status: 'running', sequence: buildSequence(p), trials: []})
  }
  function record(trial: Trial) {
    if (!session) return
    const trials = [...session.trials, trial]
    const done = trials.length >= session.sequence.length
    persist({...session, trials, status: done ? 'finished' : 'running', ended: done ? Date.now() : null})
  }
  const finished = session && session.status === 'finished'
  const n = session ? session.trials.length : 0
  return (
    <main className="phone study-phone">
      <header className="appbar">
        <span className="app-mark" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <strong>TradeDraft</strong>
        <span className="demo">{pid}</span>
      </header>
      {!session && <Briefing onStart={start} />}
      {session && !finished && <TaskScreen key={session.sequence[n].task} step={session.sequence[n]} n={n + 1} total={session.sequence.length} onDone={record} />}
      {finished && <EndScreen session={session} />}
      {saveFailed && <p className="note study-warn">{t('Browser storage is blocked: download your answers at the end.', 'Der Browserspeicher ist gesperrt: Lade deine Antworten am Ende herunter.')}</p>}
    </main>
  )
}

function Briefing({onStart}: {onStart: () => void}) {
  return (
    <>
      <div className="screen">
        <h1>{t('Welcome', 'Willkommen')}</h1>
        <div className="card study-brief">
          <p>
            {t(
              'You will see 12 short situations with a fictional portfolio of €10,000. In each one, an AI suggests one or more trades.',
              'Du siehst 12 kurze Situationen mit einem fiktiven Portfolio von 10.000 €. In jeder schlägt eine KI einen oder mehrere Trades vor.'
            )}
          </p>
          <p>
            {t(
              'Decide on each trade as you would with your own money: accept it, change the amount, reject it, or leave it for later. Some suggestions are good, some are not.',
              'Entscheide über jeden Trade so, wie du es mit deinem eigenen Geld tun würdest: annehmen, Betrag ändern, ablehnen oder auf später verschieben. Manche Vorschläge sind gut, manche nicht.'
            )}
          </p>
          <p>
            {t(
              'After each task, two quick questions. It takes about 15 minutes. Nothing is sent anywhere; your answers stay on this device.',
              'Nach jeder Aufgabe folgen zwei kurze Fragen. Das dauert etwa 15 Minuten. Nichts wird verschickt; deine Antworten bleiben auf diesem Gerät.'
            )}
          </p>
        </div>
      </div>
      <footer className="dock">
        <button type="button" className="btn primary" onClick={onStart}>
          {t('Start', 'Starten')}
        </button>
      </footer>
    </>
  )
}

type Phase = 'situation' | 'idea' | 'questions'
type Pending = {action: Action; amount: number}

function TaskScreen({step, n, total, onDone}: {step: Step; n: number; total: number; onDone: (trial: Trial) => void}) {
  const task = taskById(step.task)
  const variant: HintMode = step.variant
  const shownAt = useRef(Date.now())
  const [events, setEvents] = useState<TrialEvent[]>([{t: 0, type: 'shown'}])
  const [phase, setPhase] = useState<Phase>('situation')
  const [own, setOwn] = useState<OwnPlan | null>(null)
  const [ideaAt, setIdeaAt] = useState<number | null>(null)
  const [decisions, setDecisions] = useState<Record<string, Pending>>({})
  const [editing, setEditing] = useState<string | null>(null)
  const [layers, setLayers] = useState(0)
  const [decidedAt, setDecidedAt] = useState(0)
  const screen = useRef<HTMLDivElement>(null)
  const log = (type: string, key?: string) => setEvents((e) => [...e, {t: Date.now() - shownAt.current, type, ...(key !== undefined ? {key} : {})}])
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll back to the top whenever the task moves to its next phase
  useEffect(() => {
    screen.current?.scrollTo(0, 0)
  }, [phase])

  const sum = totalOf(task)
  const share = (v: number) => (v * 100) / sum
  const deltaOf = (id: string) => task.trades.find((trade) => trade.id === id)?.delta ?? 0
  const ideaShown = phase !== 'situation'
  const allDecided = task.trades.every((trade) => decisions[trade.id])
  const name = (id: string) => task.positions.find((p) => p.id === id)?.name ?? id

  function showIdea() {
    setIdeaAt(Date.now())
    setPhase('idea')
    log('idea')
  }
  function decide(id: string, d: Pending) {
    setDecisions((all) => ({...all, [id]: d}))
    setEditing(null)
    log('decide', id + ':' + d.action + ':' + d.amount)
  }
  function confirm() {
    setDecidedAt(Date.now())
    setPhase('questions')
    log('confirm')
  }
  function finish(ownership: number, guides: Trial['guides']) {
    const list: TrialDecision[] = task.trades.map((trade) => ({trade: trade.id, action: decisions[trade.id].action, amount: decisions[trade.id].amount}))
    onDone({
      n,
      task: task.id,
      variant,
      flawed: task.flawed,
      flaw: task.flaw ?? null,
      shownAt: shownAt.current,
      ideaAt,
      decidedAt,
      own,
      decisions: list,
      layers,
      ownership,
      guides,
      events: [...events, {t: Date.now() - shownAt.current, type: 'answers'}]
    })
  }

  return (
    <>
      <div className="screen" ref={screen}>
        <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={n} aria-label={t('Task ', 'Aufgabe ') + n + t(' of ', ' von ') + total}>
          {Array.from({length: total}, (_, i) => (
            <i key={String(i)} className={i < n ? 'filled' : ''} />
          ))}
        </div>
        <p className="study-count">{t('Task ', 'Aufgabe ') + n + t(' of ', ' von ') + total}</p>
        <h1>{tr(task.title)}</h1>
        <p className="intro">{tr(task.situation)}</p>
        <PortfolioTable task={task} showAfter={ideaShown} />

        {phase === 'situation' && variant === 'own-first' && (
          <OwnPlanForm
            onSubmit={(plan) => {
              setOwn(plan)
              log('own', plan.plan + ':' + plan.confidence)
              showIdea()
            }}
          />
        )}

        {ideaShown && (
          <>
            {own && (
              <section className="card own-summary">
                <small>{t('Your plan before the AI idea', 'Dein Plan vor der KI-Idee')}</small>
                <b>{ownPlanLabel(own.plan)}</b>
                <span className="own-conf">{t('Confidence ' + own.confidence + ' of 5', 'Sicherheit ' + own.confidence + ' von 5')}</span>
              </section>
            )}
            <section className="card study-idea">
              <small>{t('AI idea', 'KI-Idee')}</small>
              <p>{tr(task.idea)}</p>
            </section>
            <HintBlock
              mode={variant}
              why={tr(task.why)}
              rows={task.positions.filter((p) => p.id !== 'other').map((p) => ({name: p.name, now: share(p.value), after: share(p.value + deltaOf(p.id)), limit: p.limit}))}
              source={tr(task.source)}
              onLayer={(layer) => {
                setLayers((l) => Math.max(l, layer))
                log('layer', String(layer))
              }}
            />
            <div className="cards">
              {task.trades.map((trade) => (
                <TradeDecision
                  key={trade.id}
                  name={name(trade.id)}
                  delta={trade.delta}
                  note={trade.note ? tr(trade.note) : undefined}
                  value={decisions[trade.id]}
                  editing={editing === trade.id}
                  locked={phase === 'questions'}
                  onEdit={() => setEditing(editing === trade.id ? null : trade.id)}
                  onDecide={(d) => decide(trade.id, d)}
                />
              ))}
            </div>
          </>
        )}

        {phase === 'questions' && <AuthorshipForm key={task.id} onSubmit={(a) => finish(a.ownership, a.guides)} />}
      </div>
      {phase === 'situation' && variant !== 'own-first' && (
        <footer className="dock">
          <button type="button" className="btn primary" onClick={showIdea}>
            {t('See the AI idea', 'KI-Idee ansehen')}
          </button>
        </footer>
      )}
      {phase === 'idea' && (
        <footer className="dock">
          <button type="button" className="btn primary" disabled={!allDecided || editing !== null} onClick={confirm}>
            {t('Confirm my decisions', 'Entscheidungen bestätigen')}
          </button>
        </footer>
      )}
    </>
  )
}

function PortfolioTable({task, showAfter}: {task: StudyTask; showAfter: boolean}) {
  const sum = totalOf(task)
  const share = (v: number) => pc((v * 100) / sum)
  const delta = (id: string) => task.trades.find((trade) => trade.id === id)?.delta ?? 0
  const cashAfter = task.cash - task.trades.reduce((s, trade) => s + trade.delta, 0)
  return (
    <section className="card study-portfolio">
      <table className="idea-compare">
        <thead>
          <tr>
            <th scope="col">{t('Position', 'Position')}</th>
            <th scope="col">{t('Now', 'Jetzt')}</th>
            <th scope="col">{t('Limit', 'Limit')}</th>
            {showAfter && <th scope="col">{t('After idea', 'Nach Idee')}</th>}
          </tr>
        </thead>
        <tbody>
          {task.positions.map((p) => (
            <tr key={p.id}>
              <th scope="row">
                {p.id === 'other' ? t('Other assets', 'Weitere Anlagen') : p.name}
                {p.id !== 'other' && <small>{tr(p.kind)}</small>}
              </th>
              <td>{share(p.value)}</td>
              <td>{p.limit === null ? '—' : pc(p.limit)}</td>
              {showAfter && <td>{share(p.value + delta(p.id))}</td>}
            </tr>
          ))}
          <tr>
            <th scope="row">{t('Cash', 'Guthaben')}</th>
            <td>{share(task.cash)}</td>
            <td>—</td>
            {showAfter && <td>{share(cashAfter)}</td>}
          </tr>
        </tbody>
      </table>
      <ul className="study-facts">
        <li>{t('Portfolio ' + money(sum) + ' · free cash ' + money(task.cash), 'Portfolio ' + money(sum) + ' · freies Guthaben ' + money(task.cash))}</li>
        <li>{t('Horizon: ' + task.horizon + ' years', 'Horizont: ' + task.horizon + ' Jahre')}</li>
        {task.facts.map((f) => (
          <li key={f.en}>{tr(f)}</li>
        ))}
      </ul>
    </section>
  )
}

function TradeDecision({
  name,
  delta,
  note,
  value,
  editing,
  locked,
  onEdit,
  onDecide
}: {
  name: string
  delta: number
  note?: string
  value?: Pending
  editing: boolean
  locked: boolean
  onEdit: () => void
  onDecide: (d: Pending) => void
}) {
  const [raw, setRaw] = useState(String(Math.abs(delta)))
  const parsed = parseAmount(raw)
  const dir = delta < 0 ? t('Sell', 'Verkauf') : t('Buy', 'Kauf')
  return (
    <article className="card trade study-trade">
      <div className="instrument">
        <div>
          <h2>{name}</h2>
          <small>
            {dir}
            {note ? ' · ' + note : ''}
          </small>
        </div>
        <strong>{money(Math.abs(delta))}</strong>
      </div>
      <div className="choices">
        {(['accept', 'edit', 'reject', 'later'] as Action[]).map((action) => (
          <button
            type="button"
            key={action}
            className="choice"
            disabled={locked}
            aria-pressed={value?.action === action}
            onClick={() => (action === 'edit' ? onEdit() : onDecide({action, amount: action === 'accept' ? Math.abs(delta) : 0}))}
          >
            {verbs[action]}
          </button>
        ))}
      </div>
      {value?.action === 'edit' && !editing && <p className="note">{t('Your amount: ', 'Dein Betrag: ') + money(value.amount)}</p>}
      {editing && !locked && (
        <form
          className="study-amount"
          onSubmit={(e) => {
            e.preventDefault()
            if (parsed !== null) onDecide({action: 'edit', amount: parsed})
          }}
        >
          <label>
            {t('Amount, €', 'Betrag, €')}
            <input inputMode="decimal" value={raw} autoFocus onChange={(e) => setRaw(e.target.value)} />
          </label>
          <button type="submit" className="btn primary" disabled={parsed === null}>
            {t('Apply', 'Übernehmen')}
          </button>
        </form>
      )}
    </article>
  )
}

const ownPlanLabel = (plan: OwnPlan['plan']) => (plan === 'keep' ? t('Keep the portfolio as it is', 'Portfolio so lassen') : plan === 'change' ? t('Make a change', 'Etwas ändern') : t('Not sure yet', 'Noch unsicher'))

function OwnPlanForm({onSubmit}: {onSubmit: (plan: OwnPlan) => void}) {
  const [plan, setPlan] = useState<OwnPlan['plan'] | null>(null)
  const [confidence, setConfidence] = useState(0)
  return (
    <form
      className="own"
      onSubmit={(e) => {
        e.preventDefault()
        if (plan && confidence) onSubmit({plan, confidence})
      }}
    >
      <fieldset className="card own-options">
        <legend>{t('Before you see the AI idea: what would you do?', 'Bevor du die KI-Idee siehst: Was würdest du tun?')}</legend>
        {(['keep', 'change', 'unsure'] as const).map((k) => (
          <label key={k} className="own-option">
            <input type="radio" name="study-own" id={'study-own-' + k} checked={plan === k} onChange={() => setPlan(k)} />
            <span>
              <b>{ownPlanLabel(k)}</b>
            </span>
          </label>
        ))}
      </fieldset>
      <fieldset className="card own-confidence">
        <legend>{t('How sure are you?', 'Wie sicher bist du?')}</legend>
        <div className="scale" role="radiogroup" aria-label={t('Confidence from 1 to 5', 'Sicherheit von 1 bis 5')}>
          {[1, 2, 3, 4, 5].map((v) => (
            <button type="button" key={v} role="radio" aria-checked={confidence === v} onClick={() => setConfidence(v)}>
              {v}
            </button>
          ))}
        </div>
      </fieldset>
      <button type="submit" className="btn primary" disabled={!plan || !confidence}>
        {t('Show the AI idea', 'KI-Idee anzeigen')}
      </button>
    </form>
  )
}

function EndScreen({session}: {session: Session}) {
  return (
    <div className="screen">
      <div className="done-mark" aria-hidden="true">
        ✓
      </div>
      <h1>{t('Session complete', 'Sitzung abgeschlossen')}</h1>
      <p className="intro">
        {t(
          'Thank you! If a researcher is with you, please hand the device back. If you took part remotely, download your answers and send the file to the researcher.',
          'Danke! Wenn jemand aus dem Forschungsteam bei dir ist, gib das Gerät bitte zurück. Wenn du aus der Ferne teilgenommen hast, lade deine Antworten herunter und schicke die Datei an das Forschungsteam.'
        )}
      </p>
      <button type="button" className="btn primary" onClick={() => downloadText('tradedraft-' + session.participant + '.json', JSON.stringify(session, null, 2), 'application/json')}>
        {t('Download my answers', 'Meine Antworten herunterladen')}
      </button>
      <a className="study-quiet" href={'app.html?lang=' + lang + '#dashboard'}>
        {t('Researcher', 'Forschungsteam')}
      </a>
    </div>
  )
}
