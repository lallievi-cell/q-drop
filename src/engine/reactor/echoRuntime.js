// Internal bounded continuation. A normal runtime is mounted on an isolated
// storage adapter; all launches, rotations, gadgets, reserve, shield and
// extraction go through the same stage/commit journal as the campaign.
import {readEchoHandoff,ECHO_RULES_VERSION} from './echoHandoff.js';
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
const fail=error=>({ok:false,error});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

export function createEchoStageDraft(source,index){
    const atlasMode=ECHO_ATLAS_MODES[index];
    if(!atlasMode)throw Error('Unknown Echo encounter');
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
function decode(storage,raw){
    try{
        const handoff=readEchoHandoff(storage);if(!handoff.ok)return handoff;
        const envelope=JSON.parse(raw),source=JSON.parse(handoff.sourceRaw);
        if(!envelope||Object.keys(envelope).sort().join(',')!=='completed,draftRaw,rules,sourceRaw,stage'||envelope.rules!==ECHO_RULES_VERSION||
            envelope.sourceRaw!==handoff.sourceRaw||!Number.isInteger(envelope.stage)||envelope.stage<0||envelope.stage>=ECHO_ATLAS_MODES.length||
            !Array.isArray(envelope.completed)||envelope.completed.length!==envelope.stage||typeof envelope.draftRaw!=='string')return fail('invalid-echo-run');
        const draft=JSON.parse(envelope.draftRaw),all=[...envelope.completed,draft];
        for(const [i,s] of all.entries()){
            if(!validDraft(s)||s.atlasMode!==ECHO_ATLAS_MODES[i]||s.runId!=='echo-stage-'+(i+1)||s.seed!==source.seed||s.configurationId!==source.configurationId||s.preparation!==source.preparation||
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
        const draft=createEchoStageDraft(JSON.parse(handoff.sourceRaw),0);
        return write(storage,null,{rules:ECHO_RULES_VERSION,sourceRaw:handoff.sourceRaw,stage:0,completed:[],draftRaw:JSON.stringify(draft)});
    }catch(e){return {...fail('echo-opening'),detail:String(e?.message??e)};}
}
export function advanceEchoRun(storage,expectedRaw){
    const r=readEchoRun(storage);if(!r.ok)return r;
    if(r.raw!==expectedRaw)return fail('stale-echo');
    if(r.status!=='between'||r.draft.pending)return fail('echo-stage-not-cleared');
    try{
        const stage=r.envelope.stage+1,draft=createEchoStageDraft(r.draft,stage);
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
