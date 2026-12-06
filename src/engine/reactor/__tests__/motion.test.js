import {describe,it,expect} from 'vitest';
import {motionPlan,reactorCue,originalImpactEvents,fusionAccents,rotationAccent,destructionAccents,terrainTransitions,terrainAccents} from '../motion.js';
import {appendMotionFrame} from '../motionCapture.js';
const p={id:'a',r:4,c:1,val:2,isFrozen:false};
describe('Pure motion and audio projection',()=>{
    it('uses the real visible launch lane and gravity mapping, bounded durations, no state writes',()=>{
        const frames=[{kind:'launch',id:'a',lane:1,before:{angle:0,blocks:[]},after:{angle:0,blocks:[p]}},
            {kind:'rotation',delta:90,before:{angle:0,blocks:[p]},after:{angle:90,blocks:[p]}}];
        const raw=JSON.stringify(frames),plan=motionPlan(frames);
        expect(plan[0].sprites[0]).toMatchObject({from:{r:-1,c:1},to:{r:4,c:1},value:2});
        expect(plan[1].delta).toBe(90);expect(plan[1].sprites[0].from).toEqual({r:4,c:1});
        expect(motionPlan(frames,'off')).toEqual([]);
        expect(motionPlan([...frames,...frames,...frames],'turbo').reduce((n,f)=>n+f.ms,0)).toBeLessThanOrEqual(120);
        expect(JSON.stringify(frames)).toBe(raw);
    });
    it('moves consumed fusion pieces to the real center, retaining original cube value',()=>{
        const q={...p,id:'b',c:2},center={...p,val:3};
        const plan=motionPlan([{kind:'fusion',before:{angle:0,blocks:[p,q]},after:{angle:0,blocks:[center]},
            merges:[{ids:['a','b'],centerId:'a',r:4,c:1,value:2,points:75}]}]);
        expect(plan[0].sprites.find(x=>x.id==='b')).toMatchObject({removed:true,from:{r:4,c:2},to:{r:4,c:1},value:2});
        expect(plan[0].impacts).toEqual([{r:4,c:1,value:2,points:75}]);
    });
    it('composes bounded original synth cues from committed evidence, not proposed refunds',()=>{
        expect(reactorCue(null)).toEqual([]);
        expect(reactorCue({kind:'launch',refunds:0,fusionCount:0})).toHaveLength(1);
        const cue=reactorCue({kind:'launch',refunds:2,fusionCount:2,waveCount:3,rotation:90,portalOpened:true,extracted:true,singularity:true,shield:true});
        expect(cue.length).toBeLessThanOrEqual(10);
        expect(cue.every(n=>n.duration+n.offset<=.8&&n.volume<=.1)).toBe(true);
    });
});

describe('Original optical effect adapter',()=>{
    it('uses spatially correct fusion, fracture, laser and singularity effects at the frame angle',()=>{
        const frame={kind:'fusion',wave:2,before:{angle:90,blocks:[p]},after:{angle:90,blocks:[]},
            merges:[{ids:['a'],centerId:'a',r:4,c:1,value:10,points:500}],
            effects:[{type:'wall-damaged',r:3,c:1,value:-2},{type:'wall-destroyed',r:4,c:3,source:'combustion_engine'},
                {type:'laser',r:0,c:0},{type:'singularity',r:4,c:1},{type:'reserve-growth',value:3}]};
        const raw=JSON.stringify(frame);
        expect(originalImpactEvents(frame)).toEqual([
            {r:1,c:0,key:'fusion',values:{value:10,points:500,combo:2}},
            {r:1,c:1,key:'fracture',values:{value:-2}},
            {r:3,c:0,key:'combustion',values:{relic:'combustion_engine'}},
            {r:0,c:4,key:'laser',values:{}},
        ]);
        expect(motionPlan([frame])[0].singularity).toEqual([{r:1,c:0}]);
        expect(JSON.stringify(frame)).toBe(raw);
    });
});

describe('Original field presentation',()=>{
    it('projects contact effects and thermal transfer sources in the actual frame orientation',()=>{
        const frame={kind:'settle',before:{angle:90,blocks:[p],fields:[{type:'nebula',r:4,c:1}]},after:{angle:90,blocks:[]},
            effects:[{type:'mutation',r:4,c:1,values:{before:6,after:2}},{type:'absorb',r:3,c:1,values:{value:2}},{type:'hotzone',r:4,c:1,factor:9,gold:20,cells:[{r:4,c:1},{r:4,c:2}]}]};
        expect(originalImpactEvents(frame)).toEqual([{r:1,c:0,key:'mutation',values:{before:6,after:2}},{r:1,c:1,key:'absorb',values:{value:2}},
            {r:1,c:0,key:'hotzone',values:{factor:9,gold:20,cells:[{r:1,c:0},{r:2,c:0}]}}]);
        expect(motionPlan([frame])[0].fields).toEqual([{r:1,c:0,type:'nebula'}]);
    });
});

it('projects prism, repulsor, white hole and exchange endpoints for original transfer artwork',()=>{
    const frame={kind:'settle',before:{angle:90,blocks:[]},after:{angle:90,blocks:[]},effects:[
        {type:'refract',r:2,c:2,values:{to:{r:1,c:2},before:4,after:3,fragment:3}},
        {type:'repulse',r:2,c:2,values:{dx:-1,dy:0}},
        {type:'emission',r:1,c:2,values:{from:{r:2,c:2},value:1}},
        {type:'exchange',r:2,c:2,values:{toR:4,toC:0}},
    ]};
    expect(originalImpactEvents(frame)).toEqual([
        {r:2,c:2,key:'refract',values:{to:{r:2,c:3},before:4,after:3,fragment:3}},
        {r:2,c:2,key:'repulse',values:{dx:0,dy:-1}},
        {r:2,c:3,key:'emission',values:{from:{r:2,c:2},value:1}},
        {r:2,c:2,key:'exchange',values:{toR:0,toC:0}},
    ]);
});


it('preserves actual bent gravity paths, spawned origins and teleport identities in committed motion',()=>{
    const q={id:'b',r:0,c:1,val:4,isFrozen:false},spawn={id:'new',r:3,c:3,val:2,isFrozen:false};
    const frame={kind:'settle',before:{angle:0,blocks:[q]},after:{angle:0,blocks:[{...q,r:4,c:0},spawn]},
        routes:[{id:'b',points:[{r:0,c:1},{r:2,c:1},{r:2,c:0},{r:4,c:0}]}],
        effects:[{type:'emission',id:'new',r:3,c:3,values:{from:{r:2,c:3},value:2}}]};
    const sprites=motionPlan([frame])[0].sprites;
    expect(sprites.find(s=>s.id==='b').path).toEqual([{r:0,c:1},{r:2,c:1},{r:2,c:0},{r:4,c:0}]);
    expect(sprites.find(s=>s.id==='new')).toMatchObject({from:{r:2,c:3},to:{r:3,c:3}});
    const swap={kind:'settle',before:{angle:0,blocks:[q,spawn]},after:{angle:0,blocks:[{...q,r:3,c:3},{...spawn,r:0,c:1}]},
        effects:[{type:'exchange',r:0,c:1,values:{toR:3,toC:3},ids:['b','new']}]};
    expect(motionPlan([swap])[0].sprites.every(s=>s.teleport)).toBe(true);
});
it('uses original hazard pitch contours with cancellable bounded gain',()=>{
    const cues=reactorCue({kind:'launch',terrainContacts:['mutation','absorb','exchange','freeze']});
    expect(cues).toContainEqual({freq:760,to:1240,duration:.28,offset:.10,volume:.09,type:'sine'});
    expect(cues).toContainEqual({freq:100,to:22,duration:.70,offset:.08,volume:.10,type:'sawtooth'});
    expect(cues).toContainEqual({freq:600,to:320,duration:.20,offset:.10,volume:.09,type:'square'});
    expect(cues.every(n=>n.duration+n.offset<=.8&&n.volume<=.1)).toBe(true);
});

it('projects simultaneous twin trajectories from independent launch lanes with original transfer endpoints',()=>{
    const a={id:'a',r:4,c:1,val:2,isFrozen:false},b={id:'b',r:3,c:2,val:2,isFrozen:false};
    const frame={kind:'launch',id:'a',lane:1,launchLanes:[{id:'a',lane:1},{id:'b',lane:2}],before:{angle:0,blocks:[]},after:{angle:0,blocks:[a,b]},
        effects:[{type:'twin',r:4,c:1,values:{lanes:[{from:{r:0,c:1},to:{r:4,c:1}},{from:{r:0,c:2},to:{r:3,c:2}}]}}]};
    const step=motionPlan([frame])[0];expect(step.sprites.map(s=>s.from)).toEqual([{r:-1,c:1},{r:-1,c:2}]);
    expect(step.originalEvents[0]).toMatchObject({key:'twin',values:{lanes:frame.effects[0].values.lanes}});
});


describe('Rare audiovisual projection',()=>{
    it('uses committed rare events and the actual transformed coordinates and promotion values',()=>{
        const a={id:'a',r:4,c:0,val:4,isFrozen:false};
        const frame={kind:'settle',before:{angle:90,blocks:[a]},after:{angle:90,blocks:[{...a,val:5}]},effects:[
            {type:'rare-upgrade',id:'a',r:4,c:0,values:{relic:'supernova',value:5}},
            {type:'blast',r:4,c:0,values:{relic:'unstable_core'}},
            {type:'big_bang',r:2,c:2,ids:[],values:{relic:'big_bang'}},
            {type:'stasis_start',r:2,c:2,values:{relic:'time_stasis'}}
        ]};
        const before=JSON.stringify(frame),step=motionPlan([frame])[0];
        expect(step.sprites[0]).toMatchObject({value:4,nextValue:5});
        expect(step.rareFx).toEqual([{type:'blast',r:0,c:0},{type:'big_bang',r:2,c:2},{type:'stasis_start',r:2,c:2}]);
        expect(motionPlan([frame],'off')).toEqual([]);expect(JSON.stringify(frame)).toBe(before);
    });
    it('prioritizes distinct original rare cue contours over generic gadget sound and bounds every phrase',()=>{
        const cases=[['blast',95,38],['supernova',300*Math.pow(1.05946,4),300*Math.pow(1.05946,4)*1.06],['big_bang',110,55],['wormhole',600,320],['stasis_start',800,800],['stasis_end',1200,1200],['sacrifice',300*Math.pow(1.05946,12),300*Math.pow(1.05946,12)*1.06],['paradox_boost',760,1240]];
        for(const [event,freq,to] of cases){
            const cue=reactorCue({kind:'gadget',rareEffects:[event],terrainContacts:event==='wormhole'?['exchange']:[]});
            expect(cue[0]).toMatchObject({freq,to});expect(cue.filter(x=>x.freq===600&&x.to===320)).toHaveLength(event==='wormhole'?1:0);
            expect(cue.every(n=>n.duration+n.offset<=.8&&n.volume<=.1)).toBe(true);
        }
        expect(reactorCue({kind:'gadget',rareEffects:cases.map(x=>x[0]),fusionCount:3,waveCount:8,portalOpened:true}).length).toBeLessThanOrEqual(10);
    });
});

describe('Finale barrier cues',()=>{
    it('keeps three distinct bounded cues ahead of other collision and cascade sounds',()=>{
        for(const broken of [1,2,3]){
            const cue=reactorCue({kind:'launch',finaleEvent:{broken,barrierBroken:true,complete:broken===3},fusionCount:3,waveCount:8,portalOpened:broken===3,terrainContacts:['absorb','hotzone','refract']});
            expect(cue[0].freq).toBe([0,196,294,392][broken]);
            expect(cue.length).toBeLessThanOrEqual(10);
            expect(cue.every(n=>n.duration+n.offset<=.8&&n.volume<=.1)).toBe(true);
        }
        expect(reactorCue({kind:'gadget',finaleEvent:{broken:0,barrierBroken:false,discarded:100}})[0].freq).toBe(95);
    });
});

describe('Committed fusion intensity and promotion reveal',()=>{
    const frame=(value=2,wave=1,size=3)=>({kind:'fusion',wave,before:{angle:90,blocks:[{...p,val:value}]},after:{angle:90,blocks:[{...p,val:Math.min(10,value+1)}]},merges:[{ids:Array.from({length:size},(_,i)=>i?'other-'+i:'a'),centerId:'a',r:4,c:1,value,points:75}]});
    it('uses only real centers, merge size, wave and resulting value',()=>{
        for(const [v,w,n,tier,shards] of [[2,1,3,1,0],[5,1,3,2,4],[2,2,3,2,4],[2,1,4,2,4],[8,1,3,3,8],[2,4,3,3,8],[2,1,5,3,8]]){
            const f=frame(v,w,n),raw=JSON.stringify(f),step=motionPlan([f])[0];
            expect(step.fusionAccents).toEqual([{r:1,c:0,intensity:tier,wave:w,size:n,value:v,resultValue:Math.min(10,v+1),shards}]);
            expect(step.sprites[0].fusionResult).toEqual({value:Math.min(10,v+1),frozen:false});
            expect(step.impacts).toEqual([{r:1,c:0,value:v,points:75}]);
            expect(JSON.stringify(f)).toBe(raw);
        }
    });
    it('bounds extra effects and preserves the original motion budget, including turbo and off',()=>{
        const f=frame(8,4,5);f.merges=Array.from({length:12},()=>({...f.merges[0]}));
        expect(fusionAccents(f)).toHaveLength(6);
        expect(fusionAccents(f,'turbo').every(a=>a.shards===0)).toBe(true);
        expect(fusionAccents(f,'off')).toEqual([]);
        expect(fusionAccents({...f,kind:'settle'})).toEqual([]);
        for(const mode of ['standard','turbo']){
            const plan=motionPlan(Array.from({length:14},()=>f),mode);
            expect(plan).toHaveLength(12);expect(plan.reduce((n,s)=>n+s.ms,0)).toBeLessThanOrEqual(mode==='turbo'?120:1800);
        }
        expect(motionPlan([f],'off')).toEqual([]);
    });
});

describe('Committed rotation direction and thaw presentation',()=>{
    it('uses the exact signed angle, real endpoint and frozen state without modifying a frame',()=>{
        for(const delta of [-180,-90,90,180,270]){
            const before={...p,isFrozen:true},after={...p,isFrozen:false};
            const frame={kind:'rotation',delta,before:{angle:270,blocks:[before],fields:[]},after:{angle:270+delta,blocks:[after],fields:[]}};
            const raw=JSON.stringify(frame),step=motionPlan([frame])[0];
            expect(step.turn).toEqual({delta,direction:delta>0?'cw':'ccw',degrees:Math.abs(delta),fromAngle:270,toAngle:((270+delta)%360+360)%360,full:true});
            expect(step.sprites[0]).toMatchObject({from:{r:3,c:4},to:{r:3,c:4},frozen:true,turnThawed:true,path:[]});
            expect(motionPlan([frame],'turbo')[0].turn.full).toBe(false);
            expect(JSON.stringify(frame)).toBe(raw);
        }
    });
    it('never signals a non-rotation and protects actual turn duration',()=>{
        const frame={kind:'rotation',delta:0,before:{angle:0,blocks:[p]},after:{angle:0,blocks:[p]}};
        expect(rotationAccent(frame)).toBeNull();expect(motionPlan([frame])[0].turn).toBeNull();
        expect(rotationAccent({...frame,delta:360})).toBeNull();
        expect(rotationAccent({...frame,kind:'settle',delta:90})).toBeNull();
        expect(rotationAccent({...frame,delta:90},'off')).toBeNull();
        expect(motionPlan(Array(12).fill({...frame,delta:90,after:{angle:90,blocks:[p]}})).every(s=>s.ms===500)).toBe(true);
    });
});

describe('Committed destruction presentation',()=>{
    const wall={...p,id:'wall',val:-3},weak={...p,id:'weak',c:2,val:-1},cube={...p,id:'cube',c:3,val:4},outside={...p,id:'outside',r:0,c:0,val:4};
    const frame={kind:'laser',before:{angle:90,blocks:[wall,weak,cube,outside]},after:{angle:90,blocks:[{...wall,val:-2},outside]},effects:[
        {type:'blast',r:4,c:2,values:{count:3}},{type:'wall-damaged',id:'wall',r:4,c:1,value:-2},{type:'wall-destroyed',id:'weak',r:4,c:2,source:'unstable_core'}]};
    it('distinguishes actual wall damage, destruction and removed positive blast targets',()=>{
        const raw=JSON.stringify(frame),step=motionPlan([frame])[0];
        expect(step.destruction).toEqual([
            {id:'wall',r:1,c:0,kind:'fracture',source:'blast',depth:3,remaining:2,shards:2},
            {id:'weak',r:2,c:0,kind:'shatter',source:'blast',depth:1,remaining:0,shards:5},
            {id:'cube',r:3,c:0,kind:'shatter',source:'blast',depth:0,remaining:0,shards:4}]);
        expect(step.sprites.find(s=>s.id==='wall').wallResult).toEqual({value:-2,frozen:false});
        expect(step.sprites.find(s=>s.id==='weak').destruction).toBe('blast');
        expect(step.sprites.find(s=>s.id==='outside').destruction).toBeUndefined();
        expect(JSON.stringify(frame)).toBe(raw);
    });
    it('deduplicates laser destruction, does not relabel black holes, and bounds accents',()=>{
        const laser={...frame,after:{angle:90,blocks:[wall,cube,outside]},effects:[{type:'wall-destroyed',id:'weak',r:4,c:2,source:'laser'},{type:'laser',id:'weak',r:4,c:2}]};
        expect(destructionAccents(laser)).toEqual([{id:'weak',r:2,c:0,kind:'shatter',source:'laser',depth:1,remaining:0,shards:5}]);
        expect(destructionAccents({...laser,effects:[{type:'wall-destroyed',id:'weak',r:4,c:2,source:'blackhole'}]})).toEqual([]);
        expect(destructionAccents(frame,'turbo').every(a=>a.shards===0)).toBe(true);
        expect(destructionAccents(frame,'off')).toEqual([]);
        expect(destructionAccents({...laser,effects:Array.from({length:20},(_,i)=>({type:'laser',id:'cell'+i,r:Math.floor(i/5),c:i%5}))})).toHaveLength(9);
    });
});

describe('Committed terrain lifecycle and contact accents',()=>{
    it('never reactivates a retained field and distinguishes replacement at the same cell',()=>{
        const frame={kind:'terrain',before:{angle:90,blocks:[],fields:[{type:'hotzone',r:2,c:2},{type:'prism',r:4,c:1}]},after:{angle:90,blocks:[],fields:[{type:'hotzone',r:2,c:2},{type:'blackhole',r:4,c:1}]}};
        expect(terrainTransitions(frame)).toEqual([{r:1,c:0,type:'prism',state:'departing'},{r:1,c:0,type:'blackhole',state:'arriving'}]);
        expect(motionPlan([frame])[0].fields).toEqual([{r:2,c:2,type:'hotzone'},{r:1,c:0,type:'blackhole'}]);
        expect(terrainTransitions({...frame,kind:'rotation'})).toEqual([]);
        expect(terrainTransitions(frame,'off')).toEqual([]);
    });
    it('recognizes actual hazard contacts, deduplicates, excludes unrelated relics and keeps real coordinates',()=>{
        const fields=[{type:'nebula',r:4,c:1},{type:'prism',r:3,c:1},{type:'whitehole',r:2,c:1},{type:'blackhole',r:1,c:1},{type:'corrosive',r:0,c:1},{type:'repulsor',r:4,c:2}];
        const frame={kind:'settle',before:{angle:90,blocks:[],fields},after:{angle:90,blocks:[],fields},effects:[
            {type:'mutation',r:4,c:1,values:{before:6,after:2}},{type:'mutation',r:4,c:1,values:{before:6,after:2}},
            {type:'refract',r:3,c:1,values:{to:{r:3,c:2}}},{type:'emission',r:2,c:2,values:{from:{r:2,c:1},value:2}},
            {type:'absorb',r:1,c:1,values:{value:3}},{type:'erode',r:0,c:1,values:{before:2,after:1}},
            {type:'repulse',r:4,c:2,values:{dx:-1,dy:0}},{type:'freeze',r:4,c:0,values:{relic:'permafrost'}},
            {type:'mutation',r:0,c:0,values:{before:4,after:2}}]};
        const raw=JSON.stringify(frame);
        expect(terrainAccents(frame).map(a=>[a.type,a.r,a.c])).toEqual([['nebula',1,0],['prism',1,1],['whitehole',2,2],['blackhole',1,3],['corrosive',1,4],['repulsor',2,0]]);
        expect(terrainAccents(frame,'turbo').every(a=>!a.full)).toBe(true);
        expect(terrainAccents(frame,'off')).toEqual([]);
        expect(JSON.stringify(frame)).toBe(raw);
    });
    it('supports committed instant fields and thermal fusion without implying a permanent field',()=>{
        const frame={kind:'fusion',before:{angle:0,blocks:[],fields:[]},after:{angle:0,blocks:[],fields:[]},effects:[
            {type:'freeze',r:0,c:1,values:{value:3}},{type:'exchange',r:1,c:1,values:{toR:3,toC:4}},
            {type:'hotzone',r:4,c:1,cells:[{r:4,c:0}],factor:2,gold:0}]};
        expect(terrainAccents(frame).map(a=>a.type)).toEqual(['ice','portal','hotzone']);
        expect(terrainTransitions(frame)).toEqual([]);
    });
});

describe('Bounded committed motion capture',()=>{
    const make=(i,kind='settle',extra={})=>({id:i,kind,before:{angle:0,blocks:[p]},after:{angle:0,blocks:[p]},...extra});
    it('retains the first and last three frames and late critical rotation/terrain/contacts in order',()=>{
        const all=Array.from({length:35},(_,i)=>make(i));
        all[17]=make(17,'rotation',{delta:90,after:{angle:90,blocks:[p]}});
        all[18]=make(18,'terrain');
        all[22]=make(22,'settle',{effects:[{type:'mutation',r:4,c:1}]});
        all[27]=make(27,'fusion',{wave:7,merges:[]});
        all[30]=make(30,'terrain');
        const raw=JSON.stringify(all),history=[];
        for(const f of all){appendMotionFrame(history,f);expect(history.length).toBeLessThanOrEqual(12);}
        expect(history.slice(0,3)).toEqual(all.slice(0,3));
        expect(history.slice(-3)).toEqual(all.slice(-3));
        expect(history.map(f=>f.id)).toEqual([...history.map(f=>f.id)].sort((a,b)=>a-b));
        for(const i of [17,18,22,27,30])expect(history).toContain(all[i]);
        expect(JSON.stringify(all)).toBe(raw);
        for(const [mode,budget] of [['standard',1800],['turbo',120]])expect(motionPlan(history,mode).reduce((n,f)=>n+f.ms,0)).toBeLessThanOrEqual(budget);
        expect(motionPlan(history,'off')).toEqual([]);
    });
    it('preserves every frame in a short action without reordering or cloning',()=>{
        const all=Array.from({length:12},(_,i)=>make(i)),history=[];
        for(const f of all)appendMotionFrame(history,f);
        expect(history).toEqual(all);expect(history.every((f,i)=>f===all[i])).toBe(true);
    });
});

describe('Priority outcome audio',()=>{
    const busy={kind:'launch',fusionCount:8,waveCount:8,rareEffects:['blast','supernova','big_bang','stasis_start'],terrainContacts:['mutation','absorb','freeze'],rotation:90,refunds:2};
    it('never loses the opening, bonus or extraction phrase to dense cascades',()=>{
        expect(reactorCue({...busy,portalOpened:true}).slice(0,2).map(n=>n.freq)).toEqual([440,659]);
        expect(reactorCue({...busy,portalBonusEarned:true}).slice(0,2).map(n=>n.freq)).toEqual([554,831]);
        expect(reactorCue({...busy,portalOpened:true,portalBonusEarned:true,extracted:true}).slice(0,3).map(n=>n.freq)).toEqual([440,554,659]);
        const finale=reactorCue({...busy,finaleEvent:{broken:3,barrierBroken:true,complete:true},portalOpened:true});
        expect(finale.slice(0,6).map(n=>n.freq)).toEqual([392,85,588,784,440,659]);
        expect(finale.length).toBeLessThanOrEqual(10);
        expect(finale.every(n=>n.duration+n.offset<=.8&&n.volume<=.1)).toBe(true);
    });
});

it('protects real turn and its first gravity pass even in a long cascade',()=>{
    for(const delta of [-90,90,-180,180,270]){
        const before={angle:0,blocks:[p]},after={angle:delta,blocks:[p]};
        const fill={kind:'fusion',before,after:before};
        const rotation={kind:'rotation',delta,before,after};
        const settle={kind:'settle',before:after,after:{angle:delta,blocks:[{...p,r:2}]}};
        const history=[...Array(5).fill(fill),rotation,settle,...Array(5).fill(fill)];
        const plan=motionPlan(history);
        expect(plan[5].ms).toBeGreaterThanOrEqual(500);
        expect(plan[6].ms).toBe(300);
        expect(plan.reduce((n,f)=>n+f.ms,0)).toBeLessThanOrEqual(Math.max(1800,plan[5].ms+300+900));
        const captured=[];
        for(const f of [...Array(8).fill(fill),rotation,settle,...Array(22).fill(fill)])appendMotionFrame(captured,f);
        expect(captured).toContain(rotation);expect(captured).toContain(settle);
    }
});
