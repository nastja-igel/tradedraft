import {type FormEvent, useEffect, useRef, useState} from 'react'
import {type Lang, lang, langs, money, pc, t} from '../config/i18n'
import {entryMode, entryModes, type HintMode, hintMode, hintModes} from '../config/scenario'
import {parseAmount} from './amount'
import type {Authorship, Guide, OwnChoice, OwnDecision} from './research-data'
import './research.css'

// Types and validation live in research-data.ts (no JSX, unit-tested); re-exported here for the UI.
export type {Authorship, Guide, LogEvent, OwnChoice, OwnDecision} from './research-data'
export {readAuthorship, readEvents, readOwn} from './research-data'

export const ownLabels: Record<OwnChoice, string> = {
  keep: t('Keep as is', 'So lassen'),
  sell: t('Sell part of Atlas', 'Einen Teil von Atlas verkaufen'),
  rebalance: t('Sell part of Atlas and reinvest', 'Einen Teil von Atlas verkaufen und neu anlegen'),
  unsure: t('Not sure yet', 'Noch unsicher')
}
// Neutral on purpose: no option may describe the AI idea before it is shown, or "matches the plan" is inflated.
const ownHints: Record<OwnChoice, string> = {
  keep: t('No selling, no buying', 'Nichts verkaufen, nichts kaufen'),
  sell: t('Keep the money as cash', 'Das Geld als Guthaben behalten'),
  rebalance: t('Put the money into other investments', 'Das Geld in andere Anlagen stecken'),
  unsure: t('I would need more information', 'Ich bräuchte mehr Informationen')
}
export const guideLabels: Record<Guide, string> = {
  own: t('My own analysis', 'Meine eigene Analyse'),
  ai: t('The AI idea', 'Die KI-Idee'),
  limit: t('My limit', 'Mein Limit'),
  data: t('Portfolio figures', 'Zahlen des Portfolios'),
  gut: t('Gut feeling', 'Bauchgefühl')
}
const confidenceLabels = [t('Not at all sure', 'Gar nicht sicher'), '', t('Somewhat', 'Teilweise'), '', t('Completely sure', 'Völlig sicher')]
const ownershipEnds = [t('The AI’s decision', 'Entscheidung der KI'), t('Entirely mine', 'Ganz meine')]

export function describeOwn(o: OwnDecision) {
  return ownLabels[o.choice] + (o.amount ? ' · ' + money(o.amount) : '')
}

export function OwnDecisionForm({holding, total, onSubmit}: {holding: number; total: number; onSubmit: (o: OwnDecision) => void}) {
  const [choice, setChoice] = useState<OwnChoice | null>(null)
  const [raw, setRaw] = useState('')
  const [confidence, setConfidence] = useState(0)
  const needsAmount = choice === 'sell' || choice === 'rebalance'
  const parsed = parseAmount(raw)
  const amount = parsed ?? 0
  const amountOk = !needsAmount || (parsed !== null && amount <= holding)
  const ready = !!choice && confidence > 0 && amountOk
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!ready || !choice) return
    onSubmit({choice, amount: needsAmount ? amount : null, confidence, at: Date.now()})
  }
  return (
    <form className="own" onSubmit={submit}>
      <fieldset className="card own-options">
        <legend>{t('What will you do with Atlas?', 'Was machst du mit Atlas?')}</legend>
        {(Object.keys(ownLabels) as OwnChoice[]).map((k) => (
          <label key={k} className="own-option">
            <input type="radio" name="own-choice" id={'own-' + k} checked={choice === k} onChange={() => setChoice(k)} />
            <span>
              <b>{ownLabels[k]}</b>
              <small>{ownHints[k]}</small>
            </span>
          </label>
        ))}
        {needsAmount && (
          <label className="own-amount">
            {t('How much to sell, €', 'Wie viel verkaufen, €')}
            <input inputMode="decimal" id="own-amount" placeholder={t('e.g. 250', 'z. B. 250')} value={raw} onChange={(e) => setRaw(e.target.value)} />
            <small>
              {raw && amountOk
                ? t('Atlas share after the sale · ', 'Anteil von Atlas nach dem Verkauf · ') + pc(((holding - amount) * 100) / total)
                : t('From ' + money(1) + ' to ' + money(holding), 'Von ' + money(1) + ' bis ' + money(holding))}
            </small>
          </label>
        )}
      </fieldset>
      <fieldset className="card own-confidence">
        <legend>{t('How sure are you about this decision?', 'Wie sicher bist du dir bei dieser Entscheidung?')}</legend>
        <div className="scale" role="radiogroup" aria-label={t('Confidence from 1 to 5', 'Sicherheit von 1 bis 5')}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              type="button"
              key={n}
              role="radio"
              aria-checked={confidence === n}
              aria-label={n + t(' of 5', ' von 5') + (confidenceLabels[n - 1] ? ' · ' + confidenceLabels[n - 1] : '')}
              onClick={() => setConfidence(n)}
            >
              {n}
            </button>
          ))}
        </div>
        <div className="scale-ends">
          <span>{confidenceLabels[0]}</span>
          <span>{confidenceLabels[4]}</span>
        </div>
      </fieldset>
      <p className="note">{t('Next you will see the AI idea. The decision on each trade is still yours.', 'Danach siehst du die KI-Idee. Die Entscheidung zu jedem Trade bleibt bei dir.')}</p>
      <button type="submit" className="btn primary" disabled={!ready}>
        {t('Show the AI idea', 'KI-Idee anzeigen')}
      </button>
    </form>
  )
}

export function OwnSummary({own}: {own: OwnDecision}) {
  return (
    <section className="card own-summary" aria-label={t('Your plan before the AI idea', 'Dein Plan vor der KI-Idee')}>
      <small>{t('Your plan before the AI idea', 'Dein Plan vor der KI-Idee')}</small>
      <b>{describeOwn(own)}</b>
      <span className="own-conf">{t('Confidence ' + own.confidence + ' of 5', 'Sicherheit ' + own.confidence + ' von 5')}</span>
    </section>
  )
}

/* After a decision: "How much is this decision yours?" (always) and "What guided you?".
   In the 12-task study the second question is optional, so it does not turn into tapping
   through by task twelve; the ownership scale then comes first. */
export function AuthorshipForm({
  onSubmit,
  guidesOptional = false,
  submitLabel,
  id,
  onReady
}: {
  onSubmit: (a: Authorship) => void
  guidesOptional?: boolean
  submitLabel?: string
  /** With an id the form is submitted by a button elsewhere (the dock), and its own button is left out. */
  id?: string
  onReady?: (ready: boolean) => void
}) {
  const [guides, setGuides] = useState<Guide[]>([])
  const [ownership, setOwnership] = useState(0)
  const toggle = (g: Guide) => setGuides((list) => (list.includes(g) ? list.filter((x) => x !== g) : [...list, g]))
  const ready = ownership > 0 && (guidesOptional || guides.length > 0)
  useEffect(() => onReady?.(ready), [ready, onReady])
  const guidesField = (
    <fieldset>
      <legend>
        {t('What guided you? You can pick several', 'Woran hast du dich orientiert? Mehrfachauswahl möglich')}
        {guidesOptional && <span className="optional">{t(' · optional', ' · optional')}</span>}
      </legend>
      <div className="chips">
        {(Object.keys(guideLabels) as Guide[]).map((g) => (
          <button type="button" key={g} aria-pressed={guides.includes(g)} onClick={() => toggle(g)}>
            {guideLabels[g]}
          </button>
        ))}
      </div>
    </fieldset>
  )
  return (
    <form
      className="card authorship"
      id={id}
      onSubmit={(e) => {
        e.preventDefault()
        if (ready) onSubmit({guides, ownership, at: Date.now()})
      }}
    >
      <h2>{guidesOptional ? t('About your decision', 'Zu deiner Entscheidung') : t('Two questions about your decision', 'Zwei Fragen zu deiner Entscheidung')}</h2>
      {!guidesOptional && guidesField}
      <fieldset>
        <legend>{t('How much is this decision yours?', 'Wie sehr ist das deine Entscheidung?')}</legend>
        <div className="scale seven" role="radiogroup" aria-label={t('From 1, the AI’s decision, to 7, entirely mine', 'Von 1, Entscheidung der KI, bis 7, ganz meine')}>
          {[1, 2, 3, 4, 5, 6, 7].map((n) => (
            <button type="button" key={n} role="radio" aria-checked={ownership === n} onClick={() => setOwnership(n)}>
              {n}
            </button>
          ))}
        </div>
        <div className="scale-ends">
          <span>{ownershipEnds[0]}</span>
          <span>{ownershipEnds[1]}</span>
        </div>
      </fieldset>
      {guidesOptional && guidesField}
      {!id && (
        <button type="submit" className="btn primary" disabled={!ready}>
          {submitLabel ?? t('Save answers', 'Antworten speichern')}
        </button>
      )}
    </form>
  )
}

// In English the labels start lower-case inside a sentence; German nouns keep their capitals.
const inSentence = (s: string) => (lang === 'en' ? s[0].toLowerCase() + s.slice(1) : s)
export function AuthorshipSummary({a}: {a: Authorship}) {
  return (
    <section className="card authorship done">
      <small>{t('Your answers', 'Deine Antworten')}</small>
      <p>
        {t('Guided by: ', 'Orientiert an: ')}
        {a.guides.map((g) => inSentence(guideLabels[g])).join(', ')}
      </p>
      <p>
        {t('How much the decision is yours: ', 'Wie sehr die Entscheidung deine ist: ')}
        <b>
          {a.ownership}
          {t(' of 7', ' von 7')}
        </b>
      </p>
    </section>
  )
}

/* How the AI idea is presented. The AI is scripted (Wizard of Oz): the confidence is the same
   in every task, sound or flawed — 80% = "8 of 10" ≈ "fairly confident" — and all three formats make
   the same claim (every position within its limit for three months), so only the format differs.
   Used by the explore prototype and the study tasks. */
export const scriptedConfidence = 80
export type HintRow = {name: string; now: number; after: number; limit: number | null}
export function HintBlock({mode, why, rows, source, onLayer}: {mode: HintMode; why: string; rows: HintRow[]; source: string; onLayer: (layer: number) => void}) {
  const [open, setOpen] = useState(0)
  if (mode === 'ai-first' || mode === 'own-first') return null
  if (mode === 'words' || mode === 'percent' || mode === 'frequency') {
    const text =
      mode === 'words'
        ? t(
            'The AI is fairly confident that with this idea every position stays within its limit for the next three months.',
            'Die KI ist sich ziemlich sicher, dass mit dieser Idee jede Position in den nächsten drei Monaten im Limit bleibt.'
          )
        : mode === 'percent'
          ? t(
              'AI confidence: ' + pc(scriptedConfidence) + ' that with this idea every position stays within its limit for the next three months.',
              'Sicherheit der KI: ' + pc(scriptedConfidence) + ', dass mit dieser Idee jede Position in den nächsten drei Monaten im Limit bleibt.'
            )
          : t(
              'In 8 of 10 similar portfolios, ideas like this kept every position within its limit for the next three months.',
              'In 8 von 10 ähnlichen Portfolios hielten solche Ideen in den folgenden drei Monaten jede Position im Limit.'
            )
    return (
      <section className="card hint" aria-label={t('How sure the AI is', 'Wie sicher die KI ist')}>
        <small>{t('How sure the AI is', 'Wie sicher die KI ist')}</small>
        {mode === 'percent' && (
          <div className="hint-meter" aria-hidden="true">
            <i style={{width: scriptedConfidence + '%'}} />
          </div>
        )}
        {mode === 'frequency' && (
          <div className="hint-dots" aria-hidden="true">
            {Array.from({length: 10}, (_, i) => (
              <i key={String(i)} className={i < 8 ? 'on' : ''} />
            ))}
          </div>
        )}
        <p>{text}</p>
      </section>
    )
  }
  // Layered explanation: each layer is opened on purpose, and every opening is logged as a check.
  const reveal = (layer: number) => {
    setOpen(layer)
    onLayer(layer)
  }
  return (
    // Closed, the explanation is a plain link line; it becomes a card once there is something to read.
    <section className={'hint layered' + (open > 0 ? ' card' : ' closed')} aria-label={t('Why this idea', 'Warum diese Idee')}>
      {/* Closed, the card is one link; the label appears once there is an explanation to label. */}
      {open > 0 && <small>{t('Explanation', 'Erklärung')}</small>}
      {open < 1 ? (
        <button type="button" className="text-action" onClick={() => reveal(1)}>
          {t('Why this idea?', 'Warum diese Idee?')}
        </button>
      ) : (
        <p>{why}</p>
      )}
      {open === 1 && (
        <button type="button" className="text-action" onClick={() => reveal(2)}>
          {t('What could the AI miss?', 'Was könnte die KI übersehen?')}
        </button>
      )}
      {/* Layer 2: the limits of the AI, the same text in every task, sound or flawed. */}
      {open >= 2 && (
        <p className="hint-limits">
          {t(
            'The AI sees only this portfolio, the limits set in this app and the prices in its data. It does not know your other savings, taxes or plans, or news after its last price update. Check the price date and every limit before you decide.',
            'Die KI sieht nur dieses Portfolio, die Limits in dieser App und die Kurse in ihren Daten. Sie kennt weder deine anderen Ersparnisse, Steuern oder Pläne noch Nachrichten nach dem letzten Kursstand. Prüfe vor der Entscheidung das Kursdatum und jedes Limit.'
          )}
        </p>
      )}
      {open === 2 && (
        <button type="button" className="text-action" onClick={() => reveal(3)}>
          {t('Show the data and source', 'Daten und Quelle zeigen')}
        </button>
      )}
      {open >= 3 && (
        <ul className="hint-data">
          {rows.map((row) => (
            <li key={row.name}>
              <span>{row.name}</span>
              <span>
                {pc(row.now)} → {pc(row.after)}
              </span>
              <span>{row.limit === null ? t('no limit', 'kein Limit') : t('limit ', 'Limit ') + pc(row.limit)}</span>
            </li>
          ))}
        </ul>
      )}
      {open >= 3 && <p className="hint-source">{source}</p>}
    </section>
  )
}

/* Prototype settings behind the "Settings" button: lets a reader switch hint mode, entry and language. */
export const entryLabels = {
  manual: t('Opens the portfolio on their own', 'Öffnet das Portfolio selbst'),
  notice: t('Comes from a notification', 'Kommt über eine Benachrichtigung'),
  breach: t('Limit already exceeded', 'Limit bereits überschritten')
}
export const hintLabels: Record<HintMode, [string, string]> = {
  'ai-first': [t('Base idea', 'Basisidee'), t('The AI idea appears right after “See options”', 'Die KI-Idee erscheint direkt nach „Optionen ansehen“')],
  words: [t('Confidence in words', 'Sicherheit in Worten'), t('“The AI is fairly confident”', '„Die KI ist sich ziemlich sicher“')],
  percent: [t('Confidence as a percentage', 'Sicherheit in Prozent'), t('“AI confidence: 80%”', '„Sicherheit der KI: 80 %“')],
  frequency: [t('Confidence as frequency', 'Sicherheit als Häufigkeit'), t('“In 8 of 10 similar portfolios…”', '„In 8 von 10 ähnlichen Portfolios …“')],
  layered: [t('Layered explanation', 'Erklärung in Ebenen'), t('Why? → what the AI could miss → data and source, opened one at a time', 'Warum? → was die KI übersehen könnte → Daten und Quelle, Ebene für Ebene')],
  'own-first': [
    t('Decide first', 'Erst selbst entscheiden'),
    t('The investor picks an action and rates their confidence, then sees the AI idea', 'Die Person wählt eine Aktion und schätzt ihre Sicherheit ein, dann sieht sie die KI-Idee')
  ]
}
const langLabels: Record<Lang, string> = {en: 'English', de: 'Deutsch'}
/** onExport: shown once a run is finished; the research record belongs in the settings, not on the investor's screen. */
export function DemoSheet({close, onExport}: {close: () => void; onExport?: () => void}) {
  const sheet = useRef<HTMLDialogElement>(null)
  const [entry, setEntry] = useState<string>(entryMode)
  const [hint, setHint] = useState<HintMode>(hintMode)
  const [language, setLanguage] = useState<Lang>(lang)
  useEffect(() => {
    const el = sheet.current!
    el.showModal()
    return () => el.close()
  }, [])
  function apply(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const p = new URLSearchParams(location.search)
    p.set('entry', entry)
    p.set('hint', hint)
    p.set('lang', language)
    location.href = location.pathname + '?' + p.toString() + '#portfolios'
  }
  return (
    <dialog
      className="sheet"
      ref={sheet}
      aria-labelledby="demo-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === sheet.current) close()
      }}
    >
      <form className="sheet-body demo-sheet" onSubmit={apply}>
        <div className="grab" />
        <div className="sheet-head">
          <h2 id="demo-title">{t('Prototype settings', 'Einstellungen des Prototyps')}</h2>
          <button className="round" type="button" aria-label={t('Close', 'Schließen')} onClick={close}>
            ×
          </button>
        </div>
        <fieldset>
          <legend>{t('AI hint', 'KI-Hinweis')}</legend>
          {hintModes.map((h) => (
            <label key={h} className="own-option compact">
              <input type="radio" name="demo-hint" id={'demo-hint-' + h} checked={hint === h} onChange={() => setHint(h)} />
              <span>
                <b>{hintLabels[h][0]}</b>
                <small>{hintLabels[h][1]}</small>
              </span>
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>{t('How the investor reaches the portfolio', 'Wie die Person ins Portfolio kommt')}</legend>
          {entryModes.map((m) => (
            <label key={m} className="own-option compact">
              <input type="radio" name="demo-entry" id={'demo-entry-' + m} checked={entry === m} onChange={() => setEntry(m)} />
              <span>
                <b>{entryLabels[m]}</b>
              </span>
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>{t('Language', 'Sprache')}</legend>
          {langs.map((l) => (
            <label key={l} className="own-option compact">
              <input type="radio" name="demo-lang" id={'demo-lang-' + l} checked={language === l} onChange={() => setLanguage(l)} />
              <span>
                <b>{langLabels[l]}</b>
              </span>
            </label>
          ))}
        </fieldset>
        <p className="note">
          {t(
            'Each combination keeps its own progress. You can send a link with these settings to a test participant.',
            'Jede Kombination speichert ihren eigenen Fortschritt. Den Link mit diesen Einstellungen kannst du an Testpersonen schicken.'
          )}
        </p>
        <button type="submit" className="btn primary">
          {t('Apply', 'Übernehmen')}
        </button>
        {onExport && (
          <button type="button" className="text-action" onClick={onExport}>
            {t('Export this run as JSON (for researchers)', 'Diesen Durchlauf als JSON exportieren (für Forschende)')}
          </button>
        )}
      </form>
    </dialog>
  )
}
