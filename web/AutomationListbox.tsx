import type {ComponentProps} from 'react'
import Listbox from './Listbox'

export default function AutomationListbox(props:Omit<ComponentProps<typeof Listbox>,'variant'>){
  return <Listbox {...props} variant="automation"/>
}
