// Experimental V2-only terminal ledger. Each run has one immutable key;
// no shared balance write, no legacy profile mutation, no award on abandon.
// This is local save integrity/replay protection, not server anti-cheat.
import {readDraft,validDraft} from './saveDraft.js';
import {projectReactorRun} from './runProjection.js';
import {MARKET_NORMAL_IDS,MARKET_RARE_IDS} from './marketResearch.js';
import {validReactorConfiguration} from './coreLoadout.js';
import {count} from './rules.js';
export const RECEIPT_PREFIX='qdrop_reactor_receipt_v1:';
const catalog=new Set([...MARKET_NORMAL_IDS,...MARKET_RARE_IDS]);
const canonical=ids=>[...new Set(ids)].sort();
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const runIdOk=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(id)&&!['constructor','prototype','__proto__'].includes(id);
export function validTerminalReceipt(r){
    return Boolean(r&&Object.keys(r).length===11&&r.version===1&&runIdOk(r.runId)&&typeof r.seed==='string'&&r.seed.length>0&&r.seed.length<=200&&
        count(r.revision)&&validReactorConfiguration(r.configurationId)&&['lost','sector-clear'].includes(r.outcome)&&count(r.cleared)&&r.cleared<=3&&
        (r.outcome==='sector-clear'?r.cleared===3:r.cleared<3)&&count(r.score)&&count(r.paidLaunches)&&r.paidLaunches<=300&&
        count(r.fragments)&&r.fragments<=16&&Array.isArray(r.discoveries)&&r.discoveries.every(id=>catalog.has(id))&&same(r.discoveries,canonical(r.discoveries)));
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
    const receipt={version:1,runId:s.runId,seed:s.seed,revision:s.revision,configurationId:s.configurationId,
        outcome:lost?'lost':'sector-clear',cleared:project.cleared,score:project.totalScore,paidLaunches,fragments:project.fragments+consolation,discoveries};
    return validTerminalReceipt(receipt)?receipt:null;
}
export function readReactorProgress(storage){
    try{
        const records={},receipts=[],discoveries=new Set();let fragments=0;
        for(let i=0;i<storage.length;i++){
            const key=storage.key(i);if(!key?.startsWith(RECEIPT_PREFIX))continue;
            const r=JSON.parse(storage.getItem(key));
            if(!validTerminalReceipt(r)||key!==RECEIPT_PREFIX+r.runId)return {ok:false,error:'invalid-receipt'};
            receipts.push(r);fragments+=r.fragments;if(!count(fragments))return {ok:false,error:'invalid-receipt'};
            for(const id of r.discoveries)discoveries.add(id);
            const record=records[r.configurationId]??={runs:0,sectorClears:0,bestPhase:0,bestScore:0};
            record.runs++;record.sectorClears+=Number(r.outcome==='sector-clear');record.bestPhase=Math.max(record.bestPhase,r.cleared);record.bestScore=Math.max(record.bestScore,r.score);
        }
        receipts.sort((a,b)=>a.runId.localeCompare(b.runId));
        return {ok:true,fragments,discoveries:canonical([...discoveries]),records,receipts};
    }catch{return {ok:false,error:'progress-unavailable'};}
}
export function claimTerminalReceipt(storage,{runId,revision}){
    const read=readDraft(storage);if(!read.ok)return {ok:false,error:read.error};
    if(read.snapshot.runId!==runId||read.snapshot.revision!==revision)return {ok:false,error:'stale-draft'};
    const receipt=terminalReceipt(read.snapshot);if(!receipt)return {ok:false,error:'receipt-ineligible'};
    try{
        const key=RECEIPT_PREFIX+receipt.runId,raw=JSON.stringify(receipt),old=storage.getItem(key);
        if(old!==null)return old===raw?{ok:true,receipt,replayed:true}:{ok:false,error:'receipt-conflict'};
        // Recheck the durable source immediately before writing. Different
        // run IDs never overwrite a shared aggregate; same-ID retries are
        // represented by one key, even across tabs.
        if(readDraft(storage).raw!==read.raw)return {ok:false,error:'stale-draft'};
        storage.setItem(key,raw);
        return storage.getItem(key)===raw?{ok:true,receipt,replayed:false}:{ok:false,error:'receipt-conflict'};
    }catch{return {ok:false,error:'receipt-write'};}
}
