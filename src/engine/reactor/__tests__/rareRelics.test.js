import {describe,it,expect} from 'vitest';
import {blastTargets} from '../rareRelics.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,validDraft,readDraft} from '../saveDraft.js';
import {canActivate,realRotation} from '../gadgets.js';
import {validPilotRelics} from '../market.js';
import {planSpecialLaunch} from '../specialLaunch.js';
import {planShieldPurge} from '../shieldPurge.js';
import {motionPlan} from '../motion.js';
const fresh=ids=>createInitialReactorDraft({runId:'rare-fixture',seed:'rare-fixture',relics:ids.map(id=>({id,level:1}))});
const cube=(id,r,c,val,isFrozen=false)=>({id,r,c,val,isFrozen});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const stage=(db,r,command)=>stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});
const commit=(db,p)=>{expect(p.ok).toBe(true);const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});expect(done.ok).toBe(true);expect(validDraft(done.snapshot)).toBe(true);return done;};
const launch=(db,r,lane)=>commit(db,stage(db,r,{kind:'launch',lane,rotation:null}));
describe('Rare actives and protected terrain',()=>{
    it('validates single-level rare ownership and bounded target area',()=>{
        expect(validPilotRelics([{id:'unstable_core',level:2}])).toBe(false);
        expect(validPilotRelics([{id:'controlled_paradox',level:2}])).toBe(false);
        const b=[cube('one',0,0,1),cube('four',1,1,4),cube('five',1,0,5),cube('wall',0,1,-2),cube('joker',1,2,0),cube('far',3,3,2)];
        expect(blastTargets(b,0,0).map(x=>x.id)).toEqual(['one','wall','four']);
    });
    it('commits a blast in an empty center, removes low cubes, damages exactly one wall layer, no debit or refund',()=>{
        const s=fresh(['unstable_core']);s.board.blocks=[cube('one',4,0,1),cube('wall',4,1,-2),cube('weak',4,2,-1),cube('high',4,3,8)];
        const db=storage(),a=initializeDraft(db,s),p=stage(db,a,{kind:'gadget',id:'unstable_core',r:3,c:1}),done=commit(db,p);
        expect(done.snapshot.board.blocks.map(b=>[b.id,b.val]).sort()).toEqual([['high',8],['wall',-1]]);
        expect(done.snapshot.encounter.energy.spent).toBe(0);expect(done.feedback.refunds).toBe(0);
        expect(done.snapshot.encounter.eventFragments).toBe(0);expect(done.snapshot.gadgets.rareUses.unstable_core).toBe(1);
        expect(done.snapshot.gadgets.unstableCooldown).toBe(2);expect(readDraft(db).raw).toBe(done.raw);
        expect(motionPlan(done.feedback.motion).flatMap(f=>f.originalEvents).filter(e=>e.key==='blast')).toHaveLength(1);
        expect(stage(db,done,{kind:'gadget',id:'unstable_core',r:4,c:1}).ok).toBe(false);
        expect(commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard}).ok).toBe(false);
    });
    it('ticks cooldown only at real committed rotations and caps uses at two',()=>{
        const s=fresh(['unstable_core']);s.board.blocks=[cube('one',4,0,1),cube('second',4,4,2)];s.board.rotationRemaining=1;s.board.nextRotationDelta=90;
        const db=storage(),a=initializeDraft(db,s),blast=commit(db,stage(db,a,{kind:'gadget',id:'unstable_core',r:4,c:0}));
        expect(realRotation(blast.snapshot.gadgets,0).unstableCooldown).toBe(2);
        const turned=launch(db,blast,2);expect(turned.snapshot.gadgets.unstableCooldown).toBe(1);
        const next=structuredClone(turned.snapshot);next.board.rotationRemaining=1;next.board.nextRotationDelta=180;
        const other=storage(),ready=launch(other,initializeDraft(other,next),0);
        expect(ready.snapshot.gadgets.unstableCooldown).toBe(0);expect(canActivate(ready.snapshot.gadgets,'unstable_core','gadget')).toBe(true);
        const low=ready.snapshot.board.blocks.find(b=>b.val>=1&&b.val<=4);
        const used=commit(other,stage(other,ready,{kind:'gadget',id:'unstable_core',r:low.r,c:low.c}));
        expect(used.snapshot.gadgets.rareUses.unstable_core).toBe(2);
        expect(canActivate(realRotation(realRotation(used.snapshot.gadgets,90),90),'unstable_core','gadget')).toBe(false);
    });
    it('rejects empty or unowned blast intents before charge consumption',()=>{
        for(const ids of [[],['unstable_core']]){
            const s=fresh(ids);s.board.blocks=[cube('high',4,4,9)];const db=storage(),a=initializeDraft(db,s);
            expect(stage(db,a,{kind:'gadget',id:'unstable_core',r:0,c:0}).ok).toBe(false);
            expect(readDraft(db).raw).toBe(a.raw);
        }
    });
    it('uses the same protected black-hole landing in preview and committed physics, no unowned occupancy',()=>{
        const s=fresh(['controlled_paradox']);s.board.fields=[{type:'blackhole',r:4,c:2}];s.board.nextPiece=6;
        expect(planSpecialLaunch(s,2).shots[0].path.absorbed).toBeFalsy();
        const db=storage(),done=launch(db,initializeDraft(db,s),2);
        expect(done.snapshot.board.blocks[0]).toMatchObject({r:4,c:2,val:6});
        const forged=fresh([]);forged.board.fields=s.board.fields;forged.board.blocks=done.snapshot.board.blocks;
        expect(validDraft(forged)).toBe(false);
        const bad=structuredClone(done.snapshot);bad.board.blocks[0].val=-1;expect(validDraft(bad)).toBe(false);
        const plain=fresh([]);plain.board.fields=s.board.fields;plain.board.nextPiece=6;
        const other=storage(),absorbed=launch(other,initializeDraft(other,plain),2);expect(absorbed.snapshot.board.blocks).toEqual([]);
    });
    it('absorbs moving walls but not numerics, retains field and never rewards administrative purge',()=>{
        const s=fresh(['controlled_paradox']);s.board.fields=[{type:'blackhole',r:4,c:2}];s.board.blocks=[cube('wall',3,2,-1)];
        const db=storage(),done=launch(db,initializeDraft(db,s),0);
        expect(done.snapshot.board.blocks.some(b=>b.id==='wall')).toBe(false);
        expect(done.snapshot.board.fields).toEqual(s.board.fields);
        expect(done.snapshot.encounter.eventFragments).toBe(0);
        const board=[cube('protected',4,2,8)];
        expect(planShieldPurge(board,0,{forbiddenCells:s.board.fields,protectedNumeric:true}).blocks).toEqual(board);
    });
    it('promotes a real nebula drop once with original paradox effect and no downgrade',()=>{
        for(const val of [6,10]){
            const s=fresh(['controlled_paradox']);s.board.fields=[{type:'nebula',r:4,c:2}];s.board.nextPiece=val;
            const db=storage(),done=launch(db,initializeDraft(db,s),2);
            expect(done.snapshot.board.blocks[0]).toMatchObject({val:Math.min(10,val+1),isMutated:true});
            const boosts=done.feedback.motion.flatMap(f=>f.effects??[]).filter(e=>e.type==='paradox_boost');
            expect(boosts).toHaveLength(val===10?0:1);
        }
    });
});
