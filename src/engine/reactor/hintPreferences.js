// Separate optional presentation preferences; no gameplay or profile write.
import {HINTS} from './contextHints.js';
export const HINT_PREF_KEY='qdrop_genesis_hints_v1';
const initial=()=>({version:1,enabled:true,seen:[]});
function valid(s){
    return s!==null&&typeof s==='object'&&!Array.isArray(s)&&Object.keys(s).length===3&&
        s.version===1&&typeof s.enabled==='boolean'&&Array.isArray(s.seen)&&s.seen.length<=Object.keys(HINTS).length&&
        s.seen.every((id,i)=>Object.hasOwn(HINTS,id)&&(i===0||s.seen[i-1]<id));
}
export function readHintPreferences(storage){
    try{
        const raw=storage.getItem(HINT_PREF_KEY);
        if(raw===null)return {ok:true,state:initial()};
        if(typeof raw!=='string'||raw.length>512)return {ok:false,state:initial()};
        const state=JSON.parse(raw);
        return valid(state)?{ok:true,state}:{ok:false,state:initial()};
    }catch{return {ok:false,state:initial()};}
}
export function nextHintPreferences(state,command){
    if(!valid(state)||!command)return null;
    if(command.kind==='enabled'&&typeof command.value==='boolean')return {...state,enabled:command.value};
    if(command.kind==='ack'&&Object.hasOwn(HINTS,command.id))return {...state,seen:[...new Set([...state.seen,command.id])].sort()};
    return null;
}
export async function saveHintPreferences(storage,locks,command){
    if(typeof locks?.request!=='function')return {ok:false};
    try{
        return await locks.request(HINT_PREF_KEY,{mode:'exclusive'},()=>{
            const read=readHintPreferences(storage);
            if(!read.ok)return {ok:false};
            const state=nextHintPreferences(read.state,command);
            if(!state)return {ok:false};
            storage.setItem(HINT_PREF_KEY,JSON.stringify(state));
            return {ok:true,state};
        });
    }catch{return {ok:false};}
}
