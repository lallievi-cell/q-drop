import {useId,useRef} from 'react';
import {ChevronRight,Check,LockKeyhole,X} from 'lucide-react';

// Native modal supplies focus containment and Escape; the choices are game
// cards, not the operating system's select popup. No selection is persisted here.
export default function ReactorChoice({label,value,options,onChange,lang,testId}){
    const dialog=useRef(null),trigger=useRef(null),titleId=useId();
    const selected=options.find(o=>o.value===value);
    const close=()=>dialog.current?.close();
    const pick=o=>{if(o.disabled)return;onChange(o.value);close();};
    return <div className="rx-choice">
        <button ref={trigger} type="button" className="rx-choice-trigger" data-rx-choice={testId} aria-haspopup="dialog" onClick={()=>dialog.current?.showModal()}>
            <span className="rx-choice-art">{selected?.art??<span>◇</span>}</span>
            <span className="rx-choice-text"><small>{label}</small><strong>{selected?.title??'—'}</strong>{selected?.subtitle&&<small>{selected.subtitle}</small>}</span><ChevronRight size={20}/>
        </button>
        <dialog ref={dialog} className="rx-choice-dialog" aria-labelledby={titleId} onClose={()=>trigger.current?.focus()} onClick={ev=>{if(ev.target===dialog.current)close();}}>
            <div className="rx-choice-sheet">
                <header><div><small>REACTOR EXPEDITION</small><h2 id={titleId}>{label}</h2></div><button type="button" onClick={close} aria-label={lang==='it'?'Chiudi':'Close'}><X size={22}/></button></header>
                <div className="rx-choice-list">{options.map(o=><button type="button" key={o.value} className="rx-choice-card" data-rx-choice-option={o.value} data-locked={Boolean(o.disabled)} aria-pressed={o.value===value} disabled={o.disabled} onClick={()=>pick(o)}>
                    <span className="rx-choice-art">{o.art??<span>◇</span>}</span><span className="rx-choice-text"><strong>{o.title}</strong>{o.subtitle&&<small>{o.subtitle}</small>}{o.detail&&<small>{o.detail}</small>}</span>{o.disabled?<LockKeyhole size={17}/>:o.value===value?<Check size={20}/>:<ChevronRight size={16}/>}
                </button>)}</div>
            </div>
        </dialog>
    </div>;
}
