import {useEffect,useState} from 'react';
import {BoardImpacts} from '../effects/BoardFeedback';
import SingularityLens from '../effects/SingularityLens';
import BlockVisual from '../game/BlockVisual';
import {HazardVisual} from '../game/HazardVisual';

// Authoritative final board is already persisted. This is a disposable
// overlay. It cannot grant rewards, change RNG or issue gameplay commands.
export default function ReactorMotionLayer({steps,onFinish}){
    const [index,setIndex]=useState(0);
    const step=steps[index];
    useEffect(()=>{
        if(!step)return;
        const timer=window.setTimeout(()=>{
            if(index+1>=steps.length)onFinish();
            else setIndex(i=>i+1);
        },step.ms);
        return ()=>window.clearTimeout(timer);
    },[index,step,steps.length,onFinish]);
    if(!step)return null;
    return <div className="rx-motion-layer" data-rx-motion-stage={step.kind} aria-hidden="true">
        <div key={index} className="rx-motion-tray" style={{'--rx-ms':step.ms+'ms','--rx-turn':step.delta+'deg'}} data-turn={step.delta!==0||undefined}>
            {step.fields.map(f=><span key={f.r+':'+f.c} className="rx-motion-field" style={{left:f.c*20+'%',top:f.r*20+'%',position:'absolute',width:'20%',height:'20%'}}><HazardVisual type={f.type} covered={step.sprites.some(s=>!s.removed&&s.to.r===f.r&&s.to.c===f.c)}/></span>)}
            {step.sprites.map(s=><span key={s.id} className="rx-motion-cube" data-removed={s.removed||undefined} data-merging={s.merging||undefined}
                style={{left:s.from.c*20+'%',top:s.from.r*20+'%','--rx-dx':(s.to.c-s.from.c)*100+'%','--rx-dy':(s.to.r-s.from.r)*100+'%'}}>
                <BlockVisual value={s.value} frozen={s.frozen} merging={s.merging}/>
            </span>)}
            <BoardImpacts bursts={[{id:'rx-frame-'+index,events:step.originalEvents}]} hazards={step.fields} relics={[]}/>
            {step.impacts.map((m,i)=><span key={i} className="rx-motion-score" style={{left:(m.c+.5)*20+'%',top:(m.r+.5)*20+'%'}}>+{m.points}</span>)}
            {step.singularity.map((cell,i)=><SingularityLens key={i} cell={cell}/>)}
        </div>
    </div>;
}
