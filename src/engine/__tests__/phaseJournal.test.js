import { describe,expect,it } from 'vitest';
import { createExpeditionRoute,clearExpeditionPhase,commitRouteIntent,bindNextBoss } from '../routeProgress';
import { createMasteryRun,recordMasteryEvent } from '../mastery';
import { emptyPhaseJournal } from '../expeditionSave';
import { availableNodes } from '../atlasGraph';
import { JOURNAL_KEYS,initializeExpeditionCheckpoint,readExpeditionCheckpoint,stageRouteEntry,recoverRouteEntry,commitExpeditionCheckpoint,reconcileExpeditionReceipt } from '../phaseJournal';

function memoryStorage(){
    const values=new Map();
    const storage={
        failKey:null,
        getItem:key=>values.get(key)??null,
        setItem(key,value){if(storage.failKey===key)throw new Error('injected quota');values.set(key,String(value));},
        removeItem:key=>values.delete(key),
    };
    return storage;
}
function fixture(){
    return {version:4,gameState:'playing',phase:1,score:400,targetScore:1000,baseMoves:25,movesLeft:22,gold:0,
        blocks:[{id:'one',r:4,c:0,val:2}],boardAngle:0,rngState:123,runSeed:'QD-TEST',activeRelics:[],shopOffer:[],runFragmentsEarned:0,
        runLoadout:{coreId:'core_standard',configurationId:'core_standard:equilibrium',rulesVersion:1,mode:'random'},
        masteryRun:createMasteryRun('core_standard','run-1',true),
        runRoute:createExpeditionRoute('QD-TEST','run-1'),phaseJournal:emptyPhaseJournal()};
}
function start(storage){expect(initializeExpeditionCheckpoint(storage,fixture()).ok).toBe(true);return readExpeditionCheckpoint(storage);}
function clear(storage,read){
    const next={...read.snapshot,gameState:'shop',score:1000,gold:45,runFragmentsEarned:5,runRoute:clearExpeditionPhase(read.snapshot.runRoute,1)};
    return commitExpeditionCheckpoint(storage,{expectedRaw:read.raw,nextSnapshot:next,fragments:5,statsMax:{bestPhase:1},statsAdd:{totalFusions:3}});
}
function stage(storage){
    const read=readExpeditionCheckpoint(storage),r=read.snapshot.runRoute;
    const node=availableNodes({seed:r.seed,phase:1,currentId:r.activeNode.id}).find(n=>n.type==='transit');
    return stageRouteEntry(storage,{expectedRaw:read.raw,nodeId:node.id,expectedRevision:r.revision});
}
describe('durable expedition phase journal',()=>{
    it('reconciles an initial run receipt and durable mastery/discoveries without duplication',()=>{
        const storage=memoryStorage();
        const s=fixture();
        expect(initializeExpeditionCheckpoint(storage,s,{totalRuns:1}).ok).toBe(true);
        expect(reconcileExpeditionReceipt(storage).ok).toBe(true);
        expect(JSON.parse(storage.getItem(JOURNAL_KEYS.stats)).totalRuns).toBe(1);
        const read=readExpeditionCheckpoint(storage);
        const run=recordMasteryEvent(read.snapshot.masteryRun,{type:'fusion',groups:2});
        const next={...read.snapshot,activeRelics:[{id:'ballast',level:1}],masteryRun:run,runFragmentsEarned:2};
        expect(commitExpeditionCheckpoint(storage,{expectedRaw:read.raw,nextSnapshot:next,fragments:2}).ok).toBe(true);
        storage.failKey=JOURNAL_KEYS.stats;
        expect(reconcileExpeditionReceipt(storage).ok).toBe(false);
        storage.failKey=null;
        expect(reconcileExpeditionReceipt(storage).ok).toBe(true);
        const meta=JSON.parse(storage.getItem(JOURNAL_KEYS.meta));
        expect(meta).toMatchObject({quantumFragments:2,discoveredRelics:['ballast']});
        expect(meta.coreMastery.cores.core_standard.lifetime.fusions).toBe(2);
        expect(meta.configurationProgress.records['core_standard:equilibrium'].runsStarted).toBe(1);
        expect(reconcileExpeditionReceipt(storage).reconciled).toBe(false);
        expect(JSON.parse(storage.getItem(JOURNAL_KEYS.stats)).totalRuns).toBe(1);
    });
    it('never applies a wallet delta when the active checkpoint write fails',()=>{
        const storage=memoryStorage(),read=start(storage);
        storage.failKey=JOURNAL_KEYS.active;
        expect(clear(storage,read)).toMatchObject({ok:false,error:'storage-write'});
        expect(storage.getItem(JOURNAL_KEYS.active)).toBe(read.raw);
        expect(storage.getItem(JOURNAL_KEYS.meta)).toBeNull();
        expect(storage.getItem(JOURNAL_KEYS.stats)).toBeNull();
    });
    it('recovers after the wallet write succeeded but the stats write failed',()=>{
        const storage=memoryStorage(),read=start(storage);
        storage.setItem(JOURNAL_KEYS.meta,JSON.stringify({quantumFragments:100,unlockedRelics:['abc']}));
        storage.setItem(JOURNAL_KEYS.stats,JSON.stringify({bestPhase:8,totalFusions:20}));
        expect(clear(storage,read).ok).toBe(true);
        expect(stage(storage)).toMatchObject({ok:false,error:'busy-or-stale'});
        storage.failKey=JOURNAL_KEYS.stats;
        expect(reconcileExpeditionReceipt(storage).ok).toBe(false);
        expect(JSON.parse(storage.getItem(JOURNAL_KEYS.meta))).toMatchObject({quantumFragments:105,unlockedRelics:['abc']});
        expect(readExpeditionCheckpoint(storage).snapshot.phaseJournal.receipt).not.toBeNull();
        storage.failKey=null;
        expect(reconcileExpeditionReceipt(storage).reconciled).toBe(true);
        expect(JSON.parse(storage.getItem(JOURNAL_KEYS.meta)).quantumFragments).toBe(105);
        expect(JSON.parse(storage.getItem(JOURNAL_KEYS.stats))).toMatchObject({bestPhase:8,totalFusions:23});
        expect(reconcileExpeditionReceipt(storage).reconciled).toBe(false);
        expect(JSON.parse(storage.getItem(JOURNAL_KEYS.stats)).totalFusions).toBe(23);
    });
    it('recovers when both ledgers were written but final acknowledgement failed',()=>{
        const storage=memoryStorage(),read=start(storage);
        expect(clear(storage,read).ok).toBe(true);
        storage.failKey=JOURNAL_KEYS.active;
        expect(reconcileExpeditionReceipt(storage).ok).toBe(false);
        expect(JSON.parse(storage.getItem(JOURNAL_KEYS.meta)).quantumFragments).toBe(5);
        expect(JSON.parse(storage.getItem(JOURNAL_KEYS.stats)).totalFusions).toBe(3);
        storage.failKey=null;
        expect(reconcileExpeditionReceipt(storage).ok).toBe(true);
        expect(JSON.parse(storage.getItem(JOURNAL_KEYS.meta)).quantumFragments).toBe(5);
        expect(JSON.parse(storage.getItem(JOURNAL_KEYS.stats)).totalFusions).toBe(3);
    });
    it('durably stages one route, replays its exact planner and rejects duplicate/stale commit',()=>{
        const storage=memoryStorage(),read=start(storage);
        expect(clear(storage,read).ok).toBe(true);expect(reconcileExpeditionReceipt(storage).ok).toBe(true);
        const before=readExpeditionCheckpoint(storage);
        storage.failKey=JOURNAL_KEYS.active;
        expect(stage(storage).ok).toBe(false);expect(storage.getItem(JOURNAL_KEYS.active)).toBe(before.raw);
        storage.failKey=null;
        const staged=stage(storage);expect(staged.ok).toBe(true);
        expect(stage(storage).ok).toBe(false);
        const recovered=recoverRouteEntry(storage);
        expect(recovered.plan).toEqual(staged.plan);
        const route=commitRouteIntent(recovered.snapshot.runRoute,recovered.txId),spec=route.activeNode.spec;
        const next={...recovered.snapshot,runRoute:route,phase:2,gameState:'playing',score:0,targetScore:spec.target,
            baseMoves:spec.moves,movesLeft:spec.moves,blocks:recovered.plan.blocks,rngState:recovered.plan.rngState};
        expect(commitExpeditionCheckpoint(storage,{expectedRaw:before.raw,nextSnapshot:next}).ok).toBe(false);
        expect(commitExpeditionCheckpoint(storage,{expectedRaw:recovered.raw,nextSnapshot:next,fragments:1}).ok).toBe(false);
        const committed=commitExpeditionCheckpoint(storage,{expectedRaw:recovered.raw,nextSnapshot:next});
        expect(committed.ok).toBe(true);
        expect(recoverRouteEntry(storage).ok).toBe(false);
        expect(commitExpeditionCheckpoint(storage,{expectedRaw:recovered.raw,nextSnapshot:next}).ok).toBe(false);
        expect(reconcileExpeditionReceipt(storage).ok).toBe(true);
        expect(readExpeditionCheckpoint(storage).snapshot.phase).toBe(2);
    });
    it('commits an immediate opening clear and the next boss offer atomically',()=>{
        const storage=memoryStorage(),read=start(storage);
        expect(clear(storage,read).ok).toBe(true);expect(reconcileExpeditionReceipt(storage).ok).toBe(true);
        const staged=stage(storage);expect(staged.ok).toBe(true);
        const r=commitRouteIntent(staged.snapshot.runRoute,staged.snapshot.runRoute.pendingIntent.txId);
        const route=bindNextBoss(clearExpeditionPhase(r,2),['kinetic','gatekeeper']);
        const spec=route.activeNode.spec;
        const next={...staged.snapshot,runRoute:route,phase:2,gameState:'shop',score:spec.target,targetScore:spec.target,
            baseMoves:spec.moves,movesLeft:spec.moves,blocks:staged.plan.blocks,rngState:staged.plan.rngState,
            pendingAnomaly:{id:'kinetic'},alternateAnomaly:{id:'gatekeeper'},runFragmentsEarned:7};
        expect(commitExpeditionCheckpoint(storage,{expectedRaw:staged.raw,nextSnapshot:next,fragments:2,statsMax:{bestPhase:2}}).ok).toBe(true);
        expect(reconcileExpeditionReceipt(storage).ok).toBe(true);
        const recovered=readExpeditionCheckpoint(storage).snapshot;
        expect(recovered.runRoute.history).toHaveLength(2);
        expect(recovered.runRoute.bossOffer.ids).toEqual(['kinetic','gatekeeper']);
        expect(JSON.parse(storage.getItem(JOURNAL_KEYS.meta)).quantumFragments).toBe(7);
    });
    it('preserves terminal mastery and configuration records after receipt reconciliation',()=>{
        const storage=memoryStorage(),read=start(storage);
        const finished=recordMasteryEvent(read.snapshot.masteryRun,{type:'finish',score:400});
        const next={...read.snapshot,gameState:'gameover',masteryRun:finished,movesLeft:0};
        expect(commitExpeditionCheckpoint(storage,{expectedRaw:read.raw,nextSnapshot:next,statsMax:{bestScore:400},statsAdd:{totalPoints:400}}).ok).toBe(true);
        expect(reconcileExpeditionReceipt(storage).ok).toBe(true);
        expect(reconcileExpeditionReceipt(storage).reconciled).toBe(false);
        const meta=JSON.parse(storage.getItem(JOURNAL_KEYS.meta));
        expect(meta.coreMastery.cores.core_standard.runsCompleted).toBe(1);
        expect(meta.configurationProgress.records['core_standard:equilibrium'].runsCompleted).toBe(1);
        expect(JSON.parse(storage.getItem(JOURNAL_KEYS.stats)).totalPoints).toBe(400);
        expect(readExpeditionCheckpoint(storage).snapshot.gameState).toBe('gameover');
    });
    it('preserves invalid/future raw data and refuses stale profile sequences',()=>{
        const storage=memoryStorage();
        const raw='{"version":99,"gameState":"playing"}';
        storage.setItem(JOURNAL_KEYS.active,raw);
        expect(readExpeditionCheckpoint(storage)).toMatchObject({ok:false,raw});
        expect(initializeExpeditionCheckpoint(storage,fixture()).ok).toBe(false);
        expect(storage.getItem(JOURNAL_KEYS.active)).toBe(raw);
        storage.removeItem(JOURNAL_KEYS.active);
        const read=start(storage);
        expect(clear(storage,read).ok).toBe(true);
        storage.setItem(JOURNAL_KEYS.meta,JSON.stringify({quantumFragments:100,expeditionReceipts:{'run-1':{sequence:2,signature:'other'}}}));
        expect(reconcileExpeditionReceipt(storage).ok).toBe(false);
        expect(JSON.parse(storage.getItem(JOURNAL_KEYS.meta)).quantumFragments).toBe(100);
        expect(readExpeditionCheckpoint(storage).snapshot.phaseJournal.receipt).not.toBeNull();
    });
});
