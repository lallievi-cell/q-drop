// Candidate V2 economy. Purchases are a single versioned journal, serialized
// by the browser's exclusive Web Lock. Never fall back to unsafe writes.
import {CONSTELLATIONS_DB,CORE_RESEARCH,RELICS_DB} from '../../utils/constants';
import {readReactorProgress} from './progressionReceipts.js';
import {DRAFT_KEY} from './saveDraft.js';
import {PREPARATIONS} from './preparation.js';
export const RESEARCH_JOURNAL_KEY='qdrop_reactor_research_v1';
export const RESEARCH_LOCK='qdrop-reactor-research-v1';
const legacyKey='qdrop_meta_save',meta=new Map(RELICS_DB.filter(r=>r.isUnlockable).map(r=>[r.id,r]));
const projects=new Map();
export const researchGroups=Object.freeze(CONSTELLATIONS_DB.map(tree=>{
    const make=path=>path.map((id,i)=>{
        const relic=meta.get(id);
        if(!relic)throw new Error('Unregistered research: '+id);
        const p=Object.freeze({id,tier:relic.tier,phase:relic.minPhase??1,cost:Math.max(2,Math.ceil(relic.unlockCost/50)),requires:path[i-1]??null,group:tree.id});
        projects.set(id,p);return p;
    });
    return Object.freeze({id:tree.id,nameKey:tree.nameKey,descKey:tree.descKey,specialization:tree.specialization,nodes:make(tree.nodes),special:make(CORE_RESEARCH[tree.specialization]??[])});
}));
for(const p of PREPARATIONS)projects.set(p.id,p);
export const getMetaProject=id=>projects.get(id)??null;
const canonical=ids=>[...new Set(ids)].sort();
const empty=()=>({version:1,purchases:[]});
function parseJournal(raw){
    const j=raw===null?empty():JSON.parse(raw);
    if(!j||Object.keys(j).length!==2||j.version!==1||!Array.isArray(j.purchases)||j.purchases.length>projects.size)throw new Error('Invalid research journal');
    const owned=new Set();let spent=0;
    for(const entry of j.purchases){
        const p=getMetaProject(entry?.id);
        if(!p||Object.keys(entry).length!==3||entry.cost!==p.cost||typeof entry.legacyPrerequisite!=='boolean'||owned.has(p.id)||
           (!p.requires?entry.legacyPrerequisite:entry.legacyPrerequisite===owned.has(p.requires))||(!meta.has(p.id)&&entry.legacyPrerequisite))throw new Error('Invalid research receipt');
        owned.add(p.id);spent+=entry.cost;
    }
    return {journal:j,purchased:canonical([...owned]),unlocks:canonical([...owned].filter(id=>meta.has(id))),protocols:canonical([...owned].filter(id=>!meta.has(id))),spent};
}
function readLegacyRights(storage){
    const raw=storage.getItem(legacyKey);if(raw===null)return [];
    const p=JSON.parse(raw);
    if(!p||typeof p!=='object'||Array.isArray(p)||Object.hasOwn(p,'unlockedRelics')&&!Array.isArray(p.unlockedRelics))throw new Error('Invalid legacy profile');
    return canonical((p.unlockedRelics??[]).filter(id=>meta.has(id)));
}
export function readMetaResearch(storage){
    try{
        const raw=storage.getItem(RESEARCH_JOURNAL_KEY),parsed=parseJournal(raw),inherited=readLegacyRights(storage),progress=readReactorProgress(storage);
        if(!progress.ok)return {ok:false,error:progress.error};
        if(parsed.spent>progress.earnedFragments)return {ok:false,error:'research-overspent'};
        if(storage.getItem(RESEARCH_JOURNAL_KEY)!==raw)return {ok:false,error:'research-changed'};
        return {ok:true,...parsed,inherited,owned:canonical([...inherited,...parsed.purchased]),earned:progress.earnedFragments,masteryEarned:progress.mastery.rewardFragments,balance:progress.earnedFragments-parsed.spent,raw};
    }catch{return {ok:false,error:'research-invalid'};}
}
// A run without a V2 research journal does not require an archive scan.
// When a journal exists, fail closed if its earned currency cannot be checked.
export function readMetaUnlocks(storage){
    try{
        if(storage.getItem(RESEARCH_JOURNAL_KEY)===null)return {ok:true,unlocks:[],protocols:[]};
        const result=readMetaResearch(storage);return result.ok?{ok:true,unlocks:result.unlocks,protocols:result.protocols}:result;
    }catch{return {ok:false,error:'research-invalid'};}
}
export function metaProjectState(state,id){
    const p=getMetaProject(id);
    if(!p||!state?.ok)return 'unavailable';
    if(state.owned.includes(id))return state.inherited.includes(id)?'inherited':'researched';
    if(p.requires&&!state.owned.includes(p.requires))return 'locked';
    return state.balance>=p.cost?'available':'unaffordable';
}
export async function purchaseMetaResearch(storage,locks,id){
    if(!locks||typeof locks.request!=='function')return {ok:false,error:'lock-unavailable'};
    try{return await locks.request(RESEARCH_LOCK,{mode:'exclusive'},()=>{
        // Only between runs, not from a stale shop tab during play.
        if(storage.getItem(DRAFT_KEY)!==null)return {ok:false,error:'active-draft'};
        const state=readMetaResearch(storage),p=getMetaProject(id);
        if(!state.ok)return state;
        if(!p)return {ok:false,error:'unknown-project'};
        const status=metaProjectState(state,id);
        if(status==='inherited'||status==='researched')return {ok:true,replayed:true,state};
        if(status!=='available')return {ok:false,error:status};
        const entry={id,cost:p.cost,legacyPrerequisite:Boolean(p.requires&&!state.purchased.includes(p.requires))};
        const journal={version:1,purchases:[...state.journal.purchases,entry]},raw=JSON.stringify(journal);
        if(storage.getItem(RESEARCH_JOURNAL_KEY)!==state.raw||storage.getItem(DRAFT_KEY)!==null)return {ok:false,error:'research-changed'};
        storage.setItem(RESEARCH_JOURNAL_KEY,raw);
        const after=readMetaResearch(storage);
        return after.ok&&after.raw===raw?{ok:true,replayed:false,state:after}:{ok:false,error:'research-recover'};
    });}catch{return {ok:false,error:'research-write'};}
}
