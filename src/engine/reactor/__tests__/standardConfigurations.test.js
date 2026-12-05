import {describe,it,expect} from 'vitest';
import {standardFusionPercent,STANDARD_CONFIGURATION} from '../coreLoadout.js';
import {scoreFusion} from '../fusionRules.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,validDraft,readDraft} from '../saveDraft.js';
import {createReactorRuntime} from '../runtime.js';
const synthesis='core_standard:synthesis',resonance='core_standard:resonance';
const cube=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const fresh=(configurationId,relics=[])=>createInitialReactorDraft({runId:'standard-fixture',seed:'standard-fixture',configurationId,relics});
const group=(n,val=1)=>{const cubes=Array.from({length:n},(_,i)=>cube('c'+i,4-Math.floor(i/5),i%5,val));return {val,group:cubes,center:cubes[0]};};
const play=(s,lane,joker=false)=>{
    const db=storage(),init=initializeDraft(db,s);expect(init.ok).toBe(true);
    const p=stageDraft(db,{expectedRaw:init.raw,expectedRevision:init.snapshot.revision,command:{kind:'launch',lane,rotation:null,...(joker?{joker:true}:{})}});expect(p.ok).toBe(true);
    const resolution=resolveReactorBoard(p.snapshot,p.snapshot.pending.command);
    const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});expect(done.ok).toBe(true);
    expect(readDraft(db).snapshot).toEqual(done.snapshot);
    expect(createReactorRuntime(db).restore().snapshot).toEqual(done.snapshot);
    return {done,resolution};
};
describe('Reactor Standard specializations (fixture-only)',()=>{
    it('matches GDD coefficients and excludes nonhomogeneous and special fusion families',()=>{
        for(const [n,p] of [[2,95],[3,95],[4,120],[5,130],[6,140],[10,140]]){
            const f=group(n);
            expect(standardFusionPercent(synthesis,f,1)).toBe(p);
            expect(standardFusionPercent(STANDARD_CONFIGURATION,f,1)).toBe(100);
            for(const flag of ['isSequential','isAssimilation','isPrecision'])expect(standardFusionPercent(synthesis,{...f,[flag]:true},1)).toBe(100);
            const joker=group(n);joker.group[0].val=0;expect(standardFusionPercent(synthesis,joker,1)).toBe(100);
            const mixed=group(n);mixed.group[0].val=2;expect(standardFusionPercent(synthesis,mixed,1)).toBe(100);
        }
        for(const [wave,p] of [[1,95],[2,130],[3,150],[10,150]])expect(standardFusionPercent(resonance,group(3),wave)).toBe(p);
        expect(()=>standardFusionPercent('core_cartographer:tracker',group(3),1)).toThrow();
    });
    it('applies percent once to final heat/relic score, including integer rounding',()=>{
        const f=group(4),relics=[{id:'critical_mass',level:2},{id:'architect',level:2}],fields=[{type:'hotzone',r:4,c:0}];
        const ctx={combo:3,multiplier:1.75,rotationFactor:5,wave:2};
        const base=scoreFusion(f,relics,fields,ctx).points;
        expect(base).toBeGreaterThan(0);
        expect(scoreFusion(f,relics,fields,{...ctx,configurationId:synthesis}).points).toBe(Math.floor(base*120/100));
        expect(scoreFusion(f,relics,fields,{...ctx,configurationId:resonance}).points).toBe(Math.floor(base*130/100));
    });
    it('commits genuine size 3 and size 4 fusions with exact score changes and no extra debit',()=>{
        for(const [n,p] of [[3,95],[4,120]]){
            const results=[STANDARD_CONFIGURATION,synthesis].map(id=>{
                const s=fresh(id);s.board.blocks=Array.from({length:n-1},(_,i)=>cube('b'+i,4,i,1));
                return play(s,n-1);
            });
            const [a,b]=results;
            const af=a.resolution.events.filter(e=>e.type==='fusion'),bf=b.resolution.events.filter(e=>e.type==='fusion');
            expect(af).toHaveLength(1);expect(bf).toHaveLength(1);expect(bf[0].size).toBe(n);
            expect(bf[0].points).toBe(Math.floor(af[0].points*p/100));expect(bf[0].configurationPercent).toBe(p);
            expect(b.done.snapshot.encounter.score).toBe(bf[0].points);
            expect(b.done.snapshot.encounter.energy).toEqual(a.done.snapshot.encounter.energy);
            expect(b.done.snapshot.board).toEqual(a.done.snapshot.board);
        }
    });
    it('uses true cascade wave rather than amplified combo and preserves deterministic recovery',()=>{
        const results=[STANDARD_CONFIGURATION,resonance].map(id=>{
            const s=fresh(id,[{id:'discount',level:2},{id:'cascade_amp',level:3}]);
            s.board.blocks=[cube('a',4,0,1),cube('b',3,0,2)];
            return play(s,1);
        });
        const [a,b]=results.map(x=>x.resolution.events.filter(e=>e.type==='fusion'));
        expect(a.map(e=>e.wave)).toEqual([1,2]);expect(b.map(e=>e.wave)).toEqual([1,2]);
        expect(b.map(e=>e.points)).toEqual(a.map((e,i)=>Math.floor(e.points*[95,130][i]/100)));
        expect(b.map(e=>e.configurationPercent)).toEqual([95,130]);
        expect(results[1].done.snapshot.board).toEqual(results[0].done.snapshot.board);
    });
    it('preserves default saves and refuses unknown or unimplemented configurations',()=>{
        expect(fresh(undefined).configurationId).toBe(STANDARD_CONFIGURATION);
        for(const id of [STANDARD_CONFIGURATION,synthesis,resonance])expect(validDraft(fresh(id))).toBe(true);
        for(const id of ['core_standard:unknown','core_cartographer:tracker',null]){
            const s=fresh();s.configurationId=id;expect(validDraft(s)).toBe(false);
            expect(createReactorRuntime(storage()).initialize({runId:'invalid',seed:'invalid',configurationId:id}).ok).toBe(false);
        }
    });
});
