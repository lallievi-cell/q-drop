// V2 terminal mastery candidates. V1 thresholds and ownership remain intact.
// No profile writes, no V1 event inference, no postportal/cleanup farming.
import {MASTERY_RULES,MASTERY_METRICS,MASTERY_REWARDS,masteryProof,gravityCount} from '../mastery';
import {count} from './rules.js';
import {campaignForId} from './campaignLayout.js';
import {wallDestructionPolicy} from './economyRelics.js';
import {MARKET_NORMAL_IDS} from './marketResearch.js';
export const emptyReactorMastery=()=>Object.fromEntries(MASTERY_METRICS.map(k=>[k,0]));
export const validMasteryTotals=(m,revision,campaignId)=>Boolean(m&&Object.keys(m).length===MASTERY_METRICS.length&&MASTERY_METRICS.every(k=>count(m[k])&&m[k]<=revision*3200)&&m.precisionFusions<=m.fusions&&m.beaconCaptures<=revision&&m.productiveRotations<=revision&&m.validPurchases<=8*campaignForId(campaignId).length);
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
// Event order follows the physical resolver: the validated rotation event
// changes the direction for subsequent fusions, not preceding fusions.
export function advanceGravityMask(mask,{kind,overrun=false,events=[],angle=0}){
    if(overrun||!['launch','gadget'].includes(kind))return mask;
    for(const e of events){
        if(e.type==='rotation')angle=e.angle;
        if(e.type==='fusion')mask|=1<<((((angle%360)+360)%360)/90);
    }
    return mask;
}
export function validProofEvidence(proof,totals){
    if(!proof||Object.keys(proof).length!==2||!count(proof.gravityMask)||proof.gravityMask>15||!Array.isArray(proof.purchases)||!totals)return false;
    return gravityCount(proof.gravityMask)<=totals.fusions&&proof.purchases.length===totals.validPurchases&&new Set(proof.purchases).size===proof.purchases.length&&proof.purchases.every(key=>{
        if(typeof key!=='string')return false;
        const [id,level,...rest]=key.split(':');return !rest.length&&MARKET_NORMAL_IDS.includes(id)&&['1','2','3'].includes(level)&&!(id==='giroscopio'&&level==='2');
    });
}
// Freeze evidence at second-boss extraction. Legacy checkpoints keep the
// exact original shape; expanded checkpoints explicitly bind their phase.
export function validMasteryCheckpoint(checkpoint,totals,proof,revision,campaignId){
    const layout=campaignForId(campaignId),expanded=layout.length!==12;
    return Boolean(checkpoint&&Object.keys(checkpoint).length===(expanded?4:3)&&(!expanded||checkpoint.phase===layout.masteryCheckpoint)&&validMasteryTotals(checkpoint.totals,revision,campaignId)&&
        validProofEvidence({gravityMask:checkpoint.gravityMask,purchases:checkpoint.purchases},checkpoint.totals)&&
        validProofEvidence(proof,totals)&&MASTERY_METRICS.every(k=>checkpoint.totals[k]<=totals[k])&&
        (checkpoint.gravityMask&proof.gravityMask)===checkpoint.gravityMask&&checkpoint.purchases.every(key=>proof.purchases.includes(key)));
}
export function rankThreeProof(receipt){
    if(!receipt?.mastery||!validProofEvidence(receipt.proof,receipt.mastery))return false;
    const layout=campaignForId(receipt.campaignId),checkpoint=receipt.masteryCheckpoint;
    if(checkpoint){
        if(receipt.cleared<layout.masteryCheckpoint||!validMasteryCheckpoint(checkpoint,receipt.mastery,receipt.proof,receipt.revision,receipt.campaignId))return false;
        return masteryProof({coreId:receipt.configurationId.split(':')[0],highestClearedPhase:6,totals:checkpoint.totals,gravityMask:checkpoint.gravityMask,purchases:checkpoint.purchases});
    }
    // Legacy V2 terminal receipts at P6 are valid evidence: at that limit
    // their final totals could not include any P7+ action.
    if(layout.length!==12||receipt.cleared!==6)return false;
    return masteryProof({coreId:receipt.configurationId.split(':')[0],highestClearedPhase:6,totals:receipt.mastery,gravityMask:receipt.proof.gravityMask,purchases:receipt.proof.purchases});
}
export function projectRunProof(s,purchases=[]){
    const coreId=s.configurationId.split(':')[0],rule=MASTERY_RULES[coreId],cleared=s.history.length+Number(s.encounter.status==='shop'||s.encounter.status==='victory');
    const campaignId=s.encounter.contract.campaignId,layout=campaignForId(campaignId),totals=s.mastery,proof={gravityMask:s.masteryGravityMask,purchases};
    const frozen=layout.length!==12?s.masteryCheckpoint:null,shown=frozen?.totals??totals,shownPurchases=frozen?.purchases??purchases,shownGravity=frozen?.gravityMask??proof.gravityMask;
    return {metric:rule.metric,target:rule.proof,current:coreId==='core_greedy'?new Set(shownPurchases.map(k=>k.split(':')[0])).size:shown[rule.metric],
        gravity:coreId==='core_standard'?gravityCount(shownGravity):null,acquisitions:coreId==='core_greedy'?shownPurchases.length:null,cleared,complete:rankThreeProof({configurationId:s.configurationId,mastery:totals,proof,cleared,revision:s.revision,masteryCheckpoint:s.masteryCheckpoint,campaignId}),...(layout.length!==12?{checkpointPhase:layout.masteryCheckpoint,frozen:Boolean(frozen)}:{})};
}
// Old V2 receipts have phase records, but no proof evidence. Never infer it.
// Unlock candidate: one/two/three distinct core families clear the sector.
// Rank III requires P6 and same-run proof; never grant it from P3 metrics.
export const CORE_CLEAR_REQUIREMENTS=Object.freeze({core_heavy:1,core_chaotic:2,core_greedy:3});
export function projectMasteryArchive(receipts=[]){
    const records=Object.fromEntries(Object.entries(MASTERY_RULES).map(([id,r])=>[id,{rank:0,bestPhase:0,lifetime:0,metric:r.metric,target:r.target,proofTarget:r.proof,proofEarned:false}]));
    const cleared=new Set(),verifiedClears=new Set(),seen=new Set();
    for(const r of receipts){
        if(seen.has(r.runId))continue;seen.add(r.runId);
        const id=r.configurationId.split(':')[0],c=records[id];if(!c)continue;
        const firstBoss=campaignForId(r.campaignId).bossPhases[0];
        c.bestPhase=Math.max(c.bestPhase,r.cleared);
        if(r.mastery&&validMasteryTotals(r.mastery,r.revision,r.campaignId)){
            c.lifetime=Math.min(Number.MAX_SAFE_INTEGER,c.lifetime+r.mastery[c.metric]);
            if(r.cleared>=firstBoss)verifiedClears.add(id);
            if(rankThreeProof(r))c.proofEarned=true;
        }
        if(r.cleared>=firstBoss)cleared.add(id);
    }
    const rewards=[];
    for(const [coreId,c] of Object.entries(records)){
        c.rank=!cleared.has(coreId)?0:c.lifetime<c.target?1:c.proofEarned?3:2;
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
