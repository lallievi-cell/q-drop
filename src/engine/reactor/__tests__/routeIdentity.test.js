import {describe,it,expect} from 'vitest';
import {createInitialReactorDraft,resolveReactorBoard,resolveReserve} from '../boardResolver.js';
import {buildResearchSnapshot} from '../marketResearch.js';
import {initializeDraft,stageDraft,commitDraft,chooseDraftRotation,readDraft,validDraft} from '../saveDraft.js';
import {resolvePhaseTwoEntry} from '../phaseEntry.js';
import {projectReactorRun} from '../runProjection.js';
import {rotationOptions,driftChoice} from '../temporalRelics.js';
import {ordinaryRouteMission,routeMissionEvidence} from '../routeIdentity.js';
import {createContract,extractionReward} from '../contract.js';
const configurationId='core_standard:equilibrium',seed='drift-route';
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const cube=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const shot=lane=>({kind:'launch',lane,rotation:null});
const stage=(db,r,command)=>stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});
const commit=(db,p)=>commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveEntry:resolvePhaseTwoEntry,resolveReserve});
function act(db,r,c){const p=stage(db,r,c);expect(p.ok,p.error).toBe(true);const done=commit(db,p);expect(done.ok,done.error).toBe(true);return done;}
function entry(relics=[],id=configurationId,type='drift'){
    const research=buildResearchSnapshot({seed,configurationId:id}),s=createInitialReactorDraft({runId:'drift',seed,configurationId:id,research,relics});
    s.board.blocks=[cube('a',4,0,10),cube('b',4,1,10)];s.board.nextPiece=10;s.board.maxBlock=10;
    const db=storage(),shop=act(db,act(db,initializeDraft(db,s),shot(2)),{kind:'extract'});
    expect(projectReactorRun(shop.snapshot).routeOffers.map(o=>o.type)).toContain('drift');
    return act(db,shop,{kind:'enter',type,maintenance:[]}).snapshot;
}
describe('M4 Drift and ordinary route identity',()=>{
    it('offers real Drift contract, prompts only two quarter turns, persists choice and consumes first opportunity once',()=>{
        const s=entry();s.board.blocks=[];s.board.nextPiece=8;s.board.maxBlock=8;s.board.rotationRemaining=1;
        const db=storage(),r=initializeDraft(db,s);expect(r.ok,r.error).toBe(true);
        expect(driftChoice(s)).toBe(true);expect(rotationOptions(s)).toEqual(['right','left']);
        const held=act(db,r,{kind:'reserve'});expect(held.snapshot.board.driftUsed).toBe(false);
        const p=stage(db,held,shot(2));expect(p.ok).toBe(true);
        expect(commit(db,p).error).toBe('rotation-required');expect(readDraft(db).raw).toBe(p.raw);
        expect(chooseDraftRotation(db,{expectedRaw:p.raw,direction:'up'}).ok).toBe(false);
        const chosen=chooseDraftRotation(db,{expectedRaw:p.raw,direction:'right'});expect(chosen.ok).toBe(true);
        const done=commit(db,chosen);expect(done.ok,done.error).toBe(true);
        expect(done.snapshot.board.angle).toBe(90);expect(done.snapshot.board.driftUsed).toBe(true);
        expect(done.snapshot.board.launchCount).toBe(1);expect(readDraft(db).snapshot).toEqual(done.snapshot);
        const next=structuredClone(done.snapshot);next.board.rotationRemaining=1;expect(rotationOptions(next)).toEqual([]);
    });
    it('respects Gyroscope III, forced inversion, Time Warp, and Stasis',()=>{
        const gyro=entry([{id:'giroscopio',level:3}]);gyro.board.rotationRemaining=1;
        expect(rotationOptions(gyro)).toHaveLength(4);expect(driftChoice(gyro)).toBe(false);
        const inv=entry([],'core_chaotic:inversion');inv.board.rotationRemaining=1;expect(rotationOptions(inv)).toEqual([]);
        const warp=entry([{id:'time_warp',level:3}]);warp.board.rotationRemaining=1;expect(rotationOptions(warp)).toEqual([]);
        const stasis=entry();stasis.board.rotationRemaining=1;stasis.board.stasisLaunches=1;expect(rotationOptions(stasis)).toEqual([]);
    });
    it('uses exact reward math, freezes after portal and ignores nonlaunch evidence',()=>{
        const s=entry();expect(s.encounter.contract.target).toBe(2000);expect(ordinaryRouteMission('drift',2).gold).toBe(12);
        expect(ordinaryRouteMission('overload',2).gold).toBe(15);
        const evidence={...s.board,productiveRotations:2};expect(routeMissionEvidence(s,shot(2),[],evidence)).toBe(true);
        expect(routeMissionEvidence({...s,encounter:{...s.encounter,portal:{}}},shot(2),[],evidence)).toBe(false);
        expect(routeMissionEvidence(s,{kind:'gadget'},[],evidence)).toBe(false);
        const contract=createContract({phase:2,type:'drift'});
        expect(extractionReward(contract,{energy:0,portal:{bonusEarned:false},mission:true}).route).toBe(12);
        expect(extractionReward(contract,{energy:0,portal:{bonusEarned:false},mission:false}).route).toBe(0);
        const forged=structuredClone(s);forged.encounter.mission=true;expect(validDraft(forged)).toBe(false);
    });
});
