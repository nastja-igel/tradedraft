import {lang, langs, t} from '../../config/i18n'
import {MarketPanel, TickerTape} from './Market'
import {loadSessions} from './store'
import './study.css'

/* Start screen of the prototype, as in Shore Control: three doors —
   explore the app, run a study session, open the researcher dashboard. */
export function Start() {
  const recent = loadSessions()
    .sort((a, b) => b.started - a.started)
    .slice(0, 3)
  const here = (l: string) => location.pathname + '?lang=' + l
  return (
    <main className="start">
      <header className="start-head">
        <div className="start-brand">
          <span className="app-mark" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <b>TradeDraft</b>
        </div>
        <nav className="study-seg" aria-label={t('Language', 'Sprache')}>
          {langs.map((l) => (
            <a key={l} href={here(l)} aria-current={l === lang ? 'true' : undefined}>
              {l.toUpperCase()}
            </a>
          ))}
        </nav>
      </header>
      <TickerTape />
      <section className="start-hero">
        <div className="start-copy">
          <p className="start-eyebrow">
            <i aria-hidden="true" /> {t('Research prototype · live demo', 'Forschungsprototyp · Live-Demo')}
          </p>
          <h1>
            {t('An AI second opinion', 'Eine KI-Zweitmeinung')} <em>{t('for investors', 'für Anleger')}</em>
          </h1>
          <p className="study-lede">
            {t(
              'When does an AI suggestion help people notice risk, and when do they lean on it too much? Watch Atlas drift toward the investor’s own limit, then try the decision yourself.',
              'Wann hilft ein KI-Vorschlag, Risiken zu erkennen, und wann verlassen sich Menschen zu sehr darauf? Sieh zu, wie sich Atlas dem eigenen Limit nähert, und triff die Entscheidung dann selbst.'
            )}
          </p>
          <div className="start-stats">
            <div>
              <b>6</b>
              <span>{t('ways to show the AI idea', 'Darstellungen der KI-Idee')}</span>
            </div>
            <div>
              <b>12</b>
              <span>{t('study tasks', 'Studienaufgaben')}</span>
            </div>
            <div>
              <b>6</b>
              <span>{t('hidden flaws to catch', 'versteckte Fehler')}</span>
            </div>
          </div>
        </div>
        <MarketPanel />
      </section>
      <div className="doors">
        <a className="door" href={'app.html?entry=manual&hint=ai-first&lang=' + lang + '#portfolios'}>
          <span className="door-tag">{t('For everyone', 'Für alle')}</span>
          <b>{t('Explore the app', 'App erkunden')}</b>
          <span>
            {t(
              'Walk through one trade at your own pace. Switch between the six ways of showing the AI idea under “Settings”.',
              'Einen Trade in eigenem Tempo durchgehen. Unter „Einstellungen“ zwischen den sechs Darstellungen der KI-Idee wechseln.'
            )}
          </span>
        </a>
        <a className="door" href="#study">
          <span className="door-tag">{t('For a session', 'Für eine Sitzung')}</span>
          <b>{t('Run a study session', 'Studiensitzung starten')}</b>
          <span>
            {t(
              'Choose the condition, then hand the device over: the participant enters their code, gives consent and does 12 tasks, about 15 minutes.',
              'Bedingung wählen, dann das Gerät weitergeben: Die Person gibt ihren Code ein, willigt ein und löst 12 Aufgaben, etwa 15 Minuten.'
            )}
          </span>
        </a>
        <a className="door" href="#dashboard">
          <span className="door-tag">{t('For the researcher', 'Für Forschende')}</span>
          <b>{t('Researcher dashboard', 'Dashboard für Forschende')}</b>
          <span>{t('Results by variant, every session in detail, CSV and JSON exports.', 'Ergebnisse je Variante, jede Sitzung im Detail, Export als CSV und JSON.')}</span>
          {recent.length > 0 && (
            <ul className="door-recent">
              {recent.map((s) => (
                <li key={s.id}>
                  {s.participant} · {s.status === 'finished' ? t('finished', 'fertig') : t('in progress · ', 'läuft · ') + s.trials.length + ' / ' + s.sequence.length}
                </li>
              ))}
            </ul>
          )}
        </a>
      </div>
      <p className="study-lede small">
        <a href={'index.html?lang=' + lang}>{t('About the case ↗', 'Über den Fall ↗')}</a> · {t('Fictional data, not investment advice.', 'Fiktive Daten, keine Anlageberatung.')}
      </p>
    </main>
  )
}
