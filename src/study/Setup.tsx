import {type FormEvent, useState} from 'react'
import {lang, langs, t} from '../../config/i18n'
import type {HintMode} from '../../config/scenario'
import {hintLabels} from '../research'
import {buildSequence, type Condition} from './assign'
import {loadSessions} from './store'
import {taskById} from './tasks'
import './setup.css'

/* Researcher setup, as in Shore Control: choose the condition and language, then hand the device over.
   Each variant is a tile with a miniature of what the participant will see; the panel on the right
   previews the session as a strip of 12 tasks. */

const variants: HintMode[] = ['ai-first', 'words', 'percent', 'frequency', 'layered', 'own-first']
export const variantColor: Record<HintMode, string> = {
  'ai-first': '#a9bab5',
  words: '#b6a1e2',
  percent: '#83aeca',
  frequency: '#77e6bd',
  layered: '#dca970',
  'own-first': '#f0c36a'
}

/** What each condition is for: when to choose it, what it tests, how many people it needs. */
const singleGroup = t(' As its own group it needs about 10–15 people to be compared.', ' Als eigene Gruppe braucht sie etwa 10–15 Personen für einen Vergleich.')
const conditionAdvice: Record<Condition, [string, string]> = {
  balanced: [
    t('Best for the moderated round.', 'Am besten für die moderierte Runde.'),
    t(
      'Every person sees all six variants, so the comparison happens within each person and 8–12 participants already give a meaningful picture.',
      'Jede Person sieht alle sechs Varianten. Der Vergleich findet innerhalb jeder Person statt, deshalb ergeben schon 8–12 Teilnehmende ein aussagekräftiges Bild.'
    )
  ],
  'ai-first': [
    t('The control group.', 'Die Kontrollgruppe.'),
    t(
      'The bare suggestion is the baseline every other variant is compared against. Also the simplest run for a pilot or a demo.' + singleGroup,
      'Der nackte Vorschlag ist der Maßstab, an dem alle anderen Varianten gemessen werden. Auch der einfachste Durchlauf für einen Pilot oder eine Demo.' + singleGroup
    )
  ],
  words: [
    t('Does a verbal label calibrate trust?', 'Kalibriert ein sprachliches Label das Vertrauen?'),
    t('Compare its flawed ideas caught with the base idea and with the percentage.' + singleGroup, 'Vergleiche die erkannten Fehler mit der Basisidee und mit der Prozentangabe.' + singleGroup)
  ],
  percent: [
    t('Does a number help, or lull people into accepting?', 'Hilft eine Zahl oder verleitet sie zum Annehmen?'),
    t(
      'Watch for flawed ideas accepted unchanged: a precise-looking 80% may make people check less.' + singleGroup,
      'Achte auf fehlerhafte Ideen, die unverändert angenommen werden: Präzise wirkende 80 % können das Prüfen bremsen.' + singleGroup
    )
  ],
  frequency: [
    t('Hypothesis H1.', 'Hypothese H1.'),
    t(
      'Natural frequencies (“8 of 10”) should calibrate trust better than a percentage or words: more flaws caught without rejecting sound ideas.' + singleGroup,
      'Natürliche Häufigkeiten („8 von 10“) sollten Vertrauen besser kalibrieren als Prozent oder Worte: mehr erkannte Fehler, ohne gute Ideen abzulehnen.' + singleGroup
    )
  ],
  layered: [
    t('Hypothesis H2.', 'Hypothese H2.'),
    t(
      'Explanations help only if people open them and check. The dashboard shows which layers were opened in each task.' + singleGroup,
      'Erklärungen helfen nur, wenn Menschen sie öffnen und prüfen. Das Dashboard zeigt, welche Ebenen in jeder Aufgabe geöffnet wurden.' + singleGroup
    )
  ],
  'own-first': [
    t('Hypothesis H3 — recommended as a separate group.', 'Hypothese H3 – empfohlen als eigene Gruppe.'),
    t(
      'Once people have practised deciding first, the habit carries over to other variants, so this group runs it on its own. The dashboard shows how often the plan changed after the AI idea.',
      'Wer einmal geübt hat, zuerst selbst zu entscheiden, nimmt das in andere Varianten mit. Deshalb läuft diese Gruppe für sich. Das Dashboard zeigt, wie oft sich der Plan nach der KI-Idee geändert hat.'
    )
  ]
}

/** A tiny, static picture of how each variant presents the AI idea. */
function Miniature({variant}: {variant: HintMode}) {
  switch (variant) {
    case 'ai-first':
      return (
        <div className="mini mini-base">
          <i />
          <i />
          <i />
        </div>
      )
    case 'words':
      return <div className="mini mini-words">{t('“fairly confident”', '„ziemlich sicher“')}</div>
    case 'percent':
      return (
        <div className="mini mini-percent">
          <b>80%</b>
          <span>
            <i />
          </span>
        </div>
      )
    case 'frequency':
      return (
        <div className="mini mini-dots">
          {Array.from({length: 10}, (_, i) => (
            <i key={String(i)} className={i < 8 ? 'on' : ''} />
          ))}
        </div>
      )
    case 'layered':
      return (
        <div className="mini mini-layers">
          <span>{t('Why', 'Warum')}</span>
          <span>{t('Data', 'Daten')}</span>
          <span>{t('Source', 'Quelle')}</span>
        </div>
      )
    case 'own-first':
      return (
        <div className="mini mini-own">
          <span>1 · {t('You', 'Du')}</span>
          <em>→</em>
          <span>2 · {t('AI', 'KI')}</span>
        </div>
      )
  }
}

export function StudySetup() {
  const [condition, setCondition] = useState<Condition>('balanced')
  const [language, setLanguage] = useState(lang)
  const [copied, setCopied] = useState(false)
  const link = location.origin + location.pathname + '?study=1&condition=' + condition + '&lang=' + language
  // An example order for the preview; the real order depends on the code the participant enters.
  const sample = buildSequence(1, condition)
  const sessions = loadSessions()
  const finished = sessions.filter((s) => s.status === 'finished')
  const sameCondition = finished.filter((s) => (s.condition ?? 'balanced') === condition).length

  function start(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    location.href = link
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      /* clipboard may be blocked; the link stays selectable */
    }
  }

  return (
    <main className="study-page setup">
      <a className="study-back" href={'app.html?lang=' + lang}>
        ‹ {t('Start', 'Start')}
      </a>
      <header className="setup-head">
        <p className="setup-eyebrow">
          <i aria-hidden="true" /> {t('Researcher · session setup', 'Forschung · Sitzung einrichten')}
        </p>
        <h1>{t('Run a study session', 'Studiensitzung starten')}</h1>
        <p className="study-lede">
          {t(
            'Pick a condition, then hand the device over. The participant enters their code, reads a short briefing and does 12 tasks. The condition is never named on their screens.',
            'Wähle eine Bedingung und gib das Gerät dann weiter. Die Person gibt ihren Code ein, liest eine kurze Einführung und löst 12 Aufgaben. Die Bedingung wird auf ihren Screens nie genannt.'
          )}
        </p>
      </header>

      <form className="setup-grid" onSubmit={start}>
        <fieldset className="setup-conditions">
          <legend className="sr-only">{t('Condition', 'Bedingung')}</legend>

          <label className={'setup-all' + (condition === 'balanced' ? ' on' : '')}>
            <input type="radio" name="study-condition" id="study-condition-balanced" checked={condition === 'balanced'} onChange={() => setCondition('balanced')} />
            <span className="setup-all-copy">
              <span className="setup-badge">{t('Recommended', 'Empfohlen')}</span>
              <b>{t('All six variants, balanced', 'Alle sechs Varianten, ausbalanciert')}</b>
              <small>
                {t(
                  'Every variant twice — once sound, once flawed. Latin-square order by participant code, decide-first last. Best for the moderated round with 8–12 people.',
                  'Jede Variante zweimal – einmal fehlerfrei, einmal fehlerhaft. Reihenfolge nach lateinischem Quadrat je Code, „Erst selbst entscheiden“ zuletzt. Am besten für die moderierte Runde mit 8–12 Personen.'
                )}
              </small>
            </span>
            <span className="setup-swatches" aria-hidden="true">
              {variants.map((v) => (
                <i key={v} style={{background: variantColor[v]}} />
              ))}
            </span>
          </label>

          <p className="setup-or">{t('or one variant for all 12 tasks', 'oder eine Variante für alle 12 Aufgaben')}</p>

          <div className="setup-tiles">
            {variants.map((v) => (
              <label key={v} className={'setup-tile' + (condition === v ? ' on' : '')} style={{['--tone' as string]: variantColor[v]}}>
                <input type="radio" name="study-condition" id={'study-condition-' + v} checked={condition === v} onChange={() => setCondition(v)} />
                <Miniature variant={v} />
                <b>{hintLabels[v][0]}</b>
                <small>{hintLabels[v][1]}</small>
              </label>
            ))}
          </div>
          <p className="setup-hint" key={condition} style={{['--tone' as string]: condition === 'balanced' ? '#86d9ad' : variantColor[condition]}} aria-live="polite">
            <b>{conditionAdvice[condition][0]}</b> {conditionAdvice[condition][1]}
          </p>
        </fieldset>

        <aside className="setup-panel">
          <p className="setup-panel-label">{t('Session preview', 'Vorschau der Sitzung')}</p>
          <b className="setup-panel-title">{condition === 'balanced' ? t('All six variants', 'Alle sechs Varianten') : hintLabels[condition][0]}</b>
          <ol className="setup-strip" aria-label={t('12 tasks in an example order', '12 Aufgaben in einer Beispielreihenfolge')}>
            {sample.map((step, i) => {
              const flawed = taskById(step.task).flawed
              return (
                <li key={step.task} style={{['--tone' as string]: variantColor[step.variant], animationDelay: i * 40 + 'ms'}} title={hintLabels[step.variant][0] + (flawed ? ' · ' + t('flawed', 'fehlerhaft') : '')}>
                  <span>{i + 1}</span>
                  <span className="sr-only">{hintLabels[step.variant][0]}</span>
                  {flawed && (
                    <>
                      <i aria-hidden="true" />
                      <span className="sr-only">{t('flawed', 'fehlerhaft')}</span>
                    </>
                  )}
                </li>
              )
            })}
          </ol>
          <p className="setup-legend">
            <span>
              <i className="flaw-dot" /> {t('task with a hidden flaw', 'Aufgabe mit verstecktem Fehler')}
            </span>
            <span>
              {condition === 'balanced'
                ? t('Example order — it changes with each code.', 'Beispielreihenfolge – sie ändert sich mit jedem Code.')
                : t('Same tasks, one variant throughout.', 'Dieselben Aufgaben, durchgehend eine Variante.')}
            </span>
          </p>
          <div className="setup-facts">
            <div>
              <b>12</b>
              <span>{t('tasks', 'Aufgaben')}</span>
            </div>
            <div>
              <b>6</b>
              <span>{t('flawed', 'fehlerhaft')}</span>
            </div>
            <div>
              <b>~15</b>
              <span>{t('minutes', 'Minuten')}</span>
            </div>
            <div>
              <b>{sameCondition}</b>
              <span>{t('done in this condition', 'fertig in dieser Bedingung')}</span>
            </div>
          </div>
          <div className="setup-lang">
            <span>{t('Participant’s language', 'Sprache der Person')}</span>
            <div className="study-seg">
              {langs.map((l) => (
                <button type="button" key={l} aria-pressed={language === l} onClick={() => setLanguage(l)}>
                  {l === 'en' ? 'English' : 'Deutsch'}
                </button>
              ))}
            </div>
          </div>
          <button type="submit" className="btn primary setup-start">
            {t('Start · hand the device over', 'Starten · Gerät weitergeben')}
          </button>
          <div className="setup-remote">
            <span>{t('Remote session: send this link, the participant enters their code there.', 'Sitzung aus der Ferne: diesen Link schicken, die Person gibt dort ihren Code ein.')}</span>
            <div className="setup-link">
              <code>{link}</code>
              <button type="button" onClick={copy}>
                {copied ? t('Copied', 'Kopiert') : t('Copy', 'Kopieren')}
              </button>
            </div>
          </div>
        </aside>
      </form>
    </main>
  )
}
