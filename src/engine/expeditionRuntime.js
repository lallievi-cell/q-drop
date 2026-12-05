// Imperative controller used by the React provider. React owns presentation;
// the journal owns durable checkpoints. No wallet effect precedes a checkpoint.
import { createExpeditionRoute,clearExpeditionPhase,bindNextBoss,commitRouteIntent } from './routeProgress';
import { emptyPhaseJournal,MAX_STATS_KEYS,ADD_STATS_KEYS } from './expeditionSave';
import { initializeExpeditionCheckpoint,readExpeditionCheckpoint,stageRouteEntry,recoverRouteEntry,commitExpeditionCheckpoint,reconcileExpeditionReceipt,JOURNAL_KEYS } from './phaseJournal';

const fail=error=>({ok:false,error});
const count=n=>Number.isSafeInteger(n)&&n>=0;
function stable(v){
    if(Array.isArray(v))return '['+v.map(stable).join(',')+']';
    if(v&&typeof v==='object')return '{'+Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}';
    return JSON.stringify(v);
}
function gameplaySignature(s){
    const value={...s};delete value.phaseJournal;delete value.savedAt;return stable(value);
}
export function createExpeditionRuntime({storage,metaDefaults,statsDefaults,onError=()=>{},onProfile=()=>{}}){
    let route=null, journal=emptyPhaseJournal(),expectedRaw=null,baseline=null,blocked=null;
    let statsMax={},statsAdd={},initializing=false,settledSignature=null;
    const stop=error=>{blocked=error;onError(error);return fail(error);};
    function readProfile(){
        const meta={...metaDefaults,...JSON.parse(storage.getItem(JOURNAL_KEYS.meta)||'{}')};
        const stats={...statsDefaults,...JSON.parse(storage.getItem(JOURNAL_KEYS.stats)||'{}')};
        onProfile(meta,stats);
    }
    function reconcile(){
        const result=reconcileExpeditionReceipt(storage,{metaDefaults,statsDefaults});
        if(!result.ok)return stop(result.error);
        expectedRaw=result.raw;journal=result.snapshot.phaseJournal;baseline=result.snapshot;
        try{readProfile();}catch{return stop('profile-read');}
        return result;
    }
    function reset(){
        route=null;journal=emptyPhaseJournal();expectedRaw=null;baseline=null;blocked=null;
        statsMax={};statsAdd={};initializing=false;settledSignature=null;
    }
    return {
        readRoute:()=>route,
        isBlocked:()=>blocked!==null,
        getError:()=>blocked,
        // Called before engine mutations. New runs may replace a fully
        // reconciled terminal only, or an explicitly discarded checkpoint.
        canStart({enabled,discardExisting=false}){
            try{
                if(blocked)return false;
                const raw=storage.getItem(JOURNAL_KEYS.active);
                if(raw===null)return true;
                const read=readExpeditionCheckpoint(storage);
                if(read.ok){
                    if((read.snapshot.gameState==='gameover'||discardExisting)&&!read.snapshot.phaseJournal.receipt){
                        storage.removeItem(JOURNAL_KEYS.active);
                        reset();return true;
                    }
                    return false;
                }
                // Classic replacement remains the existing UX. Starting a new
                // Expedition from a Classic save requires explicit discard.
                if(read.error==='classic'&&discardExisting){storage.removeItem(JOURNAL_KEYS.active);reset();return true;}
                return read.error==='classic'&&!enabled;
            }catch{stop('storage-read');return false;}
        },
        releaseTerminal(){
            if(blocked||baseline?.gameState!=='gameover'||journal.receipt)return false;
            try{
                if(storage.getItem(JOURNAL_KEYS.active)!==expectedRaw)return stop('stale-checkpoint').ok;
                storage.removeItem(JOURNAL_KEYS.active);reset();return true;
            }catch{return stop('storage-write').ok;}
        },
        beginRun({seed,runId,enabled}){
            reset();
            if(!enabled)return;
            route=createExpeditionRoute(seed,runId);initializing=true;
        },
        clearPhase(p,bossIds){
            route=clearExpeditionPhase(route,p);
            if(bossIds)route=bindNextBoss(route,bossIds);
        },
        // Convert existing absolute stats patches into monotonic max/deltas,
        // relative to the last reconciled profile. Daily remains Classic.
        stageStats(patch,committed){
            if(!route)return false;
            if(blocked)return true;
            for(const [key,value] of Object.entries(patch)){
                if(!count(value)){stop('invalid-statistic');return true;}
                if(MAX_STATS_KEYS.includes(key))statsMax[key]=Math.max(statsMax[key]??0,value);
                else if(ADD_STATS_KEYS.includes(key)){
                    const before=committed[key]??0;
                    if(!count(before)||value<before){stop('invalid-statistic-delta');return true;}
                    statsAdd[key]=Math.max(statsAdd[key]??0,value-before);
                }else{stop('unsupported-statistic');return true;}
            }
            return true;
        },
        // Resume from the real storage, including a partially reconciled
        // receipt. Pending route intent is replayed by stageEntry exactly once.
        restore(){
            reset();
            const r=readExpeditionCheckpoint(storage);
            if(!r.ok)return stop(r.error);
            route=r.snapshot.runRoute;journal=r.snapshot.phaseJournal;expectedRaw=r.raw;baseline=r.snapshot;
            const result=journal.receipt?reconcile():r;
            if(!result.ok)return result;
            route=result.snapshot.runRoute;journal=result.snapshot.phaseJournal;baseline=result.snapshot;
            expectedRaw=result.raw;settledSignature=gameplaySignature(baseline);
            try{readProfile();}catch{return stop('profile-read');}
            return result;
        },
        stageEntry({nodeId,expectedRevision,expectedFingerprint=null}){
            if(blocked||!route||initializing)return fail('busy-or-stale');
            try{
                if(storage.getItem(JOURNAL_KEYS.active)!==expectedRaw)return stop('stale-checkpoint');
                if(route.pendingIntent){
                    if(route.pendingIntent.to.id!==nodeId||route.revision!==expectedRevision)return fail('busy-or-stale');
                    const r=recoverRouteEntry(storage);
                    if(!r.ok)return stop(r.error);
                    return {...r,spec:r.snapshot.runRoute.pendingIntent.to.spec};
                }
                const r=stageRouteEntry(storage,{expectedRaw,nodeId,expectedRevision,expectedFingerprint});
                if(!r.ok){
                    if(['storage-write','storage-read','stale-checkpoint','invalid-json'].includes(r.error))return stop(r.error);
                    return r;
                }
                expectedRaw=r.raw;route=r.snapshot.runRoute;
                return {...r,spec:route.pendingIntent.to.spec};
            }catch{return stop('storage-read');}
        },
        adoptEntry(entry){
            if(blocked||!route?.pendingIntent||entry.raw!==expectedRaw||entry.snapshot.runRoute.pendingIntent.txId!==route.pendingIntent.txId)throw new Error('Invalid durable intent');
            route=commitRouteIntent(route,route.pendingIntent.txId);
        },
        abort:stop,
        checkExternalChange(){
            if(!route||initializing||blocked)return;
            try{if(storage.getItem(JOURNAL_KEYS.active)!==expectedRaw)stop('stale-checkpoint');}catch{stop('storage-read');}
        },
        // Only settled renders may call this method. A pending intent in memory
        // means we just restored pre-transition state: never overwrite it.
        settle(snapshot){
            if(!route)return fail('classic');
            if(blocked)return fail(blocked);
            if(route.pendingIntent)return {ok:true,pending:true};
            if(baseline?.gameState==='gameover')return {ok:true,unchanged:true};
            const next={...snapshot,version:4,runRoute:route,phaseJournal:journal};
            const signature=gameplaySignature(next);
            if(!initializing&&settledSignature===signature&&!Object.keys(statsMax).length&&!Object.keys(statsAdd).length)return {ok:true,unchanged:true};
            let result;
            if(initializing){
                if(Object.keys(statsMax).length||(snapshot.runFragmentsEarned??0)!==0)return stop('invalid-initial-rewards');
                result=initializeExpeditionCheckpoint(storage,next,statsAdd);
            }else{
                const fragments=(snapshot.runFragmentsEarned??0)-(baseline?.runFragmentsEarned??0);
                result=commitExpeditionCheckpoint(storage,{expectedRaw,nextSnapshot:next,fragments,statsMax,statsAdd});
            }
            if(!result.ok)return stop(result.error);
            expectedRaw=result.raw;initializing=false;
            const read=reconcile();
            if(!read.ok)return read;
            statsMax={};statsAdd={};settledSignature=signature;
            return read;
        },
    };
}
