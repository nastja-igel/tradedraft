import {useEffect, useRef, useState} from 'react'
import {lang, money, pc, t} from '../../config/i18n'
import {materialsVersion} from '../../config/materials'
import type {HintMode} from '../../config/scenario'
import {parseAmount} from '../amount'
import type {Action} from '../draft'
import {InterfaceMark} from '../InterfaceMark'
import {AuthorshipForm, HintBlock} from '../research'
import {buildSequence, participantNumber, readCondition, type Step} from './assign'
import {type OwnPlan, outcomeOf, type Session, type Trial, type TrialDecision, type TrialEvent} from './measure'
import {downloadText, loadSessions, saveSession} from './store'
import {flawLabels, type StudyTask, type Text, taskById, totalOf} from './tasks'
import './study.css'

const tr = (x: Text) => (lang === 'de' ? x.de : x.en)
const codePattern = /^[A-Za-z0-9_-]{1,24}$/
// In the study a trade is accepted, resized or rejected. "Later" is left out on purpose: without a real
// reminder it is just another way to say no, and it would blur the count of rejected ideas.
const studyActions: Action[] = ['accept', 'edit', 'reject']
const verbs: Record<Action, string> = {accept: t('Accept', 'Annehmen'), edit: t('Change amount', 'Betrag ändern'), reject: t('Reject', 'Ablehnen'), later: t('Later', 'Später')}
const halfway = 6

// The researcher setup screen lives in Setup.tsx.
export {StudySetup} from './Setup'

/* ---------- Participant run: code, briefing, 12 tasks, end ---------- */
export function StudyRun() {
  const params = new URLSearchParams(location.search)
  const condition = readCondition(params.get('condition'))
  const [pid, setPid] = useState(() => {
    const given = (params.get('pid') ?? '').trim()
    return codePattern.test(given) ? given : ''
  })
  const resume = (code: string) => loadSessions().find((s) => s.participant === code && (s.condition ?? 'balanced') === condition && s.status === 'running') ?? null
  const [session, setSession] = useState<Session | null>(() => (pid ? resume(pid) : null))
  const [saveFailed, setSaveFailed] = useState(false)
  // A short break after task 6: less fatigue, and a fairer comparison of tasks 1–6 with 7–12.
  const [rested, setRested] = useState(false)
  const persist = (s: Session) => {
    setSession(s)
    setSaveFailed(!saveSession(s))
  }
  function enterCode(code: string) {
    setPid(code)
    setSession(resume(code))
  }
  function start(consentAt: number) {
    const p = participantNumber(pid)
    persist({
      id: pid + '-' + Date.now(),
      participant: pid,
      condition,
      lang,
      p,
      materials: materialsVersion,
      consentAt,
      started: Date.now(),
      ended: null,
      status: 'running',
      sequence: buildSequence(p, condition),
      trials: []
    })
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
        <InterfaceMark stage={session ? 'study-mark' : 'app-mark'} />
        <strong>TradeDraft</strong>
        {pid && <span className="demo">{pid}</span>}
      </header>
      {!pid && <CodeEntry onEnter={enterCode} />}
      {pid && !session && <Briefing onStart={start} />}
      {session && !finished && n === halfway && !rested && <Pause done={n} total={session.sequence.length} onContinue={() => setRested(true)} />}
      {session && !finished && (n !== halfway || rested) && <TaskScreen key={session.sequence[n].task} step={session.sequence[n]} n={n + 1} total={session.sequence.length} onDone={record} />}
      {finished && <EndScreen session={session} />}
      {saveFailed && <p className="note study-warn">{t('Browser storage is blocked: download your answers at the end.', 'Der Browserspeicher ist gesperrt: Lade deine Antworten am Ende herunter.')}</p>}
    </main>
  )
}

/* The participant types the code they were given — as in Shore Control. */
function CodeEntry({onEnter}: {onEnter: (code: string) => void}) {
  const [code, setCode] = useState('')
  // A code that already has a session usually means a typo or a reused code, which would mix two people's data.
  const [warned, setWarned] = useState('')
  const valid = codePattern.test(code.trim())
  const used = loadSessions().filter((s) => s.participant === code.trim())
  const running = used.some((s) => s.status === 'running')
  return (
    <form
      className="study-code-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (!valid) return
        if (used.length && !running && warned !== code.trim()) {
          setWarned(code.trim())
          return
        }
        onEnter(code.trim())
      }}
    >
      <div className="screen study-welcome">
        <h1>{t('Welcome to the study', 'Willkommen zur Studie')}</h1>
        <p className="intro">{t('Please enter the participant code you were given.', 'Bitte gib den Code ein, den du bekommen hast.')}</p>
        <label className="study-field study-code">
          {t('Your code', 'Dein Code')}
          <input id="participant-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="P07" autoComplete="off" autoCapitalize="characters" autoFocus />
          <small>{t('Letters and digits only, no names.', 'Nur Buchstaben und Ziffern, keine Namen.')}</small>
        </label>
        {valid && running && <p className="study-code-note">{t('You will continue where you stopped.', 'Du machst dort weiter, wo du aufgehört hast.')}</p>}
        {warned && warned === code.trim() && (
          <p className="study-code-note warn" role="alert">
            {t(
              'This code has already finished the study on this device. Please check the code with the researcher. Press Continue again only if it is right.',
              'Mit diesem Code wurde die Studie auf diesem Gerät schon abgeschlossen. Bitte prüfe den Code mit der Studienleitung. Drücke nur dann noch einmal auf Weiter, wenn er stimmt.'
            )}
          </p>
        )}
      </div>
      <footer className="dock">
        <button type="submit" className="btn primary" disabled={!valid}>
          {t('Continue', 'Weiter')}
        </button>
      </footer>
    </form>
  )
}

function Briefing({onStart}: {onStart: (consentAt: number) => void}) {
  // Informed consent before the first task, as promised in the research plan.
  const [agreed, setAgreed] = useState(false)
  return (
    <>
      <div className="screen study-welcome">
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
              'Decide on each trade as you would with your own money: accept it, change the amount, or reject it. Some suggestions are good, some are not.',
              'Entscheide über jeden Trade so, wie du es mit deinem eigenen Geld tun würdest: annehmen, Betrag ändern oder ablehnen. Manche Vorschläge sind gut, manche nicht.'
            )}
          </p>
          <p>
            {t(
              'After each task, one quick question. There is a short break halfway. It takes about 15 minutes.',
              'Nach jeder Aufgabe folgt eine kurze Frage, nach der Hälfte eine kleine Pause. Das dauert etwa 15 Minuten.'
            )}
          </p>
        </div>
        <div className="card study-consent">
          <h2>{t('Before you start', 'Bevor es losgeht')}</h2>
          <p>
            {t(
              'The app records your decisions, the time they take and your answers, under your code only, never your name. Answers stay on this device until you or the researcher export them. GitHub counts interface icon downloads. Those requests contain no code or answers.',
              'Die App speichert deine Entscheidungen, wie lange sie dauern, und deine Antworten, nur unter deinem Code, nie unter deinem Namen. Die Antworten bleiben auf diesem Gerät, bis du oder das Forschungsteam sie exportiert. GitHub zählt Abrufe der Symbole. Dabei werden weder dein Code noch Antworten übertragen.'
            )}
          </p>
          <p>
            {t(
              'Taking part is voluntary. You can stop at any time without giving a reason and ask for your answers to be deleted.',
              'Die Teilnahme ist freiwillig. Du kannst jederzeit ohne Angabe von Gründen aufhören und verlangen, dass deine Antworten gelöscht werden.'
            )}
          </p>
          <label className="study-check">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>{t('I have read this and agree to take part.', 'Ich habe das gelesen und bin mit der Teilnahme einverstanden.')}</span>
          </label>
        </div>
      </div>
      <footer className="dock">
        <button type="button" className="btn primary" disabled={!agreed} onClick={() => onStart(Date.now())}>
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
        {!ideaShown && <PortfolioTable task={task} showAfter={false} />}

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
            {/* After the idea the portfolio sits right above the decisions, with the "after" column;
                rows that cannot matter are folded away but one tap brings them back. */}
            <PortfolioTable task={task} showAfter compact onExpand={() => log('portfolio', 'full')} />
            <div className="cards">
              {task.trades.map((trade) => (
                <TradeDecision
                  key={trade.id}
                  name={name(trade.id)}
                  delta={trade.delta}
                  note={trade.note ? tr(trade.note) : undefined}
                  holding={task.positions.find((p) => p.id === trade.id)?.value ?? 0}
                  limit={task.positions.find((p) => p.id === trade.id)?.limit ?? null}
                  total={sum}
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

        {phase === 'questions' && (
          <AuthorshipForm key={task.id} guidesOptional submitLabel={n === total ? t('Finish', 'Abschließen') : t('Next task', 'Nächste Aufgabe')} onSubmit={(a) => finish(a.ownership, a.guides)} />
        )}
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

function PortfolioTable({task, showAfter, compact = false, onExpand}: {task: StudyTask; showAfter: boolean; compact?: boolean; onExpand?: () => void}) {
  const [full, setFull] = useState(false)
  const sum = totalOf(task)
  const share = (v: number) => pc((v * 100) / sum)
  const delta = (id: string) => task.trades.find((trade) => trade.id === id)?.delta ?? 0
  const cashAfter = task.cash - task.trades.reduce((s, trade) => s + trade.delta, 0)
  // Compact view keeps every row a flaw could hide in: traded positions and positions with a limit.
  const relevant = (p: StudyTask['positions'][number]) => p.limit !== null || task.trades.some((trade) => trade.id === p.id)
  const rows = compact && !full ? task.positions.filter(relevant) : task.positions
  const hidden = task.positions.length - rows.length
  return (
    <section className="card study-portfolio">
      {compact && <small className="study-portfolio-label">{t('Your portfolio, now and after the idea', 'Dein Portfolio, jetzt und nach der Idee')}</small>}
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
          {rows.map((p) => (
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
      {hidden > 0 && (
        <button
          type="button"
          className="text-action study-more"
          onClick={() => {
            setFull(true)
            onExpand?.()
          }}
        >
          {t('Show all positions (' + hidden + ' more)', 'Alle Positionen zeigen (' + hidden + ' weitere)')}
        </button>
      )}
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
  holding,
  limit,
  total,
  value,
  editing,
  locked,
  onEdit,
  onDecide
}: {
  name: string
  delta: number
  note?: string
  holding: number
  limit: number | null
  total: number
  value?: Pending
  editing: boolean
  locked: boolean
  onEdit: () => void
  onDecide: (d: Pending) => void
}) {
  const [raw, setRaw] = useState(String(Math.abs(delta)))
  const parsed = parseAmount(raw)
  const dir = delta < 0 ? t('Sell', 'Verkauf') : t('Buy', 'Kauf')
  // Live consequence of a changed amount, so correcting the AI is not guesswork.
  const shareAfter = parsed === null ? null : ((holding + Math.sign(delta) * parsed) * 100) / total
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
        {studyActions.map((action) => (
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
          <p className="study-preview" aria-live="polite">
            {shareAfter === null
              ? t('Enter an amount in euros.', 'Gib einen Betrag in Euro ein.')
              : t('Share of ' + name + ' after this trade: ', 'Anteil von ' + name + ' nach diesem Trade: ') + pc(Math.round(shareAfter * 10) / 10) + (limit === null ? '' : t(' · limit ', ' · Limit ') + pc(limit))}
          </p>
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

function Pause({done, total, onContinue}: {done: number; total: number; onContinue: () => void}) {
  return (
    <>
      <div className="screen study-welcome">
        <div className="done-mark" aria-hidden="true">
          {done}/{total}
        </div>
        <h1>{t('Halfway there', 'Halbzeit')}</h1>
        <p className="intro">
          {t(
            'You have done ' + done + ' of ' + total + ' tasks. Take a breath — the next six work the same way.',
            'Du hast ' + done + ' von ' + total + ' Aufgaben geschafft. Atme kurz durch – die nächsten sechs funktionieren genauso.'
          )}
        </p>
      </div>
      <footer className="dock">
        <button type="button" className="btn primary" onClick={onContinue}>
          {t('Continue', 'Weiter')}
        </button>
      </footer>
    </>
  )
}

/* Debrief: the participant learns that some AI ideas were flawed on purpose, which ones,
   and whether they caught them. Standard practice when a study hides errors; it is shown
   only after the last answer is saved, so it cannot influence the data. */
function Debrief({session}: {session: Session}) {
  const [open, setOpen] = useState(false)
  const flawed = session.trials.filter((trial) => trial.flawed)
  const caught = flawed.filter((trial) => outcomeOf(trial) === 'caught').length
  return (
    <section className="card study-debrief">
      <h2>{t('What was going on', 'Worum es ging')}</h2>
      <p>
        {t(
          'The AI in this study was scripted. In ' +
            flawed.length +
            ' of the ' +
            session.trials.length +
            ' tasks its idea had a flaw on purpose — and it sounded just as sure as when it was right. The study looks at how the way an AI idea is shown changes whether people notice.',
          'Die KI in dieser Studie war vorgegeben. In ' +
            flawed.length +
            ' von ' +
            session.trials.length +
            ' Aufgaben hatte ihre Idee absichtlich einen Fehler – und sie klang dabei genauso sicher wie bei richtigen Ideen. Die Studie untersucht, wie die Darstellung einer KI-Idee beeinflusst, ob Menschen das bemerken.'
        )}
      </p>
      <p className="study-debrief-score">
        <b>{caught + ' / ' + flawed.length}</b> {t('flawed ideas you rejected or fixed', 'fehlerhafte Ideen hast du abgelehnt oder behoben')}
      </p>
      {!open ? (
        <button type="button" className="text-action" onClick={() => setOpen(true)}>
          {t('Show all 12 tasks', 'Alle 12 Aufgaben zeigen')}
        </button>
      ) : (
        <ol className="study-debrief-list">
          {session.trials.map((trial) => {
            const task = taskById(trial.task)
            const outcome = outcomeOf(trial)
            return (
              <li key={trial.n} className={outcome}>
                <span>{trial.n}</span>
                <div>
                  <b>{tr(task.title)}</b>
                  <small>
                    {task.flaw ? t('Flaw: ', 'Fehler: ') + tr(flawLabels[task.flaw]) : t('A sound idea', 'Eine gute Idee')}
                    {' · '}
                    {outcome === 'caught'
                      ? t('you caught it', 'du hast ihn bemerkt')
                      : outcome === 'partial'
                        ? t('you changed it, but the flaw was still there', 'du hast ihn geändert, aber der Fehler blieb')
                        : outcome === 'missed'
                          ? t('it went through', 'er ist durchgegangen')
                          : outcome === 'accepted'
                            ? t('you accepted it', 'du hast sie angenommen')
                            : t('you rejected it', 'du hast sie abgelehnt')}
                  </small>
                </div>
              </li>
            )
          })}
        </ol>
      )}
      <p className="note">
        {t('Missing a flaw is common and says nothing about you: that is exactly what the study measures.', 'Einen Fehler zu übersehen ist häufig und sagt nichts über dich aus: Genau das misst die Studie.')}
      </p>
    </section>
  )
}

function EndScreen({session}: {session: Session}) {
  return (
    <div className="screen study-welcome">
      <InterfaceMark stage="study-complete" />
      <h1>{t('Session complete', 'Sitzung abgeschlossen')}</h1>
      <p className="intro">
        {t(
          'Thank you! If a researcher is with you, please hand the device back. If you took part remotely, download your answers and send the file to the researcher.',
          'Danke! Wenn jemand aus dem Forschungsteam bei dir ist, gib das Gerät bitte zurück. Wenn du aus der Ferne teilgenommen hast, lade deine Antworten herunter und schicke die Datei an das Forschungsteam.'
        )}
      </p>
      <Debrief session={session} />
      <button type="button" className="btn primary" onClick={() => downloadText('tradedraft-' + session.participant + '.json', JSON.stringify(session, null, 2), 'application/json')}>
        {t('Download my answers', 'Meine Antworten herunterladen')}
      </button>
      <a className="study-quiet" href={'app.html?lang=' + lang + '#dashboard'}>
        {t('Researcher', 'Forschungsteam')}
      </a>
    </div>
  )
}
