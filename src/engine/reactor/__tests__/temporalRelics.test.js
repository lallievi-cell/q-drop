import {describe,it,expect} from 'vitest';
import {rotationInterval,eclipseDue,eclipseTarget} from '../temporalRelics.js';
import {createInitialReactorDraft,resolveReactorBoard,resolveReserve} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,validDraft,readDraft} from '../saveDraft.js';
import {motionPlan} from '../motion.js';
const fresh=relics=>createInitialReactorDraft({runId:'temporal-fixture',seed:'temporal-fixture',relics});
const cube=(id,r,c,val,isFrozen=false)=>({id,r,c,val,isFrozen});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const stage=(db,r,command)=>{const p=stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});expect(p.ok).toBe(true);return p;};
const commit=(db,p)=>{const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveReserve});expect(done.ok).toBe(true);expect(validDraft(done.snapshot)).toBe(true);return done;};
const launch=(db,r,lane)=>commit(db,stage(db,r,{kind:'launch',lane,rotation:null}));
const prepareDue=(lv,blocks,nextPiece=5)=>{
    const s=fresh([{id:'eclipse',level:lv}]),spent=(lv===1?10:7)-1;
    s.encounter.energy.spent=spent;s.encounter.energy.current=s.encounter.energy.start-spent;
    s.board.launchCount=spent;s.board.blocks=blocks;s.board.nextPiece=nextPiece;s.board.rotationRemaining=2;
    return s;
};
const noDraw=()=>{throw Error('Unexpected random draw');};
describe('Temporal relics',()=>{
    it('uses the exact interval and kinetic override at each level, validates owned initial countdown',()=>{
        for(const lv of [0,1,2,3]){
            const relics=lv?[{id:'time_warp',level:lv}]:[];
            expect(rotationInterval(relics,null)).toBe([5,6,8,8][lv]);
            expect(rotationInterval(relics,'kinetic')).toBe(lv===3?5:2);
            const s=fresh(relics);expect(s.board.rotationRemaining).toBe([5,6,8,8][lv]);expect(validDraft(s)).toBe(true);
            s.board.rotationRemaining=[5,6,8,8][lv]+1;expect(validDraft(s)).toBe(false);
        }
    });
    it('resets to owned duration on actual rotation and decrements once per paid launch',()=>{
        for(const lv of [1,2,3]){
            const s=fresh([{id:'time_warp',level:lv}]);s.board.rotationRemaining=1;s.board.nextRotationDelta=90;
            const db=storage(),a=launch(db,initializeDraft(db,s),2);
            expect(a.snapshot.board.angle).toBe(90);expect(a.snapshot.board.rotationRemaining).toBe(lv===1?6:8);
            const held=commit(db,stage(db,a,{kind:'reserve'}));expect(held.snapshot.board.rotationRemaining).toBe(a.snapshot.board.rotationRemaining);
            const next=launch(db,held,0);expect(next.snapshot.board.rotationRemaining).toBe(a.snapshot.board.rotationRemaining-1);
        }
    });
    it('uses only positive lowest targets; level III cannot reduce 3+ or draw on no effect',()=>{
        for(const lv of [1,2,3]){
            expect(eclipseDue(lv,lv===1?10:7)).toBe(true);
            expect(eclipseDue(lv,lv===1?20:14)).toBe(true);
            expect(eclipseDue(lv,0)).toBe(false);
            expect(eclipseDue(lv,lv===1?9:6)).toBe(false);
            const b=[cube('wall',4,0,-1),cube('joker',4,1,0),cube('one',4,2,1),cube('two',4,3,2)];
            expect(eclipseTarget(b,lv,()=>0).id).toBe('one');
        }
        expect(eclipseTarget([cube('high',4,2,8),cube('three',4,3,3)],3,noDraw)).toBeNull();
        expect(eclipseTarget([cube('wall',4,0,-1)],1,noDraw)).toBeNull();
    });
    it('commits exactly one destructive Eclipse on the due action, no wall gold or fragment, and no replay after reload',()=>{
        for(const lv of [1,2]){
            const s=prepareDue(lv,[cube('low',4,0,1),cube('high',4,4,8)]);
            s.board.reservedPiece=5;
            const db=storage(),a=initializeDraft(db,s),held=commit(db,stage(db,a,{kind:'reserve'}));
            expect(held.snapshot.board.launchCount).toBe(s.board.launchCount);
            expect(held.snapshot.encounter.score).toBe(0);
            const p=stage(db,held,{kind:'launch',lane:2,rotation:null}),done=commit(db,p);
            expect(done.snapshot.encounter.score).toBe(500);
            expect(done.snapshot.board.blocks.some(x=>x.id==='low')).toBe(false);
            expect(done.snapshot.encounter.wallet).toBe(0);expect(done.snapshot.encounter.eventFragments).toBe(0);
            expect(motionPlan(done.feedback.motion).flatMap(f=>f.originalEvents).filter(e=>e.key==='eclipse')).toHaveLength(1);
            expect(readDraft(db).raw).toBe(done.raw);
            expect(commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard}).ok).toBe(false);
        }
    });
    it('promotes only once on due III launch without phantom points and keeps high-only board intact',()=>{
        const s=prepareDue(3,[cube('low',4,0,1),cube('high',4,4,8)]);
        const db=storage(),done=launch(db,initializeDraft(db,s),2);
        expect(done.snapshot.board.blocks.find(x=>x.id==='low').val).toBe(3);expect(done.snapshot.encounter.score).toBe(0);
        expect(done.feedback.motion.flatMap(f=>f.effects??[]).filter(e=>e.type==='eclipse-upgrade')).toHaveLength(1);
        const t=prepareDue(3,[cube('high',4,4,8)],5),other=storage(),quiet=launch(other,initializeDraft(other,t),2);
        expect(quiet.snapshot.board.blocks.map(x=>x.val).sort((a,b)=>a-b)).toEqual([5,8]);
        expect(quiet.feedback.motion.flatMap(f=>f.effects??[]).some(e=>e.type==='eclipse-upgrade')).toBe(false);
    });
    it('does not tick Eclipse on a free Laser, even immediately before its trigger',()=>{
        const s=prepareDue(3,[cube('low',4,0,1),cube('high',4,4,8)]);
        const db=storage(),a=initializeDraft(db,s),p=stage(db,a,{kind:'gadget',id:'disruptor',r:4,c:4}),done=commit(db,p);
        expect(done.snapshot.board.launchCount).toBe(6);expect(done.snapshot.board.blocks.find(x=>x.id==='low').val).toBe(1);
        expect(done.feedback.motion.flatMap(f=>f.effects??[]).some(e=>e.type==='eclipse-upgrade')).toBe(false);
    });
});
