import {useEffect, useId, useRef, useState} from 'react'
import {Check, ChevronDown} from 'lucide-react'

type Option = {value:string; label:string}
type Props = {label:string;value:string;options:Option[];onChange:(value:string)=>void;disabled?:boolean;variant?:'changes'|'automation'}
export default function Listbox({label,value,options,onChange,disabled=false,variant='changes'}:Props){
  const [open,setOpen]=useState(false)
  const root=useRef<HTMLDivElement>(null)
  const trigger=useRef<HTMLButtonElement>(null)
  const items=useRef<(HTMLButtonElement|null)[]>([])
  const id=useId()
  const current=options.findIndex(option=>option.value===value)
  const selected=variant==='changes'?Math.max(0,current):current
  const prefix=variant==='changes'?'cp-listbox':'auto-listbox'
  const rootClass=variant==='changes'?prefix+'-field':prefix
  const listId=id+(variant==='changes'?'-list':'-options')
  useEffect(()=>{
    if(!open)return
    const dismiss=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false)}
    document.addEventListener('pointerdown',dismiss)
    return ()=>document.removeEventListener('pointerdown',dismiss)
  },[open])
  function reveal(index:number){setOpen(true);requestAnimationFrame(()=>items.current[index]?.focus())}
  function choose(index:number){onChange(options[index].value);setOpen(false);requestAnimationFrame(()=>trigger.current?.focus())}
  return <div className={rootClass} ref={root}>
    <span id={id+'-label'} className={prefix+'-label'}>{label}</span>
    <button ref={trigger} type="button" className={prefix+'-trigger'} role="combobox" aria-labelledby={id+'-label'} aria-controls={listId} aria-expanded={open} aria-haspopup="listbox" disabled={disabled} onClick={()=>open?setOpen(false):reveal(Math.max(selected,0))} onKeyDown={event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();reveal(event.key==='ArrowDown'?Math.min(Math.max(selected,0)+1,options.length-1):Math.max(selected-1,0))}}}>
      <span>{options[selected]?.label ?? (variant==='automation'?'Choose an option':'')}</span><ChevronDown size={variant==='automation'?15:16} aria-hidden="true"/>
    </button>
    {open && <div id={listId} className={prefix+'-options'} role="listbox" aria-labelledby={id+'-label'}>
      {options.map((option,index)=><button key={option.value} ref={element=>{items.current[index]=element}} type="button" role="option" aria-selected={index===selected} className={prefix+'-option'} onClick={()=>choose(index)} onKeyDown={event=>{
        if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();items.current[(index+(event.key==='ArrowDown'?1:options.length-1))%options.length]?.focus()}
        if(event.key==='Home'){event.preventDefault();items.current[0]?.focus()}
        if(event.key==='End'){event.preventDefault();items.current[options.length-1]?.focus()}
        if(event.key==='Escape'){event.preventDefault();setOpen(false);trigger.current?.focus()}
        if(event.key==='Tab')setOpen(false)
      }}><span>{option.label}</span>{index===selected&&<Check size={15} aria-hidden="true"/>}</button>)}
    </div>}
  </div>
}
