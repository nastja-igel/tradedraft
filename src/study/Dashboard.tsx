import {type ChangeEvent, useState} from 'react'
import {lang, num, pc, t} from '../../config/i18n'
import {hintLabels} from '../research'
import {changedAfterAi, decisionSeconds, outcomeOf, type Session, summarize, trialsCsv, type VariantSummary} from './measure'
import {deleteSession, downloadText, importSessions, loadSessions} from './store'
import {flawLabels, type Text, taskById} from './tasks'
import './study.css'

const tr = (x: Text) => (lang === 'de' ? x.de : x.en)
const ratio = (a: number, b: number) => (b ? a + ' / ' + b + ' · ' + pc(Math.round((a * 100) / b)) : '—')
const when = (ms: number) => new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : 'en-IE', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}).format(ms)
const outcomeText = {
  caught: t('caught the flaw', 'Fehler erkannt'),
  missed: t('missed the flaw', 'Fehler übersehen'),
  accepted: t('accepted', 'angenommen'),
  declined: t('declined', 'abgelehnt')
}

const planText = {keep: t('keep', 'so lassen'), change: t('change', 'ändern'), unsure: t('unsure', 'unsicher')}

/* Researcher dashboard: what the pilot says so far, the sessions, and one session in detail. */
export function Dashboard({hash}: {hash: string}) {
  const [sessions, setSessions] = useState(loadSessions)
  const [message, setMessage] = useState('')
  const reload = () => setSessions(loadSessions())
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
              <input type="file" accept="application/json,.json" multiple onChange={onImport} hidden />
            </label>
          </div>
        )}
        {message && <p className="dash-note">{message}</p>}
      </header>
      {open ? <SessionView session={open} onDeleted={reload} /> : <Overview sessions={sessions} onDeleted={reload} />}
    </main>
  )
}

function Overview({sessions, onDeleted}: {sessions: Session[]; onDeleted: () => void}) {
  const s = summarize(sessions)
  const rows: {label: string; hint: string; cell: (v: VariantSummary) => string}[] = [
    {label: t('Flawed ideas caught', 'Fehlerhafte Ideen erkannt'), hint: t('rejected or corrected', 'abgelehnt oder korrigiert'), cell: (v) => ratio(v.flawedCaught, v.flawedTotal)},
    {label: t('Sound ideas accepted', 'Gute Ideen angenommen'), hint: t('declining is not an error', 'Ablehnen ist kein Fehler'), cell: (v) => ratio(v.soundAccepted, v.soundTotal)},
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
      <section className="dash-card">
        <h2>{t('What the pilot says so far', 'Was der Pilot bisher zeigt')}</h2>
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
        {sessions.length ? (
          <div className="dash-scroll">
            <table className="dash-table">
              <thead>
                <tr>
                  <th scope="col">{t('Code', 'Code')}</th>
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
                {[...sessions]
                  .sort((a, b) => b.started - a.started)
                  .map((s) => {
                    const flawed = s.trials.filter((trial) => trial.flawed)
                    const own = s.trials.map((trial) => trial.ownership)
                    return (
                      <tr key={s.id}>
                        <th scope="row">
                          <a href={'#session=' + encodeURIComponent(s.id)}>{s.participant}</a>
                          <small>{s.lang.toUpperCase()}</small>
                        </th>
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

function SessionView({session, onDeleted}: {session: Session; onDeleted: () => void}) {
  return (
    <section className="dash-card">
      <p className="dash-note">
        {when(session.started)} · {session.lang.toUpperCase()} · {session.status === 'finished' ? t('finished', 'fertig') : t('in progress', 'läuft')} · {session.trials.length} / {session.sequence.length}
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
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {session.sequence.length > session.trials.length && (
        <p className="dash-note">
          {t('Still to come: ', 'Noch offen: ')}
          {session.sequence
            .slice(session.trials.length)
            .map((step) => hintLabels[step.variant][0])
            .join(', ')}
        </p>
      )}
    </section>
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
