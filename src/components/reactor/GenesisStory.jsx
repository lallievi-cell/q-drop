import {useEffect,useRef,useState} from 'react';
import {ChevronRight,Radio,BookOpen,Volume2,VolumeX} from 'lucide-react';
import {sfx} from '../../utils/soundEngine';
import {storyCue} from '../../engine/reactor/storyAudio.js';
import {PROLOGUE,SPEAKERS,storyTitle as title} from '../../engine/reactor/storyRegistry.js';
import station from '../../assets/art/genesis/lume-cinematic.webp';
import ionePortrait from '../../assets/art/genesis/ione-portrait.webp';
import velaPortrait from '../../assets/art/genesis/vela-portrait.webp';
import nadirPortrait from '../../assets/art/genesis/nadir-portrait.webp';
import seraPortrait from '../../assets/art/genesis/sera-portrait.webp';
import fracture from '../../assets/art/expedition-rendered/fracture-landscape.webp';
import forge from '../../assets/art/genesis/forge-cinematic.webp';
import workshop from '../../assets/art/workshop-machinery.webp';
import signal from '../../assets/art/panels/console.webp';
import singularity from '../../assets/art/optics/singularity.webp';
import entropyArt from '../../assets/art/encounters/entropic.webp';
import probability from '../../assets/art/sectors/probability.svg';
import entropy from '../../assets/art/sectors/entropy.svg';
import launch from '../../assets/art/genesis/lume-launch.svg';
const portraits={ione:ionePortrait,vela:velaPortrait,nadir:nadirPortrait,sera:seraPortrait};
// Keep original raster artwork where available. Abstract sector composites
// are explicitly provisional until dedicated environmental paintings exist.
const art={lume:station,signal,reactor:launch,workshop,fracture,forge,probability,entropy};
const accents={probability:singularity,entropy:entropyArt};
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
            {accents[step.scene.art]&&<div className="genesis-story-accent" aria-hidden="true"><img src={accents[step.scene.art]} alt=""/></div>}
            {portraits[step.line.speaker]&&<div className="genesis-story-portrait-frame"><img className="genesis-speaker-portrait" data-rx-story-portrait={step.line.speaker} src={portraits[step.line.speaker]} width="112" height="112" alt=""/></div>}
            <span className="genesis-story-chapter">{intro?L('PROLOGO','PROLOGUE'):L('TRASMISSIONE','TRANSMISSION')} · {String(step.frame+1).padStart(2,'0')}</span>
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
export function StoryJournal({lang,entries,next,onRead,onPrologue,unavailable=false}){
    const it=lang==='it',L=(a,b)=>it?a:b;
    const archive=entries.filter(x=>x.scene.gate!=='intro');
    return <section className="genesis-journal" data-rx-story-journal>
        <header><BookOpen size={24}/><div><small>{L('ARCHIVIO DI LUME','LUME ARCHIVE')}</small><h2>{L('Diario dei segnali','Signal journal')}</h2></div></header>
        {unavailable&&<p role="status">{L('Diario non leggibile: i tuoi salvataggi non verranno modificati.','Journal unavailable: your saves will not be changed.')}</p>}
        {next&&<button className="genesis-journal-new" data-rx-story-new={next.id} onClick={()=>onRead(next)}><span><small>{L('NUOVA TRASMISSIONE','NEW TRANSMISSION')}</small><strong>{title(next,lang)}</strong></span><ChevronRight size={18}/></button>}
        <button data-rx-story-replay onClick={onPrologue}><span><strong>{L('L’ultimo segnale · Prologo','The Last Signal · Prologue')}</strong><small>{L('Rileggi dall’inizio','Read from the beginning')}</small></span><ChevronRight size={18}/></button>
        {archive.length>0&&<h3>{L('Trasmissioni archiviate','Archived transmissions')}</h3>}
        {archive.map(({scene,status})=><button key={scene.id} data-rx-story-archive={scene.id} onClick={()=>onRead(scene)}><span><strong>{title(scene,lang)}</strong><small>{status==='seen'?L('Letta','Read'):L('Saltata','Skipped')}</small></span><ChevronRight size={18}/></button>)}
        {!next&&!archive.length&&<p>{L('Le nuove trasmissioni arrivano con i progressi delle tue spedizioni.','New transmissions arrive as your expeditions progress.')}</p>}
    </section>;
}
export {PROLOGUE};
