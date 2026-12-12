// Genesis G4b — isolated story acknowledgement journal, not gameplay state.
// Stable IDs only; localized text and unlocked milestones are never persisted.
// Archived scenes are derived again from verified receipts every time.
import {PROLOGUE,STORY_SCENES,isStationConversation,eligibleStoryScenes} from './storyRegistry.js';
import {readDraft} from './saveDraft.js';
import {readReactorProgress} from './progressionReceipts.js';
export const STORY_KEY='qdrop_genesis_story_v1';
const known=new Set(STORY_SCENES.map(s=>s.id));
const initial=()=>({version:1,intro:'unseen',seen:[],dismissed:[]});
function validIds(a){
    return Array.isArray(a)&&a.length<=known.size&&a.every((id,i)=>known.has(id)&&(i===0||a[i-1]<id));
}
function valid(s){
    return s!==null&&typeof s==='object'&&!Array.isArray(s)&&Object.keys(s).length===4&&
        s.version===1&&['unseen','seen','skipped'].includes(s.intro)&&
        validIds(s.seen)&&validIds(s.dismissed)&&!s.seen.some(id=>s.dismissed.includes(id));
}
export function readStoryProgress(storage){
    try{
        const raw=storage.getItem(STORY_KEY);
        if(raw===null)return {ok:true,state:initial()};
        if(typeof raw!=='string'||raw.length>2048)return {ok:false,state:initial(),error:'unsupported'};
        const s=JSON.parse(raw);
        return valid(s)?{ok:true,state:s}:{ok:false,state:initial(),error:'unsupported'};
    }catch{return {ok:false,state:initial(),error:'unavailable'};}
}
// Explicit acknowledgements only. Rendering or opening a scene is not completion.
// Replaying a previously dismissed scene can mark it read; replay never
// downgrades a completed intro or a read scene to skipped.
export function nextStoryProgress(state,command,progress,flight=null){
    if(!valid(state)||!command)return null;
    if(command.kind==='intro-seen')return {...state,intro:'seen'};
    if(command.kind==='intro-skip')return {...state,intro:state.intro==='seen'?'seen':'skipped'};
    if(!['scene-seen','scene-dismiss'].includes(command.kind)||!known.has(command.id))return null;
    const eligible=eligibleStoryScenes({progress,flight,stationKind:'new',readScenes:state.seen});
    if(!eligible.some(s=>s.id===command.id))return null;
    if(command.kind==='scene-seen')return {...state,seen:[...new Set([...state.seen,command.id])].sort(),dismissed:state.dismissed.filter(id=>id!==command.id)};
    if(state.seen.includes(command.id))return state;
    return {...state,dismissed:[...new Set([...state.dismissed,command.id])].sort()};
}
// Acknowledgements use the latest canonical archive inside an exclusive lock,
// so two tabs merge independent IDs rather than overwrite each other.
// Corrupt/future-version bytes are preserved; callers may continue ephemerally.
export async function saveStoryProgress(storage,locks,command){
    if(typeof locks?.request!=='function')return {ok:false,error:'locks-unavailable'};
    try{
        return await locks.request(STORY_KEY,{mode:'exclusive'},()=>{
            const read=readStoryProgress(storage);
            if(!read.ok)return {ok:false,error:read.error};
            const progress=['scene-seen','scene-dismiss'].includes(command?.kind)?readReactorProgress(storage):null;
            const flight=progress?readDraft(storage).snapshot:null;
            const state=nextStoryProgress(read.state,command,progress,flight);
            if(!state)return {ok:false,error:'invalid-transition'};
            try{storage.setItem(STORY_KEY,JSON.stringify(state));}catch{return {ok:false,error:'write-failed'};}
            return {ok:true,state};
        });
    }catch{return {ok:false,error:'locks-unavailable'};}
}
// Replays do not reveal a future act even if someone manually edits the
// presentation journal, removes a receipt, or downgrades to a legacy profile.
export function projectStoryJournal({progress,state,flight=null,includeIntro=true}={}){
    if(!valid(state)||!progress?.ok)return [];
    const intro=includeIntro&&state.intro!=='unseen'?PROLOGUE.map(scene=>({scene,status:state.intro})):[];
    const actual=eligibleStoryScenes({progress,flight,stationKind:'new',readScenes:state.seen});
    const archived=actual.filter(s=>state.seen.includes(s.id)||state.dismissed.includes(s.id))
        .map(scene=>({scene,status:state.seen.includes(scene.id)?'seen':'dismissed'}));
    return [...intro,...archived];
}
export function shouldOfferPrologue({state,stationKind,validProgress=false}={}){
    return valid(state)&&state.intro==='unseen'&&['first','new'].includes(stationKind)&&validProgress;
}

// Journal organization is presentation-only. Never create a chapter from
// unacknowledged or unavailable scenes: callers pass the verified projection.
export const STORY_CHAPTERS=Object.freeze(['returns','fracture','forge','probability','entropy']);
export function storyChapter(scene){
    const gate=scene?.gate;
    if(typeof gate!=='string')return null;
    if(isStationConversation(scene))return 'returns';
    if(gate==='victory')return 'entropy';
    const phase=gate==='act-1'?3:gate==='act-2'?6:gate==='act-3'?10:/^clear-(?:[1-9]|1[0-3])$/.test(gate)?Number(gate.slice(6)):0;
    return phase===0?null:phase<=3?'fracture':phase<=6?'forge':phase<=10?'probability':'entropy';
}
export function groupStoryJournal(entries){
    const groups=new Map(STORY_CHAPTERS.map(id=>[id,[]]));
    for(const entry of entries){
        const id=storyChapter(entry.scene);
        if(id&&['seen','dismissed'].includes(entry.status))groups.get(id).push(entry);
    }
    return [...groups].filter(([,items])=>items.length>0).map(([id,items])=>({id,items}));
}
