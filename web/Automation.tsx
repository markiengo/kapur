import {useEffect, useState} from 'react'
import {Bookmark, Check, ChevronRight, CircleDot, Code2, Download, FileSpreadsheet, ListChecks, Play, RotateCcw, Save, ScanLine, ShieldCheck} from 'lucide-react'
import './automation.css'
import {ProgressRing} from './Analytics'
import {columns, isSteps, MAX_RECIPES, readRecipeLibrary, recipeName, writeRecipeLibrary, DEFAULT_RECIPE_NAME, DEFAULT_RECIPE_STEPS, BUNDLED_RECIPE_ID, type Column, type SavedRecipe, type Step} from './automation-recipes'
import AutomationListbox from './AutomationListbox'
import exportA from '../fixtures/automation/export-A.csv?raw'
import exportB from '../fixtures/automation/export-B.csv?raw'

const labels: Record<Column,string> = {basin_id:'Basin',scenario:'Scenario',storm_event:'Storm event',peak_outflow_cfs:'Peak outflow (cfs)',storage_volume_ft3:'Storage volume (ft³)'}
type TableData = {columns:Column[];rows:Partial<Record<Column,string>>[]}
function preparedRows(csv:string):TableData {
  const [header,...lines]=csv.trim().split(/\r?\n/)
  const fields=header.split(',') as Column[]
  return {columns:fields,rows:lines.map(line=>Object.fromEntries(line.split(',').map((value,index)=>[fields[index],value])))}
}
const bundledExports:{A:TableData;B:TableData}={A:preparedRows(exportA),B:preparedRows(exportB)}
type Fingerprints = {recipe:string;code:string;input:string}
type Preview = TableData & {recipe:{version:number;name:string;steps:Step[]};code:string;fingerprints:Fingerprints}
type Receipt = {
  id:string;input:string;state:'Running'|'Succeeded'|'Failed';recipe:Preview['recipe'];started_at:string;ended_at?:string
  input_rows:number;output_rows:number|null;output_data?:TableData['rows'];output_columns?:Column[]
  approval:{id:string;at:string;by:string};fingerprints:Fingerprints;exit_code?:number|null;stdout?:string;stderr?:string;error?:string;artifacts?:string[];snapshot_available?:boolean
}
type Approval = {id:string;timestamp:string;by:string}
type Export = 'A' | 'B'
type ApprovalIntent = {candidateKey:string;session:string;by:string;fingerprints:Fingerprints}
const ROOT = '/api/automation'
const SESSION_KEY = 'kapur.automation.session'
const DRAFT_KEY = 'kapur.automation.draft.v2'
const DEFAULT_NAME = DEFAULT_RECIPE_NAME
type Draft = {session:string;steps:Step[];name:string;which:Export;finished:boolean;recording:boolean;receiptId:string}

function readDraft(session:string):Draft {
  const initial:Draft = {session,steps:[],name:'',which:'A',finished:false,recording:false,receiptId:''}
  try {
    if (sessionStorage.getItem('kapur.automation.opened') !== 'yes') {
      sessionStorage.setItem('kapur.automation.opened','yes')
      return initial
    }
    const raw = localStorage.getItem(DRAFT_KEY) ?? 'null'
    if (raw.length>20000) return initial
    const saved:unknown = JSON.parse(raw)
    if (!saved || typeof saved!=='object' || !('session' in saved) || saved.session!==session) return initial
    if (!('steps' in saved) || !isSteps(saved.steps)) return initial
    if (!('name' in saved) || typeof saved.name!=='string' || saved.name.length>80) return initial
    if (!('which' in saved) || (saved.which!=='A' && saved.which!=='B')) return initial
    return {...initial,steps:saved.steps,name:saved.name,which:saved.which,
      finished:'finished' in saved && saved.finished===true && saved.steps.length>0 && !!saved.name.trim(),
      recording:'recording' in saved && saved.recording===true,
      receiptId:'receiptId' in saved && typeof saved.receiptId==='string' ? saved.receiptId : ''}
  } catch {
    return initial
  }
}

function getSession() {
  const created = crypto.randomUUID()
  try {
    const existing = localStorage.getItem(SESSION_KEY)
    if (existing && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(existing)) return existing
    localStorage.setItem(SESSION_KEY,created)
  } catch { /* Recording remains available when browser storage is disabled. */ }
  return created
}

async function api<T>(route:string, body?:unknown, signal?:AbortSignal):Promise<T> {
  const response = await fetch(ROOT+route, {
    signal, ...(body === undefined ? {} : {method:'POST',headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)})
  })
  if (!response.ok) {
    const error = await response.json().catch(() => null)
    const detail = error?.detail
    throw new Error(typeof detail === 'string' ? detail : Array.isArray(detail) ? detail.map(item => item.msg).join(' ') : 'The Automation service could not complete that action.')
  }
  return response.json()
}

function save(name:string, value:string, type='application/json') {
  const url = URL.createObjectURL(new Blob([value],{type}))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url),1000)
  return name
}

const short = (hash:string) => hash.slice(0,10)
const fingerprintHelp = 'Fingerprint: these codes identify the exact recipe and input. If either changes, approval no longer applies.'

function describe(step:Step) {
  if(step.op === 'filter') return labels[step.column] + ' is ' + step.value
  if(step.op === 'sort') return 'Sort Basin ascending'
  return 'Keep ' + step.columns.map(c => labels[c].split(' (')[0]).join(', ')
}

function RunoffTable({data, name}:{data:TableData; name:string}) {
  return <div className="auto-scroll" tabIndex={0} role="region" aria-label={name+' table scroll area'}><table className="auto-table" aria-label={name}>
    <thead><tr>{data.columns.map(column => <th scope="col" key={column} data-numeric={columns.indexOf(column)>2}>{labels[column]}</th>)}</tr></thead>
    <tbody>{data.rows.map((row,index)=><tr key={index}>{data.columns.map(c=><td key={c} data-numeric={columns.indexOf(c)>2}>{c==='scenario'?<span className={'scenario-label '+row[c]}>{row[c]}</span>:row[c]}</td>)}</tr>)}</tbody>
  </table>{data.rows.length===0 && <p className="auto-empty">No matching rows.</p>}</div>
}

export default function Automation(){
  const [session,setSession] = useState(getSession)
  const [saved] = useState(()=>readDraft(session))
  const [library] = useState(readRecipeLibrary)
  const [recipes,setRecipes] = useState(library.recipes)
  const [selectedRecipeId,setSelectedRecipeId] = useState(library.recipes[0]?.id ?? '')
  const [libraryNotice,setLibraryNotice] = useState(library.notice)
  const [storageError,setStorageError] = useState('')
  const [recording,setRecording] = useState(saved.recording)
  const [finished,setFinished] = useState(saved.finished)
  const [steps,setSteps] = useState<Step[]>(saved.steps)
  const [name,setName] = useState(saved.name)
  const [which,setWhich] = useState<Export>(saved.which)
  const [field,setField] = useState<'scenario'|'storm_event'>('scenario')
  const [value,setValue] = useState('proposed')
  const [picked,setPicked] = useState<Column[]>(['basin_id','peak_outflow_cfs','storage_volume_ft3'])
  const [source,setSource] = useState<{which:Export;data:TableData}>({which:saved.which,data:bundledExports[saved.which]})
  const [prepared,setPrepared] = useState<{key:string;data:Preview}>()
  const [approval,setApproval] = useState<Approval>()
  const [approver,setApprover] = useState('')
  const [approvalIntent,setApprovalIntent] = useState<ApprovalIntent>()
  const [resetWarning,setResetWarning] = useState(false)
  const [lastApproved,setLastApproved] = useState<{which:Export;fingerprints:Fingerprints}>()
  const [downloadNotice,setDownloadNotice] = useState('')
  const [pending,setPending] = useState<'approve'|'run'>()
  const [history,setHistory] = useState<Receipt[]>([])
  const [receiptId,setReceiptId] = useState(saved.receiptId)
  const [runError,setRunError] = useState('')
  const [error,setError] = useState('')
  const [loadError,setLoadError] = useState('')
  const [retry,setRetry] = useState(0)
  const [tab,setTab] = useState<'python'|'json'>('python')
  const [showSource,setShowSource] = useState(false)
  const [lastRunId,setLastRunId] = useState('')
  const candidateKey = JSON.stringify({export:which,recipe:{name:name.trim(),steps}})
  const preview = prepared?.key === candidateKey ? prepared.data : undefined
  const currentSource = source?.which === which ? source.data : undefined
  const showTransformed = steps.length > 0 && !showSource
  const table = showTransformed ? preview : currentSource
  const receipt = history.find(item=>item.id===receiptId)
  const stage = !finished ? 'Record steps' : approval || pending==='run' || receipt ? 'Run & export' : 'Review recipe'
  const available = steps.reduce<readonly Column[]>((result,step) => step.op==='select' ? step.columns : result,columns)
  const sourceStatus = table ? table.rows.length + (table.rows.length===1 ? ' row' : ' rows') : error||loadError||runError ? 'Unavailable' : `Preparing ${bundledExports[which].rows.length} source rows…`
  const selectedRecipe = recipes.find(recipe=>recipe.id===selectedRecipeId)
  const matchingRecipe = recipes.find(recipe=>recipe.name.toLowerCase()===recipeName(name).toLowerCase())
  const savedVersion = matchingRecipe && JSON.stringify(matchingRecipe.steps)===JSON.stringify(steps) && matchingRecipe.name===recipeName(name)
  const namedTaskMismatch = finished && recipeName(name).toLowerCase()===DEFAULT_NAME && steps.length>0 && JSON.stringify(steps)!==JSON.stringify(DEFAULT_RECIPE_STEPS)
  const fingerprintChanged = !!lastApproved && !!preview && (lastApproved.fingerprints.recipe!==preview.fingerprints.recipe || lastApproved.fingerprints.input!==preview.fingerprints.input)
  const confirmedIntent = approvalIntent && preview && approvalIntent.candidateKey===candidateKey && approvalIntent.session===session && approvalIntent.by===approver.trim().replace(/\s+/g,' ') && JSON.stringify(approvalIntent.fingerprints)===JSON.stringify(preview.fingerprints) ? approvalIntent : undefined

  useEffect(()=>{
    try {
      localStorage.setItem(DRAFT_KEY,JSON.stringify({session,steps,name,which,finished,recording,receiptId}))
    } catch {
      setStorageError('Your browser could not keep the current draft. Download the recipe before leaving this page.')
    }
  },[session,steps,name,which,finished,recording,receiptId])

  useEffect(()=>{
    const controller = new AbortController()
    setSource({which,data:bundledExports[which]})
    api<TableData>('/exports/'+which,undefined,controller.signal)
      .then(data=>setSource({which,data}))
      .catch((error:Error)=>{if (!controller.signal.aborted) setLoadError(error.message)})
    return ()=>controller.abort()
  },[which,retry])

  useEffect(()=>{
    const candidate = JSON.parse(candidateKey)
    setPrepared(undefined)
    setApproval(undefined)
    if (!candidate.recipe.steps.length || !candidate.recipe.name) return
    const controller = new AbortController()
    api<Preview>('/preview',candidate,controller.signal)
      .then(data=>setPrepared({key:candidateKey,data}))
      .catch((error:Error)=>{if (!controller.signal.aborted) setError(error.message)})
    return ()=>controller.abort()
  },[candidateKey,retry])

  useEffect(()=>{
    const controller = new AbortController()
    api<Receipt[]>('/history/'+session,undefined,controller.signal)
      .then(setHistory)
      .catch((error:Error)=>{if (!controller.signal.aborted) setError(error.message)})
    return ()=>controller.abort()
  },[session,retry])

  useEffect(()=>{
    if (!history.some(item=>item.state==='Running')) return
    const controller = new AbortController()
    const timer = setTimeout(()=>{
      api<Receipt[]>('/history/'+session,undefined,controller.signal).then(setHistory)
        .catch((error:Error)=>{if (!controller.signal.aborted) setError(error.message)})
    },1000)
    return ()=>{clearTimeout(timer);controller.abort()}
  },[history,session])

  useEffect(()=>{
    if(!downloadNotice)return
    const timer=setTimeout(()=>setDownloadNotice(''),5500)
    return ()=>clearTimeout(timer)
  },[downloadNotice])

  function append(step:Step) {
    setError('')
    setApproval(undefined)
    setShowSource(false)
    setSteps(previous=>[...previous,step])
  }

  function startRecording(){
    setSteps([]);setFinished(false);setRecording(true);setApproval(undefined)
    setName(DEFAULT_NAME)
    setField('scenario');setValue('proposed');setPicked(['basin_id','peak_outflow_cfs','storage_volume_ft3'])
    setReceiptId('');setError('');setRunError('');setShowSource(false)
  }

  function startWithDefaultFilter(){
    startRecording()
    switchExport('A')
    setField(field);setValue(value)
    setSteps([{op:'filter',column:field,value}])
  }

  function switchExport(next:Export) {
    setWhich(next)
    setApproval(undefined)
    setLoadError('')
    setError('')
  }

  function reset() {
    setResetWarning(false)
    setApprovalIntent(undefined)
    setApprover('')
    const next = crypto.randomUUID()
    try { localStorage.setItem(SESSION_KEY,next) } catch { setStorageError('Your browser could not keep this session after reload.') }
    setSession(next)
    setRecording(false);setFinished(false);setSteps([]);setName('')
    setLibraryNotice('')
    setLastRunId('')
    setField('scenario');setValue('proposed');setPicked(['basin_id','peak_outflow_cfs','storage_volume_ft3'])
    setPrepared(undefined);setApproval(undefined);setLastApproved(undefined);setHistory([]);setReceiptId('');setRunError('');setTab('python');setShowSource(false)
    switchExport('A')
    setRetry(previous=>previous+1)
  }

  function saveRecipe() {
    if (!preview || !finished || pending) return
    const entry:SavedRecipe = {id:matchingRecipe?.id ?? crypto.randomUUID(),name:recipeName(name),steps:preview.recipe.steps,updatedAt:new Date().toISOString()}
    const next = matchingRecipe ? recipes.map(recipe=>recipe.id===entry.id?entry:recipe) : [...recipes,entry]
    try {
      writeRecipeLibrary(next)
      setRecipes(next)
      setSelectedRecipeId(entry.id)
      setLibraryNotice((matchingRecipe?'Updated':'Saved')+' “'+entry.name+'” in this browser.')
      setStorageError('')
    } catch (error) { setStorageError((error as Error).message) }
  }

  function loadRecipe() {
    if (!selectedRecipe || pending) return
    setSteps(selectedRecipe.steps);setName(selectedRecipe.name)
    setRecording(false);setFinished(true);setApproval(undefined);setPrepared(undefined)
    setReceiptId('');setRunError('');setError('');setLoadError('');setTab('python');setShowSource(false)
    setRetry(previous=>previous+1)
    setLibraryNotice('Loaded “'+selectedRecipe.name+'”. Review the recipe and approve a new run.')
  }

  function deleteRecipe() {
    if (!selectedRecipe || pending) return
    const next=recipes.filter(recipe=>recipe.id!==selectedRecipe.id)
    try {
      writeRecipeLibrary(next)
      setRecipes(next)
      setSelectedRecipeId(next[0]?.id??'')
      setLibraryNotice('Deleted “'+selectedRecipe.name+'” from this browser.')
    } catch (error) {setStorageError((error as Error).message)}
  }

  function removeStep(index:number) {
    const next=steps.filter((_,position)=>position!==index)
    if (!isSteps(next)) {setError('Remove a later step first because it uses a column from this step.');return}
    setSteps(next);setApproval(undefined);setError('')
    setFinished(false);setRecording(true)
  }

  function requestApproval() {
    if (!preview || pending || !approver.trim()) return
    const approvedBy=approver.trim().replace(/\s+/g,' ')
    setApprovalIntent({candidateKey,session,by:approvedBy,fingerprints:preview.fingerprints})
  }

  async function approve() {
    if (!preview || pending || !confirmedIntent) return
    const approvedBy=confirmedIntent.by
    setApprovalIntent(undefined)
    setError('')
    setPending('approve')
    try {
      const approved=await api<Approval>('/approve',{...JSON.parse(confirmedIntent.candidateKey),session:confirmedIntent.session,approved_by:approvedBy,fingerprints:confirmedIntent.fingerprints})
      setApproval(approved)
      setLastApproved({which,fingerprints:preview.fingerprints})
    } catch(error) {
      setApproval(undefined)
      setPrepared(undefined)
      setError((error as Error).message)
    } finally {
      setPending(undefined)
    }
  }

  async function run() {
    if (!preview || !approval || pending) return
    setError('')
    setPending('run')
    setApproval(undefined)
    setReceiptId('')
    setRunError('')
    try {
      const output = await api<Receipt>('/run',{...JSON.parse(candidateKey),session,approved_by:approval.by,fingerprints:preview.fingerprints,approval:approval.id})
      setHistory(previous=>[output,...previous])
      setReceiptId(output.id)
      setLastRunId(output.id.slice(0,8))
      if(output.state==='Failed') setError(output.error ?? 'Python did not complete the summary.')
    } catch(error) {
      setRunError((error as Error).message)
      setPrepared(undefined)
    } finally {
      setPending(undefined)
    }
  }

  function downloadDraft(filename:string,content:string,type?:string){
    setDownloadNotice('Downloaded: '+save(filename,content,type))
  }

  async function downloadArtifact(url:string){
    try{
      const response=await fetch(url)
      if(!response.ok)throw new Error('The selected run artifact could not be downloaded.')
      const disposition=response.headers.get('content-disposition') ?? ''
      const filename=disposition.match(/filename="?([^";]+)"?/)?.[1]
      if(!filename)throw new Error('The download did not include a filename.')
      const objectUrl=URL.createObjectURL(await response.blob())
      const link=document.createElement('a')
      link.href=objectUrl;link.download=filename;link.click()
      setTimeout(()=>URL.revokeObjectURL(objectUrl),1000)
      setDownloadNotice('Downloaded: '+filename)
    }catch(cause){setError(cause instanceof Error?cause.message:'The download failed.')}
  }

  return <section className="automation-workspace" aria-label="Runoff automation workspace">
    <div className="auto-toolbar">
      <ol className="auto-stages" aria-label="Workflow stage">
        {['Record steps','Review recipe','Run & export'].map((label,index)=><li key={label} aria-current={stage===label?'step':undefined}>
          <span>{index+1}</span>{label}{stage===label && <strong className="auto-you-are-here">You are here</strong>}{index<2 && <ChevronRight size={14} aria-hidden="true"/>}
        </li>)}
      </ol>
      <button type="button" className="auto-button subtle" onClick={()=>setResetWarning(true)} disabled={!!pending}><RotateCcw size={15}/>Reset demo and erase run history</button>
    </div>
    <p className="auto-next-step" role="status">{stage==='Record steps'?'Next: record table actions, then review the recipe.':stage==='Review recipe'?'Next: inspect the rows and generated Python, then approve one run.':'Next: run the approved recipe and download the summary and evidence.'}</p>
    {resetWarning && <section className="auto-confirmation auto-reset-warning" aria-label="Confirm reset">
      <div><strong>Reset this demo?</strong><p>This starts a new session. Runs in the current session will disappear from this page, and the approver name will be cleared. Saved recipes and files you already downloaded stay available.</p></div>
      <div className="auto-confirmation-actions"><button type="button" className="auto-button subtle" onClick={()=>setResetWarning(false)}>Cancel reset</button><button type="button" className="auto-button danger" onClick={reset}>Reset and clear run history</button></div>
    </section>}

    <section className="auto-library" aria-label="Recipe library">
      <div className="auto-library-intro"><span className="auto-library-icon"><Bookmark size={20}/></span><div><h2>Your recipe library <span>{recipes.length}/{MAX_RECIPES}</span></h2><p>Saved in this browser. Fresh approval for every run.</p></div></div>
      {recipes.length>0 ? <div className="auto-library-picker"><div>
        <AutomationListbox label="Saved recipe" value={selectedRecipeId} disabled={!!pending} onChange={setSelectedRecipeId} options={recipes.map(recipe=>({value:recipe.id,label:recipe.name}))}/><button className="auto-button" disabled={!selectedRecipe||!!pending} onClick={loadRecipe}>Load recipe</button><button className="auto-button subtle" disabled={!selectedRecipe||!!pending} onClick={deleteRecipe}>Delete recipe</button>
      </div>{selectedRecipe && <p>{selectedRecipe.steps.length} recorded steps · {selectedRecipe.id===BUNDLED_RECIPE_ID && !selectedRecipe.updatedAt?'Bundled synthetic example':'Updated '+new Date(selectedRecipe.updatedAt).toLocaleDateString()}</p>}</div> :
        <p className="auto-library-empty">Record steps below, then save a named recipe to reuse it.</p>}
      {libraryNotice && <p className="auto-library-notice" role="status">{libraryNotice}</p>}
    </section>
    {storageError && <p role="alert" className="auto-alert">{storageError}</p>}
    <section className="auto-explainer" aria-label="How this workflow works"><p><strong>Recipe</strong> A saved list of table actions, not a screen recording. It works on either export.</p><p><strong>Export B</strong> A second, slightly different input for replaying the same recipe.</p><p><strong>Fingerprints and approval</strong> Hashes identify the exact recipe and input export. Every run needs fresh approval; a name here is a demo label, not an identity check.</p><p><strong>Output</strong> Summary CSV, run receipt, executed recipe and Python, and the input CSV used for the run.</p></section>
    <section className="auto-boundary" aria-label="What this does not do"><ShieldCheck size={20}/><div><h2>What this does not do</h2><p>It does not check whether the numbers are right. It does not prepare the export for you. It does not approve or issue a report. It repeats only the steps you recorded, on the export you choose, after you approve that run.</p><small title="SYN-001 is a fictional project label.">SYN-001 · Synthetic project example</small></div></section>

    {!finished && <div className="auto-goal"><div><strong>Practice task: prepare a 10-year runoff summary</strong><p>Keep the proposed scenario and 10-year storm. Basin, peak outflow, and storage volume are checked by default; choose “Keep selected columns” to record that step, then sort by basin.</p></div><FileSpreadsheet size={30} strokeWidth={1.3}/></div>}

    {(error||loadError) && <div role="alert" className="auto-alert">
      <span>{error||loadError}</span><button className="auto-button subtle" disabled={!!pending} onClick={()=>{setError('');setLoadError('');setPrepared(undefined);setApproval(undefined);setRetry(previous=>previous+1)}}>Reload preview</button>
    </div>}

    <div className="auto-grid">
      <section className="panel auto-card">
        <div className="auto-heading">
          <div><div className="auto-kicker"><FileSpreadsheet size={15}/> Prepared runoff export</div>
          <h2>{finished?'Choose your next export':'Your runoff data'}</h2></div>
          <span className="auto-pill">{sourceStatus}</span>
        </div>

        {finished && <div className="auto-replay-pick">
          <AutomationListbox label="Input export" value={which} disabled={!!pending} onChange={next=>switchExport(next as Export)} options={[{value:'A',label:'Export A · prepared input'},{value:'B',label:'Export B · prepared input'}]}/>
          {which!=='A'&&<p className="auto-input-remembered" role="status">Export B is a second prepared input. The same recipe can run on either export.</p>}
        </div>}

        {finished && <div className="auto-quick-start"><div><strong>Try recording from the source rows</strong><p>Choose a filter, then add it as step 1 of a new recording on Export A. Scenario = proposed narrows six rows to four.</p></div><div className="auto-quick-controls">
          <AutomationListbox label="Filter column" value={field} disabled={!!pending} onChange={next=>{setField(next as typeof field);setValue(next==='scenario'?'proposed':'10-year')}} options={[{value:'scenario',label:'Scenario'},{value:'storm_event',label:'Storm event'}]}/>
          <AutomationListbox label="Filter value" value={value} disabled={!!pending} onChange={setValue} options={(field==='scenario'?['proposed','existing']:['10-year','100-year']).map(option=>({value:option,label:option}))}/>
          <button type="button" className="auto-button" disabled={!!pending} onClick={startWithDefaultFilter}>Add filter</button>
        </div></div>}

        {(recording||!finished) && <div className="auto-operations" aria-label="Table operations">
          <div className="auto-control-row">
            <AutomationListbox label="Filter column" value={field} onChange={next=>{setField(next as typeof field);setValue(next==='scenario'?'proposed':'10-year')}} options={[{value:'scenario',label:'Scenario'},{value:'storm_event',label:'Storm event'}]}/>
            <AutomationListbox label="Filter value" value={value} onChange={setValue} options={(field==='scenario'?['proposed','existing']:['10-year','100-year']).map(option=>({value:option,label:option}))}/>
            <button type="button" className="auto-button" disabled={!recording||steps.length>=16||!available.includes(field)} onClick={()=>append({op:'filter',column:field,value})}>Add filter</button>
          </div>
          <p className="auto-filter-hint">{!recording?'Select “Record table steps” to enable these controls.':!available.includes(field)?'This column was removed by a Keep columns step. Resume with an available column or remove that step.':steps.length>=16?'A recipe can have up to 16 steps. Remove a step to continue.':'Filters narrow the rows. The preview updates after each step.'}</p>
          <fieldset className="auto-columns"><legend>Columns to keep</legend>
            {available.map(column=><label key={column}><input type="checkbox" checked={picked.includes(column)} onChange={event=>{
              const checked=event.target.checked
              setPicked(previous=>checked?[...previous,column]:previous.filter(item=>item!==column))
            }}/>{labels[column]}</label>)}
            <button type="button" className="auto-button" disabled={!recording||steps.length>=16||!picked.some(column=>available.includes(column))} onClick={()=>append({op:'select',columns:available.filter(column=>picked.includes(column))})}>Keep selected columns</button>
          </fieldset>
          <button type="button" className="auto-button" disabled={!recording||steps.length>=16||!available.includes('basin_id')} onClick={()=>append({op:'sort',column:'basin_id'})}>Sort Basin ascending</button>
        </div>}

        <div className="auto-table-header"><strong>{showTransformed?'Export '+which+' · Table preview':'Export '+which}</strong>
          {!!steps.length ? <button type="button" className="auto-button subtle" onClick={()=>setShowSource(previous=>!previous)}>{showSource?'View transformed rows':'View source rows'}</button> : <span>Prepared example</span>}
        </div>
        {table ? <RunoffTable name={showTransformed?'Transformed input preview':'Input rows'} data={table}/> : <p className="auto-empty" role="status">{loadError||error||runError?'Preview unavailable. Reload the preview to validate the current input.':`Preparing recipe preview. ${bundledExports[which].rows.length} source rows are available.`}</p>}
        {showTransformed && !preview && !error && <p className="auto-preview-pending" role="status">Checking the recorded steps against the prepared input. {currentSource?.rows.length??bundledExports[which].rows.length} source rows are available; the transformed count will appear when ready.</p>}
        {currentSource && table && <div className="auto-data-summary"><ProgressRing value={table.rows.length} total={currentSource.rows.length} label={showTransformed?'Rows retained':'Rows in this export'} detail={showTransformed?'The table reflects your recorded steps.':'Start recording to filter and shape the summary.'} tone="lilac"/><div className="auto-column-count"><strong>{table.columns.length}</strong><span>columns</span></div></div>}
        {finished && preview && <div className="auto-approval">
          <div className="auto-approval-copy"><strong>{approval?'Run approved':'Review before running'}</strong>
            <p>Check the preview and generated Python before approving. Approval covers one run on this export.</p>
            <p className="auto-fingerprint" title={fingerprintHelp}>Fingerprint — recipe <code>{short(preview.fingerprints.recipe)}</code> + input Export {which} <code>{short(preview.fingerprints.input)}</code>. These codes identify the exact recipe and input.</p>
            {lastApproved && !approval && <p className="auto-fingerprint-history" title={fingerprintHelp}>{lastRunId&&!fingerprintChanged?`Approval used for Run ${lastRunId}. Approve again to run.`:'The recipe or input changed. Approve the new combination before running.'} Previous recipe <code>{short(lastApproved.fingerprints.recipe)}</code> on Export {lastApproved.which} <code>{short(lastApproved.fingerprints.input)}</code>.</p>}
          </div>
          {!approval && pending!=='run' && <label className="auto-approver">Approver name or initials<input aria-label="Approver name or initials" placeholder="Name or initials and role" maxLength={80} value={approver} disabled={!!pending} onChange={event=>setApprover(event.target.value)}/><small>Any name is a demo label; identity is not verified.</small></label>}
          {!approval && pending!=='run' && <button className="auto-button solid" disabled={!!pending||!approver.trim()} onClick={requestApproval}>
            {pending==='approve'?'Approving…':'Approve this run'}</button>}
          {!approval && pending!=='run' && <p className="auto-approval-hint">{approver.trim()?'Review the run details before confirming.':'Approval is disabled until you enter a name or initials.'}</p>}
          <button className={'auto-button '+(approval?'solid':'')} disabled={!approval||!!pending} onClick={run}><Play size={15}/>{pending==='run'?'Running Python…':'Run automation'}</button>
          {confirmedIntent && <section className="auto-confirmation auto-approve-confirmation" aria-label="Confirm run approval">
            <div><strong>Confirm this run approval</strong><p>Approve as <b>{confirmedIntent.by}</b> using Export {which} and recipe “{recipeName(name)}”. This single-use approval applies to the recipe and input fingerprints shown above.</p></div>
            <div className="auto-confirmation-actions"><button type="button" className="auto-button subtle" onClick={()=>setApprovalIntent(undefined)}>Cancel approval</button><button type="button" className="auto-button solid" disabled={!!pending} onClick={approve}>Confirm approval</button></div>
          </section>}
        </div>}
      </section>

      <section className="panel auto-card auto-recipe">
        <div className="auto-heading"><div><div className="auto-kicker"><ListChecks size={15}/> Reusable workflow</div><h2>Recorded steps</h2>{finished && <p className="auto-recipe-name">{name}</p>}</div>
          {recording && <span className="auto-pill is-recording"><CircleDot size={13}/>Recording</span>}</div>
        {!steps.length ? <div className="auto-start"><ScanLine size={23}/><p>{recording ? 'In Your runoff data, use Add filter to record your first step. Each table action appears here.' : 'The table controls are shown beside the data. Select Record table steps to enable them.'}</p></div> :
          <ol className="auto-steps">{steps.map((step,index)=><li key={index}><span>{index+1}</span>{describe(step)}<button type="button" className="auto-remove-step" aria-label={`Remove step ${index+1}: ${describe(step)}`} disabled={!!pending} onClick={()=>removeStep(index)}>Remove</button></li>)}</ol>}
        {namedTaskMismatch && <p role="alert" className="auto-recipe-warning">This recipe is named for a proposed 10-year summary, but its steps differ from the four-step example. Check the filters and columns before running.</p>}
        {!recording && !finished && <button className="auto-button solid" onClick={startRecording}>Record table steps</button>}
        {finished && <button className="auto-button auto-new-recording" onClick={startRecording}>Record table steps</button>}
        {(recording||finished) && <div className="auto-name"><label htmlFor="auto-name">Recipe name</label><input id="auto-name" maxLength={80} value={name} disabled={!!pending} onChange={event=>{setName(event.target.value);setApproval(undefined);setError('')}}/>
          {recording ? <button className="auto-button solid" disabled={!steps.length||!name.trim()||!preview} onClick={()=>{setFinished(true);setRecording(false)}}>Finish recording — review</button> : <>
            <button className="auto-button auto-save" disabled={!preview||!!pending||(!matchingRecipe&&recipes.length>=MAX_RECIPES)} onClick={saveRecipe}><Save size={15}/>{matchingRecipe?'Update saved recipe':'Save recipe to library'}</button>
            <p className="auto-save-status" role="status">{savedVersion?'This recipe is saved in your library.':'Unsaved changes — finish reviewing, then save to your library.'}</p>
            <p className="auto-save-hint">{matchingRecipe?'Updates the saved recipe with this name. Use a new name to save a separate copy.':recipes.length>=MAX_RECIPES?'Your library is full. Use an existing name to update that recipe.':'Keep these steps in your library. Save up to 12 named recipes.'}</p>
          </>}
        </div>}
        {finished && preview && <>
          <div className="auto-code-tabs" aria-label="Recipe view">
            <button className="auto-button subtle" aria-pressed={tab==='python'} onClick={()=>setTab('python')}>Python</button>
            <button className="auto-button subtle" aria-pressed={tab==='json'} onClick={()=>setTab('json')}>JSON</button>
          </div>
          <p className="auto-code-hint">{'Read-only · Long lines wrap so you can inspect the full '+(tab==='python'?'Python':'recipe')}</p>
          <p className="auto-code-boundary">The code comes only from the steps you recorded. There is nowhere to type or upload code, so no other code can run.</p>
          <pre className="auto-code" tabIndex={0} aria-label={tab==='python'?'Generated Python':'JSON recipe'}><code>{tab==='python'?preview.code:JSON.stringify(preview.recipe,null,2)}</code></pre>
          <div className="auto-downloads">
            <button className="auto-button subtle" onClick={()=>downloadDraft('SYN-001_synthetic_recipe.json',JSON.stringify(preview.recipe,null,2))}><Download size={14}/>Recipe</button>
            <button className="auto-button subtle" onClick={()=>downloadDraft('SYN-001_synthetic_summary.py',preview.code,'text/x-python')}><Code2 size={15}/>Python</button>
            <button className="auto-button subtle" disabled={!!pending} onClick={()=>{setFinished(false);setRecording(true);setApproval(undefined)}}>Resume recording</button>
          </div>
        </>}
        {recording && !!steps.length && <button className="auto-button subtle" onClick={()=>{setSteps(previous=>previous.slice(0,-1));setError('')}}>Undo last step</button>}
      </section>
    </div>

    {(history.length>0||runError||pending==='run') && <section className="panel auto-card auto-results">
      <div className="auto-heading"><div><div className="auto-kicker"><Check size={15}/> Execution history</div><h2>Run output</h2></div>
        {history.length>0 && <AutomationListbox label="Run" value={receiptId} disabled={!!pending} onChange={next=>{setReceiptId(next);setRunError('')}} options={[...(!receipt?[{value:'',label:'Choose a previous run'}]:[]),...history.map(item=>({value:item.id,label:item.input+' · '+item.state+' · '+new Date(item.started_at).toLocaleString()+' · '+item.id.slice(0,8)}))]}/>}
      </div>
      {runError && <div role="alert" className="auto-alert"><span><strong>Run did not complete.</strong> {runError}</span><button className="auto-button subtle" onClick={()=>{setRunError('');setApproval(undefined);setRetry(previous=>previous+1)}}>Reload preview</button></div>}
      {pending==='run' ? <p role="status">Running the approved Python recipe…</p> : receipt && <>
        <p role="status" className="auto-receipt-status" data-state={receipt.state}><strong>{receipt.state}</strong> <span>· {receipt.input} · {receipt.input_rows} input rows{receipt.output_rows===null?'':', '+receipt.output_rows+' output rows'}</span></p>
        <p className="auto-run-identity">{receipt.recipe.name} · Run {receipt.id.slice(0,8)} · <span title="Recipe v1 means the first saved format of this recipe.">Recipe v{receipt.recipe.version}</span></p>
        {receipt.state==='Succeeded' && receipt.output_rows===0 && <p className="auto-empty">No rows matched this recipe. The summary CSV contains only the column headers.</p>}
        {receipt.state==='Succeeded' && receipt.output_columns && receipt.output_data && <RunoffTable name="Executed output" data={{columns:receipt.output_columns,rows:receipt.output_data}}/>}
        {(receipt.error||receipt.stderr) && <p role="alert" className="auto-alert">{receipt.error||receipt.stderr}</p>}
        <details className="auto-log"><summary>Execution log</summary>
          <p>Approved by {receipt.approval.by} · Approved {new Date(receipt.approval.at).toLocaleString()} · Started {new Date(receipt.started_at).toLocaleString()}{receipt.ended_at?' · Ended '+new Date(receipt.ended_at).toLocaleString():''}{receipt.exit_code!==undefined && receipt.exit_code!==null?(receipt.exit_code===0?' · Finished without an error (Python exit 0)':' · Python stopped with error (exit '+receipt.exit_code+')'):''}</p>
          <p className="auto-fingerprint" title={fingerprintHelp}>Approved for: recipe <code>{short(receipt.fingerprints.recipe)}</code> + input {receipt.input} <code>{short(receipt.fingerprints.input)}</code></p>
          {receipt.stdout && <pre>{receipt.stdout}</pre>}{receipt.stderr && <pre>{receipt.stderr}</pre>}
        </details>
        <div className="auto-downloads">
          {receipt.state==='Succeeded' && <a className="auto-button" href={ROOT+'/history/'+session+'/'+receipt.id+'/output'} download onClick={event=>{event.preventDefault();void downloadArtifact(event.currentTarget.href)}}><Download size={15}/>Summary CSV</a>}
          <button className="auto-button subtle" onClick={()=>downloadDraft('SYN-001_synthetic_run_receipt.json',JSON.stringify(receipt,null,2))}><Download size={15}/>Run receipt</button>
          <a className="auto-button subtle" href={ROOT+'/history/'+session+'/'+receipt.id+'/recipe'} download onClick={event=>{event.preventDefault();void downloadArtifact(event.currentTarget.href)}}><Download size={14}/>Executed recipe</a>
          {(receipt.snapshot_available||receipt.state==='Succeeded') && <>
            <a className="auto-button subtle" href={ROOT+'/history/'+session+'/'+receipt.id+'/python'} download onClick={event=>{event.preventDefault();void downloadArtifact(event.currentTarget.href)}}><Code2 size={15}/>Executed Python</a>
            <a className="auto-button subtle" href={ROOT+'/history/'+session+'/'+receipt.id+'/input'} download onClick={event=>{event.preventDefault();void downloadArtifact(event.currentTarget.href)}}><FileSpreadsheet size={15}/>Run input CSV</a>
          </>}
        </div>
      </>}
    </section>}
    {downloadNotice && <p className="auto-download-toast" role="status">{downloadNotice}</p>}
  </section>
}
