import { useState } from 'react'
import { scenario } from '../config/scenario'

export const drift = { previous:16, current:scenario.trades[0].holding*100/scenario.total }
const format = (n:number) => n.toLocaleString('ru-RU')
const reserve = 3200

export function Portfolios({open,seen,dismiss,hasJournal,openJournal}:{open:()=>void,seen:boolean,dismiss:()=>void,hasJournal:boolean,openJournal:()=>void}) {
  const [expanded,setExpanded]=useState(false)
  return <><div className="screen hub"><h1>Мои портфели</h1>
    <section className="hub-balance"><h2>Общая стоимость</h2><div className="big">{format(scenario.total+reserve)} €</div></section>
    <div className="card portfolio-list">
    <button className="portfolio-item" onClick={open}><i className="portfolio-symbol growth" aria-hidden="true"><i/></i><span><b>Долгосрочный</b><small>Акции и ETF</small></span><strong>{format(scenario.total)} €</strong><i className="chevron" aria-hidden="true"/></button>
    <button className="portfolio-item" onClick={()=>setExpanded(!expanded)} aria-expanded={expanded}><i className="portfolio-symbol reserve" aria-hidden="true"><i/></i><span><b>Резерв</b><small>Денежные средства</small></span><strong>{format(reserve)} €</strong><i className="chevron" aria-hidden="true"/></button>
    {expanded && <div className="reserve-detail">Доступно {format(reserve)} €. В этом портфеле все средства хранятся в евро.</div>}</div>
    {!seen && <aside className="event-pop" aria-labelledby="event-title">
      <div className="event-copy">
        <small>Долгосрочный</small>
        <p id="event-title">Доля «Атласа» выросла с {format(drift.previous)}% до {format(drift.current)}% за месяц.</p>
        <button className="event-link" onClick={open}>Посмотреть</button>
      </div>
      <button className="event-close" aria-label="Закрыть подсказку" onClick={dismiss}>×</button>
    </aside>}
    {hasJournal && <button className="text-action" onClick={openJournal}>Открыть журнал решений</button>}</div>
  </>
}