export type Section = {anchor: string; heading: string; passage: string}
export type Document = {id: string; family: string; title: string; revision: string; status: 'current' | 'superseded'; replacement: string | null; synthetic: true; sections: Section[]}
export type Citation = {documentId: string; revision: string; title: string; status: 'current'; anchor: string; section: string; text: string}
export type Answer = {
  status: 'supported' | 'unsupported'; question: string; citations: Citation[]; message: string | null
  engine: 'Extractive answering'; corpusFingerprint: string; synthetic: true
  runId: string; completedAt: string; corpusSnapshot: string; corpusSnapshotFingerprint: string
  actions: {action: 'find_answer'; question: string; at: string}[]
}
export type Library = {documents: Document[]; corpusFingerprint: string; engine: 'Extractive answering'}
export type AnswerState = {kind: 'idle'} | {kind: 'pending'; question: string} |
  {kind: 'error'; question: string; message: string} | {kind: 'complete'; answer: Answer}
export const conversationLimit = 20
export type Conversation = {version: 1; turns: Answer[]; selectedId: string | null; question: string}

export function parseConversation(value: unknown): Conversation {
  if (isRecord(value) && value.version === 1) {
    if (!Array.isArray(value.turns) || value.turns.length > conversationLimit ||
      typeof value.question !== 'string' || value.question.length > 400 ||
      !(value.selectedId === null || typeof value.selectedId === 'string')) throw new Error('Invalid saved conversation')
    const turns = value.turns.map(parseAnswer)
    if (new Set(turns.map(turn => turn.runId)).size !== turns.length ||
      value.selectedId !== null && !turns.some(turn => turn.runId === value.selectedId)) throw new Error('Invalid saved selection')
    return {version: 1, turns, selectedId: value.selectedId, question: value.question}
  }
  const answer = parseAnswer(value)
  return {version: 1, turns: [answer], selectedId: answer.runId, question: answer.question}
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isSection(value: unknown): value is Section {
  return isRecord(value) && typeof value.anchor === 'string' && typeof value.heading === 'string' && typeof value.passage === 'string'
}

function isDocument(value: unknown): value is Document {
  return isRecord(value) && typeof value.id === 'string' && typeof value.family === 'string' &&
    typeof value.title === 'string' && typeof value.revision === 'string' && value.synthetic === true &&
    (value.status === 'current' || value.status === 'superseded') &&
    (value.replacement === null || typeof value.replacement === 'string') &&
    Array.isArray(value.sections) && value.sections.every(isSection)
}

function isCitation(value: unknown): value is Citation {
  return isRecord(value) && typeof value.documentId === 'string' && typeof value.revision === 'string' &&
    typeof value.title === 'string' && value.status === 'current' && typeof value.anchor === 'string' &&
    typeof value.section === 'string' && typeof value.text === 'string'
}

function isAction(value: unknown): value is Answer['actions'][number] {
  return isRecord(value) && value.action === 'find_answer' && typeof value.question === 'string' && typeof value.at === 'string'
}

function isFingerprint(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}

export function parseDocuments(value: unknown): Document[] {
  if (!Array.isArray(value) || !value.every(isDocument) || new Set(value.map(document => document.id)).size !== value.length) {
    throw new Error('The document library returned invalid source data. Retry loading the library.')
  }
  return value
}

export function parseLibrary(value: unknown): Library {
  if (!isRecord(value) || !isFingerprint(value.corpusFingerprint) || value.engine !== 'Extractive answering') {
    throw new Error('The document library returned invalid source data. Retry loading the library.')
  }
  return {documents: parseDocuments(value.documents), corpusFingerprint: value.corpusFingerprint, engine: value.engine}
}

export function answerDocuments(answer: Answer): Document[] {
  return parseDocuments(JSON.parse(answer.corpusSnapshot))
}

export function parseAnswer(value: unknown): Answer {
  const message = 'The answer service returned invalid evidence. Select Find answer to try again.'
  if (!isRecord(value) || typeof value.question !== 'string' || !value.question.trim() ||
    value.engine !== 'Extractive answering' || value.synthetic !== true ||
    !isFingerprint(value.corpusFingerprint) || !isFingerprint(value.corpusSnapshotFingerprint) ||
    typeof value.runId !== 'string' || !value.runId || typeof value.completedAt !== 'string' ||
    !Number.isFinite(Date.parse(value.completedAt)) || typeof value.corpusSnapshot !== 'string' ||
    !Array.isArray(value.citations) || !value.citations.every(isCitation) ||
    !Array.isArray(value.actions) || !value.actions.every(isAction) || value.actions.length !== 1 ||
    value.actions[0].question !== value.question || value.actions[0].at !== value.completedAt ||
    !(value.status === 'supported' && value.citations.length > 0 && (value.message === null || typeof value.message === 'string') ||
      value.status === 'unsupported' && value.citations.length === 0 && typeof value.message === 'string')) {
    throw new Error(message)
  }
  const documents = parseDocuments(JSON.parse(value.corpusSnapshot))
  for (const citation of value.citations) {
    const document = documents.find(item => item.id === citation.documentId)
    const section = document?.sections.find(item => item.anchor === citation.anchor)
    if (document?.status !== 'current' || document.title !== citation.title || document.revision !== citation.revision ||
      section?.heading !== citation.section || section.passage !== citation.text) throw new Error(message)
  }
  return {
    status: value.status, question: value.question, citations: value.citations, message: value.message,
    engine: value.engine, corpusFingerprint: value.corpusFingerprint, synthetic: value.synthetic,
    runId: value.runId, completedAt: value.completedAt, corpusSnapshot: value.corpusSnapshot,
    corpusSnapshotFingerprint: value.corpusSnapshotFingerprint, actions: value.actions,
  }
}
