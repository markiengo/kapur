import React, {useEffect, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter, Link, useLocation} from 'react-router-dom'
import {AnimatePresence, MotionConfig, motion, useReducedMotion} from 'motion/react'
import {ArrowRight, ArrowUpRight, BookOpen, GitCompareArrows, LayoutGrid, Workflow, Layers3, ChevronRight, HelpCircle, X, FolderOpen, Check, FileText} from 'lucide-react'
import Knowledge from './Knowledge'
import Changes from './Changes'
import Automation from './Automation'
import {MetricBars, type MetricPair} from './Analytics'
import '@fontsource-variable/manrope'
import '@fontsource-variable/geist-mono'
import './style.css'
import './controls.css'
import './workbench.css'
import './refinement.css'
import './analytics.css'
import './workflow-help.css'
import './showcase.css'

const demos = [
  {path:'/changes', name:'Review revisions', icon:GitCompareArrows, component:Changes, color:'peach', title:'Review revisions', description:'Find old values in a report after calculations change.', problem:'The calculations changed. The report may still show old values.', solution:'Compare three prepared documents: original calculations, revised calculations, and the report. The app points to the exact old passage and shows the new value. A person updates the report outside this app.', input:'Baseline calculation results (v1), revised calculation results (v2), and a written report', output:'Review pass-on with source references', steps:['Compare the three columns in the prepared example. Select a value to inspect its source.','Review any report values that are still old or cannot be checked.','Flag follow-ups or record a dismissal reason. Download the pass-on for the report author.']},
  {path:'/knowledge', name:'Find project guidance', icon:BookOpen, component:Knowledge, color:'mint', title:'Find project guidance', description:'Ask the documents and check the passages behind each answer.', problem:'Searching technical documents takes time. Old versions can mislead.', solution:'Ask about the 10 sample documents (D1–D10). Nine are current; D2 v1 is superseded by D3 v2. Answers quote exact supporting passages or explain when none supports the answer.', input:'Ten synthetic project documents with revision labels', output:'Cited passages from current documents', steps:['Choose a topic and try a suggested question, or enter a complete question of your own.','Open a citation to verify the wording and revision. A refusal means the sample library cannot support that question.','Reopen an earlier question to see its answer again, or download that answer with its source evidence.']},
  {path:'/automation', name:'Automate a report', icon:Workflow, component:Automation, color:'lilac', title:'Automate a report', description:'Record repeatable work, approve it, and inspect the run log.', problem:'Repeating engineering tasks by hand makes it hard to track what ran.', solution:'Record table steps. Review the Python they produce, approve before running, then check the audit log.', input:'Two prepared runoff CSV exports', output:'Reusable recipe and summary CSV', steps:['Recording means clicking the steps in the table here. It is not a screen recording, and it records only the steps, not your screen.','Check the preview and generated Python. Save the recipe if you want to reuse the steps later.','Switch to Export B, check the preview, then approve and run. Download the summary CSV.']},
]

function Overview(){
  const [snapshot,setSnapshot]=useState<MetricPair[]>([])
  const [snapshotError,setSnapshotError]=useState(false)
  useEffect(()=>{
    const controller=new AbortController()
    fetch('/api/changes/inputs/baseline',{signal:controller.signal})
      .then(response=>{if(!response.ok)throw new Error('Calculation preview unavailable');return response.json()})
      .then((packet:{baseline:{rows:{anchor:string;metric:string;event:string;value:string;unit:string}[]};revised:{rows:{anchor:string;value:string}[]}})=>{
        setSnapshot(packet.baseline.rows.filter(row=>row.anchor==='row-1'||row.anchor==='row-3').map(row=>({label:row.metric,before:Number(row.value),after:Number(packet.revised.rows.find(item=>item.anchor===row.anchor)?.value??row.value),unit:row.unit})))
      }).catch(()=>{if(!controller.signal.aborted)setSnapshotError(true)})
    return ()=>controller.abort()
  },[])
  return <div className="overview-layout">
    <section className="overview-workflows" aria-label="Engineering workflows">
      <div className="section-heading"><h2>Choose a workflow</h2><span>Example files are ready</span></div>
      {demos.map(({icon:Icon,...demo},index)=><Link className={'workflow-card '+demo.color} to={demo.path} key={demo.path}>
        <div className="workflow-art" aria-hidden="true">
          {index===0 ? <div className="revision-art"><div className="paper-sheet"><FileText size={20}/><i/><i/><i/><span>v1</span></div><div className="paper-sheet"><FileText size={20}/><i/><i/><i/><span>v2 <Check size={12}/></span></div></div> : index===1 ? <div className="guidance-art"><BookOpen size={58} strokeWidth={1.1}/><span><Check size={12}/> Source included</span></div> : <div className="recipe-art"><span>Filter rows <Check size={13}/></span><span>Choose columns <Check size={13}/></span><span>Export summary <ArrowRight size={13}/></span></div>}
        </div>
        <div className="workflow-copy"><div className="workflow-number">Demo 0{index+1}<Icon size={16}/></div><h3>{demo.name}</h3><p>{demo.description}</p><span className="workflow-cta">{index===0?"Compare report values":index===1?"Search the documents":"Record a table workflow"}<ArrowRight size={16}/></span></div>
      </Link>)}
    </section>
    <aside className="overview-aside">
      <section className="project-card model-snapshot"><div className="snapshot-title"><span className="project-symbol"><Layers3 size={24}/></span><span className="quiet-label">Prepared calculation results</span></div><h2>Project snapshot</h2><p>Cedar Creek / Basin B-01 · SYN-001</p>{snapshot.length ? <MetricBars compact items={snapshot}/> : <p role="status">{snapshotError?'Open the revision workflow to inspect the calculation results.':'Loading calculation values…'}</p>}<p className="analytics-note">Peak outflow is the highest flow rate (cfs). Storage volume is the water held (ft³). Each bar starts at zero and uses the scale shown beside its value.</p><Link className="snapshot-link" to="/changes">Inspect these revisions <ArrowUpRight size={16}/></Link></section>
      <section className="start-note"><h2>Start with a revision</h2><p>Calculation results have changed. Does the report still quote the right values?</p><Link to="/changes">Review the example <ArrowRight size={16}/></Link></section>
      <p className="prototype-note">A demonstration with fictional project data. Each workflow can be reset and explored again.</p>
    </aside>
  </div>
}

function App(){
  const [help,setHelp] = useState(false)
  const helpPanel = useRef<HTMLElement>(null)
  const helpTrigger = useRef<HTMLButtonElement>(null)
  const {pathname} = useLocation()
  const reducedMotion = useReducedMotion()
  const active = demos.find(demo => demo.path === pathname)
  const Demo = active?.component
  useEffect(()=>{setHelp(false); window.scrollTo({top:0,behavior:'instant'}); document.getElementById('page-title')?.focus({preventScroll:true})},[pathname])
  useEffect(()=>{
    if (help) helpPanel.current?.focus()
  },[help])
  function toggleHelp(trigger:HTMLButtonElement){
    helpTrigger.current = trigger
    setHelp(!help)
  }
  function closeHelp(){
    setHelp(false)
    helpTrigger.current?.focus()
  }
  return <div className="frame">
    <a className="skip-link" href="#main">Skip to workspace</a>
    <header className="app-header"><Link to="/" className="brand"><Layers3 size={27} strokeWidth={1.6}/><span>kapur<span className="brand-divider"/> <small>Engineering lab</small></span></Link>
      <nav className="top-nav" aria-label="Workspace"><Link aria-current={active ? undefined : 'page'} to="/"><span className="nav-label"><LayoutGrid size={15}/>Overview</span>{!active && <motion.span className="nav-selection" layoutId="nav-selection" aria-hidden="true" transition={{duration:.24,ease:[.22,1,.36,1]}}/>}</Link>{demos.map(({path,name,icon:Icon})=><Link key={path} aria-current={active?.path === path ? 'page' : undefined} to={path}><span className="nav-label"><Icon size={15}/>{name}</span>{active?.path===path && <motion.span className="nav-selection" layoutId="nav-selection" aria-hidden="true" transition={{duration:.24,ease:[.22,1,.36,1]}}/>}</Link>)}</nav>
      <div className="header-end"><span className="local-label"><span className="live-dot"/>Synthetic demo data</span><span className="workspace-avatar" aria-label="Kapur workspace">K</span></div>
    </header>
    <aside className="sidebar"><nav aria-label="Workspace sections"><Link to="/" aria-label="Project overview" title="Project overview" data-label="Overview" aria-current={!active?'page':undefined}><LayoutGrid size={21}/></Link>{demos.map(({path,name,icon:Icon,color})=><Link className={color} key={path} to={path} aria-label={name} title={name} data-label={name} aria-current={active?.path===path?'page':undefined}><Icon size={21}/></Link>)}</nav><button className="rail-help" aria-label="How to use this workspace" aria-expanded={help} aria-controls={help ? 'workflow-help' : undefined} onClick={event=>toggleHelp(event.currentTarget)}><HelpCircle size={21}/></button></aside>
    <main className="workspace" id="main" tabIndex={-1}>
      <div className="topline"><span><Link to="/"><FolderOpen size={14}/>Projects</Link><ChevronRight size={13}/>Cedar Creek<span className="project-id">SYN-001</span></span><span className="sample">Example workspace</span></div>
      <header className="page-head"><div><h1 id="page-title" tabIndex={-1}>{active?.title ?? 'Cedar Creek workbench'}</h1><p>{active?.description ?? 'Three working prototypes for Kapur, built on synthetic data.'}</p></div>{active && <button className="help-button" aria-expanded={help} aria-controls={help ? 'workflow-help' : undefined} onClick={event=>toggleHelp(event.currentTarget)}><HelpCircle size={16}/>How it works</button>}</header>
      {active && <section className={'product-context '+active.color} aria-label="Problem and solution"><div><h2>Problem</h2><p>{active.problem}</p></div><div><h2>What this demo does</h2><p>{active.solution}</p></div></section>}
      {help && <section id="workflow-help" ref={helpPanel} tabIndex={-1} className="workspace-help" aria-label="Workflow help" onKeyDown={event=>{if(event.key==='Escape')closeHelp()}}>
        <div className="section-heading"><h2>{active ? 'Try it on Cedar Creek' : 'Explore the engineering lab'}</h2><button aria-label="Close help" onClick={closeHelp}><X size={18}/></button></div>
        {active ? <><dl className="workflow-help-facts"><div><dt>What you start with</dt><dd>{active.input}</dd></div><div><dt>What you get</dt><dd>{active.output}</dd></div></dl>
          <ol>{active.steps.map((step,index)=><li key={step}><span>{index+1}</span>{step}</li>)}</ol></> :
          <ul className="workflow-help-links">{demos.map(demo=><li key={demo.path}><Link to={demo.path}>{demo.name}</Link>{demo.description}</li>)}</ul>}
      </section>}
      <AnimatePresence mode="wait" initial={false}><motion.div key={pathname} className="route-content" initial={{opacity:0,y:reducedMotion?0:6}} animate={{opacity:1,y:0}} exit={{opacity:0,y:reducedMotion?0:-4}} transition={{duration:reducedMotion?0:.18,ease:[.22,1,.36,1]}}>{Demo ? <Demo/> : <Overview/>}</motion.div></AnimatePresence>
      <footer className="project-foot"><span>Kapur Engineering Lab</span><span>Synthetic demo data</span></footer>
    </main>
  </div>
}
createRoot(document.getElementById('root')!).render(<BrowserRouter><MotionConfig reducedMotion="user"><App/></MotionConfig></BrowserRouter>)
