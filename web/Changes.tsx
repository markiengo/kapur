import {useEffect, useRef, useState} from 'react'
import {useReducedMotion} from 'motion/react'
import {MetricBars, ProgressRing} from './Analytics'
import {ArrowDownToLine, ArrowRight, FileText, GitCompareArrows, RotateCcw, Check, ChevronRight, AlertTriangle, CircleHelp} from 'lucide-react'
import {handoffMarkdown, reviewHandoff, kindNames, reviewNames, isDocuments, isPacket, isRecord, isRun, roles, type Packet, type Role, type Row, type Documents, type Run} from './changes-contract'
import Listbox from './Listbox'
import './changes.css'

type Recovery = {kind:'load'} | {kind:'packet'; packet:Packet} | {kind:'compare'} | {kind:'decision'; state:'follow-up'|'dismissed'}
type Failure = {message:string; recovery:Recovery|null}
const roleNames = {baseline:'Baseline calculation results (v1)',revised:'Revised calculation results (v2)',report:'Written report'}
const format = (row:Row | null) => row ? row.value.replace(/^(-?\d+)(.*)$/,(_,integer:string,rest:string)=>integer.replace(/\B(?=(\d{3})+(?!\d))/g,',')+rest)+' '+row.unit : 'No calculation row'
const delta = (before:Row,after:Row) => '+'+(Number(after.value)-Number(before.value)).toLocaleString('en-US',{maximumFractionDigits:2})+' '+after.unit
const changed = (before:Row|null,after:Row|null) => !!before&&!!after&&Number(before.value)!==Number(after.value)
const glossary = [
  ['cfs','Cubic feet per second, a flow rate.'],['ft³','Cubic feet, a storage volume.'],['10-year / 100-year storm','Design storm labels for the chance of an event in a given year.'],['B-01','The basin identifier for the area being calculated.'],['SYN-001','The fictional project identifier used in this demo.'],['Input fingerprints','SHA-256 hashes that identify the exact prepared inputs used in the comparison.'],
]
const storageKey = 'kapur.changes.run'
const sessionKey = 'kapur.changes.reviewSession'
const path = '/api/changes'
function readReviewSession(){
  const saved=localStorage.getItem(sessionKey)
  if(saved)return saved
  const id=crypto.randomUUID()
  localStorage.setItem(sessionKey,id)
  return id
}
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
  const reviewSession = useRef(readReviewSession())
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
  const [resetWarning,setResetWarning] = useState(false)
  const visible = run?.findings.filter(item=>(!kind || item.kind===kind) && (!review || item.state===review)) ?? []
  const finding = visible.find(item=>item.id === selected) ?? visible[0]
  const unchecked = run?.findings.filter(item=>item.kind==='unchecked').length ?? 0
  const unreviewed = run?.findings.filter(item=>item.state==='unreviewed').length ?? 0
  const handoff = run ? reviewHandoff(run) : []
  const latestDecision = run?.history.filter(entry=>entry.findingId===finding?.id).at(-1)
  const currentStep = run ? 2 : 0
  const fixed = run?.references.filter(item=>item.kind==='current' && changed(item.before,item.after)).length ?? 0
  const stale = run?.findings.filter(item=>item.kind==='stale').length ?? 0
  const current = run?.references.filter(item=>item.kind==='current').length ?? 0

  function showRun(result:Run){
    if(result.session){reviewSession.current=result.session;localStorage.setItem(sessionKey,result.session)}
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
          if (!(cause instanceof RequestError) || cause.status !== 404) {
            localStorage.removeItem(storageKey)
            setMessage('The saved comparison could not be restored ('+(cause instanceof Error?cause.message:'invalid service response')+'). Recomputing from the prepared extracts.')
            showRun(await request('/runs',isRun,{packet:'partially_corrected',session:reviewSession.current,previousRunId:id}))
            return
          }
          localStorage.removeItem(storageKey)
          setMessage('The saved comparison is no longer available. Choose the example and compare again.')
        }
      }
      setPacket('baseline')
      setDocuments(await request('/inputs/baseline',isDocuments))
    }catch(cause){setError(failure(cause,{kind:'load'}))}
    finally{setBusy(false)}
  }
  useEffect(()=>{void load()},[])

  async function choosePacket(next:Packet, reset=false){
    setResetWarning(false)
    reviewSession.current=crypto.randomUUID();localStorage.setItem(sessionKey,reviewSession.current)
    setBusy(true); setError(null); setMessage('')
    setPacket(next); setDocuments(null); setRun(null); setSelected(''); setSource(null); setKind(''); setReview(''); setReason('')
    localStorage.removeItem(storageKey)
    try{
      if(reset){
        setDocuments(await request('/inputs/'+next,isDocuments))
      } else {
        showRun(await request('/runs',isRun,{packet:next,session:reviewSession.current}))
        setMessage('Example switched. Review decisions from the previous example were cleared.')
      }
    }catch(cause){setError(failure(cause,{kind:'packet',packet:next}))}
    finally{setBusy(false)}
  }

  async function compare(){
    const previousRunId=run?.id
    setBusy(true); setError(null); setMessage(''); setSource(null)
    try{
      const result=await request('/runs',isRun,{packet,session:reviewSession.current,previousRunId})
      focusResults.current=true
      showRun(result)
      setSource(null); setKind(''); setReview(''); setReason('')
      setMessage(previousRunId?'Comparison complete. Review decisions for matching findings were retained.':'Comparison complete. Review the findings below.')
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
    link.href=url; link.download='SYN-001_synthetic_review_pass_on_'+run.id+(isHandoff?'.md':'.json'); link.click()
    setMessage('Pass-on downloaded — '+link.download)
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
      <div className="cp-header"><div><h2>Documents for comparison</h2><p>The selected report is checked against both prepared calculation result sets.</p></div>
        <Listbox label="Example" disabled={busy} value={packet} onChange={next=>{if(isPacket(next))void choosePacket(next)}} options={[{value:'baseline',label:'Original report — 0 of 3 fixed'},{value:'partially_corrected',label:'Partly fixed report — 2 of 3 fixed'}]}/>
      </div>
      {documents && <div className="cp-source-links">{roles.map(role=><button type="button" key={role} onClick={()=>setSource({role})} className={'cp-source-link '+role}><FileText size={17}/><span>{roleNames[role]}</span><ArrowRight size={14}/></button>)}</div>}
      <div className="cp-actions"><button className="cp-button cp-primary" disabled={busy || !documents} onClick={()=>void compare()}><GitCompareArrows size={17}/> {run?'Recompute comparison':'Compare revisions'}</button><button className="cp-button cp-quiet" disabled={busy} onClick={()=>run?.history.length?setResetWarning(true):void choosePacket('baseline',true)}><RotateCcw size={15}/> Reset demo</button></div>
      {resetWarning && <section className="cp-reset-warning" aria-label="Confirm review reset"><strong>Reset clears the recorded review decisions in this demo.</strong><p>Download the pass-on first if you need the notes and decision history.</p><div className="cp-actions"><button className="cp-button" onClick={()=>download('handoff')}>Download pass-on (Markdown)</button><button className="cp-button" onClick={()=>download('evidence')}>Download pass-on (JSON)</button><button className="cp-button" onClick={()=>setResetWarning(false)}>Cancel reset</button><button className="cp-button cp-primary" onClick={()=>void choosePacket('baseline',true)}>Reset and clear decisions</button></div></section>}
    </section>
    {error?.recovery && <div className="cp-alert" role="alert"><span>{error.message}</span><button className="cp-button" disabled={busy} onClick={()=>{if(error.recovery)void retry(error.recovery)}}>Retry request</button></div>}
    <div className="cp-message" role="status">{message || (busy ? 'Working…' : '')}</div>
    <dialog ref={sourceDialog} className="panel cp-source" aria-label="Source preview" onClose={()=>setSource(null)}>
    {source && documents && <>
      <div className="cp-header"><div><h2>{documents[source.role].title}</h2><p>{documents[source.role].revision} · Synthetic · SYN-001</p></div><button className="cp-button" onClick={()=>setSource(null)}>Close source</button></div>
      <ol className="cp-source-list">{documents[source.role].rows.map(row=>{const reference=source.role==='report'?run?.references.find(item=>item.report.anchor===row.anchor):null;return <li key={row.anchor} className={row.anchor===source.anchor?'cp-highlight':undefined}><strong>{row.anchor} </strong>{row.text ?? (row.basin+' · '+row.event+' · '+row.metric+' · '+format(row))}{reference&&<span className={'cp-source-verdict '+reference.kind}>{reference.kind==='current'?'✓ Matches revised':reference.kind==='stale'?`⚠ Still old — says ${format(reference.report)}, revised is ${format(reference.after)}`:"? Can't check — no calculation row"}</span>}</li>})}</ol>
    </>}
    </dialog>
    {run && <>
      <section className="panel cp-comparison" ref={results} tabIndex={-1} aria-label="Comparison totals">
        <div className="cp-comparison-head"><div><span className="cp-eyebrow">SYN-001 · Prepared JSON extracts</span><h2>Calculation results ↔ written report</h2><p>Five mapped facts checked across both revisions and the report. Select any value to inspect its exact source.</p><span className="cp-run-meta">Compared <time dateTime={run.createdAt}>{new Date(run.createdAt).toLocaleString()}</time> · Comparison ID <code>{run.id}</code></span></div><div className="cp-summary"><strong>{run.changed.length} changed</strong><span>{stale} still old</span><span>{unchecked} can't check</span><span>{current} of {run.references.length} match revised</span></div></div>
        <div className="cp-scroll-hint">Scroll sideways to compare all three sources.</div>
        <div className="cp-table-scroll" tabIndex={0} role="region" aria-label="Calculation and report comparison table"><table className="cp-comparison-table"><thead><tr><th scope="col">Fact</th><th scope="col">{roleNames.baseline}</th><th scope="col">{roleNames.revised}</th><th scope="col"><span>Report {run.documents.report.revision}</span><div className="cp-fix-progress"><strong>{fixed} of {run.changed.length} changed values fixed</strong><div className="cp-progress-segments" aria-label={`${fixed} of ${run.changed.length} fixed`}>{run.changed.map((item,index)=><i key={item.before.anchor} className={index<fixed?'filled':undefined}/>)}</div><small>{stale} still old · {unchecked} can't check</small></div></th></tr></thead><tbody>{run.references.map(reference=>{const isChanged=changed(reference.before,reference.after);return <tr key={reference.id} className={!isChanged?'is-unchanged':undefined}><th scope="row"><strong>{reference.report.event} {reference.report.metric.toLowerCase()}</strong><small>{reference.report.basin} · {reference.id}</small></th><td>{reference.before?<><button className={'cp-value old '+(isChanged?'is-changed':'')} onClick={()=>setSource({role:'baseline',anchor:reference.before!.anchor})}>{format(reference.before)}</button>{isChanged?<small className="cp-change-note">Previous value</small>:<small className="cp-change-note">No change</small>}</>:<span className="cp-missing">No calculation row</span>}</td><td>{reference.after?<><div className="cp-value-line">{isChanged&&<span className="cp-flow-arrow" aria-hidden="true">→</span>}<button className={'cp-value revised '+(isChanged?'is-changed':'')} onClick={()=>setSource({role:'revised',anchor:reference.after!.anchor})}>{format(reference.after)}</button></div><small className="cp-change-note">{isChanged?delta(reference.before!,reference.after):'No change'}</small></>:<span className="cp-missing">No calculation row</span>}</td><td><div className="cp-value-line"><span className="cp-flow-arrow" aria-hidden="true">→</span><button className={'cp-value report '+reference.kind} onClick={()=>setSource({role:'report',anchor:reference.report.anchor})}>{format(reference.report)}</button></div><span className={'cp-verdict '+reference.kind}>{reference.kind==='current'?<><Check size={15}/> Matches revised</>:reference.kind==='stale'?<><AlertTriangle size={15}/> Still old — says {format(reference.report)}, revised is {format(reference.after)}</>:<><CircleHelp size={15}/> Can't check — no calculation row</>}</span></td></tr>})}</tbody></table></div>
        <p className="cp-comparison-foot">The 1.10 and 1.1 cfs values are numerically equal. Prepared mappings only; this demo does not inspect drawings or edit the report.</p>
      </section>
      <div className="cp-review">
        <section className="panel cp-queue"><h2>Review queue</h2><p>{unreviewed ? unreviewed+' awaiting review' : 'Review decisions complete'}</p>
          {unchecked > 0 && <p className="cp-coverage-note">{unchecked} reference{unchecked===1?'':'s'} still cannot be checked. Open the finding to see which evidence is missing or incompatible.</p>}
          <div className="cp-filters"><Listbox label="Finding type" disabled={busy} value={kind} onChange={next=>filter(next,review)} options={[{value:'',label:'All types'},{value:'stale',label:'Still old'},{value:'unchecked',label:"Can't check"}]}/><Listbox label="Review state" disabled={busy} value={review} onChange={next=>filter(kind,next)} options={[{value:'',label:'All states'},...Object.entries(reviewNames).map(([value,label])=>({value,label}))]}/></div>
          <div className="cp-queue-items">{visible.map(item=><button key={item.id} type="button" disabled={busy} aria-pressed={finding?.id===item.id} onClick={()=>select(item.id)}><strong>{item.report.metric}</strong><span>{item.report.basin} · {item.report.event} · {kindNames[item.kind]}</span><small>{reviewNames[item.state]}</small></button>)}</div>
          {!visible.length && <p>No findings match these filters.</p>}
        </section>
        <section ref={inspector} tabIndex={-1} className="panel cp-inspector" aria-label="Finding details"><h2>Finding details</h2>
          {finding ? <>
            <div className="cp-finding-head"><span className={'cp-status '+finding.kind}>{kindNames[finding.kind]}</span><span>{reviewNames[finding.state]}</span></div>
            <h3>{finding.report.metric}</h3><p className="finding-context">{finding.report.basin} · {finding.report.event} storm</p><p>{finding.reason}</p>
            <div className="cp-values">{roles.map(role=>{const row=role==='baseline'?finding.before:role==='revised'?finding.after:finding.report;return <div key={role}><span>{roleNames[role]}</span><strong>{value(row)}</strong>{row && <button className="cp-link" onClick={()=>setSource({role,anchor:row.anchor})}>Open {roleNames[role]} source</button>}</div>})}</div>
            <blockquote>{finding.report.text}<span className={'cp-source-verdict '+finding.kind}>{finding.kind==='stale'?`⚠ Still old — says ${format(finding.report)}, revised is ${format(finding.after)}`:"? Can't check — no calculation row"}</span></blockquote>
            <p className="cp-what-to-do"><strong>What to do</strong>{reviewHandoff(run).flatMap(group=>group.items).find(item=>item.finding.id===finding.id)?.nextStep}</p>
            {latestDecision?.reason && <p className="cp-saved-note"><strong>Saved reviewer note</strong>{latestDecision.reason}</p>}
            <label className="cp-field">Dismissal reason or follow-up note<textarea ref={reasonInput} disabled={busy} value={reason} maxLength={500} onChange={e=>{setReason(e.target.value);if(error?.recovery===null)setError(null)}} placeholder="Required to dismiss; optional when flagging" rows={2}/></label>
            {error && !error.recovery && <p className="cp-alert" role="alert">{error.message}</p>}
            <div className="cp-actions"><button className="cp-button cp-primary" disabled={busy} onClick={()=>void decide('follow-up')}>Flag for follow-up</button><button className="cp-button" disabled={busy} onClick={()=>void decide('dismissed')}>Dismiss</button></div>
          </> : <p>No findings match these filters. Change a filter to continue reviewing.</p>}
        </section>
      </div>
      <section className="panel cp-handoff" aria-label="Review pass-on — for the report author">
        <div className="cp-header"><div><h2>Review pass-on — for the report author</h2><p>What to fix, who fixes it, and what was checked. Send this to the report author. It does not fix the report and does not approve it.</p><p>{run.findings.length-unreviewed} of {run.findings.length} findings have a recorded review decision · {current} of {run.references.length} report references match revised calculation results</p></div><div className="cp-handoff-downloads"><button className="cp-button cp-primary" disabled={busy} onClick={()=>download('handoff')}><ArrowDownToLine size={17}/> Download pass-on (Markdown)</button><button className="cp-button" disabled={busy} onClick={()=>download('evidence')}><ArrowDownToLine size={17}/> Download pass-on (JSON)</button></div></div>
        <p className="cp-handoff-scope">{unchecked ? unchecked+' reference'+(unchecked===1?' remains':'s remain')+' unable to check. ' : ''}Review decisions do not correct documents or establish readiness to issue. This comparison covers the prepared mappings only.</p>
        <p className="cp-handoff-scope">A recorded decision tracks a reviewer’s follow-up or dismissal for a finding. “Fixed” counts only report values that already match the revised calculation results; recording a decision does not fix a value.</p>
        <div className="cp-handoff-groups">{handoff.map(group=><section className={'cp-handoff-group '+group.state} key={group.state} aria-label={group.label+' handoff'}>
          <h3>{group.label}<span>{group.items.length}</span></h3>
          {group.items.length ? <ul>{group.items.map(({finding:item,decision,nextStep})=><li key={item.id}>
            <div><h4>{item.report.metric}<span>{item.report.basin} · {item.report.event}</span></h4><p>{kindNames[item.kind]} · Report {value(item.report)}</p><p className="cp-handoff-values">Baseline calculation results (v1) {value(item.before)} → Revised calculation results (v2) {value(item.after)}</p>{item.kind==='unchecked' && <p>{item.reason}</p>}<button className="cp-link" onClick={()=>setSource({role:'report',anchor:item.report.anchor})}>Report {run.documents.report.revision} · {item.report.anchor}</button></div>
            <div><p className="cp-handoff-next">{nextStep}</p>{decision?.reason && <p className="cp-handoff-note"><strong>{item.state==='dismissed'?'Dismissal reason':'Reviewer note'}</strong>{decision.reason}</p>}<button className="cp-link" disabled={busy} onClick={()=>reviewItem(item.id)}>{item.state==='unreviewed'?'Review':'Revisit'} {item.id} <ArrowRight size={13}/></button></div>
          </li>)}</ul> : <p className="cp-handoff-empty">No findings in this group.</p>}
        </section>)}</div>
        <p className="cp-handoff-footer">The pass-on includes exact source locations, recorded notes, review history, and input fingerprints. JSON also includes the complete captured inputs.</p>
      </section>
      <section className="revision-analytics" aria-label="Revision analysis"><div className="panel revision-deltas"><div className="section-heading"><h2>Inside the calculation results</h2><span>Baseline calculation results (v1) → Revised calculation results (v2)</span></div><MetricBars items={run.changed.map(({before,after})=>({label:before.metric+' · '+before.event,before:Number(before.value),after:Number(after.value),unit:after.unit}))}/><p className="analytics-note">Compare within each row; units and scales differ.</p></div><div className="panel review-progress"><h2>Your review progress</h2><ProgressRing value={run.findings.filter(item=>item.state!=='unreviewed').length} total={run.findings.length} label="Findings reviewed" detail="Decisions recorded for this comparison."/><div className="review-breakdown"><span><i className="peach-dot"/>Follow-up needed <strong>{run.findings.filter(item=>item.state==='follow-up').length}</strong></span><span><i className="lilac-dot"/>Dismissed <strong>{run.findings.filter(item=>item.state==='dismissed').length}</strong></span><span><i className="gray-dot"/>Awaiting review <strong>{run.findings.filter(item=>item.state==='unreviewed').length}</strong></span></div></div></section>
      <section className="cp-glossary" aria-label="Terms used in this comparison">{glossary.map(([term,explanation])=><span key={term} tabIndex={0} title={explanation}><CircleHelp size={13}/>{term}<span className="cp-glossary-tip">{explanation}</span></span>)}</section>
      <section className="panel cp-history"><h2>Review history</h2>
        <p className="cp-run-identity">Comparison <code>{run.id}</code> · <time dateTime={run.createdAt}>{new Date(run.createdAt).toLocaleString()}</time></p>
        {run.history.length ? <ol>{run.history.map((entry,i)=><li key={i}><strong>{reviewNames[entry.from]} → {reviewNames[entry.to]}</strong><span>{run.findings.find(item=>item.id===entry.findingId)?.report.metric} · {entry.findingId} · <time dateTime={entry.timestamp}>{new Date(entry.timestamp).toLocaleString()}</time></span>{entry.reason && <p>{entry.reason}</p>}</li>)}</ol>:<p>No review decisions yet.</p>}
        {run.findings.some(item=>item.kind==='unchecked') && <p>Source coverage is incomplete. Review decisions leave the source documents unchanged.</p>}
      </section>
    </>}
  </div>
}
