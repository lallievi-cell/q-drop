import {useCallback,useEffect,useRef,useState} from 'react';
import {useReducedMotion} from 'framer-motion';
import {Check,ChevronRight,RotateCw} from 'lucide-react';
import {createTrainingSession,LESSON_IDS} from '../../engine/reactor/trainingRuntime.js';
import {commitTrainingCursor} from '../../engine/reactor/trainingCursor.js';
import {motionPlan} from '../../engine/reactor/motion.js';
import {launchPreview} from '../../engine/reactor/specialLaunch.js';
import BlockVisual from '../game/BlockVisual';
import RelicIcon from '../ui/RelicIcon';

const lessons={
    launch:{title:['Il primo lancio','Your first launch'],hint:['Tocca una corsia per lanciare il cubo. Ogni lancio consuma un’energia.','Tap a lane to drop the cube. Each launch costs one energy.']},
    merge:{title:['Unisci i cubi','Merge cubes'],hint:['Lancia il 2 tra gli altri due: tre cubi uguali, un nuovo cubo di valore 3.','Drop the 2 between the other two: three matching cubes become one 3.']},
    reserve:{title:['Usa la riserva','Use the reserve'],hint:['Tocca la riserva per conservare il prossimo cubo.','Tap reserve to store your next cube.'],second:['Tocca ancora per riprendere il cubo conservato. Non consumi energia.','Tap again to retrieve your stored cube. No energy is spent.']},
    rotation:{title:['La gravità cambia','Gravity shifts'],hint:['Lancia un cubo: al termine del conto alla rovescia la plancia ruota e i cubi cadono.','Drop a cube: when the countdown ends, the board rotates and the cubes fall.']},
    laser:{title:['Strumenti · Laser','Tools · Laser'],hint:['Attiva il Laser e tocca il muro. Il cubo sopra cadrà al suo posto.','Activate the Laser and tap the wall. The cube above will fall into its place.']},
    joker:{title:['Strumenti · Joker','Tools · Joker'],hint:['Attiva il Joker e lancialo tra i due cubi 4 per unirli.','Activate the Joker and drop it between the two 4s to merge them.']},
    portal:{title:['Attraversa il portale','Cross the portal'],hint:['Unisci i tre cubi 2 per raggiungere l’obiettivo e aprire il portale.','Merge the three 2s to reach the target and open the portal.'],second:['Ora concludi la fase. Una parte dell’energia residua passa alla prossima.','Now finish the encounter. Some remaining energy carries into the next one.']},
};
const lessonNumber=[1,2,3,4,5,5,6];

// Shared Board is supplied by ReactorPreview. No second renderer or copy
// of collision, gravity, fusion, score or charge rules lives here.
function Exercise({id,Board:boardComponent,t,lang,motionMode,onNext,onExit,last,advancing}){
    const Board=boardComponent;
    const it=lang==='it',L=(a,b)=>it?a:b,k=it?0:1,copy=lessons[id];
    const [session]=useState(()=>createTrainingSession(id));
    const [view,setView]=useState(()=>session.read());
    const [mode,setMode]=useState(null),[motion,setMotion]=useState(null),[notice,setNotice]=useState(null);
    const guard=useRef(false),reduced=useReducedMotion();
    const endMotion=useCallback(()=>setMotion(null),[]);
    useEffect(()=>{
        const stop=()=>{if(document.hidden)endMotion();};
        const media=window.matchMedia('(prefers-reduced-motion: reduce)');
        document.addEventListener('visibilitychange',stop);media.addEventListener('change',endMotion);
        return ()=>{document.removeEventListener('visibilitychange',stop);media.removeEventListener('change',endMotion);};
    },[endMotion]);
    const s=view.snapshot,b=s.board,e=s.encounter,busy=Boolean(motion),locked=busy||view.complete||view.failed;
    function perform(command){
        if(guard.current||locked)return;
        guard.current=true;
        try{
            const r=session.dispatch(command);
            setView(session.read());
            if(!r.ok){setNotice(r.error==='lesson-evidence'?'retry':'hint');return;}
            setNotice(null);setMode(null);
            const steps=!reduced&&!document.hidden&&motionMode!=='off'&&r.feedback?motionPlan(r.feedback.motion,motionMode):[];
            setMotion(steps.length?{steps,revision:r.snapshot.revision}:null);
        }finally{guard.current=false;}
    }
    function retry(){
        if(busy)return;
        session.retry();setView(session.read());setMode(null);setNotice(null);setMotion(null);
    }
    const canLaunch=!locked&&(['launch','merge','rotation'].includes(id)||id==='portal'&&view.step===0||id==='joker'&&mode==='joker');
    const canTarget=!locked&&id==='laser'&&mode==='laser';
    const center=['merge','joker','portal'].includes(id);
    return <>
        <header className="genesis-training-copy">
            <h2>{copy.title[k]}</h2>
            <p>{view.complete?L('Obiettivo raggiunto. Puoi proseguire o riprovare.','Target reached. Continue or try again.'):view.step>0&&copy.second?copy.second[k]:copy.hint[k]}</p>
        </header>
        <div className="genesis-training-metrics">
            <span>{t.energy} <b data-rx-training-energy>{e.energy.current}</b></span>
            <span>{t.score} <b data-rx-training-score>{e.score}/{e.contract.target}</b></span>
            <span><span className="genesis-training-turn"><RotateCw size={12}/>{L('Rotazione','Rotation')}</span><b>{b.rotationRemaining}</b></span>
        </div>
        <div className="qdrop-piece-pair rx-piece-pair genesis-training-pieces">
            <div className="qdrop-piece-slot next-piece-indicator"><span className="qdrop-label">{t.next}</span><div className="rx-next qdrop-hud-piece"><BlockVisual value={launchPreview(s,mode==='joker').value}/></div></div>
            <button type="button" className="qdrop-piece-slot reserve-indicator" data-rx-reserve={b.reservedPiece??''} data-training-highlight={id==='reserve'&&!locked||undefined} aria-label={t.swap} disabled={locked||id!=='reserve'} onClick={()=>perform({kind:'reserve'})}><span className="qdrop-label">{t.reserve}</span><span className="rx-next qdrop-hud-piece">{b.reservedPiece===null?'–':<BlockVisual value={b.reservedPiece}/>}</span></button>
        </div>
        <div className="genesis-training-board">
            <Board snapshot={s} t={t} feedback={view.feedback} motion={motion} onMotionEnd={endMotion} mode={mode} wormSource={null} disabled={!canLaunch&&!canTarget} allowedLane={center?2:undefined} highlightLane={canLaunch&&center?2:undefined} highlightCell={canTarget?22:undefined} onLane={lane=>perform({kind:'launch',lane,rotation:null,...(mode==='joker'?{joker:true}:{})})} onCell={({r,c})=>perform({kind:'gadget',id:'disruptor',r,c})}/>
        </div>
        <div className="rx-dock qdrop-dock genesis-training-tools">
            <button type="button" className="qdrop-button gadget-disruptor" data-rx-training-laser data-training-highlight={id==='laser'&&!locked&&!mode||undefined} aria-pressed={mode==='laser'} disabled={locked||id!=='laser'||!s.gadgets.charges.disruptor} onClick={()=>setMode(mode==='laser'?null:'laser')}><RelicIcon id="disruptor" unframed className="qdrop-gadget-art"/><span>{t.laser}</span><strong className="qdrop-gadget-count">{s.gadgets.charges.disruptor}</strong></button>
            <button type="button" className="qdrop-button gadget-dark_matter" data-rx-training-joker data-training-highlight={id==='joker'&&!locked&&!mode||undefined} aria-pressed={mode==='joker'} disabled={locked||id!=='joker'||!s.gadgets.charges.dark_matter} onClick={()=>setMode(mode==='joker'?null:'joker')}><RelicIcon id="dark_matter" unframed className="qdrop-gadget-art"/><span>{t.joker}</span><strong className="qdrop-gadget-count">{s.gadgets.charges.dark_matter}</strong></button>
        </div>
        <div className="genesis-training-feedback" role="status" aria-live="polite">
            {view.complete&&!busy?<><Check size={18}/><span>{last?L('Allenamento completato!','Training complete!'):L('Esercizio riuscito!','Exercise complete!')}{last&&' · '+t.carry+': '+e.reward.breakdown.carry}</span></>:notice==='retry'?L('Riprova l’esercizio.','Retry the exercise.'):notice==='hint'?L('Segui il suggerimento in alto.','Follow the hint above.'):busy?L('Attendi la fine del movimento…','Resolving movement…'):L('Allenamento: nessun premio permanente.','Practice: no permanent rewards.')}
        </div>
        <div className="genesis-training-actions">
            <button type="button" data-rx-training-retry disabled={busy||advancing} onClick={retry}>{L('Riprova','Retry')}</button>
            {view.complete&&!busy?<button type="button" className="rx-primary" data-rx-training-next disabled={advancing} onClick={onNext}>{last?L('Concludi','Finish'):L('Continua','Continue')} <ChevronRight size={16}/></button>:id==='portal'&&e.status==='portal'&&!view.complete?<button type="button" className="rx-primary" data-rx-training-extract disabled={busy} onClick={()=>perform({kind:'extract'})}>{t.extract} <ChevronRight size={17}/></button>:<button type="button" data-rx-training-skip onClick={onExit}>{L('Esci dall’allenamento','Leave training')}</button>}
        </div>
    </>;
}
export default function GenesisTraining({Board,t,lang,motionMode,onExit,onFinish=onExit,initialCursor=null}){
    const [index,setIndex]=useState(()=>initialCursor?.ok?initialCursor.state.index:0),id=LESSON_IDS[index],last=index===LESSON_IDS.length-1;
    const [cursor,setCursor]=useState(initialCursor),[advancing,setAdvancing]=useState(false);
    const transition=useRef(false);
    async function advance(){
        if(transition.current)return;
        transition.current=true;setAdvancing(true);
        try{
            if(cursor?.ok){
                const result=await commitTrainingCursor(window.localStorage,navigator.locks,cursor.raw,{kind:'advance',index,lesson:id});
                setCursor(result);
            }
            if(last)onFinish();else setIndex(i=>i+1);
        }finally{transition.current=false;setAdvancing(false);}
    }
    return <section className="genesis-training" data-rx-training={id}>
        <div className="genesis-training-top"><div className="genesis-training-progress"><small>{lang==='it'?'ALLENAMENTO':'TRAINING'} · {lessonNumber[index]}/6</small><div aria-hidden="true">{LESSON_IDS.map((x,i)=><i key={x} data-done={i<index||undefined} data-current={i===index||undefined}/>)}</div></div><button type="button" className="genesis-training-exit" data-rx-training-exit disabled={advancing} onClick={onExit}>{lang==='it'?'Esci':'Leave'}</button></div>
        {cursor&&!cursor.ok&&<p role="status" className="genesis-training-notice">{lang==='it'?'Non possiamo salvare l’allenamento su questo dispositivo. Puoi comunque continuare.':'Training progress cannot be saved on this device. You can still continue.'}</p>}
        <Exercise key={id} id={id} Board={Board} t={t} lang={lang} motionMode={motionMode} last={last} advancing={advancing} onExit={onExit} onNext={advance}/>
    </section>;
}
