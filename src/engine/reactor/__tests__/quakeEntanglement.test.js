import {describe,it,expect} from 'vitest';
import {quakeTargets} from '../physicalRelics.js';
import {resolveInstantTerrain} from '../terrain.js';
import {scoreFusion} from '../fusionRules.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,validDraft} from '../saveDraft.js';
import {motionPlan} from '../motion.js';
import {mapVisualToBoardCoords,getGravityDir} from '../../grid';
const cube=(id,r,c,val,isFrozen=false)=>({id,r,c,val,isFrozen});
const fresh=relics=>createInitialReactorDraft({runId:'quake-entanglement',seed:'quake-entanglement',relics});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const prepare=(db,s,lane)=>{const a=initializeDraft(db,s);expect(a.ok).toBe(true);const p=stageDraft(db,{expectedRaw:a.raw,expectedRevision:a.snapshot.revision,command:{kind:'launch',lane,rotation:null}});expect(p.ok).toBe(true);return p;};
const play=(s,lane)=>{const db=storage(),p=prepare(db,s,lane),done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});expect(done.ok).toBe(true);expect(validDraft(done.snapshot)).toBe(true);return done;};
const noDraw=()=>{throw Error('Unexpected RNG draw');};
describe('Rotation-driven physical relics',()=>{
    it('selects only the gravity-facing edge in all four orientations, with exact V2 target counts',()=>{
        for(const angle of [0,90,180,270]){
            const b=[[0,4,1],[1,4,1],[2,4,-3],[3,4,-1],[4,3,1],[0,2,-2]].map(([c,r,v],i)=>({...cube('b'+i,0,0,v),...mapVisualToBoardCoords(c,r,angle)}));
            const dir=getGravityDir(angle);
            expect(quakeTargets(b,dir,1,()=>0)).toHaveLength(1);
            expect(quakeTargets(b,dir,2,noDraw).map(x=>x.id).sort()).toEqual(['b0','b1']);
            const wall=quakeTargets(b,dir,3,()=>.9);expect(wall).toHaveLength(1);expect(['b2','b3']).toContain(wall[0].id);
            expect(quakeTargets([],dir,3,noDraw)).toEqual([]);
        }
    });
    it('triggers once on real 180-degree rotation, not an ordinary launch',()=>{
        for(const lv of [1,2]){
            const s=fresh([{id:'quake',level:lv}]);s.board.nextPiece=4;
            s.board.blocks=[cube('a',4,0,1),cube('b',4,3,1)];
            const ordinary=play(s,2);expect(ordinary.snapshot.encounter.score).toBe(0);
            s.board.rotationRemaining=1;s.board.nextRotationDelta=180;
            const done=play(s,2);
            expect(done.snapshot.encounter.score).toBe(lv===1?50:100);
            expect(done.snapshot.board.blocks.filter(b=>b.val===1)).toHaveLength(lv===1?1:0);
            expect(done.feedback.motion.flatMap(f=>f.effects??[]).filter(e=>e.type==='quake')).toHaveLength(lv===1?1:2);
            expect(motionPlan(done.feedback.motion).flatMap(f=>f.originalEvents).some(e=>e.key==='quake')).toBe(true);
        }
    });
    it('converts only one actual wall at L3 without wall fragment or gold, preserving crusher count',()=>{
        const s=fresh([{id:'quake',level:3},{id:'sbriciolatore',level:1}]);s.board.nextPiece=4;
        s.board.blocks=[cube('a',4,0,-3),cube('b',4,4,-2)];
        s.board.rotationRemaining=1;s.board.nextRotationDelta=180;
        const done=play(s,2);
        expect(done.snapshot.board.blocks.filter(b=>b.val<0)).toHaveLength(1);
        expect(done.snapshot.board.blocks.filter(b=>b.val===1)).toHaveLength(1);
        expect(done.snapshot.board.crusherWalls).toBe(1);
        expect(done.snapshot.encounter.wallet).toBe(0);expect(done.snapshot.encounter.eventFragments).toBe(0);
        expect(done.feedback.motion.flatMap(f=>f.effects??[]).filter(e=>e.type==='transform')).toHaveLength(1);
    });
    it('promotes only swapped positive pieces, at most two disjoint pairs, with no overwrite',()=>{
        const source=[cube('a',4,0,9),cube('b',4,1,9),cube('c',4,2,10),cube('d',4,3,10),cube('w',4,4,-3),cube('j',3,4,0)];
        for(const lv of [0,1,2,3]){
            const blocks=structuredClone(source),events=resolveInstantTerrain(blocks,'portal',1,()=>.999,lv);
            expect(events).toHaveLength(lv===3?2:1);
            expect(new Set(events.flatMap(e=>e.ids)).size).toBe(events.length*2);
            expect(blocks.find(x=>x.id==='w')).toEqual(source[4]);expect(blocks.find(x=>x.id==='j')).toEqual(source[5]);
            expect(blocks.find(x=>x.id==='a').val).toBe(lv?10:9);
            expect(blocks.every(b=>b.val<=10)).toBe(true);
            expect(new Set(blocks.map(b=>b.r+':'+b.c)).size).toBe(blocks.length);
            expect(events.filter(e=>e.equalPair)).toHaveLength(lv>=2?events.length:0);
        }
        expect(resolveInstantTerrain([source[0]],'portal',1,noDraw,3)).toEqual([]);
    });
    it('doubles a real equal-pair fusion once, not unrelated groups or unowned bonuses',()=>{
        const group=[cube('a',4,0,2),cube('b',4,1,2),cube('c',4,2,2),cube('d',4,3,2)];
        const f={group,val:2,center:group[1]},relics=[{id:'entanglement',level:3}];
        const base=scoreFusion(f,[],[]).points;
        const ctx={entangledPairs:[['a','b'],['c','d']]};
        expect(scoreFusion(f,relics,[],ctx).points).toBe(base*2);
        expect(scoreFusion(f,[{id:'entanglement',level:1}],[],ctx).points).toBe(base);
        expect(scoreFusion(f,relics,[],{entangledPairs:[['a','other']]}).points).toBe(base);
    });
    it('executes a real equal portal pair and subsequent fusion through the journal, deterministic replay',()=>{
        const s=fresh([{id:'entanglement',level:2},{id:'discount',level:2}]);s.board.blocks=[cube('a',4,0,1)];
        s.board.rotationRemaining=1;s.board.nextRotationDelta=90;s.board.rotationHazard='portal';
        const a=storage(),b=storage(),pa=prepare(a,s,3),pb=prepare(b,s,3);
        const r=resolveReactorBoard(pa.snapshot,pa.snapshot.pending.command);
        expect(r.events.filter(e=>e.type==='exchange')).toHaveLength(1);
        expect(r.events.find(e=>e.type==='exchange').equalPair).toBe(true);
        expect(r.events.filter(e=>e.type==='fusion')).toHaveLength(1);
        expect(r.events.find(e=>e.type==='fusion').relics).toContain('entanglement');
        expect(r.evidence.score).toBe(200);
        const commit=(db,p)=>commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});
        const x=commit(a,pa),y=commit(b,pb);expect(x.ok).toBe(true);expect(y.ok).toBe(true);expect(x.raw).toBe(y.raw);
        expect(x.snapshot.board.blocks.map(b=>b.val)).toEqual([3]);expect(x.snapshot.board.rotationHazard).toBeNull();
        expect(motionPlan(x.feedback.motion).flatMap(f=>f.originalEvents).some(e=>e.key==='exchange'&&e.values.relic==='entanglement')).toBe(true);
    });
});
