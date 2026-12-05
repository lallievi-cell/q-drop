// Experimental V2-only terminal ledger. Each run has one immutable key;
// no shared balance write, no legacy profile mutation, no award on abandon.
// This is local save integrity/replay protection, not server anti-cheat.
import {readDraft,validDraft} from './saveDraft.js';
import {projectReactorRun} from './runProjection.js';
import {MARKET_NORMAL_IDS,MARKET_RARE_IDS} from './marketResearch.js';
import {validReactorConfiguration} from './coreLoadout.js';
import {count} from './rules.js';
import {campaignForId,P14_CAMPAIGN_ID,P16_CAMPAIGN_ID,P14_TARGET_CAMPAIGN_ID,P14_GROWTH_CAMPAIGN_ID,P14_SECTOR_CAMPAIGN_ID,P14_MISSION_CAMPAIGN_ID,P14_SIGNATURE_CAMPAIGN_ID,P14_FINALE_CAMPAIGN_ID,P14_VOID_CAMPAIGN_ID,P14_SCARCITY_CAMPAIGN_ID,P14_DUAL_CAMPAIGN_ID,P14_BALANCE_CAMPAIGN_ID,P14_POWER_CAMPAIGN_ID,P14_SYNERGY_CAMPAIGN_ID,P14_ASCENT_CAMPAIGN_ID,P14_ASCENT_VOID_CAMPAIGN_ID,P14_ASCENT_SCARCITY_CAMPAIGN_ID,P14_ASCENT_DUAL_CAMPAIGN_ID,P14_ASCENT_COMPRESSION_CAMPAIGN_ID,REFERENCE_CAMPAIGN_ID} from './campaignLayout.js';
import {replayMarket} from './market.js';
import {validMasteryTotals,projectMasteryArchive,validProofEvidence,validMasteryCheckpoint} from './masteryProgress.js';
export const RECEIPT_PREFIX='qdrop_reactor_receipt_v1:';
const catalog=new Set([...MARKET_NORMAL_IDS,...MARKET_RARE_IDS]);
const canonical=ids=>[...new Set(ids)].sort();
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const runIdOk=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(id)&&!['constructor','prototype','__proto__'].includes(id);
// Version 1 receipts remain byte-compatible and retain all old checkpoint
// outcomes. Version 2 belongs only to complete expanded campaign modes.
export function validTerminalReceipt(r){
    try{
        if(!r||typeof r!=='object'||Array.isArray(r))return false;
        const expanded=r.version===2;
        if(expanded?![P14_CAMPAIGN_ID,P16_CAMPAIGN_ID,P14_TARGET_CAMPAIGN_ID,P14_GROWTH_CAMPAIGN_ID,P14_SECTOR_CAMPAIGN_ID,P14_MISSION_CAMPAIGN_ID,P14_SIGNATURE_CAMPAIGN_ID,P14_FINALE_CAMPAIGN_ID,P14_VOID_CAMPAIGN_ID,P14_SCARCITY_CAMPAIGN_ID,P14_DUAL_CAMPAIGN_ID,P14_BALANCE_CAMPAIGN_ID,P14_POWER_CAMPAIGN_ID,P14_SYNERGY_CAMPAIGN_ID,P14_ASCENT_CAMPAIGN_ID,P14_ASCENT_VOID_CAMPAIGN_ID,P14_ASCENT_SCARCITY_CAMPAIGN_ID,P14_ASCENT_DUAL_CAMPAIGN_ID,P14_ASCENT_COMPRESSION_CAMPAIGN_ID].includes(r.campaignId):r.version!==1||Object.hasOwn(r,'campaignId'))return false;
        const layout=campaignForId(r.campaignId),first=layout.bossPhases[0],checkpoint=layout.masteryCheckpoint;
        const keys=['version','runId','seed','revision','configurationId','outcome','cleared','score','paidLaunches','fragments','discoveries',...(expanded?['campaignId']:[])];
        for(const key of ['mastery','proof','masteryCheckpoint'])if(Object.hasOwn(r,key))keys.push(key);
        if(Object.keys(r).length!==keys.length||!keys.every(key=>Object.hasOwn(r,key)))return false;
        if(!runIdOk(r.runId)||typeof r.seed!=='string'||!r.seed.length||r.seed.length>200||!count(r.revision)||!validReactorConfiguration(r.configurationId)||!count(r.cleared)||r.cleared>layout.length||
            !count(r.score)||!count(r.paidLaunches)||r.paidLaunches>60*layout.length||!count(r.fragments)||!Array.isArray(r.discoveries)||!r.discoveries.every(id=>catalog.has(id))||!same(r.discoveries,canonical(r.discoveries)))return false;
        if(expanded){
            if(!['lost','victory'].includes(r.outcome)||!Object.hasOwn(r,'mastery')||!Object.hasOwn(r,'proof'))return false;
        }else if(!['lost','sector-clear','checkpoint-clear','victory'].includes(r.outcome))return false;
        if(!(r.outcome==='sector-clear'?r.cleared===3:r.outcome==='checkpoint-clear'?[4,6,9].includes(r.cleared):r.outcome==='victory'?r.cleared===layout.length:r.cleared<layout.length))return false;
        if(Object.hasOwn(r,'mastery')&&!validMasteryTotals(r.mastery,r.revision,r.campaignId)||Object.hasOwn(r,'proof')&&!validProofEvidence(r.proof,r.mastery))return false;
        const hasCheckpoint=Object.hasOwn(r,'masteryCheckpoint');
        if(hasCheckpoint&&(r.cleared<checkpoint||!validMasteryCheckpoint(r.masteryCheckpoint,r.mastery,r.proof,r.revision,r.campaignId)))return false;
        if((expanded?r.cleared>=checkpoint:r.cleared>checkpoint)&&!hasCheckpoint)return false;
        const base=r.cleared>=first?10+5*(r.cleared-first):0;
        // Pre-first-boss clears can earn an event fragment and a contract
        // fragment each, plus one loss event/consolation. Preserve the legacy
        // five-fragment envelope; scale only the expanded pre-boss bound.
        const max=r.cleared>=first?base+2*r.cleared+Number(r.outcome==='lost'):expanded?2*r.cleared+1:5;
        return r.fragments>=base&&r.fragments<=max;
    }catch{return false;}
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
    const campaignId=s.encounter.contract.campaignId;
    const receipt={version:campaignId?2:1,...(campaignId?{campaignId}:{}),runId:s.runId,seed:s.seed,revision:s.revision,configurationId:s.configurationId,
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
        const records={},receipts=[],discoveries=new Set(),campaignRecords={};let fragments=0;
        const keys=receiptKeys(storage),observed=new Map();
        for(const key of keys){
            const raw=storage.getItem(key);observed.set(key,raw);
            const r=JSON.parse(raw);
            if(!validTerminalReceipt(r)||key!==RECEIPT_PREFIX+r.runId)return {ok:false,error:'invalid-receipt'};
            receipts.push(r);fragments+=r.fragments;if(!count(fragments))return {ok:false,error:'invalid-receipt'};
            for(const id of r.discoveries)discoveries.add(id);
            const record=records[r.configurationId]??={runs:0,sectorClears:0,bestPhase:0,bestScore:0};
            const layout=campaignForId(r.campaignId),sectors=layout.bossPhases.filter(p=>p<=r.cleared).length;
            const accumulate=record=>{record.runs++;if(r.outcome==='victory')record.victories=(record.victories??0)+1;record.sectorClears+=sectors;record.bestPhase=Math.max(record.bestPhase,r.cleared);record.bestScore=Math.max(record.bestScore,r.score);};
            accumulate(record);
            const campaign=r.campaignId??REFERENCE_CAMPAIGN_ID,byCampaign=campaignRecords[campaign]??={};
            accumulate(byCampaign[r.configurationId]??={runs:0,sectorClears:0,bestPhase:0,bestScore:0});
        }
        // A concurrent tab may add/change receipts during enumeration. Do
        // not expose a silently partial balance as authoritative.
        if(!same(keys,receiptKeys(storage))||[...observed].some(([key,raw])=>storage.getItem(key)!==raw))return {ok:false,error:'archive-changed'};
        receipts.sort((a,b)=>a.runId.localeCompare(b.runId));
        const mastery=projectMasteryArchive(receipts),earnedFragments=fragments+mastery.rewardFragments;
        if(!count(earnedFragments))return {ok:false,error:'invalid-receipt'};
        return {ok:true,fragments,earnedFragments,discoveries:canonical([...discoveries]),records,receipts,mastery,...(receipts.some(r=>r.version===2)?{campaignRecords}:{})};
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
