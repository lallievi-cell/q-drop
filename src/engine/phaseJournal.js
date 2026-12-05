// Durable Expedition checkpoints. This adapter does not invoke gameplay.
// The provider must stage wallet/stats effects and disable legacy autosave while
// a transaction is pending. All writes are synchronous; localStorage is not CAS.
import { decodeExpeditionSave,normalizePhaseReceipt,normalizePhaseJournal } from './expeditionSave';
import { availableNodes } from './atlasGraph';
import { computePhaseSpec } from './routeRules';
import { bindNextBoss,clearExpeditionPhase,commitRouteIntent,prepareRouteIntent } from './routeProgress';
import { planPhasePreparation } from './phasePreparation';
import { normalizeMastery,reconcileMastery } from './mastery';
import { normalizeConfigurationProgress,reconcileConfigurationProgress } from './configurationProgress';

export const JOURNAL_KEYS=Object.freeze({active:'qdrop_active_run',meta:'qdrop_meta_save',stats:'qdrop_stats_save'});
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const count=x=>Number.isSafeInteger(x)&&x>=0;
const fail=error=>({ok:false,error});
function canonical(value){
    if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
    if(plain(value))return '{'+Object.keys(value).sort().filter(k=>value[k]!==undefined).map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
    return JSON.stringify(value);
}
const same=(a,b)=>canonical(a)===canonical(b);

export function readExpeditionCheckpoint(storage){
    try{
        const raw=storage.getItem(JOURNAL_KEYS.active);
        if(raw===null)return fail('missing');
        let value;
        try{value=JSON.parse(raw);}catch{return {...fail('invalid-json'),raw};}
        const d=decodeExpeditionSave(value);
        if(!d.ok)return {...d,raw};
        if(value.version!==4||d.snapshot.runRoute.mode!=='expedition')return {...fail('classic'),raw};
        return {ok:true,raw,snapshot:d.snapshot};
    }catch{return fail('storage-read');}
}
function checkedWrite(storage,key,expectedRaw,value){
    try{
        if(storage.getItem(key)!==expectedRaw)return fail('stale-checkpoint');
        const raw=JSON.stringify(value);
        storage.setItem(key,raw);
        return {ok:true,raw};
    }catch{return fail('storage-write');}
}
function writeCheckpoint(storage,expectedRaw,snapshot){
    const checked=decodeExpeditionSave(snapshot);
    if(!checked.ok||checked.snapshot.runRoute.mode!=='expedition')return fail(checked.error||'invalid-checkpoint');
    return checkedWrite(storage,JOURNAL_KEYS.active,expectedRaw,checked.snapshot);
}
function inputFor(s,spec){
    return {blocks:s.blocks,boardAngle:s.boardAngle,rngState:s.rngState,
        activeRelics:s.activeRelics,coreId:s.runLoadout.coreId,configurationId:s.runLoadout.configurationId,spec};
}

// Initial run is written before the first playable screen. Never overwrites an
// existing active run (discard/retry is a separate explicit runtime action).
export function initializeExpeditionCheckpoint(storage,snapshot,initialStats=null){
    if(snapshot?.version!==4||snapshot.gameState!=='playing'||snapshot.phase!==1||
        snapshot.phaseJournal?.sequence!==0||snapshot.phaseJournal?.receipt!==null||snapshot.runRoute?.pendingIntent!==null)return fail('invalid-initial');
    if(initialStats!==null){
        const receipt=normalizePhaseReceipt({runId:snapshot.runRoute.runId,sequence:1,fragments:0,statsMax:{},statsAdd:initialStats});
        if(!receipt)return fail('invalid-initial-receipt');
        return writeCheckpoint(storage,null,{...snapshot,phaseJournal:{version:1,sequence:1,receipt}});
    }
    return writeCheckpoint(storage,null,snapshot);
}

// Shared by the durable adapter and engine integration tests. No storage writes.
export function planRouteEntry(snapshot,{nodeId,expectedRevision,expectedFingerprint=null}){
    const s=snapshot,r=s.runRoute;
    if(s.gameState!=='shop'||s.phaseJournal?.receipt||r.pendingIntent||r.revision!==expectedRevision||
        s.pendingRareDraft?.choices?.length)return fail('busy-or-stale');
    try{
        const node=availableNodes({seed:r.seed,phase:s.phase,currentId:r.activeNode.id,quarryFeasible:true}).find(n=>n.id===nodeId&&n.available);
        if(!node)return fail('route-unavailable');
        const anomalyId=node.type==='boss'?r.bossOffer?.ids[node.slot]:null;
        const spec=computePhaseSpec({p:node.p,type:node.type,anomalyId});
        const plan=planPhasePreparation(inputFor(s,spec));
        if(!plan.ok)return fail(plan.reason);
        if(expectedFingerprint!==null&&expectedFingerprint!==plan.fingerprint)return fail('stale-preview');
        const runRoute=prepareRouteIntent(r,{nodeId,expectedRevision,quarryFeasible:plan.ok,
            fingerprint:plan.fingerprint,rngState:s.rngState});
        return {ok:true,snapshot:{...s,runRoute},plan};
    }catch{return fail('invalid-route');}
}

// Recompute against the durable post-shop state before authorizing a route.
export function stageRouteEntry(storage,{expectedRaw,nodeId,expectedRevision,expectedFingerprint=null}){
    const read=readExpeditionCheckpoint(storage);
    if(!read.ok)return read;
    if(read.raw!==expectedRaw)return fail('stale-checkpoint');
    const staged=planRouteEntry(read.snapshot,{nodeId,expectedRevision,expectedFingerprint});
    if(!staged.ok)return staged;
    const written=writeCheckpoint(storage,read.raw,staged.snapshot);
    return written.ok?{...written,snapshot:staged.snapshot,plan:staged.plan}:written;
}

// Recovery recomputes the plan from the durable pre-transition snapshot.
// No irreversible effect may be applied until commitExpeditionCheckpoint.
export function recoverRouteEntry(storage){
    const read=readExpeditionCheckpoint(storage);
    if(!read.ok)return read;
    const s=read.snapshot,i=s.runRoute.pendingIntent;
    if(!i)return fail('no-intent');
    try{
        const plan=planPhasePreparation(inputFor(s,i.to.spec));
        if(!plan.ok||plan.fingerprint!==i.fingerprint||s.rngState!==i.rngState)return fail('stale-intent');
        return {...read,plan,txId:i.txId};
    }catch{return fail('invalid-intent');}
}

function expectedRoute(previous,next){
    let route=previous.runRoute;
    if(route.pendingIntent){
        route=commitRouteIntent(route,route.pendingIntent.txId);
    }else if(previous.phase!==next.phase)throw new Error('Uncommitted route');
    if(route.status==='shop'&&next.gameState!=='shop')throw new Error('Missing route intent');
    if(next.gameState==='shop'){
        route=clearExpeditionPhase(route,next.phase);
        if(next.runRoute.bossOffer)route=bindNextBoss(route,next.runRoute.bossOffer.ids);
    }
    return route;
}

// Gameplay produces nextSnapshot and stages all irreversible deltas. Persist
// absolute gold/board/RNG + receipt FIRST; never grant a delta before this write.
// It can also commit a normal settled action (same phase) to protect its fragments.
export function commitExpeditionCheckpoint(storage,{expectedRaw,nextSnapshot,fragments=0,statsMax={},statsAdd={}}){
    const read=readExpeditionCheckpoint(storage);
    if(!read.ok)return read;
    const previous=read.snapshot;
    if(read.raw!==expectedRaw)return fail('stale-checkpoint');
    if(previous.phaseJournal.receipt||previous.gameState==='gameover')return fail('receipt-pending-or-terminal');
    try{
        const d=decodeExpeditionSave(nextSnapshot);
        if(!d.ok||d.snapshot.runRoute.mode!=='expedition')return fail(d.error||'invalid-checkpoint');
        const next=d.snapshot;
        if(!same(next.runLoadout,previous.runLoadout)||next.runSeed!==previous.runSeed||
            next.runRoute.runId!==previous.runRoute.runId||next.runRoute.pendingIntent||
            !same(next.phaseJournal,previous.phaseJournal)||!same(expectedRoute(previous,next),next.runRoute))return fail('invalid-transition');
        if(!count(fragments)||!count(previous.runFragmentsEarned??0)||!count(next.runFragmentsEarned??0)||
            (next.runFragmentsEarned??0)-(previous.runFragmentsEarned??0)!==fragments)return fail('fragment-delta');
        const sequence=previous.phaseJournal.sequence+1;
        const receipt=normalizePhaseReceipt({runId:next.runRoute.runId,sequence,fragments,statsMax,statsAdd});
        if(!receipt)return fail('invalid-receipt');
        const snapshot={...next,phaseJournal:{version:1,sequence,receipt}};
        const written=writeCheckpoint(storage,read.raw,snapshot);
        return written.ok?{...written,snapshot}:written;
    }catch{return fail('invalid-transition');}
}

function readObject(storage,key,defaults){
    const raw=storage.getItem(key);
    const value=raw===null?structuredClone(defaults):JSON.parse(raw);
    if(!plain(value))throw new Error('Invalid profile');
    // Keep previously saved settings/upgrades and unknown fields. Only fill
    // missing defaults; never replace the whole wallet with a stale snapshot.
    return {raw,value:{...structuredClone(defaults),...value}};
}
function applyReceipt(value,receipt,kind,snapshot){
    const ledger=value.expeditionReceipts??{};
    if(!plain(ledger))throw new Error('Invalid receipt ledger');
    const id=receipt.runId,old=Object.hasOwn(ledger,id)?ledger[id]:null;
    const discovered=[...new Set(snapshot.activeRelics.map(r=>r?.id).filter(id=>typeof id==='string'&&id))].sort();
    const signature=canonical({receipt,masteryRun:snapshot.masteryRun,runLoadout:snapshot.runLoadout,discovered});
    if(old!==null&&(!plain(old)||!count(old.sequence)||typeof old.signature!=='string'))throw new Error('Invalid high-water mark');
    if(old?.sequence===receipt.sequence){
        if(old.signature!==signature)throw new Error('Conflicting receipt');
        return {value,changed:false};
    }
    if((old?.sequence??0)+1!==receipt.sequence)throw new Error('Receipt sequence gap or stale replay');
    const next={...value};
    if(kind==='meta'){
        const before=value.quantumFragments??0;
        if(!count(before)||!count(before+receipt.fragments))throw new Error('Invalid wallet');
        next.quantumFragments=before+receipt.fragments;
        next.coreMastery=reconcileMastery(normalizeMastery(value.coreMastery),snapshot.masteryRun);
        next.configurationProgress=reconcileConfigurationProgress(normalizeConfigurationProgress(value.configurationProgress),snapshot.runLoadout,snapshot.masteryRun);
        next.discoveredRelics=[...new Set([...(Array.isArray(value.discoveredRelics)?value.discoveredRelics:[]),...discovered])];
    }else{
        for(const [k,v] of Object.entries(receipt.statsMax)){
            const before=value[k]??0;if(!count(before))throw new Error('Invalid statistic');
            next[k]=Math.max(before,v);
        }
        for(const [k,v] of Object.entries(receipt.statsAdd)){
            const before=value[k]??0;if(!count(before)||!count(before+v))throw new Error('Invalid statistic');
            next[k]=before+v;
        }
    }
    next.expeditionReceipts={...ledger,[id]:{sequence:receipt.sequence,signature}};
    return {value:next,changed:true};
}

// Idempotent two-key reconciliation. If meta succeeds and stats or final
// checkpoint acknowledgement fails, the receipt remains durable. Retry reads
// the actual ledgers and completes only the missing writes.
export function reconcileExpeditionReceipt(storage,{metaDefaults={},statsDefaults={}}={}){
    const read=readExpeditionCheckpoint(storage);
    if(!read.ok)return read;
    const snapshot=read.snapshot,journal=normalizePhaseJournal(snapshot.phaseJournal,snapshot.runRoute.runId);
    if(!journal?.receipt)return {...read,reconciled:false};
    const receipt=journal.receipt;
    try{
        for(const [kind,key,defaults] of [['meta',JOURNAL_KEYS.meta,metaDefaults],['stats',JOURNAL_KEYS.stats,statsDefaults]]){
            if(storage.getItem(JOURNAL_KEYS.active)!==read.raw)return fail('stale-checkpoint');
            const current=readObject(storage,key,defaults);
            const applied=applyReceipt(current.value,receipt,kind,snapshot);
            if(applied.changed){
                const result=checkedWrite(storage,key,current.raw,applied.value);
                if(!result.ok)return result;
            }
        }
        const next={...snapshot,phaseJournal:{...journal,receipt:null}};
        const written=writeCheckpoint(storage,read.raw,next);
        return written.ok?{...written,snapshot:next,reconciled:true}:written;
    }catch{return fail('receipt-reconciliation');}
}
