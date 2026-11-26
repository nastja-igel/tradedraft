import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { scenario as s, type Trade } from '../config/scenario'
import './style.css'

const stages = ['mandate','idea','decision','review','journal']
const titles = ['Мандат','Предложение','Выбор сделок','Проверка','Журнал']
const verbs = {accept:'Принять', edit:'Изменить размер', reject:'Отклонить', later:'Отложить'}
const statuses = {accept:'Принято', edit:'Сумма изменена', reject:'Отклонено', later:'Отложено'}
type Action = keyof typeof verbs
type Choice = { action:Action, amount:number }
type Draft = { choices:Record<string,Choice | undefined>, max:number, done:boolean }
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
    return d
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
function Mandate() {
  const parts=[...s.trades,{name:'Прочие активы',holding:s.other,color:'#b6a8c9'},{name:'Деньги',holding:s.cash,color:'#73748f'}]
  return <div className="grid"><section className="hero"><h2>Стоимость портфеля</h2><div className="big">{euro(s.total)}</div><div className="strip" aria-hidden="true">{parts.map(p=><i key={p.name} style={{flex:p.holding,background:p.color}}/>)}</div><div className="legend">{parts.map(p=><span key={p.name}><i className="dot" style={{background:p.color}}/>{p.name} {pct(p.holding)}</span>)}</div></section><section className="card"><h2>Ваши ограничения</h2><Row label="Горизонт" value={s.horizon}/>{s.trades.map(t=><Row key={t.id} label={'Лимит позиции «'+t.name+'»'} value={t.limit+'%'}/>)}</section></div>
}
function TradeCard({t,d,onChoice,editing,onEdit,cash}:{t:Trade,d?:Choice,onChoice:(choice:Choice)=>void,editing:boolean,onEdit:(v:boolean)=>void,cash:number}) {
  const [error,setError]=useState('')
  function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const amount=Number(new FormData(e.currentTarget).get('amount'))
    const max=t.delta<0?t.holding:cash+effect(t,d)
    if(!Number.isFinite(amount) || amount<=0 || amount>max) {setError('Введите сумму от 0,01 € до '+euro(max)+'.');return}
    onChoice({action:'edit',amount})
  }
  return <article className="card trade"><div className="headrow"><h2><Asset trade={t}/></h2><span className="tag">{t.kind} · {direction(t)} {euro(Math.abs(t.delta))}</span></div>
    <div className="stats"><Stat label="Сейчас" value={pct(t.holding)}/><Stat label="Предложение ИИ" value={pct(t.holding+t.delta)}/><Stat label="Ваш лимит" value={t.limit+'%'}/><Stat label="Ваш выбор" value={d?pct(t.holding+effect(t,d)):'—'}/></div>
    <div className="actions">{(Object.keys(verbs) as Action[]).map(action=><button key={action} className="choice" data-id={t.id} data-act={action} aria-pressed={d?.action===action} onClick={()=>{setError('');if(action==='edit')onEdit(true);else onChoice({action,amount:action==='accept'?Math.abs(t.delta):0})}}>{verbs[action]}</button>)}</div>
    {editing && <form className="edit" onSubmit={submit}><label>Сумма сделки, €<input autoFocus required type="number" name="amount" min="0.01" step="0.01" defaultValue={d?.action==='edit'?d.amount:Math.abs(t.delta)}/></label><button className="btn">Применить</button><button className="btn" type="button" onClick={()=>onEdit(false)}>Отмена</button><p role="alert">{error}</p></form>}
  </article>
}
function Report({t,d}:{t:Trade,d:Choice}) {
  const delta=effect(t,d)
  return <article className="card"><div className="headrow"><h3><Asset trade={t}/></h3><span className="tag">{statuses[d.action]}</span></div><div className="stats"><Stat label="Предложение ИИ" value={direction(t)+' '+euro(Math.abs(t.delta))}/><Stat label="Ваше действие" value={delta?direction(t)+' '+euro(Math.abs(delta)):'Без заявки'}/><Stat label="Доля до / после" value={pct(t.holding)+' / '+pct(t.holding+delta)}/></div>{100*(t.holding+delta)/s.total>t.limit && <p className="warn">Выбранная доля превышает лимит {t.limit}%.</p>}</article>
}
const headings=['Ваш мандат','Предложение ИИ','Выбор сделок','Проверка выбора','Журнал решения']
const descriptions=['Вы управляете учебным портфелем. Ознакомьтесь с лимитами, затем оцените три сделки, предложенные ИИ.','Перераспределить часть позиции в акции «Атлас» между двумя ETF. Вы сможете выбрать каждую сделку отдельно.','Сравните предложение со своим мандатом. Можно изменить сумму, отклонить сделку или отложить решение.','Сверьте выбранные суммы и влияние на портфель. До подтверждения любое решение можно изменить.','Здесь собраны предложение ИИ и ваше решение по каждой сделке.']
function App() {
  const [draft,setDraft]=useState(restore)
  const [route,setRoute]=useState(location.hash.slice(1))
  const [editor,setEditor]=useState<string|null>(null)
  const [saveFailed,setSaveFailed]=useState(false)
  const screen=useRef<HTMLDivElement>(null)
  const c=draft.choices
  const cash=s.cash-s.trades.reduce((a,t)=>a+effect(t,c[t.id]),0)
  const count=s.trades.filter(t=>c[t.id]).length
  const orders=s.trades.filter(t=>effect(t,c[t.id])!==0).length
  const ready=count===s.trades.length && cash>=0
  const page=draft.done?4:Math.max(0,Math.min(stages.indexOf(route),draft.max,ready?3:2))
  useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(draft));setSaveFailed(false)}catch{setSaveFailed(true)}},[draft])
  useEffect(()=>{const update=()=>{setRoute(location.hash.slice(1));setEditor(null)};addEventListener('hashchange',update);return()=>removeEventListener('hashchange',update)},[])
  useEffect(()=>{if(location.hash!=='#'+stages[page]) history.replaceState(null,'','#'+stages[page]);screen.current?.focus({preventScroll:true});window.scrollTo(0,0)},[page,route])
  function go(i:number) {
    setEditor(null);setDraft(d=>({...d,max:Math.max(i,d.max)}));setRoute(stages[i]);history.pushState(null,'','#'+stages[i])
  }
  function reset() {
    if(confirm('Начать заново? Текущий журнал будет заменён.')) {setDraft(fresh());setRoute(stages[0]);history.replaceState(null,'','#mandate')}
  }
  return <><header><div className="brand"><span className="mark" aria-hidden="true"><i/><i/><i/></span>TradeDraft</div><span className="demo">Демо-портфель</span></header>
    <main><nav aria-label="Этапы сценария">{titles.map((v,i)=><button key={v} aria-current={page===i?'step':undefined} disabled={(draft.done && i!==4)||i>draft.max||(i===3 && (!ready||!!editor))} onClick={()=>go(i)}>{v}</button>)}</nav>
    <div id="screen" tabIndex={-1} ref={screen}><h1>{headings[page]}</h1><p className="intro">{descriptions[page]}</p>
    {page===0 && <><Mandate/><div className="actions"><button className="btn primary" onClick={()=>go(1)}>Посмотреть предложение</button></div><p className="note">Все инструменты, суммы и предложения вымышлены.</p></>}
    {page===1 && <><section className="card"><h2>Что изменится при полном принятии</h2>{s.trades.map(t=><Row key={t.id} label={<><Asset trade={t}/> · {direction(t).toLowerCase()} на {euro(Math.abs(t.delta))}</>} value={pct(t.holding)+' → '+pct(t.holding+t.delta)}/>)}<Row label="Свободные деньги" value={euro(s.cash)+' → '+euro(s.cash-s.trades.reduce((v,t)=>v+t.delta,0))}/></section><div className="actions"><button className="btn primary" onClick={()=>go(2)}>Оценить сделки</button></div></>}
    {page===2 && <><div className="cards">{s.trades.map(t=><TradeCard key={t.id} t={t} d={c[t.id]} editing={editor===t.id} onEdit={v=>setEditor(v?t.id:null)} cash={cash} onChoice={d=>{setEditor(null);setDraft(old=>({...old,choices:{...old.choices,[t.id]:d}}))}}/>)}</div><div className="summary" role="status">Решений {count} из {s.trades.length} · Деньги после выбора {euro(cash)}{cash<0?' · Для покупки недостаточно денег.':''}</div><button className="btn primary" disabled={!ready||!!editor} onClick={()=>go(3)}>Проверить выбор</button></>}
    {page>=3 && <><div className="cards">{s.trades.map(t=><Report key={t.id} t={t} d={c[t.id]!}/>)}</div><div className="summary"><Row label="Выбранные заявки" value={orders}/><Row label="Свободные деньги после выбора" value={euro(cash)}/><p className="note">В симуляции цена фиксирована, расходы и вознаграждение платформы — 0 €. Все заявки учебные.</p></div><div className="actions">{page===4?<button className="btn" onClick={reset}>Начать новый проход</button>:<><button className="btn" onClick={()=>go(2)}>Изменить выбор</button><button className="btn primary" onClick={()=>{setDraft(d=>({...d,done:true,max:4}));setRoute(stages[4]);history.pushState(null,'','#journal')}}>{orders?'Подтвердить в симуляции':'Завершить без заявок'}</button></>}</div></>}
    {saveFailed && <p className="note">Хранилище браузера недоступно. Этот журнал доступен до закрытия страницы.</p>}</div></main>
    <footer>TradeDraft <span>Портфолио · Интерактивная концепция</span></footer></>
}
createRoot(document.getElementById('root')!).render(<App/>)