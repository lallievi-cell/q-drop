// Experimental V2-only terminal ledger. Each run has one immutable key;
// no shared balance write, no legacy profile mutation, no award on abandon.
// This is local save integrity/replay protection, not server anti-cheat.
import {readDraft,validDraft} from './saveDraft.js';
import {projectReactorRun} from './runProjection.js';
import {MARKET_NORMAL_IDS,MARKET_RARE_IDS} from './marketResearch.js';
import {validReactorConfiguration} from './coreLoadout.js';
import {count} from './rules.js';
import {replayMarket} from './market.js';
import {validMasteryTotals,projectMasteryArchive,validProofEvidence,validMasteryCheckpoint} from './masteryProgress.js';
export const RECEIPT_PREFIX='qdrop_reactor_receipt_v1:';
const catalog=new Set([...MARKET_NORMAL_IDS,...MARKET_RARE_IDS]);
const canonical=ids=>[...new Set(ids)].sort();
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const runIdOk=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(id)&&!['constructor','prototype','__proto__'].includes(id);
export function validTerminalReceipt(r){
    return Boolean(r&&Object.keys(r).length===11+Number(Object.hasOwn(r,'mastery'))+Number(Object.hasOwn(r,'proof'))+Number(Object.hasOwn(r,'masteryCheckpoint'))&&(!Object.hasOwn(r,'masteryCheckpoint')||r.cleared>=6&&validMasteryCheckpoint(r.masteryCheckpoint,r.mastery,r.proof,r.revision))&&(r.cleared<=6||Object.hasOwn(r,'masteryCheckpoint'))&&(!Object.hasOwn(r,'proof')||validProofEvidence(r.proof,r.mastery))&&(!Object.hasOwn(r,'mastery')||validMasteryTotals(r.mastery,r.revision))&&r.version===1&&runIdOk(r.runId)&&typeof r.seed==='string'&&r.seed.length>0&&r.seed.length<=200&&
        count(r.revision)&&validReactorConfiguration(r.configurationId)&&['lost','sector-clear','checkpoint-clear','victory'].includes(r.outcome)&&count(r.cleared)&&r.cleared<=12&&
        (r.outcome==='sector-clear'?r.cleared===3:r.outcome==='checkpoint-clear'?[4,6,9].includes(r.cleared):r.outcome==='victory'?r.cleared===12:r.cleared<12)&&count(r.score)&&count(r.paidLaunches)&&r.paidLaunches<=720&&
        count(r.fragments)&&(r.cleared>=3?r.fragments>=10+5*(r.cleared-3)&&r.fragments<=10+5*(r.cleared-3)+2*r.cleared+Number(r.outcome==='lost'):r.fragments<=5)&&Array.isArray(r.discoveries)&&r.discoveries.every(id=>catalog.has(id))&&same(r.discoveries,canonical(r.discoveries)));
}
export function terminalReceipt(s){
    if(!validDraft(s)||s.pending||s.progressionMode!=='random'||!s.research||!runIdOk(s.runId))return null;
    const project=projectReactorRun(s),lost=s.encounter.status==='gameover';
    if(!lost&&(!project.sliceComplete||project.rareDraft?.offers.length))return null;
    const encounters=[...s.history,s.encounter];
    const paidLaunches=encounters.reduce((n,e)=>n+e.energy.spent-(e.portal?.launchesUsed??0),0);
    // Loss consolation candidate: no other fragments, at least 8 actual
    // paid preportal launches, and a committed game-over (not discard).
    const consolation=Number(lost&&paidLaunches>=8&&project.fragments===0);
    const discoveries=canonical([...s.initialRelics.map(r=>r.id),...s.market.filter(a=>['buy','claim-rare'].includes(a.kind)).map(a=>a.id)]);
    const market=replayMarket(s.seed,s.initialRelics,s.market,[...s.history,...(['shop','victory'].includes(s.encounter.status)?[s.encounter]:[])],s.configurationId,s.research,s.encounter.contract.campaignId);
    const receipt={version:1,runId:s.runId,seed:s.seed,revision:s.revision,configurationId:s.configurationId,
        outcome:lost?'lost':project.victory?'victory':project.cleared>3?'checkpoint-clear':'sector-clear',cleared:project.cleared,score:project.totalScore,paidLaunches,fragments:project.fragments+consolation,discoveries,mastery:structuredClone(s.mastery),proof:{gravityMask:s.masteryGravityMask,purchases:[...market.acquisitions].sort()},...(s.masteryCheckpoint?{masteryCheckpoint:structuredClone(s.masteryCheckpoint)}:{})};
    return validTerminalReceipt(receipt)?receipt:null;
}
// Compare values rather than insertion order, including all receipt fields.
export function receiptClaimState(progress,receipt){
    if(!receipt)return 'ineligible';
    if(!progress?.ok)return 'unavailable';
    const old=progress.receipts.find(r=>r.runId===receipt.runId);
    if(!old)return 'pending';
    return Object.keys(old).length===Object.keys(receipt).length&&Object.keys(receipt).every(key=>same(old[key],receipt[key]))?'claimed':'conflict';
}
function receiptKeys(storage){
    const keys=[];const length=storage.length;
    if(!count(length))throw new Error('Storage unavailable');
    for(let i=0;i<length;i++){const key=storage.key(i);if(key?.startsWith(RECEIPT_PREFIX))keys.push(key);}
    return canonical(keys);
}
export function readReactorProgress(storage){
    try{
        const records={},receipts=[],discoveries=new Set();let fragments=0;
        const keys=receiptKeys(storage),observed=new Map();
        for(const key of keys){
            const raw=storage.getItem(key);observed.set(key,raw);
            const r=JSON.parse(raw);
            if(!validTerminalReceipt(r)||key!==RECEIPT_PREFIX+r.runId)return {ok:false,error:'invalid-receipt'};
            receipts.push(r);fragments+=r.fragments;if(!count(fragments))return {ok:false,error:'invalid-receipt'};
            for(const id of r.discoveries)discoveries.add(id);
            const record=records[r.configurationId]??={runs:0,sectorClears:0,bestPhase:0,bestScore:0};
            record.runs++;if(r.outcome==='victory')record.victories=(record.victories??0)+1;record.sectorClears+=Math.floor(r.cleared/3);record.bestPhase=Math.max(record.bestPhase,r.cleared);record.bestScore=Math.max(record.bestScore,r.score);
        }
        // A concurrent tab may add/change receipts during enumeration. Do
        // not expose a silently partial balance as authoritative.
        if(!same(keys,receiptKeys(storage))||[...observed].some(([key,raw])=>storage.getItem(key)!==raw))return {ok:false,error:'archive-changed'};
        receipts.sort((a,b)=>a.runId.localeCompare(b.runId));
        const mastery=projectMasteryArchive(receipts),earnedFragments=fragments+mastery.rewardFragments;
        if(!count(earnedFragments))return {ok:false,error:'invalid-receipt'};
        return {ok:true,fragments,earnedFragments,discoveries:canonical([...discoveries]),records,receipts,mastery};
    }catch{return {ok:false,error:'progress-unavailable'};}
}
export function claimTerminalReceipt(storage,{runId,revision}){
    const read=readDraft(storage);if(!read.ok)return {ok:false,error:read.error};
    if(read.snapshot.runId!==runId||read.snapshot.revision!==revision)return {ok:false,error:'stale-draft'};
    const receipt=terminalReceipt(read.snapshot);if(!receipt)return {ok:false,error:'receipt-ineligible'};
    try{
        const key=RECEIPT_PREFIX+receipt.runId,raw=JSON.stringify(receipt),old=storage.getItem(key);
        if(old!==null){
            let parsed;try{parsed=JSON.parse(old);}catch{return {ok:false,error:'receipt-conflict'};}
            if(!validTerminalReceipt(parsed)||receiptClaimState({ok:true,receipts:[parsed]},receipt)!=='claimed')return {ok:false,error:'receipt-conflict'};
            const archive=readReactorProgress(storage);return archive.ok?{ok:true,receipt,replayed:true}:{ok:false,error:archive.error};
        }
        const archive=readReactorProgress(storage);if(!archive.ok)return {ok:false,error:archive.error};
        // Recheck the durable source immediately before writing. Different
        // run IDs never overwrite a shared aggregate; same-ID retries are
        // represented by one key, even across tabs.
        if(readDraft(storage).raw!==read.raw)return {ok:false,error:'stale-draft'};
        const latest=storage.getItem(key);
        if(latest!==null)return latest===raw?{ok:true,receipt,replayed:true}:{ok:false,error:'receipt-conflict'};
        storage.setItem(key,raw);
        return storage.getItem(key)===raw?{ok:true,receipt,replayed:false}:{ok:false,error:'receipt-conflict'};
    }catch{return {ok:false,error:'receipt-write'};}
}
