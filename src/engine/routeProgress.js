import { ATLAS_VERSION, depthForPhase } from './atlasCatalog';
import { availableNodes, bindBossOffer, canonicalNode } from './atlasGraph';
import { computePhaseSpec } from './routeRules';
import { ANOMALIES_DB } from '../utils/constants';

const anomalyIds=Object.freeze(ANOMALIES_DB.map(a=>a.id));
const validRunId=id=>typeof id==='string'&&id.length>0&&id.length<=100&&/^[A-Za-z0-9_-]+$/.test(id)&&!['__proto__','constructor','prototype'].includes(id);
const validRng=n=>Number.isSafeInteger(n)&&n>=0&&n<=0xffffffff;
const validFingerprint=s=>typeof s==='string'&&s.length>0&&s.length<=65536;
function requireThat(condition,message){if(!condition)throw new RangeError(message);}
function same(a,b){
    if(Object.is(a,b))return true;
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
    const ka=Object.keys(a),kb=Object.keys(b);
    return ka.length===kb.length&&ka.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
}
function makeNode(seed,p,id,offer=null){
    const node=canonicalNode(seed,p,id);
    requireThat(node,'Invalid canonical route node');
    let anomalyId=null;
    if(node.type==='boss'){
        requireThat(Array.isArray(offer)&&offer.length===2&&new Set(offer).size===2&&offer.every(x=>anomalyIds.includes(x)),'Invalid boss binding');
        anomalyId=offer[node.slot];
    }else requireThat(offer===null,'Unexpected boss binding');
    return Object.freeze({id:node.id,p:node.p,type:node.type,lane:node.lane,slot:node.slot,anomalyId,
        bossIds:offer===null?null:Object.freeze([...offer]),spec:computePhaseSpec({p,type:node.type,anomalyId})});
}
const update=(s,patch)=>Object.freeze({...s,...patch,revision:s.revision+1});

// Pure route state only. The caller must persist the pending intent and execute
// gameplay under a durable journal; this reducer does not write storage or gold.
export function createExpeditionRoute(seed,runId){
    requireThat(validRunId(runId),'Invalid run ID');
    const activeNode=makeNode(seed,1,'v1:s1:p1:l0');
    return Object.freeze({version:ATLAS_VERSION,mode:'expedition',runId,seed,activeNode,
        history:Object.freeze([]),status:'playing',revision:0,bossOffer:null,pendingIntent:null});
}
export function clearExpeditionPhase(s,p){
    requireThat(s?.activeNode?.p===p&&!s.pendingIntent,'Invalid phase clear');
    if(s.status==='shop')return s;
    requireThat(s.status==='playing','Invalid route status');
    return update(s,{status:'shop',history:Object.freeze([...s.history,s.activeNode])});
}
export function bindNextBoss(s,ids){
    requireThat(s?.status==='shop'&&!s.pendingIntent&&depthForPhase(s.activeNode.p+1)===3,'No upcoming boss');
    const choices=availableNodes({seed:s.seed,phase:s.activeNode.p,currentId:s.activeNode.id});
    const bound=bindBossOffer(choices,ids,anomalyIds);
    const offer=Object.freeze({p:s.activeNode.p+1,ids:Object.freeze(bound.map(n=>n.anomalyId))});
    if(s.bossOffer){
        requireThat(same(s.bossOffer,offer),'Boss offer is already bound');
        return s;
    }
    return update(s,{bossOffer:offer});
}
export function prepareRouteIntent(s,{nodeId,expectedRevision,quarryFeasible=false,fingerprint,rngState}){
    requireThat(s?.status==='shop'&&!s.pendingIntent&&s.revision===expectedRevision,'Stale or busy route');
    requireThat(validFingerprint(fingerprint)&&validRng(rngState),'Invalid preparation evidence');
    const choice=availableNodes({seed:s.seed,phase:s.activeNode.p,currentId:s.activeNode.id,quarryFeasible:quarryFeasible===true}).find(n=>n.id===nodeId);
    requireThat(choice?.available,'Route unavailable');
    const ids=choice.type==='boss'?s.bossOffer?.ids:null;
    if(choice.type==='boss')requireThat(s.bossOffer?.p===choice.p,'Missing boss offer');
    const to=makeNode(s.seed,choice.p,choice.id,ids);
    const pendingIntent=Object.freeze({txId:s.runId+':phase:'+to.p+':enter',from:s.activeNode.id,to,
        fromRevision:s.revision,fingerprint,rngState});
    return update(s,{pendingIntent});
}
export function commitRouteIntent(s,txId){
    requireThat(s?.status==='shop'&&s.pendingIntent?.txId===txId&&typeof txId==='string','Invalid route transaction');
    const i=s.pendingIntent;
    requireThat(i.from===s.activeNode.id&&i.fromRevision+1===s.revision&&i.to.p===s.activeNode.p+1,'Stale route transaction');
    // Call only after the stable new gameplay checkpoint has been produced.
    return update(s,{activeNode:i.to,status:'playing',bossOffer:null,pendingIntent:null});
}

// Rebuild every node and transition from canonical data. Invalid data is never
// normalized to a different route. The storage layer must preserve raw bytes
// and offer recovery if this returns null; do not silently start a new run.
export function normalizeExpeditionRoute(raw,{seed,runId}={}){
    try{
        requireThat(raw?.version===ATLAS_VERSION&&raw.mode==='expedition'&&raw.seed===seed&&raw.runId===runId,'Invalid route version or identity');
        requireThat(Array.isArray(raw.history)&&raw.history.length<=256,'Invalid route history');
        const p=raw.activeNode?.p;
        requireThat(Number.isSafeInteger(p)&&p>=1&&p<=256&&['playing','shop'].includes(raw.status),'Invalid active phase');
        requireThat(raw.history.length===p-1+(raw.status==='shop'?1:0),'Noncontiguous history');
        let s=createExpeditionRoute(seed,runId);
        for(let phase=1;phase<=p;phase++){
            const expected=phase===p?raw.activeNode:raw.history[phase-1];
            if(phase>1){
                if(expected?.type==='boss')s=bindNextBoss(s,expected.bossIds);
                // Historical quarry was previously committed by the gameplay planner.
                // Its current feasibility is intentionally not re-evaluated.
                s=prepareRouteIntent(s,{nodeId:expected?.id,expectedRevision:s.revision,quarryFeasible:true,fingerprint:'historical',rngState:0});
                s=commitRouteIntent(s,s.pendingIntent.txId);
            }
            requireThat(same(s.activeNode,expected),'Invalid historical node');
            if(phase<p||raw.status==='shop'){
                requireThat(same(raw.history[phase-1],s.activeNode),'Invalid cleared node');
                s=clearExpeditionPhase(s,phase);
            }
        }
        if(raw.bossOffer!==null){
            s=bindNextBoss(s,raw.bossOffer.ids);
            requireThat(same(s.bossOffer,raw.bossOffer),'Invalid pending boss offer');
        }
        if(raw.pendingIntent!==null){
            const i=raw.pendingIntent;
            s=prepareRouteIntent(s,{nodeId:i.to.id,expectedRevision:i.fromRevision,quarryFeasible:true,fingerprint:i.fingerprint,rngState:i.rngState});
            requireThat(same(s.pendingIntent,i),'Invalid pending intent');
        }
        requireThat(s.revision===raw.revision&&same(s.history,raw.history),'Invalid route revision/history');
        return s;
    }catch{return null;}
}
