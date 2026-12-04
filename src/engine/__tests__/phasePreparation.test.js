import { describe,expect,it } from 'vitest';
import { planPhasePreparation } from '../phasePreparation';
import { computePhaseSpec } from '../routeRules';
import { getPhaseWallCount,preparePhaseBoard } from '../phaseBoard';
import { getGravityDir } from '../grid';
import { applyGravityStep } from '../gravity';
import { createSeededRng,shuffleArray } from '../prng';
import { drawWallValue } from '../turnRules';
import { resolveCoreRules } from '../coreRules';
const input=(p,type,extra={})=>({blocks:[],boardAngle:0,rngState:12345,activeRelics:[],coreId:'core_standard',configurationId:'core_standard:equilibrium',spec:computePhaseSpec({p,type}),...extra});
const semantic=blocks=>blocks.map(block=>Object.fromEntries(Object.entries(block).filter(([key])=>key!=='id'))).sort((a,b)=>a.r-b.r||a.c-b.c||a.val-b.val);
function reference(i){
    const rng=createSeededRng(i.rngState),dir=getGravityDir(i.boardAngle);
    const hazard=i.spec.anomalyId==='event_horizon'?[{id:'anomaly_bh',type:'blackhole',r:2,c:2,isPermanent:true}]:[];
    const gravity=(blocks,d)=>applyGravityStep(blocks,d,{gridHazards:hazard,activeRelics:i.activeRelics,rng}).moved;
    const {blocks,wallCells}=preparePhaseBoard(structuredClone(i.blocks),dir,rng,gravity);
    const n=getPhaseWallCount(i.spec.p,i.coreId,i.spec.anomalyId?{id:i.spec.anomalyId}:null,resolveCoreRules(i.coreId,i.configurationId));
    shuffleArray(wallCells,rng).slice(0,n+i.spec.extraWalls).forEach(({r,c},j)=>blocks.push({id:'legacy-'+j,val:j<n?drawWallValue(i.spec.p,rng):-1,r,c,isNew:false}));
    let moving=true;while(moving)moving=gravity(blocks,dir);
    return {blocks,rngState:rng.getState()};
}
describe('pure phase preparation',()=>{
    it('does not mutate source or RNG and returns deterministic extra quarry walls',()=>{
        const i=input(4,'quarry'),before=structuredClone(i);
        const a=planPhasePreparation(i),b=planPhasePreparation(i);
        expect(a).toEqual(b);
        expect(i).toEqual(before);
        expect(a).toMatchObject({ok:true,normalWalls:2,extraWallsSpawned:2,hasOpenEntry:true});
        expect(a.spawned).toHaveLength(4);
        expect(new Set(a.blocks.filter(b=>!b.isDestroyed).map(b=>b.r+':'+b.c)).size).toBe(4);
    });
    it('rejects a sealed board instead of awarding a partial quarry',()=>{
        const blocks=Array.from({length:25},(_,j)=>({id:'b'+j,val:3,r:Math.floor(j/5),c:j%5,isFrozen:true}));
        expect(planPhasePreparation(input(4,'quarry',{blocks}))).toMatchObject({ok:false,reason:'quarry-space'});
        expect(planPhasePreparation(input(4,'transit',{blocks}))).toMatchObject({ok:true,hasOpenEntry:false,extraWallsSpawned:0});
    });
    it('preserves legacy pre-cascade board and RNG across gravity directions and relic states',()=>{
        const blocks=[{id:'a',val:1,r:2,c:0},{id:'b',val:2,r:3,c:1},{id:'c',val:6,r:0,c:1},{id:'d',val:-2,r:4,c:2}];
        for(const boardAngle of [0,90,180,270])for(const activeRelics of [[],[{id:'ballast',level:3}],[{id:'controlled_paradox',level:1}]]){
            for(const [p,type,anomalyId] of [[4,'transit',null],[4,'quarry',null],[5,'transit',null],[6,'boss','event_horizon'],[6,'boss','petrifying'],[7,'transit',null]]){
                const i={...input(4,'transit'),blocks,boardAngle,activeRelics,spec:computePhaseSpec({p,type,anomalyId})};
                const a=planPhasePreparation(i),b=reference(i);
                if(type==='quarry'&&!a.ok)continue;
                expect(a.ok).toBe(true);
                expect(semantic(a.blocks)).toEqual(semantic(b.blocks));
                expect(a.rngState).toBe(b.rngState);
            }
        }
    });
    it('changes preparation evidence when shop relics change and rejects invalid boards/specs',()=>{
        const i=input(4,'quarry');
        const a=planPhasePreparation(i),b=planPhasePreparation({...i,activeRelics:[{id:'ballast',level:3}]});
        expect(a.fingerprint).not.toBe(b.fingerprint);
        expect(()=>planPhasePreparation({...i,spec:{...i.spec,extraWalls:4}})).toThrow();
        expect(()=>planPhasePreparation({...i,blocks:[{id:'a',r:0,c:0,val:1},{id:'b',r:0,c:0,val:2}]})).toThrow();
    });
});
