// Pure presentation projection. Real frame coordinates originate in the
// committed resolver. No RNG, scoring or durable state modifications.
import {mapBoardToVisualCoords} from '../grid';
const duration={launch:210,fusion:220,settle:220,rotation:500,laser:190,terrain:190};
const turboDuration={launch:160,fusion:140,settle:100,rotation:280,laser:130,terrain:140};
const turnDuration=delta=>Math.min(800,500+Math.max(0,Math.abs(delta)-90)*1.7);
// Do not squeeze a mechanical turn or its immediate gravity response into
// a global cascade budget. Ordinary actions retain a bounded duration.
export function motionDurations(frames,mode){
    if(mode==='turbo'){
        const weights=frames.map(f=>turboDuration[f.kind]??100),sum=weights.reduce((a,b)=>a+b,0);
        return weights.map(n=>Math.max(1,Math.floor(n*Math.min(1,120/sum))));
    }
    let waitingForGravity=false;
    const weights=frames.map(f=>{
        if(f.kind==='rotation'&&f.delta%360!==0){waitingForGravity=true;return {ms:Math.round(turnDuration(f.delta)),fixed:true};}
        if(f.kind==='settle'&&waitingForGravity){waitingForGravity=false;return {ms:300,fixed:true};}
        return {ms:duration[f.kind]??160,fixed:false};
    });
    const fixed=weights.reduce((n,w)=>n+(w.fixed?w.ms:0),0),flex=weights.filter(w=>!w.fixed),total=flex.reduce((n,w)=>n+w.ms,0);
    const budget=Math.max(1800,fixed+flex.length*90),remaining=budget-fixed-flex.length*90;
    const extra=total-flex.length*90;
    return weights.map(w=>w.fixed?w.ms:90+Math.floor((w.ms-90)*Math.min(1,extra>0?remaining/extra:1)));
}
const pos=(block,angle)=>mapBoardToVisualCoords(block.r,block.c,angle);
const equal=(a,b)=>a.r===b.r&&a.c===b.c;

// Translate actual Reactor events into the original BoardFeedback contract.
// Never invent an impact at a surviving cube's eventual position.
export function originalImpactEvents(frame){
    const angle=frame.after.angle;
    const projected=(cell,key,values)=>({...pos(cell,angle),key,values});
    const impacts=(frame.merges??[]).map(merge=>projected(merge,'fusion',{value:merge.value,points:merge.points,combo:frame.combo??frame.wave??1,...(merge.relics?.length?{relics:merge.relics}:{})}));
    for(const event of frame.effects??[]){
        if(!Number.isInteger(event.r)||!Number.isInteger(event.c))continue;
        if(event.type==='wall-destroyed'){
            // Absorption and corrosion already have their own original effect.
            if(!['blackhole','corrosive'].includes(event.source))impacts.push(projected(event,event.source==='combustion_engine'?'combustion':'shatter',{relic:event.source==='combustion_engine'?'combustion_engine':undefined}));
        }
        else if(event.type==='wall-damaged')impacts.push(projected(event,'fracture',{value:event.value}));
        else if(event.type==='cascade-emission')impacts.push(projected(event,'emission',event.values));
        else if((event.type==='tuner-ready'||event.type==='tracker-ready'))impacts.push(projected(event,'laser_ready',event.values));
        else if(event.type==='joker_ready'||event.type==='streak_shield')impacts.push(projected(event,event.type,event.values));
        else if(['corner','edge','resonance_gold'].includes(event.type))impacts.push(projected(event,event.type,event.values));
        else if(event.type==='resonance-fragment')impacts.push(projected(event,'fragments',event.values));
        else if(['overdrive','overcharge'].includes(event.type))impacts.push(projected(event,event.type,event.values));
        else if(event.type==='crusher-bonus')impacts.push(projected(event,'shatter',event.values));
        else if(['ballast','crush','sealed','neutralize','triple'].includes(event.type))impacts.push(projected(event,event.type,event.values));
        else if(event.type==='sniper-upgrade')impacts.push(projected(event,'upgrade',event.values));
        else if(event.type==='sniper-points')impacts.push(projected(event,'points',event.values));
        else if(['quake','transform','resonance'].includes(event.type))impacts.push(projected(event,event.type,event.values));
        else if(event.type==='eclipse')impacts.push(projected(event,'eclipse',event.values));
        else if(event.type==='eclipse-upgrade')impacts.push(projected(event,'mutation',event.values));
        else if(['rebirth','apocalypse','apocalypse_bonus'].includes(event.type))impacts.push(projected(event,event.type,event.values));
        else if(event.type==='apocalypse-remove')impacts.push(projected(event,'points',event.values));
        else if(event.type==='pressure')impacts.push(projected(event,'pressure',event.values));
        else if(event.type==='relic-gold')impacts.push(projected(event,'gold',event.values));
        else if(event.type==='wall-spawn')impacts.push(projected(event,'upgrade',event.values));
        else if(event.type==='wall-form')impacts.push(projected(event,'wall_form',event.values));
        else if(event.type==='seismic-shift')impacts.push(projected(event,'quake',event.values));
        else if(event.type==='mutant-decay')impacts.push(projected(event,'decay',event.values));
        else if(['blast','paradox_boost','supernova','sacrifice','big_bang','stasis_start','stasis_end'].includes(event.type))impacts.push(projected(event,event.type,event.values));
        else if(event.type==='rare-upgrade')impacts.push(projected(event,'upgrade',event.values));
        else if(event.type==='laser')impacts.push(projected(event,'laser',{}));
        else if(['mutation','corrode','erode','absorb'].includes(event.type))impacts.push(projected(event,event.type,event.values??{}));
        else if(['duplicate','attract'].includes(event.type))impacts.push(projected(event,event.type,{...event.values,from:pos(event.values.from,angle)}));
        else if(event.type==='impact')impacts.push(projected(event,'impact',event.values));
        else if(event.type==='refract')impacts.push(projected(event,'refract',{...event.values,to:pos(event.values.to,angle)}));
        else if(event.type==='emission')impacts.push(projected(event,'emission',{...event.values,from:pos(event.values.from,angle)}));
        else if(event.type==='exchange'){
            const to=pos({r:event.values.toR,c:event.values.toC},angle);
            impacts.push(projected(event,'exchange',{...event.values,toR:to.r,toC:to.c}));
        }else if(event.type==='repulse'){
            const from=pos(event,angle),to=pos({r:event.r+event.values.dy,c:event.c+event.values.dx},angle);
            impacts.push(projected(event,'repulse',{dx:to.c-from.c,dy:to.r-from.r}));
        }else if(event.type==='twin')impacts.push(projected(event,'twin',{lanes:event.values.lanes.map(q=>({from:pos(q.from,angle),to:pos(q.to,angle)}))}));
        else if(['precision','breach','thaw','double_frost','paradox','paradox_triple','gold_double','assimilation','straight'].includes(event.type))impacts.push(projected(event,event.type,event.values));
        else if(event.type==='freeze'||event.type==='beacon')impacts.push(projected(event,event.type,event.values));
        else if(event.type==='hotzone')impacts.push(projected(event,'hotzone',{factor:event.factor,gold:event.gold,cells:event.cells.map(c=>pos(c,angle)),...(event.relic?{relic:event.relic}:{})}));
    }
    return impacts;
}
// A bounded, deterministic enhancement to the original impact artwork.
// Only actual committed merge centers qualify. No invented particles of
// gameplay significance and no second score or gameplay RNG.
export function fusionAccents(frame,mode='standard'){
    if(mode==='off'||frame.kind!=='fusion')return [];
    const wave=frame.wave??1,after=new Map(frame.after.blocks.map(b=>[b.id,b]));
    return (frame.merges??[]).slice(0,6).map(m=>{
        const result=after.get(m.centerId),size=m.ids.length;
        const intensity=m.value>=8||wave>=4||size>=5?3:m.value>=5||wave>=2||size>=4?2:1;
        return {...pos(m,frame.after.angle),intensity,wave,size,value:m.value,...(result?{resultValue:result.val}:{}),shards:mode==='turbo'?0:[0,0,4,8][intensity]};
    });
}
// The physical tray rotates in exactly the direction the resolver committed.
// Keep the signed angle (including either direction of a half turn).
export function rotationAccent(frame,mode='standard'){
    if(mode==='off'||frame.kind!=='rotation'||!Number.isFinite(frame.delta)||frame.delta%360===0)return null;
    return {delta:frame.delta,direction:frame.delta>0?'cw':'ccw',degrees:Math.abs(frame.delta),fromAngle:((frame.before.angle%360)+360)%360,toAngle:((frame.after.angle%360)+360)%360,full:mode!=='turbo'};
}
// Actual wall events and the immediate before/after board determine impact
// style. A blast's positive targets have no per-cube event, so only removed
// cubes in its committed gadget frame get the additional burst.
export function destructionAccents(frame,mode='standard'){
    if(mode==='off')return [];
    const effects=frame.effects??[],old=new Map(frame.before.blocks.map(b=>[b.id,b])),next=new Map(frame.after.blocks.map(b=>[b.id,b])),hits=new Map();
    const add=(id,cell,kind,source)=>{
        if(!Number.isInteger(cell.r)||!Number.isInteger(cell.c))return;
        const before=old.get(id),after=next.get(id),depth=before?.val<0?Math.abs(before.val):0;
        hits.set(id,{...pos(cell,frame.after.angle),id,kind,source,depth,remaining:after?.val<0?Math.abs(after.val):0,
            shards:mode==='turbo'?0:kind==='fracture'?2:Math.min(8,4+depth)});
    };
    for(const e of effects){
        if(e.type==='wall-damaged'&&next.has(e.id))add(e.id,e,'fracture','wall');
        else if(e.type==='wall-destroyed'&&!next.has(e.id)&&!['blackhole','corrosive'].includes(e.source))add(e.id,e,'shatter',e.source??'wall');
        else if(e.type==='laser'&&!next.has(e.id))add(e.id,e,'shatter','laser');
        else if(['sacrifice','apocalypse-remove'].includes(e.type)&&!next.has(e.id))add(e.id,e,'shatter',e.type);
    }
    const blast=frame.kind==='laser'&&effects.find(e=>e.type==='blast');
    if(blast)for(const b of old.values()){
        if(Math.abs(b.r-blast.r)>1||Math.abs(b.c-blast.c)>1)continue;
        if(!next.has(b.id))add(b.id,b,'shatter','blast');
        else if(hits.has(b.id)&&hits.get(b.id).kind==='fracture')hits.set(b.id,{...hits.get(b.id),source:'blast'});
    }
    return [...hits.values()].slice(0,9);
}
// Compare field identity in board coordinates, not its apparent position
// during rotation. A permanent field which survives is never reactivated.
export function terrainTransitions(frame,mode='standard'){
    if(mode==='off'||frame.kind!=='terrain')return [];
    const key=f=>f.type+':'+f.r+':'+f.c;
    const before=frame.before.fields??[],after=frame.after.fields??[];
    const old=new Set(before.map(key)),next=new Set(after.map(key));
    return [...before.filter(f=>!next.has(key(f))).map(f=>({...pos(f,frame.after.angle),type:f.type,state:'departing'})),
        ...after.filter(f=>!old.has(key(f))).map(f=>({...pos(f,frame.after.angle),type:f.type,state:'arriving'}))];
}
const contactStyles=Object.freeze({mutation:'nebula',paradox_boost:'nebula',corrode:'corrosive',erode:'corrosive',absorb:'blackhole',refract:'prism',repulse:'repulsor',emission:'whitehole',exchange:'portal',freeze:'ice',hotzone:'hotzone'});
export function terrainAccents(frame,mode='standard'){
    if(mode==='off')return [];
    const hits=new Map();
    for(const e of frame.effects??[]){
        const type=contactStyles[e.type];
        if(!type||!Number.isInteger(e.r)||!Number.isInteger(e.c)||e.r<0||e.r>4||e.c<0||e.c>4)continue;
        // A relic may create the same effect without a terrain contact.
        // Leave those events to originalImpactEvents.
        if(e.type==='freeze'&&e.values?.relic||e.type==='exchange'&&e.values?.relic==='wormhole')continue;
        const field=e.type==='emission'?e.values?.from:e;
        const match=[...(frame.before.fields??[]),...(frame.after.fields??[])].some(f=>f.type===type&&f.r===field?.r&&f.c===field?.c);
        if(!['freeze','exchange','hotzone'].includes(e.type)&&!match)continue;
        if(e.type==='hotzone'&&!Array.isArray(e.cells))continue;
        const at=pos(e,frame.after.angle);
        const id=type+':'+at.r+':'+at.c;
        if(!hits.has(id))hits.set(id,{...at,type,event:e.type,full:mode!=='turbo'});
    }
    return [...hits.values()].slice(0,8);
}
export function motionPlan(frames,mode='standard'){
    if(mode==='off'||!Array.isArray(frames)||!frames.length)return [];
    const selected=frames.slice(0,12),durations=motionDurations(selected,mode);
    return selected.map((f,index)=>{
        const old=new Map(f.before.blocks.map(x=>[x.id,x])),next=new Map(f.after.blocks.map(x=>[x.id,x]));
        const merging=new Map((f.merges??[]).flatMap(m=>m.ids.map(id=>[id,m])));
        const turn=rotationAccent(f,mode),rotating=Boolean(turn);
        const destruction=destructionAccents(f,mode),destroyed=new Map(destruction.map(x=>[x.id,x]));
        const launchLanes=new Map((f.launchLanes??[]).map(q=>[q.id,q.lane]));
        const routes=new Map();
        for(const route of f.routes??[]){
            const previous=routes.get(route.id)??[];
            const points=route.points.map(c=>pos(c,f.after.angle));
            routes.set(route.id,[...previous,...points].filter((c,i,all)=>i===0||!equal(c,all[i-1])));
        }
        const emitted=new Map((f.effects??[]).filter(e=>['emission','duplicate'].includes(e.type)&&e.id).map(e=>[e.id,pos(e.values.from,f.after.angle)]));
        const teleporting=new Set((f.effects??[]).filter(e=>['exchange','big_bang'].includes(e.type)).flatMap(e=>e.ids??[]));
        const promoted=new Set((f.effects??[]).filter(e=>e.type==='rare-upgrade').map(e=>e.id));
        const rareFx=(f.effects??[]).filter(e=>['big_bang','stasis_start','stasis_end','blast'].includes(e.type)).map(e=>({type:e.type,...pos(e,f.after.angle)}));
        const sprites=[...new Set([...old.keys(),...next.keys()])].map(id=>{
            const a=old.get(id),b=next.get(id),m=merging.get(id);
            const route=routes.get(id)??[];
            const to=b?pos(b,f.after.angle):m?pos(m,f.after.angle):route.at(-1)??pos(a,f.before.angle);
            const from=a?pos(a,f.before.angle):f.kind==='launch'&&(launchLanes.has(id)||id===f.id)?{r:-1,c:launchLanes.get(id)??f.lane}:route[0]??emitted.get(id)??to;
            const path=[from,...route,to].filter((c,i,all)=>i===0||!equal(c,all[i-1]));
            return {id,value:(a??b).val,...(a&&b&&promoted.has(id)&&a.val!==b.val?{nextValue:b.val}:{}),...(f.kind==='fusion'&&m?.centerId===id&&a&&b&&a.val!==b.val?{fusionResult:{value:b.val,frozen:b.isFrozen}}:{}),frozen:(a??b).isFrozen,...(destroyed.get(id)?.kind==='shatter'?{destruction:destroyed.get(id).source}:{}),...(destroyed.get(id)?.kind==='fracture'&&a?.val<0&&b?.val<0&&a.val!==b.val?{wallResult:{value:b.val,frozen:b.isFrozen}}:{}),...(rotating&&a?.isFrozen&&b&&!b.isFrozen?{turnThawed:true}:{}),from,to:rotating?from:to,
                path:rotating?[]:path,teleport:teleporting.has(id),removed:!b,added:!a,merging:Boolean(m),moves:!equal(from,to)};
        });
        return {kind:f.kind,ms:durations[index],
            delta:rotating?f.delta:0,turn,sprites,impacts:(f.merges??[]).map(m=>({...pos(m,f.after.angle),value:m.value,points:m.points})),
            fields:((f.kind==='terrain'?f.after.fields:f.before.fields)??[]).map(field=>({...pos(field,f.kind==='terrain'?f.after.angle:f.before.angle),type:field.type})),
            rareFx,destruction,terrainTransitions:terrainTransitions(f,mode),terrainAccents:terrainAccents(f,mode),fusionAccents:fusionAccents(f,mode),originalEvents:originalImpactEvents(f),singularity:(f.effects??[]).filter(e=>e.type==='singularity').map(e=>pos(e,f.after.angle))};
    });
}
// Cancellable WebAudio phrases use the existing original sound engine's
// scheduled oscillator mixer; limit voices and never invoke on resume.
export function reactorCue(f){
    if(!f)return [];
    const tones=[];
    const note=(freq,to,duration,offset,volume,type='sine')=>tones.push({freq,to,duration,offset,volume,type});
    // Reserve room in the bounded cue for the actual committed barrier break.
    // Rising stage-specific pitch, then a short low impact; final cadence
    // remains distinct even when a large cascade fills the other tone slots.
    if(f.finaleEvent?.barrierBroken){
        const stage=f.finaleEvent.broken,root=[0,196,294,392][stage];
        if(root){note(root,root*2,.24,0,.085,'triangle');note(85,32,.32,.045,.08,'sawtooth');note(root*1.5,root*2,.22,.21,.065,'sine');}
        if(f.finaleEvent.complete)note(784,1176,.28,.40,.075,'sine');
    }
    // Reserve outcome phrases before ordinary contacts exhaust the voice budget.
    // Auto-extraction supersedes opening/bonus fanfares; the finale stays first.
    if(f.extracted||f.kind==='claim-rare'){note(440,440,.14,.08,.07);note(554,554,.14,.18,.07);note(659,659,.25,.28,.08);}
    else if(f.portalOpened){note(440,660,.16,.31,.06);note(659,880,.22,.43,.075);}
    else if(f.portalBonusEarned){note(554,831,.15,.23,.06,'triangle');note(831,1108,.22,.34,.07);}
    if(f.shield)note(320,800,.23,.05,.06,'triangle');
    if(f.singularity){note(95,28,.48,.12,.10,'sawtooth');note(523,1046,.27,.25,.07);}
    if(f.kind==='launch')note(170,65,.14,0,.10,'triangle');
    const rare=new Set(f.rareEffects??[]);
    const mergeTone=combo=>{const freq=Math.min(3000,300*Math.pow(1.05946,combo*4));note(freq,freq*1.06,.28,0,.10);note(freq*1.5,freq*1.5,.25,0,.09,'triangle');if(combo>=3)note(Math.min(3200,freq*2),Math.min(3200,freq*2),.22,.055,.07);};
    // Distinct V1 pitch contours, scheduled through the cancellable mixer.
    if(rare.has('blast')){note(95,38,.25,0,.10,'square');note(140,45,.18,0,.08,'sawtooth');}
    if(rare.has('supernova'))mergeTone(1);
    if(rare.has('big_bang'))note(110,55,.45,0,.09,'sawtooth');
    if(rare.has('wormhole'))note(600,320,.20,0,.09,'square');
    if(rare.has('stasis_start')){note(800,800,.10,0,.05);note(1200,1200,.15,.04,.05);}
    if(rare.has('stasis_end')){note(1200,1200,.10,0,.05);note(800,800,.15,.04,.05);}
    if(rare.has('sacrifice'))mergeTone(3);
    if(rare.has('paradox_boost'))note(760,1240,.28,.10,.09);
    if(f.kind==='gadget'&&!rare.size){note(95,38,.22,0,.10,'square');note(340,160,.06,.02,.035,'triangle');}
    if(f.kind==='reserve')note(620,760,.09,0,.045);
    if(f.fusionCount){
        const freq=Math.min(3000,300*Math.pow(1.05946,Math.min(f.waveCount,12)*4));
        note(freq,freq*1.06,.22,.11,.095);note(freq*1.5,freq*1.5,.20,.12,.065,'triangle');
        if(f.waveCount>=3)note(Math.min(3200,freq*2),Math.min(3200,freq*2),.16,.19,.04);
    }
    // Original V1 pitch contours, with bounded gain/duration and cancellable scheduling.
    if(f.terrainContacts?.includes('mutation'))note(760,1240,.28,.10,.09,'sine');
    if(f.terrainContacts?.some(k=>k==='corrode'||k==='erode'))note(210,80,.18,.12,.05,'sawtooth');
    if(f.terrainContacts?.includes('absorb'))note(100,22,.70,.08,.10,'sawtooth');
    if(f.terrainContacts?.includes('hotzone'))note(620,930,.18,.12,.055,'triangle');
    if(f.terrainContacts?.includes('refract'))note(660,1080,.18,.1,.045,'triangle');
    if(f.terrainContacts?.includes('repulse'))note(180,420,.15,.1,.05,'triangle');
    if(f.terrainContacts?.includes('emission'))note(330,760,.22,.1,.05);
    if(f.terrainContacts?.includes('exchange')&&!rare.has('wormhole'))note(600,320,.20,.10,.09,'square');
    if(f.terrainContacts?.includes('freeze')){note(1200,1200,.10,.10,.05);note(1000,1000,.20,.10,.05,'triangle');}
    if(f.rotation)note(110,55,.30,.18,.065,'sawtooth');
    if(f.refunds)note(800,1200,.16,.24,.055);

    if(f.kind==='buy'||f.kind==='reroll'){note(350,350,.10,0,.07);note(700,700,.17,.07,.07);}
    return tones.slice(0,10);
}
