import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { scenario as s, type Trade } from '../config/scenario'
import { Portfolios, drift } from './Portfolios'
import './style.css'
import './invest.css'

const stages = ['portfolio','idea','decision','review','journal']
const titles = ['Портфель','Предложение','Выбор сделок','Проверка','Журнал']
const verbs = {accept:'Принять', edit:'Изменить размер', reject:'Отклонить', later:'Отложить'}
const statuses = {accept:'Принято', edit:'Сумма изменена', reject:'Отклонено', later:'Отложено'}
type Action = keyof typeof verbs
type Choice = { action:Action, amount:number }
type Draft = { choices:Record<string,Choice | undefined>, max:number, done:boolean, hintSeen?:boolean, northLimit?:number|null }
const fresh = ():Draft => ({choices:{},max:0,done:false})
const key = 'tradedraft:' + s.id + ':v1'
const fmt = (n:number) => n.toLocaleString('ru-RU',{maximumFractionDigits:2})
const euro = (n:number) => fmt(n)+' €'
const pct = (n:number) => fmt(n*100/s.total)+'%'
const direction = (t:Trade) => t.delta < 0 ? 'Продажа' : 'Покупка'
function effect(t:Trade, d?:Choice) {
  return d && (d.action==='accept'||d.action==='edit') ? d.amount*Math.sign(t.delta) : 0
}
function restore():Draft {
  try {
    const d = JSON.parse(localStorage.getItem(key) || 'null')
    if (!d || typeof d.choices!=='object' || !d.choices || !Number.isInteger(d.max) || d.max<0 || d.max>4 || typeof d.done!=='boolean') return fresh()
    for(const [id,value] of Object.entries(d.choices)) {
      const c=value as Choice
      if(!c || !s.trades.some(t=>t.id===id) || !Object.hasOwn(verbs,c.action) || !Number.isFinite(c.amount) || c.amount<0) return fresh()
    }
    if(d.done && !s.trades.every(t=>d.choices[t.id])) return fresh()
    return {...d,northLimit:d.northLimit===undefined && (d.max>0 || d.done)?5:d.northLimit}
  } catch {return fresh()}
}
function Row({label,value}:{label:ReactNode,value:ReactNode}) {
  return <div className="row"><span>{label}</span><strong>{value}</strong></div>
}
function Stat({label,value}:{label:string,value:string}) {
  return <div><small>{label}</small><b>{value}</b></div>
}
function Asset({trade}:{trade:Trade}) {
  return <span className="asset"><i className="dot" style={{background:trade.color}}/>{trade.name}</span>
}
function Portfolio({trades,limit,onLimit,readOnly}:{trades:Trade[],limit:number|null,readOnly:boolean,onLimit:(value:number|null)=>void}) {
  const [editing,setEditing]=useState(false)
  const [value,setValue]=useState('')
  function save(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const n=Number(value)
    if(value!=='' && (!Number.isFinite(n)||n<=0||n>100))return
    onLimit(value===''?null:n); setEditing(false)
  }
  const parts = [...s.trades,{name:'Прочие активы',holding:s.other,color:'#899ccf'},{name:'Деньги',holding:s.cash,color:'#e1e8ff'}]
  return <><section className="hero"><div className="hero-art" aria-hidden="true"/><h2>Стоимость портфеля</h2><div className="big">{euro(s.total)}</div><span className="hero-cash">Доступно {euro(s.cash)}</span></section>
    <section className="card drift"><h2>Что изменилось за месяц</h2><Row label="Доля акции «Атлас»" value={fmt(drift.previous)+'% → '+fmt(drift.current)+'%'}/><small>Можно сохранить текущий состав или посмотреть варианты перераспределения.</small></section><details className="allocation"><summary>Состав портфеля</summary><div className="strip" aria-hidden="true">{parts.map(p=><i key={p.name} style={{flex:p.holding,background:p.color}}/>)}</div>{parts.map(p=><Row key={p.name} label={<span className="asset"><i className="dot" style={{background:p.color}}/>{p.name}</span>} value={pct(p.holding)}/>)}</details>
    <h2 className="section-title">Лимиты и горизонт</h2><section className="card limits">
    <Row label={<span className="limit-label"><i className="coin clock" aria-hidden="true"/>Горизонт</span>} value={s.horizon}/>
    {trades.map(t=><Row key={t.id} label={<span className="limit-label"><i className={'coin '+t.id} aria-hidden="true">{t.name[0]}</i><span>{t.name}<small>Лимит позиции · {t.kind}</small></span></span>} value={readOnly?(t.limit===null?'Не задан':fmt(t.limit)+'%'):t.id==='north'?<button className="limit-edit" onClick={()=>{setValue(limit===null?'':String(limit));setEditing(true)}}>{limit===null?'Задать лимит':fmt(limit)+'% · Изменить'}</button>:fmt(t.limit!)+'%'}/>)}</section>{editing && <form className="card limit-form" onSubmit={save}><label>Максимальная доля ETF «Север», %<input autoFocus type="number" min="0.1" max="100" step="0.1" value={value} onChange={e=>setValue(e.target.value)}/></label><small>Вы выбираете верхнюю границу сами. Оставьте поле пустым, если лимит не нужен.</small><button className="btn primary">Сохранить лимит</button><button type="button" className="text-action" onClick={()=>setEditing(false)}>Отмена</button></form>}</>
}
function AmountSheet({t,d,cash,close,save}:{t:Trade,d?:Choice,cash:number,close:()=>void,save:(value:number)=>void}) {
  const sheet = useRef<HTMLDialogElement>(null)
  const [raw,setRaw] = useState(String(d?.action==='edit'?d.amount:Math.abs(t.delta)))
  const [error,setError] = useState('')
  const amount = Number(raw.replace(',','.'))
  const max = t.delta<0 ? t.holding : cash+effect(t,d)
  const valid = /^\d+(?:[.,]\d{1,2})?$/.test(raw) && amount>0 && amount<=max
  useEffect(()=>{const el=sheet.current!;el.showModal();return()=>el.close()},[])
  function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if(!valid){setError('Введите сумму от 0,01 € до '+euro(max)+' с точностью до цента.');return}
    save(amount)
  }
  return <dialog className="sheet" ref={sheet} aria-labelledby="amount-title" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===sheet.current)close()}}><form className="sheet-body" onSubmit={submit}>
    <div className="grab"/><div className="sheet-head"><h2 id="amount-title">Размер сделки</h2><button className="round" type="button" aria-label="Закрыть" onClick={close}>×</button></div>
    <p>{direction(t)} · {t.name}</p><label>Сумма сделки, €<input autoFocus inputMode="decimal" value={raw} onChange={e=>{setRaw(e.target.value);setError('')}}/></label>
    <Row label="Доля после сделки" value={valid?pct(t.holding+Math.sign(t.delta)*amount):'—'}/><Row label="Ваш лимит" value={t.limit===null?'Не задан':fmt(t.limit)+'%'}/>
    {error && <p className="warn" role="alert">{error}</p>}<button className="btn primary">Применить</button></form></dialog>
}
function TradeCard({t,d,onChoice,editing,onEdit,cash}:{t:Trade,d?:Choice,onChoice:(choice:Choice)=>void,editing:boolean,onEdit:(v:boolean)=>void,cash:number}) {
  return <article className="card trade"><div className="instrument"><i aria-hidden="true" className={'coin '+t.id}>{t.name[0]}</i><div><h2>{t.name}</h2><small>{t.kind} · {direction(t)}</small></div><strong>{euro(Math.abs(t.delta))}</strong></div>
    <div className="stats"><Stat label="Сейчас" value={pct(t.holding)}/><Stat label="Предложение ИИ" value={pct(t.holding+t.delta)}/><Stat label="Ваш лимит" value={t.limit===null?'Не задан':fmt(t.limit)+'%'}/><Stat label="Ваш выбор" value={d?pct(t.holding+effect(t,d)):'—'}/></div>
    <div className="choices">{(Object.keys(verbs) as Action[]).map(action=><button key={action} className="choice" data-id={t.id} data-act={action} aria-pressed={d?.action===action} onClick={()=>{if(action==='edit')onEdit(true);else onChoice({action,amount:action==='accept'?Math.abs(t.delta):0})}}>{verbs[action]}</button>)}</div>
    {editing && <AmountSheet t={t} d={d} cash={cash} close={()=>onEdit(false)} save={amount=>onChoice({action:'edit',amount})}/>}
  </article>
}
function Report({t,d}:{t:Trade,d:Choice}) {
  const delta=effect(t,d)
  return <article className="card"><div className="headrow"><h3><Asset trade={t}/></h3><span className="tag">{statuses[d.action]}</span></div><div className="stats"><Stat label="Предложение ИИ" value={direction(t)+' '+euro(Math.abs(t.delta))}/><Stat label="Ваше действие" value={delta?direction(t)+' '+euro(Math.abs(delta)):'Без заявки'}/><Stat label="Доля до / после" value={pct(t.holding)+' / '+pct(t.holding+delta)}/></div>{t.limit!==null && 100*(t.holding+delta)/s.total>t.limit && <p className="warn">Выбранная доля превышает лимит {t.limit}%.</p>}</article>
}
const headings=['Долгосрочный','Предложение ИИ','Выбор сделок','Проверка выбора','Журнал решения']
const descriptions=['Акции и ETF · Горизонт 3 года','ИИ предлагает вернуть долю «Атласа» ближе к прежним 16% и распределить освободившиеся средства между двумя ETF. Вы сможете выбрать каждую сделку отдельно.','Проверьте, укладывается ли каждая сделка в ваши лимиты. Можно изменить сумму, отклонить сделку или отложить решение.','Сверьте выбранные суммы и влияние на портфель. До подтверждения любое решение можно изменить.','Здесь собраны предложение ИИ и ваше решение по каждой сделке.']
function App() {
  const [draft,setDraft]=useState(restore)
  const [route,setRoute]=useState(location.hash.slice(1))
  const [editor,setEditor]=useState<string|null>(null)
  const [saveFailed,setSaveFailed]=useState(false)
  const screen=useRef<HTMLDivElement>(null)
  const home=!route || route==='portfolios' || route==='mandate'
  const limit=draft.northLimit??null
  const trades:Trade[]=s.trades.map(t=>t.id==='north'?{...t,limit}:t)
  const c=draft.choices
  const cash=s.cash-s.trades.reduce((a,t)=>a+effect(t,c[t.id]),0)
  const count=s.trades.filter(t=>c[t.id]).length
  const orders=s.trades.filter(t=>effect(t,c[t.id])!==0).length
  const ready=count===s.trades.length && cash>=0
  const page=draft.done && route!=='portfolio'?4:Math.max(0,Math.min(stages.indexOf(route),draft.max,ready?3:2))
  useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(draft));setSaveFailed(false)}catch{setSaveFailed(true)}},[draft])
  useEffect(()=>{const update=()=>{setRoute(location.hash.slice(1));setEditor(null)};addEventListener('hashchange',update);return()=>removeEventListener('hashchange',update)},[])
  useEffect(()=>{const hash=home?'#portfolios':'#'+stages[page]; if(location.hash!==hash) history.replaceState(null,'',hash);screen.current?.focus({preventScroll:true});screen.current?.scrollTo(0,0)},[page,route,home])
  function go(i:number) {
    setEditor(null);setDraft(d=>({...d,max:Math.max(i,d.max)}));setRoute(stages[i]);history.pushState(null,'','#'+stages[i])
  }
  function showPortfolios() {
    setEditor(null);setRoute('portfolios');history.pushState(null,'','#portfolios')
  }
  function openPortfolio() {
    setDraft(d=>({...d,hintSeen:true}));go(0)
  }
  function reset() {
    if(confirm('Начать заново? Текущий журнал будет заменён.')) {setDraft(fresh());setRoute('portfolios');history.replaceState(null,'','#portfolios')}
  }
  function confirmChoice() {
    setDraft(d=>({...d,done:true,max:4}));setRoute(stages[4]);history.pushState(null,'','#journal')
  }
  const actions=[draft.done?'Открыть журнал решений':'Посмотреть идеи ИИ','Оценить сделки','Проверить выбор',orders?'Подтвердить в симуляции':'Завершить без заявок','Начать новый проход']
  return <main className="phone"><header className="appbar">{!home ? <button className="round back" onClick={()=>page===0||page===4?showPortfolios():go(page-1)} aria-label="Назад"><i/></button> : <span className="app-mark" aria-hidden="true"><i/><i/><i/></span>}<strong>TradeDraft</strong><span className="demo">Демо</span></header>
    {home ? <Portfolios open={openPortfolio} seen={!!draft.hintSeen} dismiss={()=>setDraft(d=>({...d,hintSeen:true}))} hasJournal={draft.done} openJournal={()=>go(4)}/> : <><div className="screen" id="screen" tabIndex={-1} ref={screen}><div className="progress" aria-label={'Шаг '+(page+1)+' из 5 · '+titles[page]}>{stages.map((stage,i)=><i key={stage} className={i<=page?'filled':''}/>)}</div><h1>{headings[page]}</h1><p className="intro">{descriptions[page]}</p>
    {page===0 && <Portfolio trades={trades} limit={limit} readOnly={draft.done} onLimit={northLimit=>setDraft(d=>({...d,northLimit}))}/>}
    {page===1 && <><section className="card"><h2>Что изменится при полном принятии</h2>{s.trades.map(t=><Row key={t.id} label={<><Asset trade={t}/> · {direction(t).toLowerCase()} на {euro(Math.abs(t.delta))}</>} value={pct(t.holding)+' → '+pct(t.holding+t.delta)}/>)}<Row label="Свободные деньги" value={euro(s.cash)+' → '+euro(s.cash-s.trades.reduce((v,t)=>v+t.delta,0))}/></section></>}
    {page===2 && <><div className="cards">{trades.map(t=><TradeCard key={t.id} t={t} d={c[t.id]} editing={editor===t.id} onEdit={v=>setEditor(v?t.id:null)} cash={cash} onChoice={d=>{setEditor(null);setDraft(old=>({...old,choices:{...old.choices,[t.id]:d}}))}}/>)}</div><div className="summary" role="status">Решений {count} из {s.trades.length} · Деньги после выбора {euro(cash)}{cash<0?' · Для покупки недостаточно денег.':''}</div></>}
    {page>=3 && <><div className="cards">{trades.map(t=><Report key={t.id} t={t} d={c[t.id]!}/>)}</div><div className="summary"><Row label="Выбранные заявки" value={orders}/><Row label="Свободные деньги после выбора" value={euro(cash)}/><p className="note">В симуляции цена фиксирована, расходы и вознаграждение платформы — 0 €. Все заявки учебные.</p></div></>}
    {saveFailed && <p className="note">Хранилище браузера недоступно. Этот журнал доступен до закрытия страницы.</p>}</div>
    <footer className="dock">{page===0 && <small>Учебный сценарий · Вымышленные данные</small>}{page===3 && <button className="text-action" onClick={()=>go(2)}>Изменить выбор</button>}<button className="btn primary" disabled={page===2 && (!ready||!!editor)} onClick={()=>{if(page===4)reset();else if(draft.done)go(4);else if(page===3)confirmChoice();else go(page+1)}}>{actions[page]}</button></footer></>}</main>
}
createRoot(document.getElementById('root')!).render(<App/>)