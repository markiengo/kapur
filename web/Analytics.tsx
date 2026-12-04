import type {CSSProperties} from 'react'

export function ProgressRing({value,total,label,detail,tone='mint'}:{value:number;total:number;label:string;detail:string;tone?:'mint'|'peach'|'lilac'}){
  const percent=total>0?Math.min(100,Math.max(0,value/total*100)):0
  return <div className={'progress-summary '+tone}>
    <div className="progress-ring" role="img" aria-label={`${label}: ${value} of ${total}`} style={{'--progress':percent+'%'} as CSSProperties}><span aria-hidden="true"><strong>{value}</strong><small>of {total}</small></span></div>
    <div><h3>{label}</h3><p>{detail}</p></div>
  </div>
}

export type MetricPair={label:string;before:number;after:number;unit:string}
const format=(value:number)=>new Intl.NumberFormat('en-US',{maximumFractionDigits:3}).format(value)
export function MetricBars({items,compact=false}:{items:MetricPair[];compact?:boolean}){
  return <div className={'metric-bars'+(compact?' compact':'')}>
    <div className="metric-legend"><span><i/>Baseline calculation results (v1)</span><span><i/>Revised calculation results (v2)</span></div>
    {items.map(item=>{const max=Math.max(Math.abs(item.before),Math.abs(item.after),1);const delta=item.after-item.before;return <div className="metric-row" key={item.label}>
      <div className="metric-row-title"><strong>{item.label}</strong><span className="metric-delta">{delta>0?'+':''}{format(delta)} {item.unit}</span></div>
      <div className="metric-track"><span className="metric-fill before" style={{width:Math.abs(item.before)/max*100+'%'}}/><span className="metric-fill after" style={{width:Math.abs(item.after)/max*100+'%'}}/></div>
      <div className="metric-values"><span>{format(item.before)} → <strong>{format(item.after)} {item.unit}</strong></span></div>
      <small className="metric-scale">Scale: 0–{format(max)} {item.unit}</small>
    </div>})}
  </div>
}
