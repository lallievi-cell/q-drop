// Restricted M1 runtime. All commands go through a durable pre-action
// checkpoint and the same pure board resolver. No arbitrary resolver/evidence
// supplied by the UI. Do not mount in App until full V5/profile gates pass.
import {createInitialReactorDraft,resolveReactorBoard,resolveReserve} from './boardResolver.js';
import {resolvePhaseTwoEntry} from './phaseEntry.js';
import {readDraft,initializeDraft,stageDraft,chooseDraftRotation,commitDraft} from './saveDraft.js';
import {readMarket} from './market.js';
import {projectReactorRun} from './runProjection.js';
import {atlasCampaignId,ECHO_ATLAS_MODES} from './atlas.js';
import {readReactorProgress} from './progressionReceipts.js';
import {projectEndgame,oathFor} from './endgame.js';
import {readMetaUnlocks} from './metaResearch.js';

export function createReactorRuntime(storage,{onResolutionError}={}){
    let current=null,feedback=null;
    const publish=result=>{
        if(result.ok){current={raw:result.raw,snapshot:structuredClone(result.snapshot)};feedback=result.feedback?structuredClone(result.feedback):null;}
        else feedback=null;
        return result.ok?{ok:true,snapshot:structuredClone(current.snapshot)}:result;
    };
    const settle=()=>{
        if(!current?.snapshot.pending)return {ok:false,error:'no-pending-command'};
        return publish(commitDraft(storage,{expectedRaw:current.raw,resolve:resolveReactorBoard,resolveEntry:resolvePhaseTwoEntry,resolveReserve,onResolutionError}));
    };
    return Object.freeze({
        read:()=>current?structuredClone(current.snapshot):null,
        readFeedback:()=>feedback?structuredClone(feedback):null,
        readMarket:()=>current?readMarket(current.snapshot):null,
        project:()=>current?projectReactorRun(current.snapshot):null,
        initialize(options){
            try{
                if(ECHO_ATLAS_MODES.includes(options.atlasMode))return {ok:false,error:'echo-handoff-required'};
                // New logistics tiers must be backed by the earned purchase journal.
                if(['prep_supply_2','prep_supply_3','prep_control_1','prep_control_2'].includes(options.preparation)){
                    const rights=readMetaUnlocks(storage);
                    if(!rights.ok||!rights.protocols.includes(options.preparation))return {ok:false,error:rights.ok?'preparation-locked':rights.error};
                }
                if(oathFor(atlasCampaignId(options.atlasMode))){
                    const rights=projectEndgame(readReactorProgress(storage),atlasCampaignId(options.atlasMode));
                    if(!rights.available||!rights.unlocked)return {ok:false,error:rights.available?'oath-locked':'oath-archive-unavailable'};
                }
                return publish(initializeDraft(storage,createInitialReactorDraft(options)));
            }
            catch{return {ok:false,error:'invalid-initial'};}
        },
        restore(){
            feedback=null;
            const r=readDraft(storage);if(!r.ok)return r;
            publish(r);
            return current.snapshot.pending?settle():{ok:true,snapshot:structuredClone(current.snapshot)};
        },
        dispatch(command,expectedRevision){
            feedback=null;
            if(!current)return {ok:false,error:'not-initialized'};
            const staged=stageDraft(storage,{expectedRaw:current.raw,expectedRevision,command});
            if(!staged.ok)return staged;
            publish(staged);return settle();
        },
        chooseRotation(direction,expectedRevision){
            feedback=null;
            if(!current||current.snapshot.revision!==expectedRevision)return {ok:false,error:'stale-draft'};
            const chosen=chooseDraftRotation(storage,{expectedRaw:current.raw,direction});
            if(!chosen.ok)return chosen;
            publish(chosen);return settle();
        },
    });
}
