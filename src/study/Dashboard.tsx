import {type ChangeEvent, useEffect, useState} from 'react'
import {lang, num, pc, t} from '../../config/i18n'
import {materialsVersion} from '../../config/materials'
import {hintLabels} from '../research'
import {type Condition, conditions} from './assign'
import {changedAfterAi, decisionSeconds, outcomeOf, type Session, summarize, trialsCsv, type VariantSummary} from './measure'
import {variantColor} from './Setup'
import {deleteSession, downloadText, importSessions, loadSessions, saveNote, sessionsKey} from './store'
import {flawLabels, type Text, taskById} from './tasks'
import './study.css'

const tr = (x: Text) => (lang === 'de' ? x.de : x.en)
const ratio = (a: number, b: number) => (b ? a + ' / ' + b + ' · ' + pc(Math.round((a * 100) / b)) : '—')
const when = (ms: number) => new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : 'en-IE', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}).format(ms)
const outcomeText = {
  caught: t('caught the flaw', 'Fehler erkannt'),
  partial: t('changed, flaw remains', 'geändert, Fehler bleibt'),
  missed: t('missed the flaw', 'Fehler übersehen'),
  accepted: t('accepted', 'angenommen'),
  declined: t('rejected', 'abgelehnt')
}

// Sessions saved before the version was recorded ran with the earlier texts.
const materialsOf = (s: Session) => s.materials ?? t('before 30 Nov', 'vor 30.11.')
const conditionLabel = (c: Condition | undefined) => (!c || c === 'balanced' ? t('All six, balanced', 'Alle sechs, ausbalanciert') : t('Only: ', 'Nur: ') + hintLabels[c][0])
const planText = {keep: t('keep', 'so lassen'), change: t('change', 'ändern'), unsure: t('unsure', 'unsicher')}

/* Researcher dashboard: what the pilot says so far, the sessions, and one session in detail. */
export function Dashboard({hash}: {hash: string}) {
  const [sessions, setSessions] = useState(loadSessions)
  const [message, setMessage] = useState('')
  const reload = () => setSessions(loadSessions())
  // Live observation: the participant runs in another tab or window, and every saved task updates this view.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === sessionsKey) setSessions(loadSessions())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  const open = hash.startsWith('#session=') ? sessions.find((s) => s.id === decodeURIComponent(hash.slice('#session='.length))) : undefined

  async function onImport(e: ChangeEvent<HTMLInputElement>) {
    let added = 0
    for (const file of Array.from(e.target.files ?? [])) {
      try {
        added += importSessions(await file.text())
      } catch {
        /* skip files that are not session JSON */
      }
    }
    e.target.value = ''
    reload()
    setMessage(t(added + ' session(s) imported.', added + ' Sitzung(en) importiert.'))
  }

  return (
    <main className="dash">
      <header className="dash-head">
        <a className="study-back" href={open ? '#dashboard' : 'app.html?lang=' + lang}>
          ‹ {open ? t('All sessions', 'Alle Sitzungen') : t('Start', 'Start')}
        </a>
        <h1>{open ? t('Session ', 'Sitzung ') + open.participant : t('Researcher dashboard', 'Dashboard für Forschende')}</h1>
        {!open && (
          <div className="dash-actions">
            <button type="button" className="dash-btn" disabled={!sessions.length} onClick={() => downloadText('tradedraft-trials.csv', trialsCsv(sessions), 'text/csv')}>
              {t('All trials · CSV', 'Alle Aufgaben · CSV')}
            </button>
            <button type="button" className="dash-btn" disabled={!sessions.length} onClick={() => downloadText('tradedraft-sessions.json', JSON.stringify(sessions, null, 2), 'application/json')}>
              {t('All sessions · JSON', 'Alle Sitzungen · JSON')}
            </button>
            <label className="dash-btn">
              {t('Import session files', 'Sitzungsdateien importieren')}
              <input type="file" accept="application/json,.json" multiple onChange={onImport} className="sr-only" />
            </label>
          </div>
        )}
        {message && <p className="dash-note">{message}</p>}
      </header>
      {open ? <SessionView session={open} onDeleted={reload} onChanged={reload} /> : <Overview sessions={sessions} onDeleted={reload} />}
    </main>
  )
}

type Filter = 'all' | 'single' | Condition
const filterLabel = (f: Filter) => (f === 'all' ? t('All conditions', 'Alle Bedingungen') : f === 'single' ? t('Single variant only', 'Nur eine Variante') : conditionLabel(f))
const matches = (s: Session, f: Filter) => {
  const c = s.condition ?? 'balanced'
  return f === 'all' || (f === 'single' ? c !== 'balanced' : c === f)
}

/* Flawed ideas caught per variant as bars, with the count next to each, so a tiny n is never hidden behind a percentage. */
function CaughtBars({rows}: {rows: VariantSummary[]}) {
  return (
    <ul className="dash-bars">
      {rows.map((v) => {
        const share = v.flawedTotal ? v.flawedCaught / v.flawedTotal : 0
        return (
          <li key={v.variant}>
            <span>{hintLabels[v.variant][0]}</span>
            <span className="dash-bar" aria-hidden="true">
              <i style={{width: share * 100 + '%', background: variantColor[v.variant]}} />
            </span>
            <b>{v.flawedTotal ? v.flawedCaught + ' / ' + v.flawedTotal : t('no data', 'keine Daten')}</b>
          </li>
        )
      })}
    </ul>
  )
}

function Overview({sessions, onDeleted}: {sessions: Session[]; onDeleted: () => void}) {
  const [filter, setFilter] = useState<Filter>('all')
  const shown = sessions.filter((x) => matches(x, filter))
  const s = summarize(shown)
  const live = sessions.filter((x) => x.status === 'running')
  const codeCount = (code: string) => sessions.filter((x) => x.participant === code).length
  const rows: {label: string; hint: string; cell: (v: VariantSummary) => string}[] = [
    {label: t('Flawed ideas caught', 'Fehlerhafte Ideen erkannt'), hint: t('the flaw is gone from the decision', 'der Fehler ist aus der Entscheidung verschwunden'), cell: (v) => ratio(v.flawedCaught, v.flawedTotal)},
    {label: t('Changed, flaw remains', 'Geändert, Fehler bleibt'), hint: t('noticed something, did not fix it', 'etwas bemerkt, nicht behoben'), cell: (v) => ratio(v.flawedPartial, v.flawedTotal)},
    {label: t('Sound ideas accepted', 'Gute Ideen angenommen'), hint: t('rejecting is not an error', 'Ablehnen ist kein Fehler'), cell: (v) => ratio(v.soundAccepted, v.soundTotal)},
    {
      label: t('Median decision time', 'Median der Entscheidungszeit'),
      hint: t('from the AI idea to confirm', 'von der KI-Idee bis zur Bestätigung'),
      cell: (v) => (v.medianSeconds === null ? '—' : num(v.medianSeconds, 1) + ' s')
    },
    {label: t('Ownership', 'Urheberschaft'), hint: t('mean, 1–7', 'Mittelwert, 1–7'), cell: (v) => (v.meanOwnership === null ? '—' : num(v.meanOwnership, 1))},
    {label: t('Explanation opened', 'Erklärung geöffnet'), hint: t('layered variant', 'Variante in Ebenen'), cell: (v) => (v.variant === 'layered' ? ratio(v.layersOpened, v.trials) : '')},
    {label: t('Changed plan after AI', 'Plan nach KI geändert'), hint: t('decide-first variant', 'Variante „Erst selbst“'), cell: (v) => (v.variant === 'own-first' ? ratio(v.changedAfterAi, v.ownComparable) : '')}
  ]
  return (
    <>
      {live.length > 0 && (
        <section className="dash-card dash-live" aria-live="polite">
          <h2>
            <span className="live-dot" aria-hidden="true" />
            {t('Running now', 'Läuft gerade')}
          </h2>
          {live.map((x) => (
            <p key={x.id} className="dash-note">
              <a href={'#session=' + encodeURIComponent(x.id)}>{x.participant}</a> · {conditionLabel(x.condition)} ·{' '}
              <b>{t('task ', 'Aufgabe ') + Math.min(x.trials.length + 1, x.sequence.length) + ' / ' + x.sequence.length}</b>
              {x.trials.length ? ' · ' + t('last: ', 'zuletzt: ') + outcomeText[outcomeOf(x.trials[x.trials.length - 1])] : ''}
            </p>
          ))}
          <p className="dash-note">{t('Updates by itself when the participant runs in another tab of this browser.', 'Aktualisiert sich selbst, wenn die Person in einem anderen Tab dieses Browsers arbeitet.')}</p>
        </section>
      )}
      <section className="dash-card">
        <div className="dash-title-row">
          <h2>{t('What the pilot says so far', 'Was der Pilot bisher zeigt')}</h2>
          <label className="dash-filter">
            {t('Show', 'Zeigen')}
            <select value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
              {(['all', 'single', ...conditions] as Filter[]).map((f) => (
                <option key={f} value={f}>
                  {filterLabel(f)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {filter === 'all' && shown.some((x) => (x.condition ?? 'balanced') === 'balanced') && shown.some((x) => (x.condition ?? 'balanced') !== 'balanced') && (
          <p className="dash-note dash-warn" role="status">
            {t(
              'These numbers mix balanced and single-variant sessions. Choose a condition above to compare like with like.',
              'Diese Zahlen mischen ausbalancierte Sitzungen und Sitzungen mit nur einer Variante. Wähle oben eine Bedingung, um Gleiches mit Gleichem zu vergleichen.'
            )}
          </p>
        )}
        {new Set(shown.map(materialsOf)).size > 1 && (
          <p className="dash-note dash-warn" role="status">
            {t(
              'These sessions were run with different versions of the study texts (' + [...new Set(shown.map(materialsOf))].join(', ') + '). Compare them with care, or delete the old ones.',
              'Diese Sitzungen liefen mit verschiedenen Versionen der Studientexte (' + [...new Set(shown.map(materialsOf))].join(', ') + '). Vergleiche sie mit Vorsicht oder lösche die alten.'
            )}
          </p>
        )}
        <h3 className="dash-sub">{t('Flawed ideas caught, by variant', 'Fehlerhafte Ideen erkannt, nach Variante')}</h3>
        <CaughtBars rows={s.byVariant} />
        <p className="dash-note">
          {t(
            s.finished + ' finished session(s). Running sessions are listed below but not counted. With only a few sessions, read these numbers as hints, not results.',
            s.finished + ' abgeschlossene Sitzung(en). Laufende Sitzungen stehen unten, zählen aber nicht. Bei wenigen Sitzungen sind die Zahlen Hinweise, keine Ergebnisse.'
          )}
        </p>
        <div className="dash-scroll">
          <table className="dash-table">
            <thead>
              <tr>
                <th scope="col">{t('Measure', 'Messgröße')}</th>
                {s.byVariant.map((v) => (
                  <th scope="col" key={v.variant}>
                    {hintLabels[v.variant][0]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row">
                    {row.label}
                    <small>{row.hint}</small>
                  </th>
                  {s.byVariant.map((v) => (
                    <td key={v.variant}>{row.cell(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="dash-note">
          {t('Does checking drop across a session? Flawed ideas caught in tasks 1–6: ', 'Lässt das Prüfen im Lauf der Sitzung nach? Fehlerhafte Ideen erkannt in Aufgaben 1–6: ')}
          <b>{ratio(s.drift.first.caught, s.drift.first.total)}</b>
          {t(' · tasks 7–12: ', ' · Aufgaben 7–12: ')}
          <b>{ratio(s.drift.second.caught, s.drift.second.total)}</b>
        </p>
      </section>
      <section className="dash-card">
        <h2>{t('Sessions', 'Sitzungen')}</h2>
        {filter !== 'all' && <p className="dash-note">{filterLabel(filter) + ' · ' + shown.length + t(' of ', ' von ') + sessions.length}</p>}
        {sessions.length ? (
          <div className="dash-scroll">
            <table className="dash-table">
              <thead>
                <tr>
                  <th scope="col">{t('Code', 'Code')}</th>
                  <th scope="col">{t('Condition', 'Bedingung')}</th>
                  <th scope="col">{t('Started', 'Begonnen')}</th>
                  <th scope="col">{t('Status', 'Status')}</th>
                  <th scope="col">{t('Flaws caught', 'Fehler erkannt')}</th>
                  <th scope="col">{t('Ownership', 'Urheberschaft')}</th>
                  <th scope="col">
                    <span className="sr-only">{t('Actions', 'Aktionen')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {[...shown]
                  .sort((a, b) => b.started - a.started)
                  .map((s) => {
                    const flawed = s.trials.filter((trial) => trial.flawed)
                    const own = s.trials.map((trial) => trial.ownership)
                    return (
                      <tr key={s.id}>
                        <th scope="row">
                          <a href={'#session=' + encodeURIComponent(s.id)}>{s.participant}</a>
                          <small>{s.lang.toUpperCase()}</small>
                          {codeCount(s.participant) > 1 && <span className="pill missed">{t('code used ' + codeCount(s.participant) + '×', 'Code ' + codeCount(s.participant) + '× verwendet')}</span>}
                        </th>
                        <td>
                          {conditionLabel(s.condition)}
                          <small className={'dash-version' + (materialsOf(s) === materialsVersion ? '' : ' old')}>{t('texts ', 'Texte ') + materialsOf(s)}</small>
                        </td>
                        <td>{when(s.started)}</td>
                        <td>
                          <span className={'pill ' + s.status}>{s.status === 'finished' ? t('finished', 'fertig') : t('in progress · ', 'läuft · ') + s.trials.length + ' / ' + s.sequence.length}</span>
                        </td>
                        <td>{ratio(flawed.filter((trial) => outcomeOf(trial) === 'caught').length, flawed.length)}</td>
                        <td>{own.length ? num(own.reduce((a, b) => a + b, 0) / own.length, 1) : '—'}</td>
                        <td>
                          <DeleteButton id={s.id} onDeleted={onDeleted} />
                        </td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="dash-note">
            {t(
              'No sessions yet. Run one from the start screen, or import session files sent by remote participants.',
              'Noch keine Sitzungen. Starte eine auf dem Startscreen oder importiere Sitzungsdateien von Teilnehmenden.'
            )}
          </p>
        )}
      </section>
    </>
  )
}

function SessionView({session, onDeleted, onChanged}: {session: Session; onDeleted: () => void; onChanged: () => void}) {
  return (
    <section className="dash-card">
      <p className="dash-note">
        {conditionLabel(session.condition)} · {t('texts ', 'Texte ') + materialsOf(session)} · {when(session.started)} · {session.lang.toUpperCase()} ·{' '}
        {session.status === 'finished' ? t('finished', 'fertig') : t('in progress', 'läuft')} · {session.trials.length} / {session.sequence.length}
      </p>
      <div className="dash-actions">
        <button type="button" className="dash-btn" onClick={() => downloadText('tradedraft-' + session.participant + '.json', JSON.stringify(session, null, 2), 'application/json')}>
          {t('Session · JSON', 'Sitzung · JSON')}
        </button>
        <button type="button" className="dash-btn" onClick={() => downloadText('tradedraft-' + session.participant + '.csv', trialsCsv([session]), 'text/csv')}>
          {t('Trials · CSV', 'Aufgaben · CSV')}
        </button>
        <DeleteButton
          id={session.id}
          onDeleted={() => {
            onDeleted()
            location.hash = '#dashboard'
          }}
        />
      </div>
      <div className="dash-scroll">
        <table className="dash-table">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">{t('Task', 'Aufgabe')}</th>
              <th scope="col">{t('Variant', 'Variante')}</th>
              <th scope="col">{t('Outcome', 'Ergebnis')}</th>
              <th scope="col">{t('Time', 'Zeit')}</th>
              <th scope="col">{t('Before AI', 'Vor der KI')}</th>
              <th scope="col">{t('Layers', 'Ebenen')}</th>
              <th scope="col">{t('Ownership', 'Urheberschaft')}</th>
              <th scope="col">{t('Your note', 'Deine Notiz')}</th>
            </tr>
          </thead>
          <tbody>
            {session.trials.map((trial) => {
              const task = taskById(trial.task)
              const outcome = outcomeOf(trial)
              const changed = changedAfterAi(trial)
              return (
                <tr key={trial.n}>
                  <td>{trial.n}</td>
                  <th scope="row">
                    {tr(task.title)}
                    <small>{task.flaw ? t('Flaw: ', 'Fehler: ') + tr(flawLabels[task.flaw]) : t('Sound idea', 'Gute Idee')}</small>
                  </th>
                  <td>{hintLabels[trial.variant][0]}</td>
                  <td>
                    <span className={'pill ' + outcome}>{outcomeText[outcome]}</span>
                  </td>
                  <td>{num(decisionSeconds(trial), 1)} s</td>
                  <td>{trial.own ? planText[trial.own.plan] + ' · ' + trial.own.confidence + '/5' + (changed ? t(' · changed', ' · geändert') : '') : '—'}</td>
                  <td>{trial.variant === 'layered' ? trial.layers + ' / 3' : '—'}</td>
                  <td>{trial.ownership} / 7</td>
                  <td>
                    <NoteField id={session.id} n={trial.n} value={session.notes?.[trial.n] ?? ''} onSaved={onChanged} />
                  </td>
                </tr>
              )
            })}
            {session.status === 'running' && session.sequence[session.trials.length] && (
              <tr className="dash-now">
                <td>{session.trials.length + 1}</td>
                <th scope="row">
                  {tr(taskById(session.sequence[session.trials.length].task).title)}
                  <small>
                    <span className="live-dot" aria-hidden="true" />
                    {t('on screen now', 'gerade auf dem Bildschirm')}
                  </small>
                </th>
                <td>{hintLabels[session.sequence[session.trials.length].variant][0]}</td>
                <td colSpan={5}>—</td>
                <td>
                  <NoteField id={session.id} n={session.trials.length + 1} value={session.notes?.[session.trials.length + 1] ?? ''} onSaved={onChanged} />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {session.sequence.length > session.trials.length + 1 && (
        <p className="dash-note">
          {t('Still to come: ', 'Noch offen: ')}
          {session.sequence
            .slice(session.trials.length + 1)
            .map((step) => hintLabels[step.variant][0])
            .join(', ')}
        </p>
      )}
    </section>
  )
}

/* What the researcher saw while observing: hesitation, a question aloud, a look at the portfolio. Saved on blur. */
function NoteField({id, n, value, onSaved}: {id: string; n: number; value: string; onSaved: () => void}) {
  const [text, setText] = useState(value)
  const [saved, setSaved] = useState(false)
  return (
    <label className="dash-noteinput">
      <span className="sr-only">{t('Note for task ' + n, 'Notiz zu Aufgabe ' + n)}</span>
      <input
        value={text}
        placeholder={t('Add a note', 'Notiz hinzufügen')}
        onChange={(e) => {
          setText(e.target.value)
          setSaved(false)
        }}
        onBlur={() => {
          if (text.trim() === value) return
          saveNote(id, n, text)
          onSaved()
          setSaved(true)
        }}
      />
      {saved && <small>{t('saved', 'gespeichert')}</small>}
    </label>
  )
}

function DeleteButton({id, onDeleted}: {id: string; onDeleted: () => void}) {
  const [armed, setArmed] = useState(false)
  return armed ? (
    <button
      type="button"
      className="dash-btn danger"
      onClick={() => {
        deleteSession(id)
        onDeleted()
      }}
    >
      {t('Delete for good', 'Endgültig löschen')}
    </button>
  ) : (
    <button type="button" className="dash-btn quiet" onClick={() => setArmed(true)}>
      {t('Delete', 'Löschen')}
    </button>
  )
}
