import {describe,it,expect} from 'vitest';
import {createInitialReactorDraft,resolveReactorBoard,resolveReserve} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,readDraft,validDraft} from '../saveDraft.js';
import {reactorLanePlan,legalReactorLane,primarySignal,predictedSignalValue} from '../navigation.js';
import {mapVisualToBoardCoords} from '../../grid';
const fresh=mode=>{const s=createInitialReactorDraft({runId:'navigation-fixture',seed:'navigation-test'});s.board.navigationMode=mode;return s;};
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const stage=(db,r,command)=>stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});
const commit=(db,p)=>commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveReserve});
const launch=(db,r,lane,joker=false)=>{const p=stage(db,r,{kind:'launch',lane,rotation:null,...(joker?{joker:true}:{})});expect(p.ok).toBe(true);const done=commit(db,p);expect(done.ok).toBe(true);return done;};
const plan=s=>reactorLanePlan(s.board,s.seed,s.encounter.contract.phase,s.relics);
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


describe('Owned navigation relic fixtures and wall layer accounting',()=>{
    const build=relics=>createInitialReactorDraft({runId:'signal-fixture',seed:'signal-test',relics});
    it('activates a real beacon from owned relics, promotes the primary and copies the promoted value to reserve',()=>{
        const s=build([{id:'survey_coil',level:1},{id:'survey_tracker',level:3},{id:'parallax_recall',level:1}]);
        const lane=plan(s).beacon;expect(lane).not.toBeNull();
        const c=lane===4?3:lane+1;
        s.board.blocks=[{id:'frozen',r:4,c,val:8,isFrozen:true}];
        const db=storage(),r=initializeDraft(db,s),done=launch(db,r,lane);
        expect(done.snapshot.board.navigation.captures).toBe(1);
        expect(done.snapshot.board.surveyGold).toBe(7);expect(done.snapshot.encounter.wallet).toBe(7);
        expect(done.snapshot.board.reservedPiece).toBe(2);
        expect(done.snapshot.board.blocks.find(b=>b.id==='frozen').isFrozen).toBe(false);
        expect(done.feedback.navigationEvents).toEqual(['beacon','thaw']);
        expect(validDraft(done.snapshot)).toBe(true);
    });
    it('caps tracker rewards across cycles at exactly 12/20/28, even when captures continue',()=>{
        for(const level of [1,2,3]){
            const s=build([{id:'survey_tracker',level}]),b=s.board;
            for(let cycle=0;cycle<6;cycle++){
                b.launchCount=cycle*3;
                const p=plan(s),piece={id:'primary',r:4,c:p.beacon,val:1,isFrozen:false};
                const signal=primarySignal(b,piece,p.beacon,p,s.relics);
                expect(signal.gold).toBe(cycle<4?1+2*level:0);
            }
            expect(b.navigation.captures).toBe(6);expect(b.surveyGold).toBe(4*(1+2*level));
        }
    });
    it('breaches one layer on direct primary contact in every orientation, not on Joker',()=>{
        for(const angle of [0,90,180,270]){
            const s=build([{id:'breach_bit',level:1}]);s.board.angle=angle;
            s.board.blocks=[{id:'wall',...mapVisualToBoardCoords(2,4,angle),val:-3,isFrozen:false}];
            const db=storage(),r=initializeDraft(db,s),done=launch(db,r,2);
            expect(done.snapshot.board.blocks.find(b=>b.id==='wall').val).toBe(-2);
            expect(done.snapshot.board.navigation.lastBreach).toBe(0);
            expect(done.feedback.navigationEvents).toContain('breach');
            expect(done.snapshot.encounter.eventFragments).toBe(0);
            const other=storage(),q=initializeDraft(other,s),joker=launch(other,q,2,true);
            expect(joker.snapshot.board.blocks.find(b=>b.id==='wall').val).toBe(-3);
            expect(joker.snapshot.board.navigation.lastBreach).toBe(-1);
        }
    });
    it('destroys a last layer once and applies the Catalyst bonus to genuine breach destruction',()=>{
        const s=build([{id:'breach_bit',level:1},{id:'multiplier',level:3}]);
        s.board.blocks=[{id:'wall',r:4,c:2,val:-1,isFrozen:false}];
        const db=storage(),r=initializeDraft(db,s),done=launch(db,r,2);
        expect(done.snapshot.board.blocks.some(b=>b.id==='wall')).toBe(false);
        expect(done.snapshot.encounter.score).toBe(500);
        expect(done.snapshot.encounter.eventFragments).toBe(1);
        expect(done.feedback.motion.flatMap(f=>f.effects??[]).filter(e=>e.type==='wall-destroyed')).toHaveLength(1);
    });
    it('predicts only eligible primary promotion and rejects forged unowned reward counters',()=>{
        const s=build([{id:'survey_coil',level:1}]),lane=plan(s).beacon,shot={lane,path:{r:4,c:lane}};
        expect(predictedSignalValue(s,shot,2,0)).toBe(3);
        expect(predictedSignalValue(s,shot,2,1)).toBe(2);
        expect(predictedSignalValue(s,{...shot,path:{...shot.path,absorbed:true}},2,0)).toBe(2);
        s.board.surveyGold=1;expect(validDraft(s)).toBe(false);
    });
});
