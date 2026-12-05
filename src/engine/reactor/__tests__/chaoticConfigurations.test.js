import {describe,it,expect} from 'vitest';
import {createInitialReactorDraft,resolveReactorBoard,resolveReserve} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,chooseDraftRotation,validDraft,readDraft} from '../saveDraft.js';
import {resolvePhaseTwoEntry} from '../phaseEntry.js';
import {rotationDescriptor} from '../temporalRelics.js';
import {scoreFusion} from '../fusionRules.js';
import {phaseReset} from '../phaseCounters.js';
import {validOwnedRefunds} from '../energyLedger.js';
const fresh=(name,relics=[])=>createInitialReactorDraft({runId:'chaotic-test',seed:'chaotic-test',configurationId:'core_chaotic:'+name,relics});
const cube=(id,r,c,val,isFrozen=false)=>({id,r,c,val,isFrozen});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const stage=(db,r,command)=>{const p=stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});expect(p.ok,p.error).toBe(true);return p;};
const commit=(db,p)=>{const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveEntry:resolvePhaseTwoEntry,resolveReserve});expect(done.ok,done.error).toBe(true);return done;};
const act=(db,r,c)=>commit(db,stage(db,r,c));
const shot=lane=>({kind:'launch',lane,rotation:null});
function clock(s,spent){s.board.launchCount=spent;s.encounter.energy.spent=spent;s.encounter.energy.current=s.encounter.energy.start-spent;}
function productive(s){s.board.blocks=[cube('a',4,0,1,true),cube('b',4,1,1,true),cube('c',4,2,1,true)];s.board.nextPiece=5;s.board.maxBlock=5;s.board.rotationRemaining=1;s.board.nextRotationDelta=180;return s;}
describe('Chaotic configurations and canonical rotation receipts',()=>{
    it('sets natural cadence and overrides in every time-warp level, with inversion prediction',()=>{
        for(const [name,base] of [['vortex',3],['inversion',3],['pendulum',2]])for(const lv of [0,1,2,3]){
            const relics=lv?[{id:'time_warp',level:lv}]:[],s=fresh(name,relics);
            expect(s.board.rotationRemaining).toBe(lv?[0,6,8,8][lv]:base);
            expect(s.board.nextRotationDelta).toBe(name==='inversion'?180:null);
            expect(rotationDescriptor(relics,'kinetic',s.configurationId,1)).toEqual({moves:lv===3?5:2,overridden:true,short:false});
            expect(phaseReset(relics,null,s.configurationId).intervalIndex).toBe(0);
        }
    });
    it('uses original combo offset once and inversion penalty only outside rotation',()=>{
        for(const [name,expected] of [['vortex',150],['inversion',142],['pendulum',150]]){
            const s=fresh(name);s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1)];
            const db=storage(),done=act(db,initializeDraft(db,s),shot(2));expect(done.snapshot.encounter.score).toBe(expected);
        }
        const f={val:1,group:[cube('a',4,0,1),cube('b',4,1,1),cube('c',4,2,1)]};f.center=f.group[0];
        const ctx={configurationId:'core_chaotic:inversion',combo:2};
        expect(scoreFusion(f,[],[],{...ctx,rotation:true}).points).toBe(150);
        expect(scoreFusion(f,[],[],ctx).points).toBe(142);
    });
    it('forces inversion to 180 and retains the original manual choice',()=>{
        const s=fresh('inversion');s.board.rotationRemaining=1;
        const db=storage(),r=act(db,initializeDraft(db,s),shot(2));expect(r.snapshot.board.angle).toBe(180);expect(r.snapshot.board.nextRotationDelta).toBe(180);
        const t=fresh('inversion',[{id:'giroscopio',level:3}]);t.board.rotationRemaining=1;
        const d=storage(),p=stage(d,initializeDraft(d,t),shot(2));
        expect(commitDraft(d,{expectedRaw:p.raw,resolve:resolveReactorBoard}).error).toBe('rotation-required');
        const chosen=chooseDraftRotation(d,{expectedRaw:p.raw,direction:'right'});expect(chosen.ok).toBe(true);
        const done=commit(d,chosen);expect(done.snapshot.board.angle).toBe(90);expect(done.snapshot.board.nextRotationDelta).toBe(180);
    });
    it('settles productive short Pendulum rotations through the shared ledger, not long ones or overrides',()=>{
        for(const [index,warp,expected] of [[0,0,1],[1,0,0],[0,1,0]]){
            const s=productive(fresh('pendulum',warp?[{id:'time_warp',level:warp}]:[]));
            clock(s,index?6:1);s.board.intervalIndex=index;
            const db=storage(),done=act(db,initializeDraft(db,s),shot(4));
            expect(done.feedback.rotation).toBe(180);expect(done.feedback.fusionCount).toBeGreaterThan(0);
            expect(done.snapshot.encounter.energy.refundBySource.pendulum??0).toBe(expected);
            expect(done.snapshot.board.intervalIndex).toBe(index+Number(!warp));
            expect(done.snapshot.board.rotationRemaining).toBe(warp?6:index?2:5);
            expect(validOwnedRefunds(done.snapshot.encounter.energy,[],s.configurationId)).toBe(true);
            expect(readDraft(db).snapshot).toEqual(done.snapshot);
        }
        const s=productive(fresh('pendulum'));clock(s,15);s.board.intervalIndex=4;s.encounter.energy.used=2;s.encounter.energy.current+=2;s.encounter.energy.refundBySource={pendulum:2};
        const db=storage(),done=act(db,initializeDraft(db,s),shot(4));expect(done.snapshot.encounter.energy.refundBySource.pendulum).toBe(2);expect(done.feedback.refundRecords.find(x=>x.sourceId==='pendulum').accepted).toBe(0);
    });
    it('does not alternate or refund on manual, stasis or unproductive action, and rejects forged interval',()=>{
        const s=fresh('pendulum');clock(s,1);s.board.rotationRemaining=1;s.board.nextRotationDelta=90;
        const db=storage(),done=act(db,initializeDraft(db,s),shot(2));expect(done.snapshot.board.intervalIndex).toBe(1);expect(done.snapshot.encounter.energy.refundBySource.pendulum).toBeUndefined();
        const t=productive(fresh('pendulum',[{id:'giroscopio',level:3}]));clock(t,1);
        const d=storage(),p=stage(d,initializeDraft(d,t),shot(4));const chosen=chooseDraftRotation(d,{expectedRaw:p.raw,direction:'down'});expect(chosen.ok).toBe(true);
        const manual=commit(d,chosen);expect(manual.snapshot.board.intervalIndex).toBe(0);expect(manual.feedback.rotation).toBe(0);
        const paused=fresh('pendulum',[{id:'time_stasis',level:1}]),e=storage(),a=act(e,initializeDraft(e,paused),{kind:'gadget',id:'time_stasis'});
        const b=act(e,a,shot(2));expect(b.snapshot.board.rotationRemaining).toBe(2);expect(b.snapshot.board.intervalIndex).toBe(0);
        const invalid=fresh('vortex');invalid.board.intervalIndex=1;expect(validDraft(invalid)).toBe(false);
    });
});
