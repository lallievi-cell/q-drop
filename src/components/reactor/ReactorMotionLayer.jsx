import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {RotateCw,RotateCcw} from 'lucide-react';
import {BoardImpacts} from '../effects/BoardFeedback';
import SingularityLens from '../effects/SingularityLens';
import BlockVisual from '../game/BlockVisual';
import {HazardVisual} from '../game/HazardVisual';

// Actual gravity paths are provided by the resolver, never reconstructed
// from RNG or guessed from the final board. CSS fallback stays linear.
function MotionCube({sprite:s,ms,field}){
    const node=useRef(null);
    useEffect(()=>{
        if(s.path.length<3||s.teleport||!node.current?.animate)return;
        const lengths=s.path.slice(1).map((p,i)=>Math.hypot(p.r-s.path[i].r,p.c-s.path[i].c));
        const total=lengths.reduce((sum,n)=>sum+n,0);
        if(!total)return;
        let distance=0;
        const keys=s.path.map((p,i)=>{
            if(i)distance+=lengths[i-1];
            const last=i===s.path.length-1;
            return {offset:last?1:distance/total,transform:'translate('+((p.c-s.from.c)*100)+'%, '+((p.r-s.from.r)*100)+'%)'+(last&&s.removed?' scale(.48)':''),opacity:last&&s.removed?0:1};
        });
        const animation=node.current.animate(keys,{duration:ms,easing:'linear',fill:'both'});
        return ()=>animation.cancel();
    },[s,ms]);
    return <span ref={node} className="rx-motion-cube" data-field={field} data-rx-motion-id={s.id} data-removed={s.removed||undefined} data-merging={s.merging||undefined} data-teleport={s.teleport||undefined} data-upgraded={s.nextValue!==undefined||undefined} data-fusion-result={s.fusionResult?.value} data-turn-thawed={s.turnThawed||undefined} data-destruction={s.destruction} data-wall-result={s.wallResult?.value}
        style={{left:s.from.c*20+'%',top:s.from.r*20+'%','--rx-dx':(s.to.c-s.from.c)*100+'%','--rx-dy':(s.to.r-s.from.r)*100+'%'}}>
        <span className="rx-motion-cube-body">
            {s.fusionResult||s.wallResult?<><span className="rx-fusion-before"><BlockVisual field={field} value={s.value} frozen={s.frozen} merging={s.merging}/></span>
                <span className="rx-fusion-after"><BlockVisual field={field} value={(s.fusionResult??s.wallResult).value} frozen={(s.fusionResult??s.wallResult).frozen}/></span></>
                :<BlockVisual field={field} value={s.nextValue??s.value} frozen={s.frozen} merging={s.merging}/>}
        </span>
    </span>;
}

// Authoritative final board is already persisted. This is a disposable
// overlay. It cannot grant rewards, change RNG or issue gameplay commands.
export default function ReactorMotionLayer({steps,onFinish}){
    const [index,setIndex]=useState(0);
    const step=steps[index];
    const tray=useRef(null);
    // Same physical square-fit trajectory as Classic: one rigid parent for
    // sockets, pieces and fields, never a separate piece-only zoom.
    useLayoutEffect(()=>{
        if(!step?.delta||!tray.current?.animate)return;
        const node=tray.current,count=Math.ceil(Math.abs(step.delta)/15);
        const keys=Array.from({length:count+1},(_,i)=>{
            const angle=step.delta*i/count,radians=angle*Math.PI/180;
            const scale=1/Math.max(1,Math.abs(Math.cos(radians))+Math.abs(Math.sin(radians)));
            return {transform:'rotate('+angle+'deg) scale('+scale+')'};
        });
        const animation=node.animate(keys,{duration:step.ms,easing:'cubic-bezier(.42,.05,.28,1)',fill:'both'});
        return ()=>animation.cancel();
    },[step]);
    useEffect(()=>{
        if(!step)return;
        const timer=window.setTimeout(()=>{
            if(index+1>=steps.length)onFinish();
            else setIndex(i=>i+1);
        },step.ms);
        return ()=>window.clearTimeout(timer);
    },[index,step,steps.length,onFinish]);
    if(!step)return null;
    const arriving=new Set(step.terrainTransitions.filter(f=>f.state==='arriving').map(f=>f.type+':'+f.r+':'+f.c));
    const fields=[...step.fields.map(f=>({...f,lifecycle:arriving.has(f.type+':'+f.r+':'+f.c)?'arriving':undefined})),...step.terrainTransitions.filter(f=>f.state==='departing').map(f=>({...f,lifecycle:'departing'}))];
    return <div className="rx-motion-layer" data-rx-motion-stage={step.kind} aria-hidden="true">
        <div key={index} ref={tray} className="rx-motion-tray" style={{'--rx-ms':step.ms+'ms','--rx-turn':step.delta+'deg','--rx-counter-turn':-step.delta+'deg'}} data-turn={step.delta!==0||undefined}>
            {step.delta!==0&&<div className="rx-rotation-wells qdrop-wells">{Array.from({length:25},(_,i)=><span key={i} className="rx-rotation-well qdrop-well" data-rx-turn-well={i}/>)}</div>}
            {fields.map(f=><span key={f.type+':'+f.r+':'+f.c} className="rx-motion-field" data-rx-field-lifecycle={f.lifecycle} data-rx-field-type={f.type} style={{left:f.c*20+'%',top:f.r*20+'%',position:'absolute',width:'20%',height:'20%'}}><HazardVisual type={f.type} covered={step.sprites.some(s=>!s.removed&&s.to.r===f.r&&s.to.c===f.c)}/></span>)}
            {step.sprites.map(s=>{
                const seat=s.removed?s.from:s.to;
                const field=step.fields.find(f=>f.r===seat.r&&f.c===seat.c);
                return <MotionCube key={s.id} sprite={s} ms={step.ms} field={field?.type}/>;
            })}
            {(step.rareFx??[]).map((fx,i)=><div key={i} className="rx-rare-fx" data-rx-rare-fx={fx.type} style={{'--fx-col':fx.c,'--fx-row':fx.r}}><i/><b/></div>)}
            <BoardImpacts bursts={[{id:'rx-frame-'+index,events:step.originalEvents}]} hazards={step.fields} relics={[]}/>
            {step.terrainAccents.map((fx,i)=><div key={'terrain-'+i} className="rx-terrain-accent" data-rx-terrain-accent={fx.type} data-rx-terrain-event={fx.event} data-full={fx.full} style={{'--fx-col':fx.c,'--fx-row':fx.r}}><i/><b/></div>)}
            {step.destruction.map((fx,i)=><div key={'destroy-'+i} className="rx-destruction-accent" data-rx-destruction={fx.kind} data-rx-destruction-source={fx.source} data-rx-destruction-depth={fx.depth} data-rx-wall-remaining={fx.remaining} style={{'--fx-col':fx.c,'--fx-row':fx.r}}><i className="rx-destruction-ring"/>{fx.source==='laser'&&<i className="rx-laser-cross"/>}{Array.from({length:fx.shards},(_,j)=><i key={j} className="rx-destruction-shard" style={{'--fx-angle':j*360/fx.shards+'deg'}}/>)}</div>)}
            {step.fusionAccents.map((fx,i)=><div key={'accent-'+i} className="rx-fusion-accent" data-rx-fusion-accent={fx.intensity} data-rx-fusion-wave={fx.wave} data-rx-fusion-size={fx.size} data-rx-fusion-result={fx.resultValue} style={{'--fx-col':fx.c,'--fx-row':fx.r}}><i className="rx-fusion-halo"/>{Array.from({length:fx.shards},(_,j)=><i key={j} className="rx-fusion-shard" style={{'--fx-angle':j*360/fx.shards+'deg'}}/>)}</div>)}
            {step.impacts.map((m,i)=><span key={i} className="rx-motion-score" style={{left:(m.c+.5)*20+'%',top:(m.r+.5)*20+'%'}}>+{m.points}</span>)}
            {step.singularity.map((cell,i)=><SingularityLens key={i} cell={cell}/>)}
        </div>
        {step.turn&&<div key={'turn-'+index} className="rx-turn-feedback" data-rx-turn-direction={step.turn.direction} data-rx-turn-degrees={step.turn.degrees} data-rx-turn-from={step.turn.fromAngle} data-rx-turn-to={step.turn.toAngle} data-full={step.turn.full} style={{'--rx-ms':step.ms+'ms','--rx-turn':step.delta+'deg'}}><span className="rx-turn-rim"/><span className="rx-turn-chip">{step.turn.direction==='cw'?<RotateCw size={17}/>:<RotateCcw size={17}/>}<b>{step.turn.degrees}°</b></span></div>}
    </div>;
}
