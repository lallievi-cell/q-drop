import {describe,it,expect} from 'vitest';
import {motionPlan,reactorCue,originalImpactEvents} from '../motion.js';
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
