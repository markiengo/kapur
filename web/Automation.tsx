import {useEffect, useState} from 'react'
import {Bookmark, Check, ChevronRight, CircleDot, Code2, Download, FileSpreadsheet, ListChecks, Play, RotateCcw, Save, ScanLine} from 'lucide-react'
import './automation.css'
import {ProgressRing} from './Analytics'
import {columns, isSteps, MAX_RECIPES, readRecipeLibrary, recipeName, writeRecipeLibrary, type Column, type SavedRecipe, type Step} from './automation-recipes'

const labels: Record<Column,string> = {basin_id:'Basin',scenario:'Scenario',storm_event:'Storm event',peak_outflow_cfs:'Peak outflow (cfs)',storage_volume_ft3:'Storage volume (ft³)'}
type TableData = {columns:Column[];rows:Partial<Record<Column,string>>[]}
type Fingerprints = {recipe:string;code:string;input:string}
type Preview = TableData & {recipe:{version:number;name:string;steps:Step[]};code:string;fingerprints:Fingerprints}
type Receipt = {
  id:string;input:string;state:'Running'|'Succeeded'|'Failed';recipe:Preview['recipe'];started_at:string;ended_at?:string
  input_rows:number;output_rows:number|null;output_data?:TableData['rows'];output_columns?:Column[]
  approval:{id:string;at:string};exit_code?:number|null;stdout?:string;stderr?:string;error?:string;artifacts?:string[];snapshot_available?:boolean
}
type Approval = {id:string;timestamp:string}
type Export = 'A' | 'B'
const ROOT = '/api/automation'
const SESSION_KEY = 'kapur.automation.session'
const DRAFT_KEY = 'kapur.automation.draft'
const DEFAULT_NAME = '10-year proposed runoff summary'
type Draft = {session:string;steps:Step[];name:string;which:Export;finished:boolean;recording:boolean;receiptId:string}

function readDraft(session:string):Draft {
  const initial:Draft = {session,steps:[],name:DEFAULT_NAME,which:'A',finished:false,recording:false,receiptId:''}
  try {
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
}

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
  const [source,setSource] = useState<{which:Export;data:TableData}>()
  const [prepared,setPrepared] = useState<{key:string;data:Preview}>()
  const [approval,setApproval] = useState<Approval>()
  const [pending,setPending] = useState<'approve'|'run'>()
  const [history,setHistory] = useState<Receipt[]>([])
  const [receiptId,setReceiptId] = useState(saved.receiptId)
  const [runError,setRunError] = useState('')
  const [error,setError] = useState('')
  const [loadError,setLoadError] = useState('')
  const [retry,setRetry] = useState(0)
  const [tab,setTab] = useState<'python'|'json'>('python')
  const [showSource,setShowSource] = useState(false)
  const candidateKey = JSON.stringify({export:which,recipe:{name:name.trim(),steps}})
  const preview = prepared?.key === candidateKey ? prepared.data : undefined
  const currentSource = source?.which === which ? source.data : undefined
  const showTransformed = steps.length > 0 && !showSource
  const table = showTransformed ? preview : currentSource
  const receipt = history.find(item=>item.id===receiptId)
  const stage = !finished ? 'Record steps' : approval || pending==='run' || receipt ? 'Run & export' : 'Review recipe'
  const available = steps.reduce<readonly Column[]>((result,step) => step.op==='select' ? step.columns : result,columns)
  const sourceStatus = table ? table.rows.length + (table.rows.length===1 ? ' row' : ' rows') : error||loadError||runError ? 'Unavailable' : 'Loading…'
  const selectedRecipe = recipes.find(recipe=>recipe.id===selectedRecipeId)
  const matchingRecipe = recipes.find(recipe=>recipe.name.toLowerCase()===recipeName(name).toLowerCase())

  useEffect(()=>{
    try {
      localStorage.setItem(DRAFT_KEY,JSON.stringify({session,steps,name,which,finished,recording,receiptId}))
    } catch {
      setStorageError('Your browser could not keep the current draft. Download the recipe before leaving this page.')
    }
  },[session,steps,name,which,finished,recording,receiptId])

  useEffect(()=>{
    const controller = new AbortController()
    setSource(undefined)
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

  function append(step:Step) {
    setError('')
    setApproval(undefined)
    setShowSource(false)
    setSteps(previous=>[...previous,step])
  }

  function switchExport(next:Export) {
    setWhich(next)
    setApproval(undefined)
    setLoadError('')
    setError('')
  }

  function reset() {
    const next = crypto.randomUUID()
    try { localStorage.setItem(SESSION_KEY,next) } catch { setStorageError('Your browser could not keep this session after reload.') }
    setSession(next)
    setRecording(false);setFinished(false);setSteps([]);setName(DEFAULT_NAME)
    setField('scenario');setValue('proposed');setPicked(['basin_id','peak_outflow_cfs','storage_volume_ft3'])
    setPrepared(undefined);setHistory([]);setReceiptId('');setRunError('');setTab('python');setShowSource(false)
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

  async function approve() {
    if (!preview || pending) return
    setError('')
    setPending('approve')
    try {
      setApproval(await api<Approval>('/approve',{...JSON.parse(candidateKey),session,fingerprints:preview.fingerprints}))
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
      const output = await api<Receipt>('/run',{...JSON.parse(candidateKey),session,fingerprints:preview.fingerprints,approval:approval.id})
      setHistory(previous=>[output,...previous])
      setReceiptId(output.id)
      if(output.state==='Failed') setError(output.error ?? 'Python did not complete the summary.')
    } catch(error) {
      setRunError((error as Error).message)
      setPrepared(undefined)
    } finally {
      setPending(undefined)
    }
  }

  return <section className="automation-workspace" aria-label="Runoff automation workspace">
    <div className="auto-toolbar">
      <ol className="auto-stages" aria-label="Workflow stage">
        {['Record steps','Review recipe','Run & export'].map((label,index)=><li key={label} aria-current={stage===label?'step':undefined}>
          <span>{index+1}</span>{label}{index<2 && <ChevronRight size={14} aria-hidden="true"/>}
        </li>)}
      </ol>
      <button type="button" className="auto-button subtle" onClick={reset} disabled={!!pending}><RotateCcw size={15}/>Reset demo</button>
    </div>

    <section className="auto-library" aria-label="Recipe library">
      <div className="auto-library-intro"><span className="auto-library-icon"><Bookmark size={20}/></span><div><h2>Your recipe library <span>{recipes.length}/{MAX_RECIPES}</span></h2><p>Saved in this browser. Fresh approval for every replay.</p></div></div>
      {recipes.length>0 ? <div className="auto-library-picker"><label htmlFor="auto-saved-recipe">Saved recipe</label><div>
        <select id="auto-saved-recipe" value={selectedRecipeId} disabled={!!pending} onChange={event=>setSelectedRecipeId(event.target.value)}>
          {recipes.map(recipe=><option key={recipe.id} value={recipe.id}>{recipe.name}</option>)}
        </select><button className="auto-button" disabled={!selectedRecipe||!!pending} onClick={loadRecipe}>Load recipe</button>
      </div>{selectedRecipe && <p>{selectedRecipe.steps.length} recorded steps · Updated {new Date(selectedRecipe.updatedAt).toLocaleDateString()}</p>}</div> :
        <p className="auto-library-empty">Record steps below, then save a named recipe to reuse it.</p>}
      {libraryNotice && <p className="auto-library-notice" role="status">{libraryNotice}</p>}
    </section>
    {storageError && <p role="alert" className="auto-alert">{storageError}</p>}

    {!finished && <div className="auto-goal"><div><strong>Practice task: prepare a 10-year runoff summary</strong><p>Keep the proposed scenario and 10-year storm. Select basin, peak outflow, and storage volume, then sort by basin.</p></div><FileSpreadsheet size={30} strokeWidth={1.3}/></div>}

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
          <label htmlFor="auto-export">Replay input sample</label>
          <select id="auto-export" value={which} disabled={!!pending} onChange={event=>switchExport(event.target.value as Export)}>
            <option value="A">Export A</option><option value="B">Export B</option>
          </select>
        </div>}

        {recording && <div className="auto-operations" aria-label="Table operations">
          <div className="auto-control-row">
            <label>Filter column<select value={field} onChange={event=>{
              const next = event.target.value as typeof field
              setField(next);setValue(next==='scenario'?'proposed':'10-year')
            }}><option value="scenario">Scenario</option><option value="storm_event">Storm event</option></select></label>
            <label>Filter value<select value={value} onChange={event=>setValue(event.target.value)}>
              {(field==='scenario'?['proposed','existing']:['10-year','100-year']).map(option=><option key={option}>{option}</option>)}
            </select></label>
            <button type="button" className="auto-button" disabled={steps.length>=16||!available.includes(field)} onClick={()=>append({op:'filter',column:field,value})}>Add filter</button>
          </div>
          <fieldset className="auto-columns"><legend>Columns to keep</legend>
            {available.map(column=><label key={column}><input type="checkbox" checked={picked.includes(column)} onChange={event=>{
              const checked=event.target.checked
              setPicked(previous=>checked?[...previous,column]:previous.filter(item=>item!==column))
            }}/>{labels[column]}</label>)}
            <button type="button" className="auto-button" disabled={steps.length>=16||!picked.some(column=>available.includes(column))} onClick={()=>append({op:'select',columns:available.filter(column=>picked.includes(column))})}>Keep selected columns</button>
          </fieldset>
          <button type="button" className="auto-button" disabled={steps.length>=16||!available.includes('basin_id')} onClick={()=>append({op:'sort',column:'basin_id'})}>Sort Basin ascending</button>
        </div>}

        <div className="auto-table-header"><strong>{showTransformed?'Export '+which+' · Table preview':'Export '+which}</strong>
          {!!steps.length ? <button type="button" className="auto-button subtle" onClick={()=>setShowSource(previous=>!previous)}>{showSource?'View transformed rows':'View source rows'}</button> : <span>Prepared example</span>}
        </div>
        {table ? <RunoffTable name={showTransformed?'Transformed input preview':'Input rows'} data={table}/> : <p className="auto-empty" role="status">{loadError||error||runError?'Preview unavailable. Reload the preview to validate the current input.':'Loading prepared sample…'}</p>}
        {currentSource && table && <div className="auto-data-summary"><ProgressRing value={table.rows.length} total={currentSource.rows.length} label={showTransformed?'Rows retained':'Rows in this export'} detail={showTransformed?'The table reflects your recorded steps.':'Start recording to filter and shape the summary.'} tone="lilac"/><div className="auto-column-count"><strong>{table.columns.length}</strong><span>columns</span></div></div>}
        {finished && preview && <div className="auto-approval">
          <div className="auto-approval-copy"><strong>{approval?'Run approved':'Review before replaying'}</strong>
            <p>{approval?'Approval covers this input and exact recipe.':'Check the preview and generated Python before approving. Approval covers one run on this export.'}</p></div>
          {!approval && pending!=='run' && <button className="auto-button solid" disabled={!!pending} onClick={approve}>
            {pending==='approve'?'Approving…':'Approve this run'}</button>}
          <button className={'auto-button '+(approval?'solid':'')} disabled={!approval||!!pending} onClick={run}><Play size={15}/>{pending==='run'?'Running Python…':'Run automation'}</button>
        </div>}
      </section>

      <section className="panel auto-card auto-recipe">
        <div className="auto-heading"><div><div className="auto-kicker"><ListChecks size={15}/> Reusable workflow</div><h2>Recorded steps</h2>{finished && <p className="auto-recipe-name">{name}</p>}</div>
          {recording && <span className="auto-pill is-recording"><CircleDot size={13}/>Recording</span>}</div>
        {!steps.length ? <div className="auto-start"><ScanLine size={23}/><p>{recording ? 'In Your runoff data, use Add filter to record your first step. Each table action appears here.' : 'Start recording to reveal the table controls. Each filter, column selection, and sort becomes a reusable step.'}</p></div> :
          <ol className="auto-steps">{steps.map((step,index)=><li key={index}><span>{index+1}</span>{describe(step)}</li>)}</ol>}
        {!recording && !finished && <button className="auto-button solid" onClick={()=>setRecording(true)}>Record table steps</button>}
        {(recording||finished) && <div className="auto-name"><label htmlFor="auto-name">Recipe name</label><input id="auto-name" maxLength={80} value={name} disabled={!!pending} onChange={event=>{setName(event.target.value);setApproval(undefined);setError('')}}/>
          {recording ? <button className="auto-button solid" disabled={!steps.length||!name.trim()||!preview} onClick={()=>{setFinished(true);setRecording(false)}}>Finish recording</button> : <>
            <button className="auto-button auto-save" disabled={!preview||!!pending||(!matchingRecipe&&recipes.length>=MAX_RECIPES)} onClick={saveRecipe}><Save size={15}/>{matchingRecipe?'Update saved recipe':'Save recipe'}</button>
            <p className="auto-save-hint">{matchingRecipe?'Updates the saved recipe with this name. Use a new name to save a separate copy.':recipes.length>=MAX_RECIPES?'Your library is full. Use an existing name to update that recipe.':'Keep these steps in your library. Save up to 12 named recipes.'}</p>
          </>}
        </div>}
        {finished && preview && <>
          <div className="auto-code-tabs" aria-label="Recipe view">
            <button className="auto-button subtle" aria-pressed={tab==='python'} onClick={()=>setTab('python')}>Python</button>
            <button className="auto-button subtle" aria-pressed={tab==='json'} onClick={()=>setTab('json')}>JSON</button>
          </div>
          <p className="auto-code-hint">Read-only · Scroll to inspect the full {tab==='python'?'Python':'recipe'}</p>
          <pre className="auto-code" tabIndex={0} aria-label={tab==='python'?'Generated Python':'JSON recipe'}><code>{tab==='python'?preview.code:JSON.stringify(preview.recipe,null,2)}</code></pre>
          <div className="auto-downloads">
            <button className="auto-button subtle" onClick={()=>save('SYN-001_synthetic_recipe.json',JSON.stringify(preview.recipe,null,2))}><Download size={14}/>Recipe</button>
            <button className="auto-button subtle" onClick={()=>save('SYN-001_synthetic_summary.py',preview.code,'text/x-python')}><Code2 size={15}/>Python</button>
            <button className="auto-button subtle" disabled={!!pending} onClick={()=>{setFinished(false);setRecording(true);setApproval(undefined)}}>Edit steps</button>
          </div>
        </>}
        {recording && !!steps.length && <button className="auto-button subtle" onClick={()=>{setSteps(previous=>previous.slice(0,-1));setError('')}}>Undo last step</button>}
      </section>
    </div>

    {(history.length>0||runError||pending==='run') && <section className="panel auto-card auto-results">
      <div className="auto-heading"><div><div className="auto-kicker"><Check size={15}/> Execution history</div><h2>Run output</h2></div>
        {history.length>0 && <label>Run <select value={receiptId} disabled={!!pending} onChange={event=>{setReceiptId(event.target.value);setRunError('')}}>
          {!receipt && <option value="">Choose a previous run</option>}{history.map(item=><option value={item.id} key={item.id}>{item.input} · {item.state} · {new Date(item.started_at).toLocaleString()} · {item.id.slice(0,8)}</option>)}</select></label>}
      </div>
      {runError && <div role="alert" className="auto-alert"><span><strong>Run did not complete.</strong> {runError}</span><button className="auto-button subtle" onClick={()=>{setRunError('');setApproval(undefined);setRetry(previous=>previous+1)}}>Reload preview</button></div>}
      {pending==='run' ? <p role="status">Running the approved Python recipe…</p> : receipt && <>
        <p role="status" className="auto-receipt-status" data-state={receipt.state}><strong>{receipt.state}</strong> <span>· {receipt.input} · {receipt.input_rows} input rows{receipt.output_rows===null?'':', '+receipt.output_rows+' output rows'}</span></p>
        <p className="auto-run-identity">{receipt.recipe.name} · Run {receipt.id.slice(0,8)} · Recipe v{receipt.recipe.version}</p>
        {receipt.state==='Succeeded' && receipt.output_rows===0 && <p className="auto-empty">No rows matched this recipe. The summary CSV contains only the column headers.</p>}
        {receipt.state==='Succeeded' && receipt.output_columns && receipt.output_data && <RunoffTable name="Executed output" data={{columns:receipt.output_columns,rows:receipt.output_data}}/>}
        {(receipt.error||receipt.stderr) && <p role="alert" className="auto-alert">{receipt.error||receipt.stderr}</p>}
        <details className="auto-log"><summary>Execution log</summary>
          <p>Approved {new Date(receipt.approval.at).toLocaleString()} · Started {new Date(receipt.started_at).toLocaleString()}{receipt.ended_at?' · Ended '+new Date(receipt.ended_at).toLocaleString():''}{receipt.exit_code!==undefined && receipt.exit_code!==null?' · Python exit '+receipt.exit_code:''}</p>
          {receipt.stdout && <pre>{receipt.stdout}</pre>}{receipt.stderr && <pre>{receipt.stderr}</pre>}
        </details>
        <div className="auto-downloads">
          {receipt.state==='Succeeded' && <a className="auto-button" href={ROOT+'/history/'+session+'/'+receipt.id+'/output'} download><Download size={15}/>Summary CSV</a>}
          <button className="auto-button subtle" onClick={()=>save('SYN-001_synthetic_run_receipt.json',JSON.stringify(receipt,null,2))}><Download size={15}/>Run receipt</button>
          <a className="auto-button subtle" href={ROOT+'/history/'+session+'/'+receipt.id+'/recipe'} download><Download size={14}/>Executed recipe</a>
          {(receipt.snapshot_available||receipt.state==='Succeeded') && <>
            <a className="auto-button subtle" href={ROOT+'/history/'+session+'/'+receipt.id+'/python'} download><Code2 size={15}/>Executed Python</a>
            <a className="auto-button subtle" href={ROOT+'/history/'+session+'/'+receipt.id+'/input'} download><FileSpreadsheet size={15}/>Run input CSV</a>
          </>}
        </div>
      </>}
    </section>}
  </section>
}
