import {useEffect,useRef,useState} from 'react';
import {ChevronRight,Radio,BookOpen,Volume2,VolumeX} from 'lucide-react';
import {sfx} from '../../utils/soundEngine';
import {storyCue} from '../../engine/reactor/storyAudio.js';
import {PROLOGUE,SPEAKERS,isStationConversation,storyTitle as title} from '../../engine/reactor/storyRegistry.js';
import {groupStoryJournal} from '../../engine/reactor/storyProgress.js';
import station from '../../assets/art/genesis/lume-cinematic.webp';
import ionePortrait from '../../assets/art/genesis/ione-portrait.webp';
import velaPortrait from '../../assets/art/genesis/vela-portrait.webp';
import nadirPortrait from '../../assets/art/genesis/nadir-portrait.webp';
import seraPortrait from '../../assets/art/genesis/sera-portrait.webp';
import fracture from '../../assets/art/genesis/fracture-cinematic.webp';
import forge from '../../assets/art/genesis/forge-cinematic.webp';
import workshop from '../../assets/art/workshop-machinery.webp';
import signal from '../../assets/art/panels/console.webp';
import probability from '../../assets/art/genesis/probability-cinematic.webp';
import entropy from '../../assets/art/genesis/entropy-cinematic.webp';
import launch from '../../assets/art/genesis/lume-launch.svg';
const portraits={ione:ionePortrait,vela:velaPortrait,nadir:nadirPortrait,sera:seraPortrait};
// All four sector environments use raster landscapes. The launch plate
// retains original vector art until its standalone illustration is ready.
const art={lume:station,signal,reactor:launch,workshop,fracture,forge,probability,entropy};
export function StoryDialogue({scenes,lang,busy=false,onComplete,onSkip,onLeave,intro=false,sound=false,onSoundChange}){
    const it=lang==='it',L=(a,b)=>it?a:b;
    const steps=scenes.flatMap((scene,i)=>scene.lines.map((line,j)=>({scene,line,frame:i,sub:j})));
    const [index,setIndex]=useState(0),head=useRef(null);
    const step=steps[index],last=index===steps.length-1,who=SPEAKERS[step.line.speaker];
    useEffect(()=>{head.current?.focus();return ()=>sfx.stopAtlasCue();},[]);
    function cue(speaker){if(sound&&!document.hidden)try{sfx.init();sfx.atlasCue(storyCue(speaker));}catch{/* audio is optional */}}
    function advance(){if(last){sfx.stopAtlasCue();onComplete();}else{cue(steps[index+1].line.speaker);setIndex(i=>i+1);}}
    function toggleSound(){if(sound)sfx.stopAtlasCue();else try{sfx.init();}catch{/* unsupported audio */}onSoundChange?.(!sound);}
    function leave(action){sfx.stopAtlasCue();action();}
    return <section className="genesis-story" data-rx-story={step.scene.id}>
        <div className="genesis-story-top"><span><Radio size={15}/>{L('STAZIONE LUME','LUME STATION')}</span><small>{index+1}/{steps.length}</small><button type="button" className="genesis-story-sound" data-rx-story-sound aria-label={L('Audio dei dialoghi','Dialogue audio')} aria-pressed={sound} onClick={toggleSound}>{sound?<Volume2 size={18}/>:<VolumeX size={18}/>}</button></div>
        <div className="genesis-story-frame" data-story-art={step.scene.art}>
            <img src={art[step.scene.art]} alt="" width="760" height="480"/>
            {portraits[step.line.speaker]&&<div className="genesis-story-portrait-frame"><img className="genesis-speaker-portrait" data-rx-story-portrait={step.line.speaker} src={portraits[step.line.speaker]} width="112" height="112" alt=""/></div>}
            <span className="genesis-story-chapter">{intro?L('PROLOGO','PROLOGUE'):isStationConversation(step.scene)?L('A LUME','AT LUME'):L('TRASMISSIONE','TRANSMISSION')} · {String(step.frame+1).padStart(2,'0')}</span>
        </div>
        <div className="genesis-story-content">
            <h2 tabIndex={-1} ref={head}>{title(step.scene,lang)}</h2>
            <div className="genesis-story-speaker" data-rx-story-speaker={step.line.speaker}><span><strong>{typeof who.name==='string'?who.name:who.name[lang]}</strong><small>{who.role[lang]}</small></span></div>
            <p aria-live="polite">{step.line[lang]}</p>
        </div>
        <div className="genesis-story-track" aria-hidden="true">{steps.map((x,i)=><i key={x.scene.id+':'+x.sub} data-current={i===index||undefined} data-done={i<index||undefined}/>)}</div>
        <div className="genesis-story-actions">
            <button type="button" disabled={busy} data-rx-story-skip onClick={()=>leave(onSkip)}>{L('Salta','Skip')}</button>
            <button type="button" disabled={busy} className="rx-primary" data-rx-story-next onClick={advance}>{last?L('Concludi','Finish'):L('Continua','Continue')} <ChevronRight size={17}/></button>
        </div>
        <button type="button" className="genesis-story-leave" disabled={busy} data-rx-story-leave onClick={()=>leave(onLeave)}>{L('Torna senza registrare','Return without saving')}</button>
    </section>;
}
export function FlightStoryDialogue(props){
    const dialog=useRef(null);
    useEffect(()=>{
        const trigger=document.activeElement,el=dialog.current;
        el.showModal();
        el.querySelector('h2')?.focus({preventScroll:true});
        return ()=>{el.close();if(trigger?.isConnected)trigger.focus({preventScroll:true});};
    },[]);
    return <dialog ref={dialog} className="rx-flight-story-dialog" aria-label={title(props.scenes[0],props.lang)}
        onCancel={event=>{event.preventDefault();props.onLeave();}}>
        <StoryDialogue {...props}/>
    </dialog>;
}
export function StoryJournal({lang,entries,next,conversation,onRead,onPrologue,unavailable=false}){
    const it=lang==='it',L=(a,b)=>it?a:b;
    const groups=groupStoryJournal(entries);
    const archive=groups.flatMap(g=>g.items);
    const chapterLabels={returns:L('Ritorni a Lume','Returns to Lume'),fracture:L('I · La Frattura','I · The Fracture'),forge:L('II · La Forgia','II · The Forge'),probability:L('III · Il Mare delle Probabilità','III · The Probability Sea'),entropy:L('IV · L’Entropia','IV · Entropy')};
    const [expanded,setExpanded]=useState(null);
    const open=expanded??groups.at(-1)?.id??null;
    const groupArt={returns:station,fracture,forge,probability,entropy};
    return <section className="genesis-journal" data-rx-story-journal>
        <header className="genesis-journal-cover"><img src={signal} alt=""/><div><small><BookOpen size={15}/>{L('ARCHIVIO DI LUME','LUME ARCHIVE')}</small><h2>{L('Diario dei segnali','Signal journal')}</h2></div></header>
        {unavailable&&<p role="status">{L('Diario non leggibile: i tuoi salvataggi non verranno modificati.','Journal unavailable: your saves will not be changed.')}</p>}
        {conversation&&<button className="genesis-journal-replay" data-rx-conversation={conversation.id} onClick={()=>onRead(conversation)}>
            <img src={portraits[conversation.lines[0].speaker]} width="76" height="54" alt=""/>
            <span><small>{L('Parla con ','Talk to ')+SPEAKERS[conversation.lines[0].speaker].name}</small><strong>{title(conversation,lang)}</strong></span><ChevronRight size={18}/>
        </button>}
        {next&&<button className="genesis-journal-new" data-rx-story-new={next.id} onClick={()=>onRead(next)}><span><small>{L('NUOVA TRASMISSIONE','NEW TRANSMISSION')}</small><strong>{title(next,lang)}</strong></span><ChevronRight size={18}/></button>}
        <button data-rx-story-replay className="genesis-journal-replay" onClick={onPrologue}><img src={station} width="76" height="54" alt=""/><span><strong>{L('L’ultimo segnale · Prologo','The Last Signal · Prologue')}</strong><small>{L('Rileggi dall’inizio','Read from the beginning')}</small></span><ChevronRight size={18}/></button>
        {archive.length>0&&<div className="genesis-journal-heading"><h3>{L('Trasmissioni archiviate','Archived transmissions')}</h3><span data-rx-story-archive-count={archive.length}>{archive.length}</span></div>}
        {groups.map(({id,items})=><section key={id} className="genesis-journal-chapter" data-rx-story-chapter={id}>
            <button type="button" className="genesis-journal-chapter-toggle" data-rx-story-chapter-toggle={id} aria-expanded={open===id} aria-controls={'genesis-chapter-'+id} onClick={()=>setExpanded(open===id?'':id)}>
                <img src={groupArt[id]} alt="" loading="lazy"/><span><strong>{chapterLabels[id]}</strong><small>{items.length} {L(items.length===1?'trasmissione':'trasmissioni',items.length===1?'transmission':'transmissions')}</small></span><ChevronRight size={18}/>
            </button>
            <div className="genesis-journal-chapter-list" id={'genesis-chapter-'+id} hidden={open!==id}>{items.map(({scene,status})=><button type="button" key={scene.id} data-rx-story-archive={scene.id} onClick={()=>onRead(scene)}><span><strong>{title(scene,lang)}</strong><small>{status==='seen'?L('Letta','Read'):L('Saltata','Skipped')}</small></span><ChevronRight size={18}/></button>)}</div>
        </section>)}
        {!next&&!conversation&&!archive.length&&<p>{L('Le nuove trasmissioni arrivano con i progressi delle tue spedizioni.','New transmissions arrive as your expeditions progress.')}</p>}
    </section>;
}
export {PROLOGUE};
