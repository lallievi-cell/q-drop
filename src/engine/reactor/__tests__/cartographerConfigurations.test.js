import {describe,it,expect} from 'vitest';
import {createInitialReactorDraft,resolveReactorBoard,resolveReserve} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,validDraft,readDraft} from '../saveDraft.js';
import {reactorLanePlan,predictedSignalValue} from '../navigation.js';
import {resolvePhaseTwoEntry} from '../phaseEntry.js';
import {validOwnedRefunds} from '../energyLedger.js';
import {motionPlan} from '../motion.js';
import {mapVisualToBoardCoords} from '../../grid';
const fresh=(name,relics=[])=>createInitialReactorDraft({runId:'cartographer-test',seed:'cartographer-test',configurationId:'core_cartographer:'+name,relics});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const plan=s=>reactorLanePlan(s.board,s.seed,s.encounter.contract.phase,s.relics);
const stage=(db,r,command)=>{const p=stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});expect(p.ok,p.error).toBe(true);return p;};
const commit=(db,p)=>{const r=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveEntry:resolvePhaseTwoEntry,resolveReserve});expect(r.ok,r.error).toBe(true);return r;};
const act=(db,r,command)=>commit(db,stage(db,r,command));
const capture=(db,r)=>act(db,r,{kind:'launch',lane:plan(r.snapshot).beacon,rotation:null});
function clock(s,cycles){
    const launches=cycles*3;
    s.board.launchCount=launches;s.board.navigation.captures=cycles;s.board.navigation.lastBeacon=cycles-1;
    s.encounter.energy.spent=launches;s.encounter.energy.current=s.encounter.energy.start-launches;
}
describe('Cartographer configuration-aware actual signal captures',()=>{
    it('sets the innate beacon and removes the base Joker in all three configurations and orientations',()=>{
        for(const name of ['tracker','geometer','explorer'])for(const angle of [0,90,180,270]){
            const s=fresh(name);s.board.angle=angle;
            expect(s.gadgets.base).toEqual({disruptor:1,dark_matter:0});
            expect(s.board.navigationMode).toBe('beacon');expect(plan(s).beacon).not.toBeNull();
            const db=storage(),r=initializeDraft(db,s);expect(r.ok).toBe(true);
            expect(stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command:{kind:'launch',lane:plan(s).beacon,rotation:null,joker:true}}).ok).toBe(false);
            const done=capture(db,r);expect(done.snapshot.board.navigation.captures).toBe(1);
            expect(done.feedback.navigationEvents).toContain('beacon');expect(validDraft(done.snapshot)).toBe(true);
        }
    });
    it('credits only Tracker on actual even captures when Laser is depleted and within cap',()=>{
        for(const name of ['tracker','geometer','explorer'])for(const used of [0,1]){
            const s=fresh(name);clock(s,1);
            if(used){s.gadgets.charges.disruptor=0;s.gadgets.baseUsed.disruptor=1;}
            const db=storage(),r=capture(db,initializeDraft(db,s)),expected=Number(name==='tracker'&&used===1);
            expect(r.snapshot.gadgets.recharges.tracker).toBe(expected);
            expect(r.snapshot.gadgets.charges.disruptor).toBe(1-used+expected);
            expect(r.feedback.laserRecharge).toBe(expected);
            expect(motionPlan(r.feedback.motion).flatMap(f=>f.originalEvents).some(e=>e.key==='laser_ready')).toBe(Boolean(expected));
            expect(readDraft(db).snapshot).toEqual(r.snapshot);
        }
        const s=fresh('tracker');clock(s,5);s.gadgets.recharges.tracker=2;s.gadgets.baseUsed.disruptor=1;s.gadgets.charges.disruptor=0;
        const db=storage(),done=capture(db,initializeDraft(db,s));expect(done.snapshot.gadgets.recharges.tracker).toBe(2);expect(done.snapshot.gadgets.charges.disruptor).toBe(0);
    });
    it('pays the third genuine capture through the shared energy ledger only for Geometer',()=>{
        for(const name of ['tracker','geometer','explorer']){
            const s=fresh(name);clock(s,2);
            const db=storage(),r=capture(db,initializeDraft(db,s)),expected=Number(name==='geometer');
            expect(r.snapshot.encounter.energy.spent).toBe(7);
            expect(r.snapshot.encounter.energy.refundBySource.geometer??0).toBe(expected);
            expect(r.snapshot.encounter.energy.current).toBe(s.encounter.energy.current-1+expected);
            if(expected){
                expect(validOwnedRefunds(r.snapshot.encounter.energy,[],s.configurationId)).toBe(true);
                expect(validOwnedRefunds(r.snapshot.encounter.energy,[],'core_cartographer:tracker')).toBe(false);
                expect(r.feedback.refundRecords.find(x=>x.sourceId==='geometer').accepted).toBe(1);
            }
        }
        const s=fresh('geometer');clock(s,5);s.encounter.energy.used=1;s.encounter.energy.current++;s.encounter.energy.refundBySource={geometer:1};
        const db=storage(),r=capture(db,initializeDraft(db,s));expect(r.snapshot.encounter.energy.refundBySource.geometer).toBe(1);
        expect(r.feedback.refundRecords.find(x=>x.sourceId==='geometer').accepted).toBe(0);
    });
    it('uses first-launch Explorer promotion without stacking Survey Coil and matches aim preview',()=>{
        for(const angle of [0,90,180,270])for(const value of [1,2,3])for(const coil of [0,1]){
            const s=fresh('explorer',coil?[{id:'survey_coil',level:coil}]:[]);s.board.angle=angle;s.board.nextPiece=value;
            const lane=plan(s).beacon,coords=mapVisualToBoardCoords(lane,4,angle),expected=value<=2?value+1:value;
            expect(predictedSignalValue(s,{lane,path:coords},value,0)).toBe(expected);
            const db=storage(),r=capture(db,initializeDraft(db,s));expect(r.snapshot.board.blocks[0].val).toBe(expected);
            expect(r.snapshot.board.navigation.captures).toBe(1);
        }
        const s=fresh('explorer');s.board.launchCount=1;s.encounter.energy.spent=1;s.encounter.energy.current--;
        const db=storage(),r=capture(db,initializeDraft(db,s));expect(r.snapshot.board.blocks[0].val).toBe(1);
    });
    it('preserves family and resets beacon/gadget counters on real phase entry, rejects forged capture and ownership',()=>{
        for(const name of ['tracker','geometer','explorer']){
            const s=fresh(name);s.board.nextPiece=10;s.board.maxBlock=10;s.board.blocks=[{id:'a',r:4,c:0,val:10,isFrozen:false},{id:'b',r:4,c:1,val:10,isFrozen:false}];
            const db=storage(),r=act(db,initializeDraft(db,s),{kind:'launch',lane:2,rotation:null}),shop=act(db,r,{kind:'extract'}),entered=act(db,shop,{kind:'enter',type:'transit',maintenance:[]});
            expect(entered.snapshot.configurationId).toBe(s.configurationId);expect(entered.snapshot.board.navigationMode).toBe('beacon');
            expect(entered.snapshot.board.navigation.captures).toBe(0);expect(entered.snapshot.gadgets.charges).toEqual({disruptor:1,dark_matter:0});
        }
        const s=fresh('geometer');clock(s,2);const db=storage(),r=initializeDraft(db,s),p=stage(db,r,{kind:'launch',lane:plan(s).beacon,rotation:null});
        const forged=commitDraft(db,{expectedRaw:p.raw,resolve:(snapshot,command)=>{const result=resolveReactorBoard(snapshot,command);result.evidence.proposals=[];return result;}});
        expect(forged.ok).toBe(false);expect(readDraft(db).raw).toBe(p.raw);expect(commit(db,p).ok).toBe(true);
        const invalid=fresh('explorer');invalid.gadgets.recharges.tracker=1;expect(validDraft(invalid)).toBe(false);
    });
});
