// Read-only compatibility bridge. Never call legacy save or reconciliation
// functions from Reactor. Only committed V1 profile rights are inherited;
// any pending Classic/Expedition run remains owned by its original provider.
import {RELICS_DB,RARE_RELICS_DB} from '../../utils/constants';
import {CORE_CONFIGURATIONS,getBaseConfiguration,getConfiguration,canEquipConfiguration,normalizeEquippedConfigurations} from '../coreConfigurations';
import {normalizeMastery,masteryLevel} from '../mastery';
import {buildResearchSnapshot} from './marketResearch.js';
import {readMetaUnlocks} from './metaResearch.js';
import {preparationAllowed} from './preparation.js';
import {readReactorProgress} from './progressionReceipts.js';
import {validReactorConfiguration,STANDARD_CONFIGURATION} from './coreLoadout.js';
export const LEGACY_PROFILE_KEY='qdrop_meta_save';
const cores=[...new Set(CORE_CONFIGURATIONS.map(x=>x.coreId))];
const freeCores=['core_standard','core_caliber','core_cartographer'];
const researchIds=new Set(RELICS_DB.filter(x=>x.isUnlockable).map(x=>x.id));
const catalogIds=new Set([...RELICS_DB,...RARE_RELICS_DB].map(x=>x.id));
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const safeCount=(x,fallback=0)=>Number.isSafeInteger(x)&&x>=0?x:fallback;
const ids=(x,allowed)=>Array.isArray(x)?[...new Set(x.filter(id=>allowed.has(id)))].sort():[];
export function projectLegacyProfile(saved={}){
    if(!object(saved))throw new TypeError('Invalid legacy profile');
    // Reject malformed ownership containers instead of interpreting them as
    // an empty profile and silently losing the player's earned rights.
    for(const key of ['unlockedCores','unlockedRelics','discoveredRelics'])
        if(Object.hasOwn(saved,key)&&!Array.isArray(saved[key]))throw new TypeError('Invalid legacy ownership');
    if(Object.hasOwn(saved,'coreMastery')&&!object(saved.coreMastery))throw new TypeError('Invalid legacy mastery');
    const unlockedCores=cores.filter(id=>freeCores.includes(id)||saved.unlockedCores?.includes(id));
    const unlockedRelics=ids(saved.unlockedRelics,researchIds);
    const discoveredRelics=[...new Set([...ids(saved.discoveredRelics,catalogIds),...ids(saved.unlockedRelics,catalogIds)])].sort();
    const coreMastery=normalizeMastery(saved.coreMastery);
    const rights={unlockedCores,coreMastery};
    const equipped=normalizeEquippedConfigurations(object(saved.equippedConfigurations)?saved.equippedConfigurations:{},rights);
    const selectedCore=unlockedCores.includes(saved.selectedCore)?saved.selectedCore:'core_standard';
    const selectedConfiguration=equipped[selectedCore]??getBaseConfiguration(selectedCore).id;
    const configurations=CORE_CONFIGURATIONS.map(c=>({
        id:c.id,coreId:c.coreId,name:c.name,artKey:c.artKey,requiredMastery:c.requiredMastery,
        rank:masteryLevel(coreMastery,c.coreId),available:canEquipConfiguration(rights,c.id)&&validReactorConfiguration(c.id),
        lockedCore:!unlockedCores.includes(c.coreId)
    }));
    const upgrades=object(saved.metaUpgrades)?saved.metaUpgrades:{};
    return {unlockedCores,unlockedRelics,discoveredRelics,selectedConfiguration,configurations,
        fragments:safeCount(saved.quantumFragments),
        legacyUpgrades:{shopSlots:safeCount(upgrades.shopSlots,3),startingGoldLevel:safeCount(upgrades.startingGoldLevel),gadgetSlots:safeCount(upgrades.gadgetSlots,2),relicSlots:safeCount(upgrades.relicSlots,4)}};
}
function mergeEarnedRights(storage,profile){
    const progress=readReactorProgress(storage);
    if(!progress.ok)return profile;
    const archive=progress.mastery,unlockedCores=cores.filter(id=>profile.unlockedCores.includes(id)||archive.earnedCores.includes(id));
    return {...profile,unlockedCores,masteryV2:archive,configurations:profile.configurations.map(c=>{
        const rank=Math.max(c.rank,archive.records[c.coreId].rank),lockedCore=!unlockedCores.includes(c.coreId);
        return {...c,rank,lockedCore,available:!lockedCore&&rank>=c.requiredMastery&&validReactorConfiguration(c.id)};
    })};
}
export function readReactorProfile(storage){
    try{
        const raw=storage.getItem(LEGACY_PROFILE_KEY);
        if(raw===null)return {status:'missing',profile:mergeEarnedRights(storage,projectLegacyProfile())};
        let saved;try{saved=JSON.parse(raw);}catch{return {status:'invalid',profile:null};}
        try{return {status:'ready',profile:mergeEarnedRights(storage,projectLegacyProfile(saved))};}catch{return {status:'invalid',profile:null};}
    }catch{return {status:'unavailable',profile:null};}
}
export function prepareProfileRun(storage,{seed,configurationId,preparation='none'}){
    const read=readReactorProfile(storage),profile=read.profile;
    if(!profile)return {ok:false,error:'profile-unavailable',read};
    const requested=configurationId??profile.selectedConfiguration??STANDARD_CONFIGURATION;
    if(!getConfiguration(requested)||!profile.configurations.some(c=>c.id===requested&&c.available))return {ok:false,error:'configuration-locked',read};
    const meta=readMetaUnlocks(storage);if(!meta.ok)return {ok:false,error:meta.error,read};
    if(!preparationAllowed(preparation,meta.protocols))return {ok:false,error:'preparation-locked',read};
    return {ok:true,read,options:{configurationId:requested,preparation,research:buildResearchSnapshot({seed,configurationId:requested,unlockedRelics:[...profile.unlockedRelics,...meta.unlocks]})}};
}
