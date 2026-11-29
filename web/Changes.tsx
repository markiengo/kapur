import {useEffect, useRef, useState} from 'react'
import {useReducedMotion} from 'motion/react'
import {MetricBars, ProgressRing} from './Analytics'
import {ArrowDownToLine, ArrowRight, FileText, GitCompareArrows, RotateCcw, Check, ChevronRight} from 'lucide-react'
import {handoffMarkdown, reviewHandoff, kindNames, reviewNames, isDocuments, isPacket, isRecord, isRun, roles, type Packet, type Role, type Row, type Documents, type Run} from './changes-contract'
import './changes.css'

type Recovery = {kind:'load'} | {kind:'packet'; packet:Packet} | {kind:'compare'} | {kind:'decision'; state:'follow-up'|'dismissed'}
type Failure = {message:string; recovery:Recovery|null}
const roleNames = {baseline:'Baseline v1',revised:'Revised v2',report:'Narrative report'}
const storageKey = 'kapur.changes.run'
const path = '/api/changes'
class RequestError extends Error {
  constructor(message:string, readonly status:number){super(message)}
}
async function request<T>(url:string, validate:(value:unknown)=>value is T, body?:object):Promise<T>{
  const res = await fetch(path + url, body ? {method:'POST', headers:{'Content-Type':'application/json'},body:JSON.stringify(body)} : undefined).catch(()=>{throw new Error('The local service could not be reached. Retry when it is available.')})
  if (!res.ok){
    const result:unknown = await res.json().catch(()=>null)
    throw new RequestError(isRecord(result) && typeof result.detail === 'string' ? result.detail : 'Changes could not complete this request. Try again.',res.status)
  }
  const result:unknown = await res.json()
  if (!validate(result)) throw new Error('The service returned incomplete comparison data. Retry the request.')
  return result
}
function failure(cause:unknown, recovery:Recovery):Failure {
  return {message:cause instanceof Error ? cause.message : 'This request could not be completed.',recovery}
}
function value(row:Row | null){
  return row ? row.value + ' ' + row.unit : 'Source unavailable'
}
export default function Changes(){
  const [packet,setPacket] = useState<Packet>('baseline')
  const [documents,setDocuments] = useState<Documents|null>(null)
  const [run,setRun] = useState<Run|null>(null)
  const [busy,setBusy] = useState(true)
  const [error,setError] = useState<Failure|null>(null)
  const [selected,setSelected] = useState('')
  const [source,setSource] = useState<{role:Role; anchor?:string}|null>(null)
  const sourceDialog = useRef<HTMLDialogElement>(null)
  const reasonInput = useRef<HTMLTextAreaElement>(null)
  const results = useRef<HTMLDivElement>(null)
  const inspector = useRef<HTMLElement>(null)
  const focusResults = useRef(false)
  const reducedMotion = useReducedMotion()
  useEffect(()=>{
    if(!run || !focusResults.current)return
    focusResults.current=false
    results.current?.focus({preventScroll:true})
    results.current?.scrollIntoView({behavior:reducedMotion?'instant':'smooth',block:'start'})
  },[run?.id,reducedMotion])
  useEffect(()=>{
    const dialog = sourceDialog.current
    if (source && dialog && !dialog.open) dialog.showModal()
    if (!source && dialog?.open) dialog.close()
  },[source])
  const [kind,setKind] = useState('')
  const [review,setReview] = useState('')
  const [reason,setReason] = useState('')
  const [message,setMessage] = useState('')
  const visible = run?.findings.filter(item=>(!kind || item.kind===kind) && (!review || item.state===review)) ?? []
  const finding = visible.find(item=>item.id === selected) ?? visible[0]
  const unchecked = run?.findings.filter(item=>item.kind==='unchecked').length ?? 0
  const unreviewed = run?.findings.filter(item=>item.state==='unreviewed').length ?? 0
  const handoff = run ? reviewHandoff(run) : []
  const latestDecision = run?.history.filter(entry=>entry.findingId===finding?.id).at(-1)
  const currentStep = run ? 2 : documents ? 1 : 0
  const flowRows = documents?.baseline.rows.filter(row=>row.metric==='Peak outflow') ?? []
  const flowMax = Math.max(1, ...flowRows.flatMap(row=>[Number(row.value), Number(documents?.revised.rows.find(next=>next.anchor===row.anchor)?.value ?? 0)])) * 1.2

  function showRun(result:Run){
    setRun(result)
    setPacket(result.packet)
    setDocuments(result.documents)
    setSelected(result.findings[0]?.id ?? '')
    localStorage.setItem(storageKey,result.id)
  }

  async function load(){
    setBusy(true); setError(null)
    const id = localStorage.getItem(storageKey)
    try{
      if (id){
        try{showRun(await request('/runs/'+id,isRun)); return}
        catch(cause){
          if (!(cause instanceof RequestError) || cause.status !== 404) throw cause
          localStorage.removeItem(storageKey)
          setMessage('The saved comparison is no longer available. The prepared baseline is ready to compare again.')
        }
      }
      setDocuments(await request('/inputs/baseline',isDocuments))
    }catch(cause){setError(failure(cause,{kind:'load'}))}
    finally{setBusy(false)}
  }
  useEffect(()=>{void load()},[])

  async function choosePacket(next:Packet){
    setBusy(true); setError(null); setMessage('')
    setPacket(next); setDocuments(null); setRun(null); setSelected(''); setSource(null); setKind(''); setReview(''); setReason('')
    localStorage.removeItem(storageKey)
    try{
      setDocuments(await request('/inputs/'+next,isDocuments))
    }catch(cause){setError(failure(cause,{kind:'packet',packet:next}))}
    finally{setBusy(false)}
  }

  async function compare(){
    setBusy(true); setError(null); setMessage(''); setRun(null); setSource(null)
    localStorage.removeItem(storageKey)
    try{
      const result=await request('/runs',isRun,{packet})
      focusResults.current=true
      showRun(result)
      setSource(null); setKind(''); setReview(''); setReason('')
      setMessage('Comparison complete.')
    }catch(cause){setError(failure(cause,{kind:'compare'}))}
    finally{setBusy(false)}
  }

  async function decide(state:'follow-up'|'dismissed'){
    if (!run || !finding) return
    if (state === 'dismissed' && !reason.trim()){
      setError({message:'Enter a reason before dismissing a finding.',recovery:null})
      reasonInput.current?.focus()
      return
    }
    setBusy(true); setError(null); setMessage('')
    try{
      setRun(await request('/runs/'+run.id+'/findings/'+finding.id+'/decision',isRun,{state,reason}))
      setReason('')
      setMessage('Review decision saved.')
    }catch(cause){setError(failure(cause,{kind:'decision',state}))}
    finally{setBusy(false)}
  }

  function download(format:'evidence'|'handoff'){
    if (!run) return
    const isHandoff=format==='handoff'
    const url = URL.createObjectURL(new Blob([isHandoff?handoffMarkdown(run):JSON.stringify(run,null,2)],{type:isHandoff?'text/markdown;charset=utf-8':'application/json'}))
    const link=document.createElement('a')
    link.href=url; link.download='SYN-001_synthetic_'+(isHandoff?'review_handoff_':'comparison_')+run.id+(isHandoff?'.md':'.json'); link.click()
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  }

  function select(id:string){
    setSelected(id); setSource(null); setReason(''); setError(null); setMessage('')
  }

  function reviewItem(id:string){
    setKind(''); setReview(''); select(id)
    inspector.current?.focus({preventScroll:true})
    inspector.current?.scrollIntoView({behavior:reducedMotion?'instant':'smooth',block:'start'})
  }

  async function retry(recovery:Recovery){
    switch(recovery.kind){
      case 'load': await load(); break
      case 'packet': await choosePacket(recovery.packet); break
      case 'compare': await compare(); break
      case 'decision': await decide(recovery.state); break
    }
  }

  function filter(nextKind:string,nextReview:string){
    setKind(nextKind); setReview(nextReview); setSelected(''); setReason(''); setError(null); setMessage('')
  }

  return <div className="changes-workflow">
    <ol className="review-stages" aria-label="Revision review progress">{['Choose documents','Compare revisions','Review findings'].map((label,index)=><li key={label} aria-current={currentStep===index?'step':undefined}><span>{index<currentStep ? <Check size={13}/> : index+1}</span>{label}{index<2 && <ChevronRight size={14}/>}</li>)}</ol>
    <section className={"panel cp-inputs"+(run?" is-compared":"")} aria-label="Example inputs">
      <div className="cp-header"><div><h2>Documents for comparison</h2><p>Compare the original and revised model outputs against the values quoted in the report.</p></div>
        <label className="cp-field">Example<select aria-label="Example" disabled={busy} value={packet} onChange={e=>{if(isPacket(e.target.value))void choosePacket(e.target.value)}}><option value="baseline">Baseline report</option><option value="corrected">Partially corrected report</option></select></label>
      </div>
      {documents && <div className="cp-cards">{roles.map(role=><button type="button" key={role} onClick={()=>setSource({role})} className={'cp-card '+role}><span className="cp-file"><FileText size={22} strokeWidth={1.5}/></span><span><strong>{roleNames[role]}</strong><small>{documents[role].revision} · {documents[role].rows.length} {role==='report'?'paragraphs':'model values'} · Synthetic</small></span><ArrowRight size={16}/></button>)}</div>}
      <div className="cp-actions"><button className="cp-button cp-primary" disabled={busy || !documents} onClick={()=>void compare()}><GitCompareArrows size={17}/> Compare revisions</button>{run && <button className="cp-button" disabled={busy} onClick={()=>download('evidence')}><ArrowDownToLine size={17}/> Download evidence</button>}<button className="cp-button cp-quiet" disabled={busy} onClick={()=>void choosePacket('baseline')}><RotateCcw size={15}/> Reset demo</button></div>
    </section>
    {error && <div className="cp-alert" role="alert"><span>{error.message}</span>{error.recovery && <button className="cp-button" disabled={busy} onClick={()=>{if(error.recovery)void retry(error.recovery)}}>Retry request</button>}</div>}
    <div className="cp-message" role="status">{message || (busy ? 'Working…' : '')}</div>
    {!run && documents && <div className="cp-preview-grid">
      <section className="panel cp-model-preview" aria-label="Model input preview"><div className="section-heading"><div><h2>Inside the model</h2><p>Peak outflow · basin B-01</p></div><span className="chart-unit">cfs</span></div>
        <div className="comparison-chart"><div className="chart-axis"><span>{flowMax.toFixed(1)}</span><span>{(flowMax/2).toFixed(1)}</span><span>0</span></div><div className="chart-plot">{flowRows.map(row=>{const next=documents.revised.rows.find(item=>item.anchor===row.anchor);return <div className="chart-group" key={row.anchor}><div className="chart-bars"><div className="chart-bar baseline" style={{height:(Number(row.value)/flowMax*100)+'%'}}><span>{row.value}</span></div><div className="chart-bar revised" style={{height:(Number(next?.value ?? 0)/flowMax*100)+'%'}}><span>{next?.value}</span></div></div><span className="chart-label">{row.event} storm</span></div>})}</div></div>
        <div className="chart-legend"><span><i/>Baseline v1</span><span><i/>Revised v2</span></div>
        <p className="chart-caption">Preview of the loaded inputs. Compare revisions to check the report against these values.</p>
      </section>
      <section className="cp-report-preview"><div className="report-preview-top"><span className="document-symbol"><FileText size={22} strokeWidth={1.5}/></span><span>Narrative report · {documents.report.revision}</span></div><h2>Does the report<br/> match the revision?</h2><blockquote>{documents.report.rows[0]?.text}</blockquote><p>The comparison checks each mapped passage against both model versions.</p><button className="cp-link" onClick={()=>setSource({role:'report'})}>Read the full report <ArrowRight size={15}/></button></section>
    </div>}
    <dialog ref={sourceDialog} className="panel cp-source" aria-label="Source preview" onClose={()=>setSource(null)}>
    {source && documents && <>
      <div className="cp-header"><div><h2>{documents[source.role].title}</h2><p>{documents[source.role].revision} · Synthetic · SYN-001</p></div><button className="cp-button" onClick={()=>setSource(null)}>Close source</button></div>
      <ol className="cp-source-list">{documents[source.role].rows.map(row=><li key={row.anchor} className={row.anchor===source.anchor?'cp-highlight':undefined}><strong>{row.anchor} </strong>{row.text ?? (row.basin+' · '+row.event+' · '+row.metric+' · '+value(row))}</li>)}</ol>
    </>}
    </dialog>
    {run && <>
      <div className="cp-results" ref={results} tabIndex={-1} aria-label="Comparison totals">
        <div className="panel"><strong>{run.changed.length}</strong><span>Changed model values</span></div>
        <div className="panel"><strong>{run.findings.filter(item=>item.kind==='stale').length}</strong><span>Stale passages</span></div>
        <div className="panel"><strong>{run.findings.filter(item=>item.kind==='unchecked').length}</strong><span>Unable to check</span></div>
      </div>
      <div className="cp-review">
        <section className="panel cp-queue"><h2>Review queue</h2><p>{unreviewed ? unreviewed+' awaiting review' : 'Review decisions complete'}</p>
          {unchecked > 0 && <p className="cp-coverage-note">{unchecked} reference{unchecked===1?'':'s'} still cannot be checked. Open the finding to see which evidence is missing or incompatible.</p>}
          <div className="cp-filters"><label className="cp-field">Finding type<select disabled={busy} value={kind} onChange={e=>filter(e.target.value,review)}><option value="">All types</option>{Object.entries(kindNames).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label className="cp-field">Review state<select disabled={busy} value={review} onChange={e=>filter(kind,e.target.value)}><option value="">All states</option>{Object.entries(reviewNames).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label></div>
          <div className="cp-queue-items">{visible.map(item=><button key={item.id} type="button" disabled={busy} aria-pressed={finding?.id===item.id} onClick={()=>select(item.id)}><strong>{item.report.metric}</strong><span>{item.report.basin} · {item.report.event} · {kindNames[item.kind]}</span><small>{reviewNames[item.state]}</small></button>)}</div>
          {!visible.length && <p>No findings match these filters.</p>}
        </section>
        <section ref={inspector} tabIndex={-1} className="panel cp-inspector" aria-label="Finding details"><h2>Finding details</h2>
          {finding ? <>
            <div className="cp-finding-head"><span className={'cp-status '+finding.kind}>{kindNames[finding.kind]}</span><span>{reviewNames[finding.state]}</span></div>
            <h3>{finding.report.metric}</h3><p className="finding-context">{finding.report.basin} · {finding.report.event} storm</p><p>{finding.reason}</p>
            <div className="cp-values">{roles.map(role=>{const row=role==='baseline'?finding.before:role==='revised'?finding.after:finding.report;return <div key={role}><span>{roleNames[role]}</span><strong>{value(row)}</strong>{row && <button className="cp-link" onClick={()=>setSource({role,anchor:row.anchor})}>Open {roleNames[role]} source</button>}</div>})}</div>
            <blockquote>{finding.report.text}</blockquote>
            {latestDecision?.reason && <p className="cp-saved-note"><strong>Saved reviewer note</strong>{latestDecision.reason}</p>}
            <label className="cp-field">Dismissal reason or follow-up note<textarea ref={reasonInput} disabled={busy} value={reason} maxLength={500} onChange={e=>setReason(e.target.value)} placeholder="Required to dismiss; optional when flagging" rows={2}/></label>
            <div className="cp-actions"><button className="cp-button cp-primary" disabled={busy} onClick={()=>void decide('follow-up')}>Flag for follow-up</button><button className="cp-button" disabled={busy} onClick={()=>void decide('dismissed')}>Dismiss</button></div>
          </> : <p>No findings match these filters. Change a filter to continue reviewing.</p>}
        </section>
      </div>
      <section className="panel cp-handoff" aria-label="Review handoff">
        <div className="cp-header"><div><h2>Review handoff</h2><p>{run.findings.length-unreviewed} of {run.findings.length} decisions recorded · {run.references.filter(item=>item.kind==='current').length} of {run.references.length} references match revised values</p></div><button className="cp-button cp-primary" disabled={busy} onClick={()=>download('handoff')}><ArrowDownToLine size={17}/> Download review handoff</button></div>
        <p className="cp-handoff-scope">{unchecked ? unchecked+' reference'+(unchecked===1?' remains':'s remain')+' unable to check. ' : ''}Review decisions do not correct documents or establish readiness to issue. This comparison covers the prepared mappings only.</p>
        <div className="cp-handoff-groups">{handoff.map(group=><section className={'cp-handoff-group '+group.state} key={group.state} aria-label={group.label+' handoff'}>
          <h3>{group.label}<span>{group.items.length}</span></h3>
          {group.items.length ? <ul>{group.items.map(({finding:item,decision,nextStep})=><li key={item.id}>
            <div><h4>{item.report.metric}<span>{item.report.basin} · {item.report.event}</span></h4><p>{kindNames[item.kind]} · Report {value(item.report)}</p><p className="cp-handoff-values">Baseline {value(item.before)} → Revised {value(item.after)}</p>{item.kind==='unchecked' && <p>{item.reason}</p>}<button className="cp-link" onClick={()=>setSource({role:'report',anchor:item.report.anchor})}>Report {run.documents.report.revision} · {item.report.anchor}</button></div>
            <div><p className="cp-handoff-next">{nextStep}</p>{decision?.reason && <p className="cp-handoff-note"><strong>{item.state==='dismissed'?'Dismissal reason':'Reviewer note'}</strong>{decision.reason}</p>}<button className="cp-link" disabled={busy} onClick={()=>reviewItem(item.id)}>{item.state==='unreviewed'?'Review':'Revisit'} {item.id} <ArrowRight size={13}/></button></div>
          </li>)}</ul> : <p className="cp-handoff-empty">No findings in this group.</p>}
        </section>)}</div>
        <p className="cp-handoff-footer">The handoff includes exact source locations, recorded notes, review history, and input fingerprints. Download evidence for the complete captured inputs.</p>
      </section>
      <section className="revision-analytics" aria-label="Revision analysis"><div className="panel revision-deltas"><div className="section-heading"><h2>How the model changed</h2><span>Baseline → revised</span></div><MetricBars items={run.changed.map(({before,after})=>({label:before.metric+' · '+before.event,before:Number(before.value),after:Number(after.value),unit:after.unit}))}/><p className="analytics-note">Compare within each row; units and scales differ.</p></div><div className="panel review-progress"><h2>Your review progress</h2><ProgressRing value={run.findings.filter(item=>item.state!=='unreviewed').length} total={run.findings.length} label="Findings reviewed" detail="Decisions recorded for this comparison."/><div className="review-breakdown"><span><i className="peach-dot"/>Follow-up needed <strong>{run.findings.filter(item=>item.state==='follow-up').length}</strong></span><span><i className="lilac-dot"/>Dismissed <strong>{run.findings.filter(item=>item.state==='dismissed').length}</strong></span><span><i className="gray-dot"/>Awaiting review <strong>{run.findings.filter(item=>item.state==='unreviewed').length}</strong></span></div></div></section>
      <section className="panel cp-table"><h2>Changed model values</h2>
        <p className="cp-scroll-hint">Scroll sideways for all model values.</p>
        <div className="cp-table-scroll" tabIndex={0} role="region" aria-label="Changed model values table"><table><thead><tr><th>Metric</th><th>Basin</th><th>Event</th><th>Baseline v1</th><th>Revised v2</th></tr></thead><tbody>{run.changed.map(({before,after})=><tr key={before.anchor}><th scope="row">{before.metric}</th><td>{before.basin}</td><td>{before.event}</td><td><button className="cp-link" onClick={()=>setSource({role:'baseline',anchor:before.anchor})}>{value(before)}</button></td><td><button className="cp-link" onClick={()=>setSource({role:'revised',anchor:after.anchor})}>{value(after)}</button></td></tr>)}</tbody></table></div>
        {!run.changed.length && <p>No comparable source values changed.</p>}
      </section>
      <details className="panel cp-coverage">
        <summary><strong>Report reference coverage</strong><span>{run.references.filter(item=>item.kind==='current').length} of {run.references.length} references match revised values</span></summary>
        <p>Prepared mappings connect each paragraph to its project, scenario, basin, event, metric, and unit. Open a value to inspect the exact source.</p>
        <p className="cp-scroll-hint">Scroll sideways for all source values and classifications.</p>
        <div className="cp-table-scroll" tabIndex={0} role="region" aria-label="Report reference coverage table"><table><thead><tr><th>Report reference</th><th>Baseline v1</th><th>Revised v2</th><th>Narrative report</th><th>Comparison</th></tr></thead><tbody>{run.references.map(reference=><tr key={reference.id}><th scope="row">{reference.report.metric}<small>{reference.report.basin} · {reference.report.event} · {reference.id}</small></th>{roles.map(role=>{const row=role==='report'?reference.report:role==='baseline'?reference.before:reference.after;return <td key={role}>{row ? <button className="cp-link" aria-label={'Inspect '+reference.id+' '+roleNames[role]+': '+value(row)} onClick={()=>setSource({role,anchor:row.anchor})}>{value(row)}</button> : 'Unavailable'}</td>})}<td><strong>{reference.kind==='current'?'Current':kindNames[reference.kind]}</strong><small>{reference.reason}</small></td></tr>)}</tbody></table></div>
      </details>
      <section className="panel cp-history"><h2>Review history</h2>
        <p className="cp-run-identity">Comparison <code>{run.id}</code> · <time dateTime={run.createdAt}>{new Date(run.createdAt).toLocaleString()}</time></p>
        {run.history.length ? <ol>{run.history.map((entry,i)=><li key={i}><strong>{reviewNames[entry.from]} → {reviewNames[entry.to]}</strong><span>{run.findings.find(item=>item.id===entry.findingId)?.report.metric} · {entry.findingId} · <time dateTime={entry.timestamp}>{new Date(entry.timestamp).toLocaleString()}</time></span>{entry.reason && <p>{entry.reason}</p>}</li>)}</ol>:<p>No review decisions yet.</p>}
        {run.findings.some(item=>item.kind==='unchecked') && <p>Source coverage is incomplete. Review decisions leave the source documents unchanged.</p>}
      </section>
    </>}
  </div>
}
