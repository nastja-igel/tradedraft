import {useState} from 'react'
import {lang, money, pc, t} from '../config/i18n'
import {previousShares, reserve, scenario} from '../config/scenario'
import {PortfolioHistory} from './PortfolioHistory'

export const drift = {previous: previousShares[0], current: (scenario.trades[0].holding * 100) / scenario.total}

const atlasLimit = scenario.trades[0].limit as number
const remindOn = (from: number) => new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : 'en-IE', {day: 'numeric', month: 'long'}).format(from + 7 * 864e5)

export function Portfolios({
  open,
  seen,
  dismiss,
  hasJournal,
  openJournal,
  reminders = [],
  decidedAt = Date.now()
}: {
  open: (fromNotice: boolean) => void
  seen: boolean
  dismiss: () => void
  hasJournal: boolean
  openJournal: () => void
  /** Trades the investor chose to be reminded about: "Remind me in 7 days" has to lead somewhere. */
  reminders?: string[]
  /** When the run was confirmed; the reminder falls seven days later. */
  decidedAt?: number
}) {
  const [expanded, setExpanded] = useState(false)
  return (
    <div className="screen hub">
      <h1>{t('My portfolios', 'Meine Portfolios')}</h1>
      {reminders.length > 0 && (
        <aside className="card reminder" aria-label={t('Reminder', 'Erinnerung')}>
          <small>{t('Reminder · ' + remindOn(decidedAt), 'Erinnerung · ' + remindOn(decidedAt))}</small>
          <p>{t('Decide again on: ', 'Erneut entscheiden über: ') + reminders.join(', ')}</p>
          <button type="button" className="event-link" onClick={openJournal}>
            {t('Open the journal', 'Journal öffnen')}
          </button>
        </aside>
      )}
      <PortfolioHistory />
      <div className="card portfolio-list">
        <button type="button" className="portfolio-item" onClick={() => open(false)}>
          <i className="portfolio-symbol growth" aria-hidden="true">
            <i />
          </i>
          <span>
            <b>{t('Long-term', 'Langfristig')}</b>
            <small>{t('Stocks and ETFs', 'Aktien und ETFs')}</small>
          </span>
          <strong>{money(scenario.total)}</strong>
          <i className="chevron" aria-hidden="true" />
        </button>
        {!seen && (
          <aside className="event-pop" aria-labelledby="event-title">
            <div className="event-copy">
              <small>{t('Share change', 'Anteil verändert')}</small>
              <p id="event-title">
                {t(
                  'Atlas grew from ' + pc(drift.previous) + ' to ' + pc(drift.current) + ' of the portfolio this month. Your limit is ' + pc(atlasLimit) + '.',
                  'Atlas ist diesen Monat von ' + pc(drift.previous) + ' auf ' + pc(drift.current) + ' des Portfolios gestiegen. Dein Limit liegt bei ' + pc(atlasLimit) + '.'
                )}
              </p>
              <button type="button" className="event-link" onClick={() => open(true)}>
                {t('View', 'Ansehen')}
              </button>
            </div>
            <button type="button" className="event-close" aria-label={t('Close hint', 'Hinweis schließen')} onClick={dismiss}>
              ×
            </button>
          </aside>
        )}
        <button type="button" className="portfolio-item" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
          <i className="portfolio-symbol reserve" aria-hidden="true">
            <i />
          </i>
          <span>
            <b>{t('Reserve', 'Reserve')}</b>
            <small>{t('Cash', 'Guthaben')}</small>
          </span>
          <strong>{money(reserve)}</strong>
          <i className="chevron" aria-hidden="true" />
        </button>
        {expanded && (
          <div className="reserve-detail">
            {t('Available: ' + money(reserve) + '. All funds in this portfolio are held in euros.', 'Verfügbar: ' + money(reserve) + '. Alle Mittel in diesem Portfolio werden in Euro gehalten.')}
          </div>
        )}
      </div>
      {hasJournal && (
        <button type="button" className="text-action" onClick={openJournal}>
          {t('Open decision journal', 'Entscheidungsjournal öffnen')}
        </button>
      )}
    </div>
  )
}
