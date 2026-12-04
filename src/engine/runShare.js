import { CORE_RULES_VERSION,getConfiguration,canEquipConfiguration,getBaseConfiguration } from './coreConfigurations';
const PREFIX='QDR';
const validSeed=seed=>typeof seed==='string'&&seed.trim()===seed&&seed.length>0&&seed.length<=32&&Array.from(seed).every(c=>{const n=c.codePointAt(0);return n>=32&&n!==127&&!(n>=0xd800&&n<=0xdfff);});
// Explicit version and loadout; no user account data in a share code.
export function encodeRunShare(seed,loadout){
    const c=getConfiguration(loadout?.configurationId);
    if(!validSeed(seed)||!c||c.coreId!==loadout.coreId||loadout.rulesVersion!==CORE_RULES_VERSION)return null;
    return [PREFIX+CORE_RULES_VERSION,c.id,encodeURIComponent(seed)].join('|');
}
export function parseRunShare(input){
    const value=typeof input==='string'?input.trim():'';
    if(!value)return {ok:false,error:'empty'};
    if(value.length>256)return {ok:false,error:'invalid'};
    if(!/^QDR\d*\|/.test(value))return validSeed(value)?{ok:true,seed:value,configurationId:null}:{ok:false,error:'invalid'};
    const parts=value.split('|');
    if(parts.length!==3)return {ok:false,error:'invalid'};
    if(parts[0]!==PREFIX+CORE_RULES_VERSION)return {ok:false,error:'version'};
    const c=getConfiguration(parts[1]);
    if(!c)return {ok:false,error:'invalid'};
    let seed;
    try{seed=decodeURIComponent(parts[2]);}catch{return {ok:false,error:'invalid'};}
    if(!validSeed(seed))return {ok:false,error:'invalid'};
    return {ok:true,seed,configurationId:c.id,coreId:c.coreId,rulesVersion:CORE_RULES_VERSION};
}
export function resolveSharedRun(input,profile,selectedCore,equippedConfigurations){
    const parsed=parseRunShare(input);
    if(!parsed.ok)return parsed;
    const c=parsed.configurationId?getConfiguration(parsed.configurationId):getConfiguration(equippedConfigurations?.[selectedCore])||getBaseConfiguration(selectedCore);
    if(!c||!canEquipConfiguration(profile,c.id))return {ok:false,error:'locked'};
    return {...parsed,coreId:c.coreId,configurationId:c.id,rulesVersion:CORE_RULES_VERSION};
}
