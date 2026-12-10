import {useId, useRef} from 'react';
import {ChevronRight, Check, LockKeyhole, X} from 'lucide-react';

export default function ReactorChoice({label, value, options, onChange, lang, testId}) {
    const dialog = useRef(null);
    const trigger = useRef(null);
    const titleId = useId();
    const selected = options.find(option => option.value === value);
    const groups = [
        {title: lang === 'it' ? 'Disponibili' : 'Available', options: options.filter(o => !o.disabled)},
        {title: lang === 'it' ? 'Da sbloccare' : 'Locked', options: options.filter(o => o.disabled)}
    ];
    function close() { dialog.current?.close(); }
    function pick(option) {
        onChange(option.value);
        close();
    }
    function open() {
        dialog.current.showModal();
        dialog.current.querySelector('.rx-choice-list').scrollTop = 0;
        dialog.current.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
    }

    return <div className="rx-choice">
        <button ref={trigger} type="button" className="rx-choice-trigger" data-rx-choice={testId}
            aria-haspopup="dialog" onClick={open}>
            <span className="rx-choice-art">{selected?.art ?? <span>◇</span>}</span>
            <span className="rx-choice-text"><small>{label}</small><strong>{selected?.title ?? '—'}</strong>
                {selected?.subtitle && <small>{selected.subtitle}</small>}</span><ChevronRight size={20}/>
        </button>
        <dialog ref={dialog} className="rx-choice-dialog" aria-labelledby={titleId}
            onClose={() => trigger.current?.focus({preventScroll:true})} onClick={ev => {if (ev.target === ev.currentTarget) close();}}>
            <div className="rx-choice-sheet">
                <header>
                    <div><small>Reactor Expedition</small><h2 id={titleId}>{label}</h2></div>
                    <button type="button" onClick={close} aria-label={lang === 'it' ? 'Chiudi' : 'Close'}><X size={22}/></button>
                </header>
                <div className="rx-choice-list">{groups.filter(group => group.options.length > 0).map(group =>
                    <section className="rx-option-group" key={group.title}>
                        <h3>{group.title}<span>{group.options.length}</span></h3>
                        {group.options.map(option => <button type="button" key={option.value} className="rx-choice-card"
                            data-rx-choice-option={option.value} data-locked={Boolean(option.disabled)}
                            aria-pressed={option.value === value} disabled={option.disabled} onClick={() => pick(option)}>
                            <span className="rx-choice-art">{option.art ?? <span>◇</span>}</span>
                            <span className="rx-choice-text"><strong>{option.title}</strong>
                                {option.subtitle && <small className="rx-choice-status">{option.subtitle}</small>}
                                {option.detail && <small>{option.detail}</small>}
                            </span>
                            {option.disabled ? <LockKeyhole size={17}/> : option.value === value ? <Check size={20}/> : <ChevronRight size={16}/>}
                        </button>)}
                    </section>
                )}</div>
            </div>
        </dialog>
    </div>;
}
