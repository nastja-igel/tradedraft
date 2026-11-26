export const scenario = {
  id: 'rebalance-01', total: 10000, cash: 1500, other: 5600, horizon: '3 года',
  trades: [
    { id:'atlas', name:'Атлас', kind:'Акция', holding:1850, limit:20, delta:-300, color:'#977dd1' },
    { id:'north', name:'Север', kind:'ETF', holding:400, limit:5, delta:200, color:'#68af9b' },
    { id:'line', name:'Линия', kind:'ETF', holding:650, limit:10, delta:100, color:'#dca970' }
  ]
}
export type Trade = Omit<typeof scenario.trades[number], 'limit'> & { limit:number|null }