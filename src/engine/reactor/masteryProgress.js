// V2 terminal mastery candidates. V1 thresholds and ownership remain intact.
// No profile writes, no V1 event inference, no postportal/cleanup farming.
import {MASTERY_RULES,MASTERY_METRICS,MASTERY_REWARDS} from '../mastery';
import {count} from './rules.js';
import {wallDestructionPolicy} from './economyRelics.js';
export const emptyReactorMastery=()=>Object.fromEntries(MASTERY_METRICS.map(k=>[k,0]));
export const validMasteryTotals=(m,revision)=>Boolean(m&&Object.keys(m).length===MASTERY_METRICS.length&&MASTERY_METRICS.every(k=>count(m[k])&&m[k]<=revision*3200)&&m.precisionFusions<=m.fusions&&m.beaconCaptures<=revision&&m.productiveRotations<=revision&&m.validPurchases<=24);
export function advanceReactorMastery(previous,{kind,overrun=false,events=[],acquisitions=[]}){
    const next={...previous};
    if(kind==='buy'){
        next.validPurchases=new Set(acquisitions).size;return next;
    }
    if(overrun||!['launch','gadget'].includes(kind))return next;
    const fusions=events.filter(e=>e.type==='fusion');
    next.fusions+=fusions.length;
    next.precisionFusions+=fusions.filter(e=>e.precision===true).length;
    next.beaconCaptures+=Number(kind==='launch'&&events.some(e=>e.type==='beacon'));
    next.wallsDestroyed+=new Set(events.filter(e=>e.type==='wall-destroyed'&&wallDestructionPolicy(e.source,{kind}).crusher).map(e=>e.id)).size;
    next.productiveRotations+=Number(kind==='launch'&&events.some(e=>e.type==='rotation'&&e.delta%360!==0)&&fusions.some(e=>e.rotation===true));
    return next;
}
// Old V2 receipts have phase records, but no event totals. Never infer them.
// Unlock candidate: one/two/three distinct core families clear the sector.
// Rank III requires P6 and same-run proof; never grant it from P3 metrics.
export const CORE_CLEAR_REQUIREMENTS=Object.freeze({core_heavy:1,core_chaotic:2,core_greedy:3});
export function projectMasteryArchive(receipts=[]){
    const records=Object.fromEntries(Object.entries(MASTERY_RULES).map(([id,r])=>[id,{rank:0,bestPhase:0,lifetime:0,metric:r.metric,target:r.target}]));
    const cleared=new Set(),verifiedClears=new Set(),seen=new Set();
    for(const r of receipts){
        if(seen.has(r.runId))continue;seen.add(r.runId);
        const id=r.configurationId.split(':')[0],c=records[id];if(!c)continue;
        c.bestPhase=Math.max(c.bestPhase,r.cleared);
        if(r.mastery&&validMasteryTotals(r.mastery,r.revision)){
            c.lifetime=Math.min(Number.MAX_SAFE_INTEGER,c.lifetime+r.mastery[c.metric]);
            if(r.cleared>=3)verifiedClears.add(id);
        }
        if(r.cleared>=3)cleared.add(id);
    }
    const rewards=[];
    for(const [coreId,c] of Object.entries(records)){
        c.rank=c.bestPhase<3?0:c.lifetime<c.target?1:2;
        // Pre-mastery receipts still grant their historical phase rights, but
        // only a clear with a real V2 metric receipt unlocks currency rewards.
        c.rewardRank=verifiedClears.has(coreId)?c.rank:0;
        for(let tier=1;tier<=c.rewardRank;tier++)rewards.push({id:coreId+':'+tier,coreId,tier,fragments:MASTERY_REWARDS[tier-1]});
    }
    return {records,clearedCoreCount:cleared.size,earnedCores:Object.keys(CORE_CLEAR_REQUIREMENTS).filter(id=>cleared.size>=CORE_CLEAR_REQUIREMENTS[id]),rewards,rewardFragments:rewards.reduce((n,r)=>n+r.fragments,0)};
}

// Preview only: the currency itself is derived from the durable archive.
// A rank is an entitlement, not an increment applied to a mutable wallet.
export function previewMasteryRewards(receipts,receipt){
    if(!receipt||receipts.some(r=>r.runId===receipt.runId))return [];
    const before=new Set(projectMasteryArchive(receipts).rewards.map(r=>r.id));
    return projectMasteryArchive([...receipts,receipt]).rewards.filter(r=>!before.has(r.id));
}
