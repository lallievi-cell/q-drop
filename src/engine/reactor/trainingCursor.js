// Genesis G2c: presentation cursor only. Never persist a practice board,
// player inventory, rewards, RNG, profile or any ordinary/ECHO draft.
// An interrupted exercise resumes from its canonical starting fixture.
import {LESSON_IDS} from './trainingRuntime.js';

export const TRAINING_KEY='qdrop_genesis_training_v1';
const initial=()=>({version:1,status:'new',index:0,revision:0});
const last=LESSON_IDS.length-1;
function valid(s){
    return s!==null&&typeof s==='object'&&!Array.isArray(s)&&Object.keys(s).length===4&&
        s.version===1&&['new','active','completed','skipped'].includes(s.status)&&
        Number.isSafeInteger(s.index)&&s.index>=0&&s.index<=last&&
        Number.isSafeInteger(s.revision)&&s.revision>=0&&
        (s.status!=='new'||s.index===0&&s.revision===0)&&
        (s.status!=='completed'||s.index===last);
}
export function readTrainingCursor(storage){
    try{
        const raw=storage.getItem(TRAINING_KEY);
        if(raw===null)return {ok:true,raw:null,state:initial()};
        if(typeof raw!=='string'||raw.length>256)return {ok:false,error:'unsupported'};
        const state=JSON.parse(raw);
        if(!valid(state))return {ok:false,error:'unsupported'};
        return {ok:true,raw,state};
    }catch{return {ok:false,error:'unavailable'};}
}
// Explicit commands only; completion of an exercise is a UI event emitted
// after actual engine evidence. This state grants no gameplay entitlement.
export function nextTrainingCursor(state,command){
    if(!valid(state)||!command||state.revision>=Number.MAX_SAFE_INTEGER)return null;
    const updated=(status,index)=>({version:1,status,index,revision:state.revision+1});
    switch(command.kind){
        case 'begin':return state.status==='new'?updated('active',0):null;
        case 'restart':return updated('active',0);
        case 'skip':return ['new','active'].includes(state.status)?updated('skipped',state.index):null;
        case 'advance':
            if(state.status!=='active'||command.index!==state.index||command.lesson!==LESSON_IDS[state.index])return null;
            return state.index===last?updated('completed',last):updated('active',state.index+1);
        default:return null;
    }
}
// No unlocked read-modify-write on localStorage. If locks or storage are
// unavailable the caller may continue ephemerally, not overwrite the key.
export async function commitTrainingCursor(storage,locks,expectedRaw,command){
    if(typeof locks?.request!=='function')return {ok:false,error:'locks-unavailable'};
    try{
        return await locks.request(TRAINING_KEY,{mode:'exclusive'},()=>{
            const read=readTrainingCursor(storage);
            if(!read.ok)return read;
            if(read.raw!==expectedRaw)return {ok:false,error:'stale'};
            const state=nextTrainingCursor(read.state,command);
            if(!state)return {ok:false,error:'invalid-transition'};
            const raw=JSON.stringify(state);
            try{storage.setItem(TRAINING_KEY,raw);}catch{return {ok:false,error:'write-failed'};}
            return {ok:true,state,raw};
        });
    }catch{return {ok:false,error:'locks-unavailable'};}
}
// A tutorial must never replace a saved run's resume/claim/recovery action.
// Legacy or returning players can always choose the optional guide instead.
export function shouldOfferTraining({stationKind,returning=false,legacy=false,cursor}){
    return stationKind==='first'&&!returning&&!legacy&&cursor?.ok===true&&
        ['new','active'].includes(cursor.state.status);
}
