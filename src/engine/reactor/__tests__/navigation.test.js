import {describe,it,expect} from 'vitest';
import {createInitialReactorDraft,resolveReactorBoard,resolveReserve} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,readDraft,validDraft} from '../saveDraft.js';
import {reactorLanePlan,legalReactorLane} from '../navigation.js';
import {mapVisualToBoardCoords} from '../../grid';
const fresh=mode=>{const s=createInitialReactorDraft({runId:'navigation-fixture',seed:'navigation-test'});s.board.navigationMode=mode;return s;};
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const stage=(db,r,command)=>stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});
const commit=(db,p)=>commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveReserve});
const launch=(db,r,lane,joker=false)=>{const p=stage(db,r,{kind:'launch',lane,rotation:null,...(joker?{joker:true}:{})});expect(p.ok).toBe(true);const done=commit(db,p);expect(done.ok).toBe(true);return done;};
const plan=s=>reactorLanePlan(s.board,s.seed,s.encounter.contract.phase);
describe('Original navigation fixtures in the real Reactor command path',()=>{
    it('gate admission agrees with the canonical plan in all four orientations, and cannot close the last lane',()=>{
        for(const angle of [0,90,180,270]){
            const s=fresh('gatekeeper');s.board.angle=angle;
            const db=storage(),r=initializeDraft(db,s),gate=plan(s).gate;
            expect(gate).not.toBeNull();expect(legalReactorLane(s.board,s.seed,1,gate)).toBe(false);
            expect(stage(db,r,{kind:'launch',lane:gate,rotation:null}).error).toBe('invalid-command');
            expect(readDraft(db).raw).toBe(r.raw);
            const lane=[0,1,2,3,4].find(l=>l!==gate);expect(launch(db,r,lane).snapshot.board.launchCount).toBe(1);
            s.board.blocks=[0,1,2,3].map(c=>({id:'wall-'+c,...mapVisualToBoardCoords(c,0,angle),val:-3,isFrozen:false}));
            expect(plan(s).gate).toBeNull();expect(legalReactorLane(s.board,s.seed,1,4)).toBe(true);
        }
    });
    it('never gates the only non-absorbing entry when other open lanes lead into holes',()=>{
        const s=fresh('gatekeeper');s.board.fields=[0,1,2,3].map(c=>({type:'blackhole',r:2,c}));
        expect(plan(s).gate).not.toBe(4);expect(legalReactorLane(s.board,s.seed,1,4)).toBe(true);
    });
    it('captures once per three paid launches, survives reserve/reload, no unowned core grant',()=>{
        const s=fresh('beacon'),db=storage();let r=initializeDraft(db,s);
        r=launch(db,r,plan(r.snapshot).beacon);
        expect(r.snapshot.board.navigation).toMatchObject({captures:1,lastBeacon:0});
        expect(r.feedback.navigationEvents).toEqual(['beacon']);
        const hold=stage(db,r,{kind:'reserve'});expect(hold.ok).toBe(true);r=commit(db,hold);
        expect(r.snapshot.board.navigation.captures).toBe(1);expect(r.snapshot.board.launchCount).toBe(1);
        r=readDraft(db);
        for(let i=0;i<2;i++){r=launch(db,r,plan(r.snapshot).beacon);expect(r.feedback.navigationEvents).toEqual([]);}
        expect(r.snapshot.board.navigation.captures).toBe(1);
        r=launch(db,r,plan(r.snapshot).beacon);
        expect(r.snapshot.board.navigation).toMatchObject({captures:2,lastBeacon:1});
        expect(r.snapshot.gadgets.recharges.tracker).toBe(0);
        expect(validDraft(r.snapshot)).toBe(true);
    });
    it('Joker cannot capture, and Parallax miss freezes only on the last launch of the unclaimed cycle',()=>{
        const s=fresh('parallax'),db=storage();let r=initializeDraft(db,s);
        r=launch(db,r,plan(r.snapshot).beacon,true);expect(r.snapshot.board.navigation.captures).toBe(0);
        for(let i=0;i<2;i++){const miss=[0,1,2,3,4].find(l=>l!==plan(r.snapshot).beacon);r=launch(db,r,miss);}
        expect(r.feedback.navigationEvents).toEqual(['freeze']);
        expect(r.snapshot.board.blocks.some(b=>b.isFrozen&&b.parallaxFrost===2)).toBe(true);
        expect(validDraft(readDraft(db).snapshot)).toBe(true);
    });
    it('rejects forged counters and unadmitted fixture modes',()=>{
        const s=fresh('beacon');s.board.navigation.captures=2;expect(validDraft(s)).toBe(false);
        s.board.navigation.captures=0;s.board.navigationMode='unknown';expect(validDraft(s)).toBe(false);
    });
});
