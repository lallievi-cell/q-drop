// Internal bounded continuation. A normal runtime is mounted on an isolated
// storage adapter; all launches, rotations, gadgets, reserve, shield and
// extraction go through the same stage/commit journal as the campaign.
import {readEchoHandoff,decodeEchoHandoff,ECHO_HANDOFF_KEY,ECHO_RULES_VERSION,ECHO_BALANCE_VERSION} from './echoHandoff.js';
import {ECHO_ATLAS_MODES,atlasCampaignId} from './atlas.js';
import {createEncounter,settleEncounter,nextActionId} from './encounter.js';
import {createGadgetLedger} from './gadgets.js';
import {admittedRareActives} from './rareRelics.js';
import {reactorCoreRules} from './coreLoadout.js';
import {resolveEchoOpening} from './phaseEntry.js';
import {legalReactorLane} from './navigation.js';
import {createDraft,validDraft,DRAFT_KEY} from './saveDraft.js';
import {createReactorRuntime} from './runtime.js';
import {preparationFor} from './preparation.js';

export const ECHO_RUN_KEY='qdrop_reactor_echo_run_v1';
export const ECHO_RECORD_PREFIX='qdrop_reactor_echo_record_v1:';
const fail=error=>({ok:false,error});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

const modesFor=rules=>rules===ECHO_RULES_VERSION?ECHO_ATLAS_MODES.slice(0,3):rules===ECHO_BALANCE_VERSION?ECHO_ATLAS_MODES.slice(3):[];
export function createEchoStageDraft(source,index,rules=ECHO_RULES_VERSION){
    const modes=modesFor(rules),atlasMode=modes[index];
    if(!atlasMode)throw Error('Unknown Echo encounter');
    const expectedSource=index===0?'reactor-p14-ascent-e-v1':atlasCampaignId(modes[index-1]);
    if(source.encounter.contract.campaignId!==expectedSource)throw Error('Wrong Echo predecessor');
    const configurationId=source.configurationId,relics=structuredClone(source.relics),protocol=preparationFor(source.preparation);
    const gadgets=createGadgetLedger({coreId:reactorCoreRules(configurationId).coreId,controlLevel:protocol.control??0,rareOwned:admittedRareActives(relics),
        supernovaUsed:source.gadgets.supernovaUsed,phaseTunerLevel:relics.find(r=>r.id==='phase_tuner')?.level??0,condensatoreLevel:relics.find(r=>r.id==='condensatore')?.level??0});
    // The local phase number is 1. Encode prior run-wide consumption
    // without restoring the once-per-expedition ability.
    if(gadgets.supernovaUsed)gadgets.rareUses.supernova=1;
    const next=createEncounter({campaignId:atlasCampaignId(atlasMode),wallet:source.encounter.wallet,modifiers:source.encounter.contract.modifiers,shieldUsed:source.encounter.shieldUsed});
    const result=resolveEchoOpening(source,next,gadgets);
    const settled=settleEncounter(next,{...result.evidence,expectedRevision:0,actionId:nextActionId(next),kind:'opening',eventFragments:0,
        hasLegalEntry:[0,1,2,3,4].some(l=>legalReactorLane(result.board,source.seed,1,l,relics)),shieldAvailable:relics.some(r=>r.id==='entropic_shield')}).encounter;
    return createDraft({runId:'echo-stage-'+(index+1),seed:source.seed,configurationId,relics,research:source.research,preparation:source.preparation,atlasMode,progressionMode:'practice',
        encounter:settled,board:{...result.board,shieldUsed:settled.shieldUsed},gadgets});
}
function decode(storage,raw,archived=false){
    try{
        const envelope=JSON.parse(raw);
        const handoff=archived?decodeEchoHandoff(storage,JSON.stringify({rules:envelope?.rules,sourceRaw:envelope?.sourceRaw})):readEchoHandoff(storage);
        if(!handoff.ok)return handoff;
        const source=JSON.parse(handoff.sourceRaw);
        if(!envelope||Object.keys(envelope).sort().join(',')!=='completed,draftRaw,rules,sourceRaw,stage'||envelope.rules!==handoff.plan.rules||
            envelope.sourceRaw!==handoff.sourceRaw||!Number.isInteger(envelope.stage)||envelope.stage<0||envelope.stage>=modesFor(envelope.rules).length||
            !Array.isArray(envelope.completed)||envelope.completed.length!==envelope.stage||typeof envelope.draftRaw!=='string')return fail('invalid-echo-run');
        const draft=JSON.parse(envelope.draftRaw),all=[...envelope.completed,draft];
        for(const [i,s] of all.entries()){
            if(!validDraft(s)||s.atlasMode!==modesFor(envelope.rules)[i]||s.runId!=='echo-stage-'+(i+1)||s.seed!==source.seed||s.configurationId!==source.configurationId||s.preparation!==source.preparation||
                !same(s.research,source.research)||!same(s.relics,source.relics)||!same(s.initialRelics,source.relics)||s.market.length||s.history.length||
                (i<envelope.stage&&(s.encounter.status!=='victory'||s.pending)))return fail('invalid-echo-stage');
            const prior=i===0?source:all[i-1];
            if(prior.gadgets.supernovaUsed&&!s.gadgets.supernovaUsed||prior.encounter.shieldUsed&&!s.encounter.shieldUsed||s.encounter.wallet<prior.encounter.wallet)return fail('invalid-echo-continuity');
        }
        return {ok:true,raw,envelope,draft,plan:handoff.plan,cleared:envelope.stage+Number(draft.encounter.status==='victory'),score:all.reduce((n,s)=>n+s.encounter.score,0),
            status:draft.encounter.status==='gameover'?'lost':draft.encounter.status==='victory'?(envelope.stage===2?'victory':'between'):'playing'};
    }catch{return fail('invalid-echo-run');}
}
export function readEchoRun(storage){
    try{const raw=storage.getItem(ECHO_RUN_KEY);return raw===null?fail('missing'):decode(storage,raw);}
    catch{return fail('storage-read');}
}
function write(storage,expectedRaw,envelope){
    const raw=JSON.stringify(envelope),checked=decode(storage,raw);if(!checked.ok)return checked;
    try{
        if(storage.getItem(ECHO_RUN_KEY)!==expectedRaw)return fail('stale-echo');
        storage.setItem(ECHO_RUN_KEY,raw);
        return storage.getItem(ECHO_RUN_KEY)===raw?checked:fail('echo-write-conflict');
    }catch{return fail('storage-write');}
}
export function startEchoRun(storage){
    const handoff=readEchoHandoff(storage);if(!handoff.ok)return handoff;
    try{
        if(storage.getItem(ECHO_RUN_KEY)!==null)return fail('echo-run-exists');
        if(storage.getItem(ECHO_RECORD_PREFIX+handoff.plan.source.runId)!==null)return fail('echo-already-recorded');
        const draft=createEchoStageDraft(JSON.parse(handoff.sourceRaw),0,handoff.plan.rules);
        return write(storage,null,{rules:handoff.plan.rules,sourceRaw:handoff.sourceRaw,stage:0,completed:[],draftRaw:JSON.stringify(draft)});
    }catch(e){return {...fail('echo-opening'),detail:String(e?.message??e)};}
}
export function advanceEchoRun(storage,expectedRaw){
    const r=readEchoRun(storage);if(!r.ok)return r;
    if(r.raw!==expectedRaw)return fail('stale-echo');
    if(r.status!=='between'||r.draft.pending)return fail('echo-stage-not-cleared');
    try{
        const stage=r.envelope.stage+1,draft=createEchoStageDraft(r.draft,stage,r.envelope.rules);
        return write(storage,r.raw,{...r.envelope,stage,completed:[...r.envelope.completed,r.draft],draftRaw:JSON.stringify(draft)});
    }catch(e){return {...fail('echo-opening'),detail:String(e?.message??e)};}
}
export function createEchoRuntime(storage,options={}){
    let current=null;
    // The adapter never exposes or writes the ordinary draft or receipt keys.
    // A stale outer envelope prevents the canonical journal from committing.
    const adapter={
        getItem(key){
            if(key!==DRAFT_KEY)return null;
            if(!current||storage.getItem(ECHO_RUN_KEY)!==current.raw)throw Error('Stale Echo');
            return current.envelope.draftRaw;
        },
        setItem(key,value){
            if(key!==DRAFT_KEY||!current)throw Error('Unexpected Echo key');
            const next=write(storage,current.raw,{...current.envelope,draftRaw:value});
            if(!next.ok)throw Error(next.error);
            current=next;
        }
    };
    const runtime=createReactorRuntime(adapter,options);
    return Object.freeze({
        restore(){current=readEchoRun(storage);return current.ok?runtime.restore():current;},
        read:()=>runtime.read(),project:()=>runtime.project(),readFeedback:()=>runtime.readFeedback(),
        dispatch(command,revision){if(!current?.ok||!['launch','gadget','reserve','shield','extract'].includes(command?.kind))return fail('echo-command-unavailable');return runtime.dispatch(command,revision);},
        chooseRotation(direction,revision){return runtime.chooseRotation(direction,revision);}
    });
}

// Echo records store the committed terminal envelope, not editable counters.
function recordProjection(r){
    const stages=[...r.envelope.completed,r.draft];
    return {sourceRunId:r.plan.source.runId,configurationId:r.plan.source.configurationId,rules:r.envelope.rules,outcome:r.status,
        cleared:r.cleared,score:r.score,stages:stages.map((s,i)=>({index:i+1,score:s.encounter.score,target:s.encounter.contract.target,
            launches:s.board.launchCount,reason:s.encounter.reason}))};
}
function archivedEcho(storage,key,raw){
    const r=decode(storage,raw,true);
    if(!r.ok||!['lost','victory'].includes(r.status)||r.draft.pending||key!==ECHO_RECORD_PREFIX+r.plan.source.runId)return fail('invalid-echo-record');
    return {ok:true,record:recordProjection(r)};
}
export function readEchoRecords(storage){
    try{
        const keys=()=>Array.from({length:storage.length},(_,i)=>storage.key(i)).filter(k=>k?.startsWith(ECHO_RECORD_PREFIX)).sort();
        const observed=keys().map(key=>({key,raw:storage.getItem(key)})),records=[];
        for(const {key,raw} of observed){
            const r=archivedEcho(storage,key,raw);if(!r.ok)return r;records.push(r.record);
        }
        if(!same(observed.map(x=>x.key),keys())||observed.some(x=>storage.getItem(x.key)!==x.raw))return fail('echo-archive-changed');
        return {ok:true,records,bestCleared:Math.max(0,...records.map(r=>r.cleared)),bestScore:Math.max(0,...records.map(r=>r.score)),victories:records.filter(r=>r.outcome==='victory').length};
    }catch{return fail('echo-archive-unavailable');}
}
export function claimEchoRecord(storage,expectedRaw){
    const r=readEchoRun(storage);if(!r.ok)return r;
    if(r.raw!==expectedRaw)return fail('stale-echo');
    if(!['lost','victory'].includes(r.status)||r.draft.pending)return fail('echo-not-terminal');
    try{
        const key=ECHO_RECORD_PREFIX+r.plan.source.runId,old=storage.getItem(key);
        if(old!==null)return old===r.raw?{ok:true,record:recordProjection(r),replayed:true}:fail('echo-record-conflict');
        if(!readEchoRecords(storage).ok)return fail('echo-archive-unavailable');
        if(storage.getItem(ECHO_RUN_KEY)!==r.raw)return fail('stale-echo');
        if(storage.getItem(key)!==null)return fail('echo-record-conflict');
        storage.setItem(key,r.raw);
        return storage.getItem(key)===r.raw?{ok:true,record:recordProjection(r),replayed:false}:fail('echo-record-conflict');
    }catch{return fail('storage-write');}
}
// Release only an archived terminal run. If a browser closes between the
// two removals, the surviving handoff is already blocked from restarting.
export function releaseEchoRun(storage,expectedRaw){
    const r=readEchoRun(storage);if(!r.ok)return r;
    if(r.raw!==expectedRaw)return fail('stale-echo');
    try{
        const key=ECHO_RECORD_PREFIX+r.plan.source.runId;
        if(storage.getItem(key)!==r.raw)return fail('echo-record-unclaimed');
        const handoff=readEchoHandoff(storage);
        if(!handoff.ok||handoff.sourceRaw!==r.envelope.sourceRaw)return fail('invalid-echo-source');
        if(storage.getItem(ECHO_RUN_KEY)!==r.raw||storage.getItem(ECHO_HANDOFF_KEY)!==handoff.raw)return fail('stale-echo');
        storage.removeItem(ECHO_RUN_KEY);
        if(storage.getItem(ECHO_HANDOFF_KEY)===handoff.raw)storage.removeItem(ECHO_HANDOFF_KEY);
        return {ok:true};
    }catch{return fail('storage-write');}
}

// Recover only the exact archived handoff left by an interrupted release.
// A pending, unclaimed or mismatched source is never removed.
export function recoverArchivedEchoHandoff(storage){
    const handoff=readEchoHandoff(storage);if(!handoff.ok)return handoff;
    try{
        if(storage.getItem(ECHO_RUN_KEY)!==null)return fail('echo-run-exists');
        const key=ECHO_RECORD_PREFIX+handoff.plan.source.runId,raw=storage.getItem(key);
        if(raw===null)return fail('echo-record-unclaimed');
        const archive=decode(storage,raw,true);
        if(!archive.ok||!archivedEcho(storage,key,raw).ok||archive.envelope.sourceRaw!==handoff.sourceRaw||archive.envelope.rules!==handoff.plan.rules)return fail('echo-record-conflict');
        if(storage.getItem(ECHO_RUN_KEY)!==null||storage.getItem(ECHO_HANDOFF_KEY)!==handoff.raw||storage.getItem(key)!==raw)return fail('stale-echo');
        storage.removeItem(ECHO_HANDOFF_KEY);
        return {ok:true};
    }catch{return fail('storage-write');}
}
// Scores from different target/energy schedules are not interchangeable.
export function projectEchoArchive(archive){
    if(!archive?.ok)return [];
    return [ECHO_BALANCE_VERSION,ECHO_RULES_VERSION].flatMap(rules=>{
        const rows=archive.records.filter(r=>r.rules===rules).sort((a,b)=>b.cleared-a.cleared||b.score-a.score||a.sourceRunId.localeCompare(b.sourceRunId));
        return rows.length?[{rules,attempts:rows.length,victories:rows.filter(r=>r.outcome==='victory').length,bestCleared:rows[0].cleared,bestScore:Math.max(...rows.map(r=>r.score)),rows}]:[];
    });
}
