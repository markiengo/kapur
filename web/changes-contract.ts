export type Packet = 'baseline' | 'partially_corrected'
export type Role = 'baseline' | 'revised' | 'report'
export type Kind = 'stale' | 'different' | 'unchecked'
export type Review = 'unreviewed' | 'follow-up' | 'dismissed'
export type Row = {project:string; scenario:string; basin:string; event:string; metric:string; value:string; unit:string; anchor:string; text?:string}
type Document = {title:string; revision:string; sha256:string; synthetic:true; rows:Row[]}
export type Documents = Record<Role, Document>
type Reference = {id:string; kind:Kind|'current'; reason:string; report:Row; before:Row|null; after:Row|null}
export type Finding = Omit<Reference,'kind'> & {kind:Kind; state:Review}
type History = {runId:string; findingId:string; from:Review; to:Review; timestamp:string; reason:string; inputFingerprints:Record<Role,string>}
export type Run = {id:string; packet:Packet; session?:string; synthetic:true; createdAt:string; documents:Documents; changed:{before:Row; after:Row}[]; findings:Finding[]; references:Reference[]; history:History[]}

export const roles:Role[] = ['baseline','revised','report']
export const kindNames = {stale:'Still old',different:'Different from both revisions',unchecked:"Can't check"}
export const reviewNames = {unreviewed:'Unreviewed','follow-up':'Flagged for follow-up',dismissed:'Dismissed'}
const handoffGroups:{state:Review; label:string}[] = [
  {state:'unreviewed',label:'Awaiting review'},
  {state:'follow-up',label:'Flagged for follow-up'},
  {state:'dismissed',label:'Dismissed'},
]
export function reviewHandoff(run:Run){
  const readable=(row:Row|null)=>row ? Number(row.value).toLocaleString('en-US',{maximumFractionDigits:2})+' '+row.unit : 'the missing value'
  return handoffGroups.map(group=>({...group,items:run.findings.filter(finding=>finding.state===group.state).map(finding=>{
    const decision=run.history.filter(entry=>entry.findingId===finding.id).at(-1)
    const nextStep=finding.kind==='unchecked'
      ? 'Ask for the missing calculation result for this reference, then compare again.'
      : finding.kind==='stale'
        ? `Change ${finding.report.anchor.replace('paragraph-','paragraph ')} in the report from ${readable(finding.report)} to ${readable(finding.after)}. Do this in Word, outside this demo, and ask the report author to confirm.`
        : 'Ask the report author to reconcile this value with the calculation results outside this demo.'
    return {finding,decision,nextStep:finding.state==='dismissed'?'Retain the dismissal reason for the next reviewer. This decision does not resolve the finding.':nextStep}
  })}))
}
export function handoffMarkdown(run:Run){
  const groups=reviewHandoff(run)
  const unchecked=run.references.filter(reference=>reference.kind==='unchecked')
  const current=run.references.filter(reference=>reference.kind==='current').length
  const reviewed=run.findings.filter(finding=>finding.state!=='unreviewed').length
  const plain=(text:string)=>text.replace(/[\\`*_{}\[\]<>#|]/g,'\\$&').replace(/\r?\n/g,'\n    ')
  const source=(role:Role,row:Row|null)=>{
    const document=run.documents[role]
    return plain(document.title)+' · '+plain(document.revision)+' · '+(row?plain(row.anchor)+' · '+plain(row.value+' '+row.unit):'Source unavailable for this reference')
  }
  const lines=[
    '# Review pass-on — for the report author',
    '',
    'Synthetic demonstration · Cedar Creek Site Improvements · SYN-001',
    '',
    '- Comparison: '+run.id,
    '- Created: '+run.createdAt,
    '- Example: '+(run.packet==='baseline'?'Original report — 0 of 3 fixed':'Partly fixed report — 2 of 3 fixed'),
    '- Review decisions recorded: '+reviewed+' of '+run.findings.length,
    '- Changed calculation values: '+run.changed.length,
    '- Stale passages: '+run.references.filter(reference=>reference.kind==='stale').length,
    '- Different from both revisions: '+run.references.filter(reference=>reference.kind==='different').length,
    '- References matching revised values: '+current+' of '+run.references.length,
    '- Unable to check: '+unchecked.length+' of '+run.references.length,
    '',
    'Review decisions do not correct source documents or establish engineering approval or readiness to issue. Source documents are unchanged.',
    'Coverage is limited to the prepared report mappings and the captured calculation results. This is not a check of the whole report.',
    '',
  ]
  for(const group of groups){
    lines.push('## '+group.label+' ('+group.items.length+')','')
    if(!group.items.length)lines.push('None.','')
    for(const {finding,decision,nextStep} of group.items){
      lines.push('### '+plain(finding.id)+' · '+plain(finding.report.metric)+' · '+plain(finding.report.basin)+' · '+plain(finding.report.event),'',
        '- Classification: '+kindNames[finding.kind]+'. '+plain(finding.reason),
        '- Fact key: '+plain([finding.report.project,finding.report.scenario,finding.report.basin,finding.report.event,finding.report.metric,finding.report.unit].join(' · ')),
        '- Baseline calculation results (v1) source: '+source('baseline',finding.before),
        '- Revised calculation results (v2) source: '+source('revised',finding.after),
        '- Report source: '+source('report',finding.report),
        '- Report passage: '+plain(finding.report.text??'No passage text captured.'),
        '- Recorded decision: '+(decision?reviewNames[decision.to]+' at '+decision.timestamp:'No decision recorded.'),
        '- Reviewer note: '+(decision?.reason?plain(decision.reason):'No note recorded.'),
        '- Next step: '+nextStep,'')
    }
  }
  lines.push('## Unresolved source coverage','')
  if(!unchecked.length)lines.push('Every prepared reference could be compared. This does not establish whole-report coverage.','')
  for(const reference of unchecked)lines.push('- '+plain(reference.id)+' · '+plain(reference.report.basin)+' · '+plain(reference.report.event)+' · '+plain(reference.report.metric)+': '+plain(reference.reason)+' Report value '+plain(reference.report.value+' '+reference.report.unit)+'. This remains unable to check regardless of its review decision.','')
  lines.push('## Changed calculation values','')
  for(const change of run.changed)lines.push('- '+plain(change.before.basin+' · '+change.before.event+' · '+change.before.metric)+': '+source('baseline',change.before)+' → '+source('revised',change.after))
  lines.push('','## Recorded review history','')
  if(!run.history.length)lines.push('No review decisions recorded.')
  for(const entry of run.history)lines.push('- '+entry.timestamp+' · '+plain(entry.findingId)+' · '+reviewNames[entry.from]+' → '+reviewNames[entry.to]+'. '+(entry.reason?'Reviewer note: '+plain(entry.reason):'No note recorded.'))
  lines.push('','## Captured input provenance','')
  for(const role of roles){
    const document=run.documents[role]
    lines.push('- '+(role==='baseline'?'Baseline calculation results (v1)':role==='revised'?'Revised calculation results (v2)':'Written report')+': '+plain(document.title)+' · '+plain(document.revision)+' · SHA-256 '+document.sha256)
  }
  lines.push('','The companion JSON evidence contains the captured inputs, exact classifications, source anchors, and fingerprinted decision history for this comparison.','')
  return lines.join('\n')
}
export function isRecord(value:unknown):value is Record<string,unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function arrayOf<T>(value:unknown, validate:(item:unknown)=>item is T):value is T[] {
  return Array.isArray(value) && value.every(validate)
}
export function isPacket(value:unknown):value is Packet {
  return value === 'baseline' || value === 'partially_corrected'
}
function isReview(value:unknown):value is Review {
  return value === 'unreviewed' || value === 'follow-up' || value === 'dismissed'
}
function isRow(value:unknown):value is Row {
  return isRecord(value) && ['project','scenario','basin','event','metric','value','unit','anchor'].every(key=>typeof value[key] === 'string') && (value.text === undefined || typeof value.text === 'string')
}
function isDocument(value:unknown):value is Document {
  return isRecord(value) && typeof value.title === 'string' && typeof value.revision === 'string' && typeof value.sha256 === 'string' && value.synthetic === true && arrayOf(value.rows,isRow)
}
export function isDocuments(value:unknown):value is Documents {
  return isRecord(value) && roles.every(role=>isDocument(value[role]))
}
function isReference(value:unknown):value is Reference {
  return isRecord(value) && typeof value.id === 'string' && typeof value.reason === 'string' && (value.kind === 'current' || value.kind === 'stale' || value.kind === 'different' || value.kind === 'unchecked') && isRow(value.report) && (value.before === null || isRow(value.before)) && (value.after === null || isRow(value.after))
}
function isFinding(value:unknown):value is Finding {
  return isReference(value) && value.kind !== 'current' && 'state' in value && isReview(value.state)
}
function isChange(value:unknown):value is Run['changed'][number] {
  return isRecord(value) && isRow(value.before) && isRow(value.after)
}
function isHistory(value:unknown):value is History {
  if (!isRecord(value) || !isRecord(value.inputFingerprints)) return false
  const fingerprints = value.inputFingerprints
  return ['runId','findingId','timestamp','reason'].every(key=>typeof value[key] === 'string') && isReview(value.from) && isReview(value.to) && roles.every(role=>typeof fingerprints[role] === 'string')
}
export function isRun(value:unknown):value is Run {
  return isRecord(value) && typeof value.id === 'string' && (value.session === undefined || typeof value.session === 'string') && typeof value.createdAt === 'string' && value.synthetic === true && isPacket(value.packet) && isDocuments(value.documents) && arrayOf(value.changed,isChange) && arrayOf(value.findings,isFinding) && arrayOf(value.references,isReference) && arrayOf(value.history,isHistory)
}
