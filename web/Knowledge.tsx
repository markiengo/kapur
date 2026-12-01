import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {useReducedMotion} from 'motion/react'
import {ProgressRing} from './Analytics'
import { ArrowRight, BookOpen, Download, FileText, Info, Link2, MessageSquare, RotateCcw, X } from 'lucide-react'
import {answerDocuments, conversationLimit, parseAnswer, parseConversation, parseLibrary} from './knowledge-data'
import type {Answer, AnswerState, Document, Library} from './knowledge-data'
import './knowledge.css'

type Source = {kind: 'library'; id: string} | {kind: 'citation'; document: Document; anchor: string}
const storageKey = 'kapur:knowledge:answer'
const categories = [
  {name: 'Review & issue', questions: [
    'What should I check before issuing a drainage report?',
    'Can the preparer alone complete the document review?',
    'What source version information must a review record include?',
    'What should I inspect and record when reviewing a flagged passage?',
  ]},
  {name: 'Calculations & models', questions: [
    'What should a calculation handoff include?',
    'Which fields should a model revision register record?',
    'Which fields identify a result in the model export?',
    'What happens when two values have incompatible units?',
    'What does the human approve before replaying a summary task?',
    'What does a successful summary replay produce?',
  ]},
  {name: 'Getting started', questions: [
    'What does the Cedar Creek project cover?',
    'Which basin is covered by the revision-comparison source packet?',
    'Which demo workflow should a new engineer choose?',
    'What are the guidance search limits?',
    'What is the legally permitted discharge limit for this site?',
  ]},
]
const proofQuestions = [
  {label:'A replaced document', question:'Can the preparer alone complete the document review?'},
  {label:'Register fields', question:'Which fields should a model revision register record?'},
  {label:'A question the documents cannot answer', question:'What is the legally permitted discharge limit for this site?'},
]

function readSaved(): {result: AnswerState; turns: Answer[]; question: string} {
  let savedQuestion = ''
  try {
    const saved = sessionStorage.getItem(storageKey)
    if (!saved) return {result: {kind: 'idle'}, turns: [], question: ''}
    const value: unknown = JSON.parse(saved)
    if (typeof value === 'object' && value !== null && 'question' in value && typeof value.question === 'string') savedQuestion = value.question.slice(0, 400)
    const conversation = parseConversation(value)
    const answer = conversation.turns.find(turn => turn.runId === conversation.selectedId)
    return {result: answer ? {kind: 'complete', answer} : {kind: 'idle'}, turns: conversation.turns, question: conversation.question}
  } catch {
    return {result: {kind: 'error', question: savedQuestion, message: 'The saved answer could not be verified. Select a question and Find answer to restore current evidence.'}, turns: [], question: savedQuestion}
  }
}

function saveConversation(turns: Answer[], selectedId: string | null, question: string) {
  try {
    if (turns.length || question) sessionStorage.setItem(storageKey, JSON.stringify({version: 1, turns, selectedId, question}))
    else sessionStorage.removeItem(storageKey)
    return true
  } catch {
    return false
  }
}

export default function Knowledge() {
  const [saved] = useState(readSaved)
  const [result, setResult] = useState(saved.result)
  const [turns, setTurns] = useState(saved.turns)
  const [question, setQuestion] = useState(saved.question)
  const [category, setCategory] = useState(0)
  const [inspectSnapshot, setInspectSnapshot] = useState(false)
  const [library, setLibrary] = useState<Library | null>(null)
  const [libraryError, setLibraryError] = useState<string | null>(null)
  const [storageError, setStorageError] = useState(false)
  const [downloaded, setDownloaded] = useState('')
  const [selected, setSelected] = useState<Source | null>(null)
  const request = useRef<AbortController | null>(null)
  const libraryRequest = useRef<AbortController | null>(null)
  const sourceTrigger = useRef<HTMLElement | null>(null)
  const sourceTriggerId = useRef<string | null>(null)
  const libraryButtons = useRef(new Map<string, HTMLButtonElement>())
  const close = useRef<HTMLButtonElement | null>(null)
  const input = useRef<HTMLTextAreaElement | null>(null)
  const answerPanel = useRef<HTMLElement | null>(null)
  const sourcePanel = useRef<HTMLElement | null>(null)
  const focusAnswer = useRef(false)
  const reducedMotion = useReducedMotion()

  async function loadLibrary() {
    libraryRequest.current?.abort()
    const controller = new AbortController()
    libraryRequest.current = controller
    setLibraryError(null)
    setLibrary(null)
    try {
      const response = await fetch('/api/knowledge/documents', {signal: controller.signal})
      if (!response.ok) throw new Error('Unable to load the document library. Retry to reconnect.')
      const loaded = parseLibrary(await response.json())
      if (libraryRequest.current === controller) setLibrary(loaded)
    } catch (error) {
      if (libraryRequest.current === controller && !controller.signal.aborted) {
        setLibraryError(error instanceof Error ? error.message : 'Unable to load the document library.')
      }
    } finally {
      if (libraryRequest.current === controller) libraryRequest.current = null
    }
  }

  useEffect(() => {
    void loadLibrary()
    return () => {
      libraryRequest.current?.abort()
      libraryRequest.current = null
      request.current?.abort()
      request.current = null
    }
  }, [])

  const answer = result.kind === 'complete' ? result.answer : null
  const pending = result.kind === 'pending'
  const staleAnswer = Boolean(answer && library && answer.corpusFingerprint !== library.corpusFingerprint)
  const visibleAnswer = answer && library && (!staleAnswer || inspectSnapshot) ? answer : null
  const document = selected?.kind === 'citation' ? selected.document : library?.documents.find(item => item.id === selected?.id)
  const selectedAnchor = selected?.kind === 'citation' ? selected.anchor : undefined
  useEffect(()=>{
    if(!visibleAnswer || !focusAnswer.current)return
    focusAnswer.current=false
    answerPanel.current?.focus({preventScroll:true})
    answerPanel.current?.scrollIntoView({behavior:reducedMotion?'instant':'smooth',block:'nearest'})
  },[visibleAnswer,reducedMotion])
  useEffect(() => {
    if (!document) return
    close.current?.focus({preventScroll: true})
    sourcePanel.current?.scrollIntoView({behavior: reducedMotion ? 'instant' : 'smooth', block: 'nearest'})
  }, [document, selectedAnchor, reducedMotion])

  function dismissSource() {
    setSelected(null)
    const trigger = sourceTrigger.current
    const id = sourceTriggerId.current
    requestAnimationFrame(() => {
      const target = trigger?.isConnected ? trigger : id ? libraryButtons.current.get(id) : null
      target?.focus()
    })
  }

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = question.trim()
    if (!trimmed || request.current || !library) return
    const controller = new AbortController()
    request.current = controller
    setResult({kind: 'pending', question: trimmed})
    setDownloaded('')
    setStorageError(!saveConversation(turns, null, trimmed))
    setSelected(null)
    setInspectSnapshot(false)
    try {
      const response = await fetch('/api/knowledge/answer', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({question: trimmed}),
        signal: controller.signal,
      })
      if (!response.ok) throw new Error('The answer service did not respond. Select Find answer to try again.')
      const completed = parseAnswer(await response.json())
      if (request.current !== controller) return
      if (completed.question !== trimmed) throw new Error('The answer service returned a different question. Select Find answer to try again.')
      setLibrary({documents: answerDocuments(completed), corpusFingerprint: completed.corpusFingerprint, engine: completed.engine})
      focusAnswer.current=true
      setResult({kind: 'complete', answer: completed})
      const nextTurns = [...turns, completed].slice(-conversationLimit)
      setTurns(nextTurns)
      setStorageError(!saveConversation(nextTurns, completed.runId, trimmed))
    } catch (error) {
      if (request.current === controller && !controller.signal.aborted) {
        setResult({kind: 'error', question: trimmed, message: error instanceof Error ? error.message : 'The answer service did not respond. Select Find answer to try again.'})
      }
    } finally {
      if (request.current === controller) {
        request.current = null
      }
    }
  }

  function reset() {
    request.current?.abort()
    request.current = null
    setStorageError(!saveConversation([], null, ''))
    setTurns([])
    setQuestion('')
    setResult({kind: 'idle'})
    setDownloaded('')
    setSelected(null)
    setInspectSnapshot(false)
    focusAnswer.current = false
    if (libraryError || staleAnswer) void loadLibrary()
    requestAnimationFrame(() => input.current?.focus())
  }

  function openTurn(turn: Answer) {
    setDownloaded('')
    setResult({kind: 'complete', answer: turn})
    setQuestion(turn.question)
    setSelected(null)
    setInspectSnapshot(false)
    focusAnswer.current = true
    setStorageError(!saveConversation(turns, turn.runId, turn.question))
  }

  function cancel() {
    request.current?.abort()
    request.current = null
    setResult({kind: 'idle'})
    requestAnimationFrame(() => input.current?.focus())
  }

  function download() {
    if (!visibleAnswer) return
    const url = URL.createObjectURL(new Blob([JSON.stringify(visibleAnswer, null, 2)], {type: 'application/json'}))
    const link = window.document.createElement('a')
    link.href = url
    link.download = 'SYN-001_synthetic_knowledge_answer.json'
    link.click()
    setDownloaded('Downloaded: ' + link.download)
    setTimeout(() => setDownloaded(''), 6000)
    setTimeout(() => URL.revokeObjectURL(url), 500)
  }

  return <div className="knowledge-flow">
    <section className="panel knowledge-question" aria-labelledby="knowledge-question-heading">
      <div className="knowledge-title-row">
        <div><h2 id="knowledge-question-heading">Ask the project library</h2><p>Try a question about reviews, model exports, or project procedures.</p></div>
        <span className="knowledge-engine" aria-label="Extractive answering from current source passages" title="Extractive answering means each answer is a quote from the current documents; no AI writes it."><BookOpen size={14} aria-hidden="true"/> Answers from source passages</span>
      </div>
      <p className="knowledge-plain-mode">Answers come only from quoted passages. No AI writes the answers.</p>
      <form onSubmit={ask}>
        <label htmlFor="knowledge-input">Question</label>
        <div className="knowledge-input-row">
          <textarea id="knowledge-input" ref={input} value={question} maxLength={400} required disabled={pending} rows={3}
            aria-describedby="knowledge-query-help" placeholder="Type your question, or pick one below"
            onChange={event => setQuestion(event.target.value)}
            onKeyDown={event => {if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {event.preventDefault(); event.currentTarget.form?.requestSubmit()}}}/>
          <button className="knowledge-primary" disabled={pending || !question.trim() || !library}>
            {pending ? 'Searching…' : 'Find answer'} <ArrowRight size={16} aria-hidden="true"/>
          </button>
        </div>
        <p id="knowledge-query-help" className="knowledge-query-help">Include the subject in each question. Select an example to fill the box, then edit it or find the answer.</p>
      </form>
      <section className="knowledge-proof" aria-label="Try three proof questions"><h3>How it works · Try these three</h3><ol>{proofQuestions.map(item=><li key={item.label}><span>{item.label}</span><button type="button" disabled={pending} onClick={()=>{setQuestion(item.question);input.current?.focus()}}>{item.question}</button></li>)}</ol></section>
      <div className="knowledge-categories" aria-label="Question categories">
        {categories.map((item, index) => <button type="button" key={item.name} aria-pressed={category === index}
          disabled={pending} onClick={() => setCategory(index)}>{item.name}</button>)}
      </div>
      <div className="knowledge-examples">
        {categories[category].questions.map(example => <button className="knowledge-example" key={example} type="button" disabled={pending}
          onClick={() => {setQuestion(example); input.current?.focus()}}>{example}</button>)}
      </div>
      <details className="knowledge-glossary"><summary>Terms on this page</summary><dl><div><dt>Extractive answering</dt><dd>Answers are quotes from the documents; no AI writes them.</dd></div><div><dt>Source revision identifier</dt><dd>The exact version label, such as v2, so you know which source was used.</dd></div><div><dt>Superseded</dt><dd>An older version that was replaced and cannot support a current answer.</dd></div><div><dt>D3·v2</dt><dd>Document D3, version 2.</dd></div></dl></details>
    </section>

    <div className="knowledge-columns">
      <section className="panel knowledge-answer" aria-label="Answer" aria-busy={pending} ref={answerPanel} tabIndex={-1}>
        <div className="knowledge-title-row"><h2>{visibleAnswer ? 'Answer' : 'Your conversation'}</h2>
          {visibleAnswer && <button onClick={download} className="knowledge-quiet"><Download size={16} aria-hidden="true"/> Download answer</button>}
        </div>
        {downloaded && <p className="knowledge-download-status" role="status">{downloaded}</p>}
        {turns.length > 0 && <details className="knowledge-history" open={turns.length > 1}>
          <summary><MessageSquare size={15} aria-hidden="true"/> Saved questions <span>{turns.length} / {conversationLimit}</span></summary>
          <p>Latest {conversationLimit} answers saved in this browser tab. Select a question to inspect its evidence. Saved in this tab only — they won't be there in a new tab.</p>
          <ol aria-label="Saved questions">
            {turns.map((turn, index) => <li key={turn.runId}><button type="button" disabled={pending}
              aria-pressed={answer?.runId === turn.runId} aria-label={'Reopen question ' + (index + 1) + ': ' + turn.question}
              onClick={() => openTurn(turn)}><span>{index + 1}</span><strong>{turn.question}</strong>
              <small>{library && turn.corpusFingerprint !== library.corpusFingerprint ? 'Sources changed' : turn.status === 'supported' ? turn.citations.length + (turn.citations.length === 1 ? ' source passage' : ' source passages') : 'Not supported'}</small>
            </button></li>)}
          </ol>
        </details>}
        {staleAnswer && <div role="status" className="knowledge-empty"><Info size={21} aria-hidden="true"/><div><strong>The documents changed since your last answer.</strong><p>{inspectSnapshot ? 'You are viewing saved evidence. It is not current guidance.' : 'Select Find answer to search the current versions, or inspect the saved evidence.'}</p>
          {!inspectSnapshot && <button className="knowledge-quiet" onClick={() => {setInspectSnapshot(true); focusAnswer.current = true}}>Inspect saved snapshot</button>}
        </div></div>}
        {pending ? <div className="knowledge-pending"><p role="status">Searching the current documents…</p><button type="button" className="knowledge-quiet" onClick={cancel}>Cancel search</button></div> : result.kind === 'error' ?
          <p role="alert" className="knowledge-error">{result.message}</p> : staleAnswer && !inspectSnapshot ? null : visibleAnswer?.status === 'supported' ?
          <div className="knowledge-result"><p className="knowledge-asked">{visibleAnswer.question}</p>
            {visibleAnswer.citations.map((citation, index) => <div className="knowledge-passage" key={citation.documentId + citation.anchor}>
              <p>{citation.text}</p>
              <button className="knowledge-citation" aria-label={'Open citation ' + (index + 1) + ': ' + citation.section}
                onClick={event => {
                  const source = answerDocuments(visibleAnswer).find(item => item.id === citation.documentId)
                  if (!source) return
                  sourceTrigger.current = event.currentTarget
                  sourceTriggerId.current = null
                  setSelected({kind: 'citation', document: source, anchor: citation.anchor})
                }}>
                <Link2 size={14} aria-hidden="true"/> {citation.documentId} · {citation.revision} · {citation.section}
              </button>
            </div>)}
            {visibleAnswer.message && <div role="status" className="knowledge-empty knowledge-partial"><Info size={21} aria-hidden="true"/><strong>{visibleAnswer.message}</strong></div>}
          </div> : visibleAnswer ?
          <div><p className="knowledge-asked">{visibleAnswer.question}</p><div role="status" className="knowledge-empty"><Info size={21} aria-hidden="true"/><div><strong>{visibleAnswer.message}</strong>{visibleAnswer.message==='The demo documents do not support an answer.'&&<p>No passage supports this question as written. Try one of the suggested questions or browse the library topics.</p>}</div></div></div> :
          <div className="knowledge-start"><span><BookOpen size={28} strokeWidth={1.4}/></span><strong>An answer you can trace</strong><p>Ask a question above. The relevant passage appears here, with a link to the original document.</p></div>}
        {storageError && <p role="status" className="knowledge-error">Browser storage is unavailable. Download completed answers to keep your evidence.</p>}
        {(question || turns.length > 0 || result.kind === 'error' || pending) && <div className="knowledge-reset"><button className="knowledge-quiet" onClick={reset}><RotateCcw size={15} aria-hidden="true"/> Reset demo</button></div>}
      </section>

      <aside className="panel knowledge-library" ref={sourcePanel} aria-label={document ? 'Source inspector' : 'Document library'}
        onKeyDown={event => {if(event.key === 'Escape' && document) dismissSource()}}>
        {document ? <>
          <div className="knowledge-title-row"><h2>Source document</h2><button ref={close} className="knowledge-quiet" aria-label="Close source" onClick={dismissSource}><X size={18}/></button></div>
          <h3>{document.title.replace(/^Synthetic /,'')}</h3>
          <p id="knowledge-source-status" className="knowledge-source-meta">{document.id} · {document.revision} <span className={'knowledge-tag ' + document.status}>{document.status === 'current' ? selected?.kind === 'citation' && staleAnswer ? 'Current when saved' : 'Current' : 'Superseded'}</span></p>
          <p className="knowledge-source-label">Synthetic demonstration document{selected?.kind === 'citation' ? ' · Exact answer snapshot' : ''}</p>
          {document.replacement && <p className="knowledge-superseded">Superseded documents are excluded from answers. Superseded by {document.replacement}·{library?.documents.find(item=>item.id===document.replacement)?.revision}. <button className="knowledge-citation"
            onClick={() => {if (document.replacement) setSelected({kind: 'library', id: document.replacement})}}>Open current revision</button></p>}
          {document.sections.map(section => <section key={section.anchor}
            className={'knowledge-source-section' + (section.anchor === selectedAnchor ? ' highlighted' : '')}>
            <h4>{section.heading}</h4>
            {section.anchor === selectedAnchor ? <mark>{section.passage}</mark> : <p>{section.passage}</p>}
          </section>)}
        </> : <>
          <div className="knowledge-title-row"><h2>Document library</h2><span>{library ? library.documents.length + ' documents' : ''}</span></div>
          {library && <ProgressRing value={library.documents.filter(item=>item.status==='current').length} total={library.documents.length} label="Current documents" detail="Answers use current versions. Superseded versions remain available to inspect."/>}
          {libraryError ? <div role="alert" className="knowledge-error">{libraryError} <button className="knowledge-quiet" onClick={() => void loadLibrary()}>Retry</button></div> :
          library ? <ul className="knowledge-list">
            {library.documents.map(item => <li key={item.id}><button
              aria-label={'Open ' + item.id + ' ' + item.revision + ' ' + item.title}
              ref={button => {
                if (button) libraryButtons.current.set(item.id, button)
                else libraryButtons.current.delete(item.id)
              }}
              onClick={event => {sourceTrigger.current = event.currentTarget; sourceTriggerId.current = item.id; setSelected({kind: 'library', id:item.id})}}>
              <FileText size={17} aria-hidden="true"/><span><strong className={item.status==='superseded'?'knowledge-old-title':undefined}>{item.title.replace(/^Synthetic /,'')}</strong><small>{item.id} · {item.revision}</small></span>
              <span className={'knowledge-tag ' + item.status}>{item.status === 'current' ? 'Current' : 'Superseded'}</span>
            </button></li>)}
          </ul> : <p role="status">Loading documents…</p>}
        </>}
      </aside>
    </div>
  </div>
}
