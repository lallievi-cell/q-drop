import {describe,it,expect} from 'vitest';
import {createInitialReactorDraft,resolveReactorBoard,resolveReserve} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,validDraft} from '../saveDraft.js';
import {planSpecialLaunch,precisionCandidate} from '../specialLaunch.js';
import {motionPlan} from '../motion.js';
const fresh=(id,level)=>createInitialReactorDraft({runId:'special-fixture',seed:'special-test',relics:[{id,level}]});
const block=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const stage=(db,r,command)=>stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});
const commit=(db,p)=>commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveReserve});
const launch=(db,r,lane,joker=false)=>{const p=stage(db,r,{kind:'launch',lane,rotation:null,...(joker?{joker:true}:{})});expect(p.ok).toBe(true);const done=commit(db,p);expect(done.ok).toBe(true);return done;};
describe('Canonical Twin Drop and precision fixture relics',()=>{
    it('keeps the twin out of the landing cell occupied by the deflected primary',()=>{
        const original=storage();
        let state=initializeDraft(original,fresh('twin_drop',2));
        state=launch(original,state,0);state=launch(original,state,4);
        const s=structuredClone(state.snapshot);
        s.board.blocks=[{...block('stop-left',2,1,7),isFrozen:true}];
        s.board.fields=[{type:'repulsor',r:2,c:2}];
        const plan=planSpecialLaunch(s,2);
        expect(plan.shots.map(q=>[q.path.r,q.path.c])).toEqual([[4,3],[3,3]]);
        const db=storage(),p=stage(db,initializeDraft(db,s),{kind:'launch',lane:2,rotation:null});
        const resolution=resolveReactorBoard(p.snapshot,p.snapshot.pending.command);
        expect(resolution.events.filter(e=>e.type==='launch').map(e=>[e.r,e.c])).toEqual([[4,3],[3,3]]);
        const primary=motionPlan(resolution.motion)[0].sprites.find(piece=>piece.added&&piece.from.c===2);
        expect(primary.path).toContainEqual({r:2,c:2});expect(primary.path).toContainEqual({r:2,c:3});
        expect(commit(db,p).snapshot.encounter.energy.spent).toBe(s.encounter.energy.spent+1);
    });
    it('stops in front of a blocked repulsor, including an already staged entry-edge drop',()=>{
        for(const row of [0,2]){
            const s=fresh('twin_drop',1);
            s.board.blocks=[1,3].map(c=>({...block('side-'+c,row,c,7),isFrozen:true}));
            s.board.fields=[{type:'repulsor',r:row,c:2}];
            expect(planSpecialLaunch(s,2).shots[0].path).toMatchObject({r:Math.max(0,row-1),c:2});
            const db=storage(),done=launch(db,initializeDraft(db,s),2);
            expect(done.snapshot.board.blocks.find(x=>x.val===1)).toMatchObject({r:Math.max(0,row-1),c:2});
        }
    });
    it.each([0,90,180,270])('matches the landing preview and absorption after a turn of %i',angle=>{
        const s=fresh('twin_drop',1);
        s.board.angle=angle;
        const hole={r:angle%180?1:2,c:angle%180?2:1};
        s.board.fields=[{type:'repulsor',r:2,c:2},{type:'blackhole',...hole}];
        const plan=planSpecialLaunch(s,2);
        expect(plan.shots[0].path).toMatchObject({...hole,absorbed:true});
        const db=storage(),done=launch(db,initializeDraft(db,s),2);
        expect(done.snapshot.board.blocks).toHaveLength(0);
        expect(done.snapshot.encounter.energy.spent).toBe(1);
    });
    it('uses the original 5/3/3 threshold and level three promotion, including Joker',()=>{
        for(const level of [1,2,3]){
            const s=fresh('twin_drop',level);s.board.nextPiece=4;
            const threshold=level===1?5:3;s.board.twinDropCounter=threshold-1;
            const plan=planSpecialLaunch(s,2);
            expect(plan).toMatchObject({threshold,ready:true,value:level===3?5:4});
            expect(plan.shots.map(q=>q.lane)).toEqual([2,3]);
            expect(planSpecialLaunch(s,2,true).value).toBe(0);
            s.board.blocks=[block('wall',0,3,-3)];expect(planSpecialLaunch(s,2).shots.map(q=>q.lane)).toEqual([2,1]);
            s.board.blocks.push(block('wall2',0,1,-3));expect(planSpecialLaunch(s,2).shots.map(q=>q.lane)).toEqual([2]);
        }
    });
    it('launches two actual pieces on the third paid action, one queue draw and one energy debit',()=>{
        const s=fresh('twin_drop',2),db=storage();let r=initializeDraft(db,s);
        r=launch(db,r,0);r=launch(db,r,4);
        expect(r.snapshot.board.twinDropCounter).toBe(2);
        const before=r.snapshot;
        r=launch(db,r,2);expect(r.snapshot.board.twinDropCounter).toBe(0);
        expect(r.snapshot.encounter.energy.spent).toBe(before.encounter.energy.spent+1);
        const frame=r.feedback.motion.find(f=>f.kind==='launch');expect(frame.launchLanes.map(q=>q.lane)).toEqual([2,3]);
        expect(motionPlan([frame])[0].sprites.filter(q=>q.added).map(q=>q.from.c)).toEqual([2,3]);
        expect(validDraft(r.snapshot)).toBe(true);
    });
    it('consumes a ready twin even if both adjacent lanes are sealed, and isolates absorption',()=>{
        const s=fresh('twin_drop',2),db=storage();let r=initializeDraft(db,s);
        r=launch(db,r,0);r=launch(db,r,4);
        const altered=structuredClone(r.snapshot);altered.board.fields=[{type:'blackhole',r:2,c:3}];
        const d=storage(),p=initializeDraft(d,altered);const done=launch(d,p,2);
        expect(done.feedback.terrainContacts).toContain('absorb');expect(done.snapshot.board.twinDropCounter).toBe(0);
        expect(done.snapshot.encounter.energy.spent).toBe(3);
    });
    it('allows one recalled equal-value pair in the first wave and consumes a three-launch cooldown',()=>{
        const s=fresh('precision_chuck',1);s.board.blocks=[block('match',4,1,1)];
        s.board.reservedPiece=1;s.board.reserveRecalled=true;
        const db=storage(),r=initializeDraft(db,s),done=launch(db,r,2);
        expect(done.snapshot.board.navigation.lastPrecision).toBe(0);
        expect(done.snapshot.board.blocks).toHaveLength(1);
        expect(done.snapshot.board.blocks[0].val).toBe(2);
        expect(done.feedback.motion.flatMap(f=>f.effects??[]).some(e=>e.type==='precision')).toBe(true);
        const cooling=structuredClone(done.snapshot);cooling.board.reserveRecalled=true;cooling.board.reservedPiece=1;
        expect(precisionCandidate(cooling,'test')).toBeNull();
        cooling.board.launchCount=3;expect(precisionCandidate(cooling,'test')).toEqual({id:'test',limit:2});
        expect(precisionCandidate(cooling,'test',true)).toBeNull();
    });
    it('does not use a normal launch, a Joker, an oversized piece or a frozen/stasis target as a precision pair',()=>{
        for(const kind of ['normal','joker','large','frozen','stasis']){
            const s=fresh('precision_chuck',1),value=kind==='large'?3:1;
            s.board.nextPiece=value;s.board.blocks=[{...block('match',4,1,value),isFrozen:kind==='frozen'}];
            if(kind!=='normal'){s.board.reservedPiece=1;s.board.reserveRecalled=true;}
            if(kind==='stasis')s.board.fields=[{type:'stasis',r:4,c:1}];
            const db=storage(),r=initializeDraft(db,s),done=launch(db,r,2,kind==='joker');
            expect(done.snapshot.board.navigation.lastPrecision).toBe(-3);
            expect(done.snapshot.board.blocks).toHaveLength(2);
        }
    });
});
