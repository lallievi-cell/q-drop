import {useId,useRef} from 'react';
import {X} from 'lucide-react';

// A presentation-only overlay. The arena stays mounted and its journal is
// untouched; the browser handles focus containment and Escape.
export default function ReactorPanel({title,lang,trigger,triggerLabel,testId,children}){
    const ref=useRef(null),button=useRef(null),heading=useId();
    const close=()=>ref.current?.close();
    return <div className="rx-panel-entry">
        <button ref={button} className="rx-panel-trigger" type="button" aria-label={triggerLabel??title} aria-haspopup="dialog" data-rx-panel-open={testId} onClick={()=>{ref.current.showModal();ref.current.querySelector('.rx-info-scroll').scrollTop=0;}}>{trigger}</button>
        <dialog ref={ref} className="rx-choice-dialog rx-info-dialog" data-rx-panel={testId} aria-labelledby={heading} onClose={()=>button.current?.focus({preventScroll:true})} onClick={ev=>{if(ev.target===ref.current)close();}}>
            <div className="rx-choice-sheet">
                <header><div><small>REACTOR EXPEDITION</small><h2 id={heading}>{title}</h2></div><button type="button" onClick={close} aria-label={lang==='it'?'Chiudi':'Close'}><X size={22}/></button></header>
                <div className="rx-info-scroll">{children}</div>
            </div>
        </dialog>
    </div>;
}
