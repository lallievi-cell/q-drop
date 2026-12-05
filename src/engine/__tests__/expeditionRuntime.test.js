import { describe,it,expect } from 'vitest';
import { createExpeditionRuntime } from '../expeditionRuntime';
import { createMasteryRun } from '../mastery';
import { availableNodes } from '../atlasGraph';
import { JOURNAL_KEYS,readExpeditionCheckpoint } from '../phaseJournal';
const metaDefaults={quantumFragments:0},statsDefaults={totalRuns:0,bestPhase:0,totalPoints:0};
function fixture(){return {gameState:'playing',phase:1,score:0,targetScore:1000,baseMoves:25,movesLeft:25,gold:0,blocks:[],boardAngle:0,rngState:123,runSeed:'QD-TEST',activeRelics:[],shopOffer:[],runFragmentsEarned:0,runLoadout:{coreId:'core_standard',configurationId:'core_standard:equilibrium',rulesVersion:1,mode:'random'},masteryRun:createMasteryRun('core_standard','run-1',true)};}
function storageFixture(){const m=new Map();return {failKey:null,getItem:k=>m.get(k)??null,setItem(k,v){if(this.failKey===k)throw Error('quota');m.set(k,v);},removeItem:k=>m.delete(k)};}
function start(storage){const r=createExpeditionRuntime({storage,metaDefaults,statsDefaults});r.beginRun({seed:'QD-TEST',runId:'run-1',enabled:true});r.stageStats({totalRuns:1},statsDefaults);expect(r.settle(fixture()).ok).toBe(true);return r;}
function clear(r){r.clearPhase(1,null);r.stageStats({bestPhase:1},statsDefaults);return r.settle({...fixture(),gameState:'shop',score:1000,gold:45,runFragmentsEarned:5});}
describe('provider runtime journal controller',()=>{
    it('does not duplicate settled renders and blocks replacing active runs',()=>{
        const s=storageFixture(),r=start(s);
        const raw=s.getItem(JOURNAL_KEYS.active);
        expect(r.settle(fixture())).toMatchObject({ok:true,unchanged:true});
        expect(s.getItem(JOURNAL_KEYS.active)).toBe(raw);
        expect(JSON.parse(s.getItem(JOURNAL_KEYS.stats)).totalRuns).toBe(1);
        expect(r.canStart({enabled:true})).toBe(false);
        expect(clear(r).ok).toBe(true);
        expect(JSON.parse(s.getItem(JOURNAL_KEYS.meta)).quantumFragments).toBe(5);
    });
    it('recovers the exact pending transition after reload without another reward',()=>{
        const s=storageFixture(),r=start(s);expect(clear(r).ok).toBe(true);
        const route=r.readRoute(),node=availableNodes({seed:route.seed,phase:1,currentId:route.activeNode.id}).find(n=>n.type==='transit');
        const entry=r.stageEntry({nodeId:node.id,expectedRevision:route.revision});
        expect(entry.ok).toBe(true);
        const resumed=createExpeditionRuntime({storage:s,metaDefaults,statsDefaults});
        expect(resumed.restore().ok).toBe(true);
        expect(resumed.settle(fixture())).toMatchObject({pending:true});
        const replay=resumed.stageEntry({nodeId:node.id,expectedRevision:resumed.readRoute().revision});
        expect(replay.plan).toEqual(entry.plan);
        resumed.adoptEntry(replay);
        expect(resumed.settle({...fixture(),phase:2,targetScore:2000,baseMoves:24,movesLeft:24,blocks:replay.plan.blocks,rngState:replay.plan.rngState,runFragmentsEarned:5,gold:45}).ok).toBe(true);
        expect(readExpeditionCheckpoint(s).snapshot.phase).toBe(2);
        expect(JSON.parse(s.getItem(JOURNAL_KEYS.meta)).quantumFragments).toBe(5);
    });
    it('fails closed on partial write and reload completes only the missing ledger',()=>{
        const s=storageFixture(),r=start(s);
        s.failKey=JOURNAL_KEYS.stats;
        expect(clear(r).ok).toBe(false);expect(r.isBlocked()).toBe(true);
        expect(JSON.parse(s.getItem(JOURNAL_KEYS.meta)).quantumFragments).toBe(5);
        s.failKey=null;
        const resumed=createExpeditionRuntime({storage:s,metaDefaults,statsDefaults});
        expect(resumed.restore().ok).toBe(true);
        expect(JSON.parse(s.getItem(JOURNAL_KEYS.meta)).quantumFragments).toBe(5);
        expect(JSON.parse(s.getItem(JOURNAL_KEYS.stats)).bestPhase).toBe(1);
        expect(resumed.readRoute().status).toBe('shop');
    });
    it('does not discard a partially acknowledged receipt even with explicit consent',()=>{
        const s=storageFixture(),r=start(s);
        s.failKey=JOURNAL_KEYS.stats;
        expect(clear(r).ok).toBe(false);
        s.failKey=null;
        const resumed=createExpeditionRuntime({storage:s,metaDefaults,statsDefaults});
        expect(resumed.canStart({enabled:true,discardExisting:true})).toBe(false);
        expect(resumed.restore().ok).toBe(true);
        expect(resumed.canStart({enabled:true,discardExisting:true})).toBe(true);
        expect(s.getItem(JOURNAL_KEYS.active)).toBeNull();
        expect(JSON.parse(s.getItem(JOURNAL_KEYS.meta)).quantumFragments).toBe(5);
    });
    it('detects an external checkpoint replacement and does not overwrite it',()=>{
        const s=storageFixture(),r=start(s);s.setItem(JOURNAL_KEYS.active,'{"version":99}');
        r.checkExternalChange();expect(r.isBlocked()).toBe(true);
        expect(r.settle(fixture()).ok).toBe(false);
        expect(s.getItem(JOURNAL_KEYS.active)).toBe('{"version":99}');
    });
});