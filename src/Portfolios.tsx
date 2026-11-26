import { useState } from 'react'
import { scenario } from '../config/scenario'

export const drift = { previous:16, current:scenario.trades[0].holding*100/scenario.total }
const format = (n:number) => n.toLocaleString('ru-RU')
const reserve = 3200

export function Portfolios({open,seen,dismiss,hasJournal,openJournal}:{open:()=>void,seen:boolean,dismiss:()=>void,hasJournal:boolean,openJournal:()=>void}) {
  const [expanded,setExpanded]=useState(false)
  return <><div className="screen hub"><h1>Мои портфели</h1>
    <section className="hero hub-balance"><div className="hero-art" aria-hidden="true"/><h2>Общая стоимость</h2><div className="big">{format(scenario.total+reserve)} €</div><span className="hero-cash">2 портфеля · Евро</span></section>
    <h2 className="section-title">Портфели</h2><div className="card portfolio-list">
    <button className="portfolio-item" onClick={open}><i className="portfolio-symbol growth" aria-hidden="true">↗</i><span><b>Долгосрочный</b><small>Акции и ETF</small></span><strong>{format(scenario.total)} €</strong><i className="chevron" aria-hidden="true"/></button>
    <button className="portfolio-item" onClick={()=>setExpanded(!expanded)} aria-expanded={expanded}><i className="portfolio-symbol reserve" aria-hidden="true">≈</i><span><b>Резерв</b><small>Денежные средства</small></span><strong>{format(reserve)} €</strong><i className="chevron" aria-hidden="true"/></button>
    {expanded && <div className="reserve-detail">Доступно {format(reserve)} €. В этом портфеле все средства хранятся в евро.</div>}</div>
    {hasJournal && <button className="text-action" onClick={openJournal}>Открыть журнал решений</button>}</div>
    {!seen && <aside className="event-pop" aria-labelledby="event-title"><div className="event-top"><span>Изменение в портфеле</span><button aria-label="Закрыть подсказку" onClick={dismiss}>×</button></div><h2 id="event-title">Доля «Атласа» выросла</h2><p>За месяц доля акции в портфеле «Долгосрочный» выросла с {format(drift.previous)}% до {format(drift.current)}%. Посмотрите, как теперь распределены ваши средства.</p><button className="btn primary" onClick={open}>Посмотреть портфель</button></aside>}
  </>
}
