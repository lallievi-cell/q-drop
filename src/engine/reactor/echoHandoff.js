// Experimental post-victory handoff. No Echo combat is resolved here.
import {readDraft,validDraft,DRAFT_KEY} from './saveDraft.js';
import {terminalReceipt,readReactorProgress,receiptClaimState} from './progressionReceipts.js';
import {P14_ASCENT_CAMPAIGN_ID,campaignPhase,ECHO_STAGES,ECHO_BALANCE_STAGES} from './campaignLayout.js';
export const ECHO_HANDOFF_KEY='qdrop_reactor_echo_handoff_v1';
export const ECHO_RULES_VERSION='reactor-echo-v1';
export const ECHO_BALANCE_VERSION='reactor-echo-b-v1';
export const echoStagesForRules=rules=>rules===ECHO_RULES_VERSION?ECHO_STAGES:rules===ECHO_BALANCE_VERSION?ECHO_BALANCE_STAGES:null;
const fail=error=>({ok:false,error});
function eligibleSource(snapshot){
    if(!validDraft(snapshot)||snapshot.pending||snapshot.encounter.contract.campaignId!==P14_ASCENT_CAMPAIGN_ID||snapshot.encounter.status!=='victory')return null;
    const receipt=terminalReceipt(snapshot);
    return receipt?.outcome==='victory'&&receipt.cleared===14?receipt:null;
}
// Candidate targets depend only on the canonical finale, not a random
// anomaly's target or actual damage dealt. No bonus currency.
function project(snapshot,receipt,rules){
    const base=campaignPhase(14,P14_ASCENT_CAMPAIGN_ID);
    return {rules,source:{runId:receipt.runId,revision:receipt.revision,campaignId:receipt.campaignId,configurationId:receipt.configurationId},
        stages:echoStagesForRules(rules).map((s,i)=>({...s,index:i+1,target:Math.ceil(base.target*s.targetPercent/100)})),
        build:{relics:structuredClone(snapshot.relics),board:structuredClone(snapshot.board),gadgets:structuredClone(snapshot.gadgets),research:structuredClone(snapshot.research),preparation:snapshot.preparation,wallet:snapshot.encounter.wallet},
        campaignScore:receipt.score,campaignFragments:receipt.fragments};
}
export function decodeEchoHandoff(storage,raw){
    try{
        const envelope=JSON.parse(raw);
        if(!envelope||Object.keys(envelope).sort().join(',')!=='rules,sourceRaw'||!echoStagesForRules(envelope.rules)||typeof envelope.sourceRaw!=='string')return fail('invalid-echo-handoff');
        const snapshot=JSON.parse(envelope.sourceRaw),receipt=eligibleSource(snapshot);
        if(!receipt)return fail('invalid-echo-source');
        const archive=readReactorProgress(storage);
        if(!archive.ok)return fail(archive.error);
        if(receiptClaimState(archive,receipt)!=='claimed')return fail('echo-victory-unclaimed');
        return {ok:true,raw,sourceRaw:envelope.sourceRaw,plan:project(snapshot,receipt,envelope.rules)};
    }catch{return fail('invalid-echo-handoff');}
}
export function readEchoHandoff(storage){
    try{
        const raw=storage.getItem(ECHO_HANDOFF_KEY);
        return raw===null?fail('missing'):decodeEchoHandoff(storage,raw);
    }catch{return fail('storage-read');}
}
// One isolated slot; retries of the same source are idempotent.
export function captureEchoHandoff(storage,{expectedRaw,runId,revision,rules=ECHO_RULES_VERSION}){
    const read=readDraft(storage);
    if(!read.ok)return fail(read.error);
    if(read.raw!==expectedRaw||read.snapshot.runId!==runId||read.snapshot.revision!==revision)return fail('stale-draft');
    if(!eligibleSource(read.snapshot))return fail('echo-ineligible');
    const raw=JSON.stringify({rules,sourceRaw:read.raw}),validated=decodeEchoHandoff(storage,raw);
    if(!validated.ok)return validated;
    try{
        const old=storage.getItem(ECHO_HANDOFF_KEY);
        if(old!==null)return old===raw?{...validated,replayed:true}:fail('echo-slot-occupied');
        if(storage.getItem(DRAFT_KEY)!==read.raw)return fail('stale-draft');
        if(storage.getItem(ECHO_HANDOFF_KEY)!==null)return fail('echo-slot-occupied');
        storage.setItem(ECHO_HANDOFF_KEY,raw);
        return storage.getItem(ECHO_HANDOFF_KEY)===raw?{...validated,replayed:false}:fail('echo-write-conflict');
    }catch{return fail('storage-write');}
}
