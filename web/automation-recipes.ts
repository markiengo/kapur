export const columns = ['basin_id','scenario','storm_event','peak_outflow_cfs','storage_volume_ft3'] as const
export type Column = typeof columns[number]
export type Step = {op:'filter';column:'scenario'|'storm_event';value:string} | {op:'select';columns:Column[]} | {op:'sort';column:'basin_id'}
export type SavedRecipe = {id:string;name:string;steps:Step[];updatedAt:string}
export const LIBRARY_KEY = 'kapur.automation.recipes'
export const MAX_RECIPES = 12
export const DEFAULT_RECIPE_NAME = '10-year proposed runoff summary'
export const DEFAULT_RECIPE_STEPS:Step[] = [
  {op:'filter',column:'scenario',value:'proposed'},
  {op:'filter',column:'storm_event',value:'10-year'},
  {op:'select',columns:['basin_id','peak_outflow_cfs','storage_volume_ft3']},
  {op:'sort',column:'basin_id'},
]
export const BUNDLED_RECIPE_ID = '00000000-0000-4000-8000-000000000001'
const bundledRecipe:SavedRecipe = {id:BUNDLED_RECIPE_ID,name:DEFAULT_RECIPE_NAME,steps:DEFAULT_RECIPE_STEPS,updatedAt:''}
const MAX_STORAGE_LENGTH = 64 * 1024
const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i

function isRecord(value:unknown):value is Record<string,unknown> {
  return !!value && typeof value==='object' && !Array.isArray(value)
}

function hasKeys(value:Record<string,unknown>, keys:string[]) {
  return Object.keys(value).length===keys.length && keys.every(key=>key in value)
}

function isColumn(value:unknown):value is Column {
  return columns.some(column=>column===value)
}

export function isSteps(value:unknown):value is Step[] {
  if (!Array.isArray(value) || value.length>16) return false
  let available:readonly Column[] = columns
  for (const step of value) {
    if (!isRecord(step)) return false
    if (step.op==='select') {
      if (!hasKeys(step,['op','columns']) || !Array.isArray(step.columns) || !step.columns.length ||
        step.columns.length>5 || new Set(step.columns).size!==step.columns.length ||
        !step.columns.every((column):column is Column=>isColumn(column) && available.includes(column))) return false
      available = step.columns
    } else if (step.op==='sort') {
      if (!hasKeys(step,['op','column']) || step.column!=='basin_id' || !available.includes(step.column)) return false
    } else if (step.op==='filter') {
      if (!hasKeys(step,['op','column','value']) || !isColumn(step.column) || !available.includes(step.column) ||
        typeof step.value!=='string' || !(step.column==='scenario' ? ['proposed','existing'].includes(step.value) :
          step.column==='storm_event' && ['10-year','100-year'].includes(step.value))) return false
    } else return false
  }
  return true
}

export function recipeName(name:string) {
  return name.trim().replace(/\s+/g,' ')
}

export function readRecipeLibrary():{recipes:SavedRecipe[];notice:string} {
  const recovery = 'Some saved recipes could not be read. Valid recipes are still available; record and save a recipe to continue.'
  try {
    const raw = localStorage.getItem(LIBRARY_KEY)
    if (!raw) return {recipes:[bundledRecipe],notice:''}
    if (raw.length>MAX_STORAGE_LENGTH) return {recipes:[],notice:recovery}
    const stored:unknown = JSON.parse(raw)
    if (!isRecord(stored) || !hasKeys(stored,['version','recipes']) || stored.version!==1 || !Array.isArray(stored.recipes)) {
      return {recipes:[],notice:recovery}
    }
    const recipes:SavedRecipe[] = []
    for (const item of stored.recipes.slice(0,MAX_RECIPES)) {
      if (!isRecord(item) || !hasKeys(item,['id','name','steps','updatedAt']) ||
        typeof item.id!=='string' || !uuid.test(item.id) ||
        typeof item.name!=='string' || !recipeName(item.name) || item.name.length>80 ||
        !isSteps(item.steps) || !item.steps.length ||
        typeof item.updatedAt!=='string' || item.updatedAt.length>30 || (item.updatedAt!=='' && !Number.isFinite(Date.parse(item.updatedAt)))) continue
      const name = recipeName(item.name)
      if (recipes.some(recipe=>recipe.id===item.id || recipe.name.toLowerCase()===name.toLowerCase())) continue
      recipes.push({id:item.id,name,steps:item.steps,updatedAt:item.updatedAt})
    }
    return {recipes,notice:recipes.length===stored.recipes.length?'':recovery}
  } catch {
    return {recipes:[],notice:recovery}
  }
}

export function writeRecipeLibrary(recipes:SavedRecipe[]) {
  const value = JSON.stringify({version:1,recipes})
  if (recipes.length>MAX_RECIPES || value.length>MAX_STORAGE_LENGTH) throw new Error('The recipe library is full. Update an existing recipe to keep your changes.')
  try {
    localStorage.setItem(LIBRARY_KEY,value)
  } catch {
    throw new Error('Your browser could not save this recipe. Your current steps are still available; download the recipe to keep a copy.')
  }
}
