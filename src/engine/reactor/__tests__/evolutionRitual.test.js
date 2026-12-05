import {describe,it,expect} from 'vitest';
import {supernovaTargets,ritualTarget,ritualNeighbors} from '../rareRelics.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,chooseDraftRotation,commitDraft,validDraft,readDraft} from '../saveDraft.js';
import {resolvePhaseTwoEntry} from '../phaseEntry.js';
import {canActivate} from '../gadgets.js';
import {motionPlan} from '../motion.js';
const fresh=ids=>createInitialReactorDraft({runId:'evolution-ritual',seed:'evolution-ritual',relics:ids.map(x=>typeof x==='string'?{id:x,level:1}:x)});
const cube=(id,r,c,val,isFrozen=false)=>({id,r,c,val,isFrozen});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const stage=(db,r,command)=>stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});
const commit=(db,p)=>{expect(p.ok).toBe(true);const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveEntry:resolvePhaseTwoEntry});expect(done.ok).toBe(true);expect(validDraft(done.snapshot)).toBe(true);return done;};
const act=(db,r,command)=>commit(db,stage(db,r,command));
const evolve={kind:'gadget',id:'supernova'};
const launch=lane=>({kind:'launch',lane,rotation:null});
describe('Run-latched evolution and real rotation ritual',()=>{
    it('only promotes eligible numerics, preserves frozen state and records a single committed use',()=>{
        const s=fresh(['unstable_core','supernova']);s.board.blocks=[cube('one',4,0,1),cube('nine',4,2,9,true),cube('wall',4,3,-2),cube('ten',4,4,10)];
        expect(supernovaTargets(s.board.blocks).map(x=>x.id)).toEqual(['one','nine']);
        const db=storage(),a=initializeDraft(db,s),p=stage(db,a,evolve),done=commit(db,p);
        expect(done.snapshot.board.blocks.map(b=>[b.id,b.val]).sort()).toEqual([['nine',10],['one',2],['ten',10],['wall',-2]]);
        expect(done.snapshot.board.blocks.find(b=>b.id==='nine').isFrozen).toBe(true);
        expect(done.snapshot.board.maxBlock).toBe(10);expect(done.snapshot.board.supernovaPhase).toBe(1);
        expect(done.snapshot.gadgets.supernovaUsed).toBe(true);expect(done.snapshot.gadgets.rareUses.supernova).toBe(1);
        expect(done.snapshot.encounter.energy.spent).toBe(0);expect(done.feedback.refunds).toBe(0);
        expect(readDraft(db).raw).toBe(done.raw);expect(stage(db,done,evolve).ok).toBe(false);
        expect(commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard}).ok).toBe(false);
        expect(motionPlan(done.feedback.motion).flatMap(f=>f.originalEvents).filter(e=>e.key==='supernova')).toHaveLength(1);
    });
    it('rejects empty or all-max activation, unowned activation and inconsistent receipts',()=>{
        for(const ids of [[],['supernova']]){
            const s=fresh(ids);s.board.blocks=[cube('ten',4,0,10),cube('wall',4,1,-1)];const db=storage(),a=initializeDraft(db,s);
            expect(stage(db,a,evolve).ok).toBe(false);
        }
        const s=fresh(['supernova']);s.board.supernovaPhase=1;expect(validDraft(s)).toBe(false);
        s.board.supernovaPhase=0;s.gadgets.supernovaUsed=true;expect(validDraft(s)).toBe(false);
    });
    it('carries real evolution receipt through extraction and phase entry while clearing phase use count',()=>{
        const s=fresh(['supernova',{id:'multiplier',level:3}]);s.board.blocks=[cube('a',4,0,9),cube('b',4,1,9),cube('c',4,2,9)];
        const db=storage(),done=act(db,initializeDraft(db,s),evolve);
        expect(done.feedback.fusionCount).toBeGreaterThan(0);
        expect(['portal','extract']).toContain(done.snapshot.encounter.status);
        expect(done.feedback.refunds).toBe(0);
        const shop=act(db,done,{kind:'extract'}),entered=act(db,shop,{kind:'enter',type:'transit',maintenance:[]});
        expect(entered.snapshot.encounter.contract.phase).toBe(2);expect(entered.snapshot.board.supernovaPhase).toBe(1);
        expect(entered.snapshot.gadgets.supernovaUsed).toBe(true);expect(entered.snapshot.gadgets.rareUses.supernova).toBe(0);
        expect(canActivate(entered.snapshot.gadgets,'supernova','gadget')).toBe(false);
        expect(stage(db,entered,evolve).ok).toBe(false);
        const bad=structuredClone(entered.snapshot);bad.board.supernovaPhase=0;expect(validDraft(bad)).toBe(false);
    });
    it('selects only minimum positive material and promotes cardinal 1–6 with no seam',()=>{
        const t=cube('target',0,0,1),blocks=[t,cube('wall',1,0,-1),cube('neighbor',0,1,6),cube('seam',0,4,2),cube('diagonal',1,1,4),cube('joker',2,0,0)];
        expect(ritualTarget(blocks,()=>0)).toBe(t);expect(ritualNeighbors(blocks,t).map(x=>x.id)).toEqual(['neighbor']);
        expect(ritualTarget([blocks[1],blocks[5]],()=>{throw Error('Unexpected RNG');})).toBeNull();
    });
    it('sacrifices once after actual rotation and promotes a real adjacent cube without direct reward',()=>{
        const s=fresh(['ritual_sacrifice']);s.board.nextPiece=8;s.board.blocks=[cube('low',4,0,1),cube('neighbor',4,1,6),cube('far',4,4,9)];
        const quietDb=storage(),quiet=act(quietDb,initializeDraft(quietDb,s),launch(3));
        expect(quiet.snapshot.board.blocks.some(x=>x.id==='low')).toBe(true);
        s.board.rotationRemaining=1;s.board.nextRotationDelta=180;
        const db=storage(),done=act(db,initializeDraft(db,s),launch(3));
        expect(done.snapshot.board.blocks.some(x=>x.id==='low')).toBe(false);
        expect(done.snapshot.board.blocks.find(x=>x.id==='neighbor').val).toBe(7);
        expect(done.snapshot.board.blocks.find(x=>x.id==='far').val).toBe(9);
        expect(done.snapshot.encounter.score).toBe(0);expect(done.snapshot.encounter.wallet).toBe(0);
        expect(done.feedback.refunds).toBe(0);expect(done.snapshot.encounter.eventFragments).toBe(0);
        expect(motionPlan(done.feedback.motion).flatMap(f=>f.originalEvents).filter(e=>e.key==='sacrifice')).toHaveLength(1);
    });
    it('manual zero-angle choice does not consume ritual, and free Evolution never triggers it',()=>{
        const s=fresh(['ritual_sacrifice','supernova',{id:'giroscopio',level:3}]);s.board.rotationRemaining=1;s.board.nextPiece=7;
        s.board.blocks=[cube('low',4,0,1),cube('neighbor',4,1,6)];
        const db=storage(),a=initializeDraft(db,s),p=stage(db,a,launch(3));
        expect(p.ok).toBe(true);expect(commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard}).error).toBe('rotation-required');
        const zero=chooseDraftRotation(db,{expectedRaw:p.raw,direction:'down'}),done=commit(db,zero);
        expect(done.snapshot.board.angle).toBe(0);expect(done.snapshot.board.blocks.some(x=>x.id==='low')).toBe(true);
        expect(done.feedback.motion.flatMap(f=>f.effects??[]).some(e=>e.type==='sacrifice')).toBe(false);
        const evolved=act(db,done,evolve);
        expect(evolved.snapshot.board.blocks.find(x=>x.id==='low').val).toBe(2);
        expect(evolved.feedback.motion.flatMap(f=>f.effects??[]).some(e=>e.type==='sacrifice')).toBe(false);
    });
});
