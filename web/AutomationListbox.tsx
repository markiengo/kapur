import {useEffect, useId, useRef, useState} from 'react'
import {Check, ChevronDown} from 'lucide-react'

type Option = {value:string;label:string}
export default function AutomationListbox({label,value,options,onChange,disabled=false}:{label:string;value:string;options:Option[];onChange:(value:string)=>void;disabled?:boolean}){
  const id=useId()
  const [open,setOpen]=useState(false)
  const root=useRef<HTMLDivElement>(null)
  const trigger=useRef<HTMLButtonElement>(null)
  const choices=useRef<(HTMLButtonElement|null)[]>([])
  const current=options.findIndex(option=>option.value===value)
  useEffect(()=>{
    if(!open)return
    const close=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false)}
    document.addEventListener('pointerdown',close)
    return ()=>document.removeEventListener('pointerdown',close)
  },[open])
  function focusOption(index:number){setOpen(true);requestAnimationFrame(()=>choices.current[index]?.focus())}
  function select(index:number){onChange(options[index].value);setOpen(false);requestAnimationFrame(()=>trigger.current?.focus())}
  return <div className="auto-listbox" ref={root}>
    <span id={id+'-label'} className="auto-listbox-label">{label}</span>
    <button ref={trigger} type="button" className="auto-listbox-trigger" role="combobox" aria-labelledby={id+'-label'} aria-controls={id+'-options'} aria-haspopup="listbox" aria-expanded={open} disabled={disabled} onClick={()=>open?setOpen(false):focusOption(Math.max(current,0))} onKeyDown={event=>{
      if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();focusOption(event.key==='ArrowDown'?Math.min(Math.max(current,0)+1,options.length-1):Math.max(current-1,0))}
    }}><span>{options[current]?.label ?? 'Choose an option'}</span><ChevronDown size={15} aria-hidden="true"/></button>
    {open && <div id={id+'-options'} className="auto-listbox-options" role="listbox" aria-labelledby={id+'-label'}>
      {options.map((option,index)=><button key={option.value} ref={element=>{choices.current[index]=element}} type="button" role="option" aria-selected={index===current} className="auto-listbox-option" onClick={()=>select(index)} onKeyDown={event=>{
        if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();choices.current[(index+(event.key==='ArrowDown'?1:options.length-1))%options.length]?.focus()}
        if(event.key==='Home'){event.preventDefault();choices.current[0]?.focus()}
        if(event.key==='End'){event.preventDefault();choices.current[options.length-1]?.focus()}
        if(event.key==='Escape'){event.preventDefault();setOpen(false);trigger.current?.focus()}
        if(event.key==='Tab')setOpen(false)
      }}><span>{option.label}</span>{index===current&&<Check size={15} aria-hidden="true"/>}</button>)}
    </div>}
  </div>
}
