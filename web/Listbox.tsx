import {useEffect, useId, useRef, useState} from 'react'
import {Check, ChevronDown} from 'lucide-react'

type Option = {value:string; label:string}
export default function Listbox({label,value,options,onChange,disabled=false}:{label:string;value:string;options:Option[];onChange:(value:string)=>void;disabled?:boolean}){
  const [open,setOpen]=useState(false)
  const root=useRef<HTMLDivElement>(null)
  const trigger=useRef<HTMLButtonElement>(null)
  const items=useRef<(HTMLButtonElement|null)[]>([])
  const id=useId()
  const selected=Math.max(0,options.findIndex(option=>option.value===value))
  useEffect(()=>{
    if(!open)return
    const dismiss=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false)}
    document.addEventListener('pointerdown',dismiss)
    return ()=>document.removeEventListener('pointerdown',dismiss)
  },[open])
  function reveal(index:number){setOpen(true);requestAnimationFrame(()=>items.current[index]?.focus())}
  function choose(index:number){onChange(options[index].value);setOpen(false);requestAnimationFrame(()=>trigger.current?.focus())}
  return <div className="cp-listbox-field" ref={root}>
    <span id={id+'-label'} className="cp-listbox-label">{label}</span>
    <button ref={trigger} type="button" className="cp-listbox-trigger" role="combobox" aria-labelledby={id+'-label'} aria-controls={id+'-list'} aria-expanded={open} aria-haspopup="listbox" disabled={disabled} onClick={()=>open?setOpen(false):reveal(selected)} onKeyDown={event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();reveal(event.key==='ArrowDown'?Math.min(selected+1,options.length-1):Math.max(selected-1,0))}}}>
      <span>{options[selected]?.label}</span><ChevronDown size={16} aria-hidden="true"/>
    </button>
    {open && <div id={id+'-list'} className="cp-listbox-options" role="listbox" aria-labelledby={id+'-label'}>
      {options.map((option,index)=><button key={option.value} ref={element=>{items.current[index]=element}} type="button" role="option" aria-selected={index===selected} className="cp-listbox-option" onClick={()=>choose(index)} onKeyDown={event=>{
        if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();items.current[(index+(event.key==='ArrowDown'?1:options.length-1))%options.length]?.focus()}
        if(event.key==='Home'){event.preventDefault();items.current[0]?.focus()}
        if(event.key==='End'){event.preventDefault();items.current[options.length-1]?.focus()}
        if(event.key==='Escape'){event.preventDefault();setOpen(false);trigger.current?.focus()}
        if(event.key==='Tab')setOpen(false)
      }}><span>{option.label}</span>{index===selected&&<Check size={15} aria-hidden="true"/>}</button>)}
    </div>}
  </div>
}
