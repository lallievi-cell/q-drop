// Pure versioned share codec; existing QDR1 entrypoints remain unchanged
// until runtime migration/integration is validated.
import { encodeRunShare, parseRunShare, resolveSharedRun } from './runShare';
import { ATLAS_VERSION } from './atlasCatalog';

export function encodeExpeditionShare(seed,loadout,routeMode){
    const legacy=encodeRunShare(seed,loadout);
    if(!legacy)return null;
    if(routeMode==='classic')return legacy;
    if(routeMode==='expedition')return legacy.replace(/^QDR1\|/,'QDR2|');
    return null;
}
export function parseExpeditionShare(input){
    const value=typeof input==='string'?input.trim():'';
    if(value.length>256)return {ok:false,error:'invalid'};
    const expedition=value.startsWith('QDR2|');
    const legacy=value.startsWith('QDR1|');
    const parsed=parseRunShare(expedition?'QDR1|'+value.slice(5):value);
    if(!parsed.ok)return parsed;
    return {...parsed,routeMode:legacy?'classic':'expedition',
        routeVersion:legacy?0:ATLAS_VERSION,explicitRuleset:expedition||legacy};
}
export function resolveExpeditionShare(input,profile,selectedCore,equippedConfigurations){
    const parsed=parseExpeditionShare(input);
    if(!parsed.ok)return parsed;
    const value=typeof input==='string'?input.trim():'';
    const legacyInput=value.startsWith('QDR2|')?'QDR1|'+value.slice(5):value;
    const resolved=resolveSharedRun(legacyInput,profile,selectedCore,equippedConfigurations);
    if(!resolved.ok)return resolved;
    return {...resolved,routeMode:parsed.routeMode,routeVersion:parsed.routeVersion,explicitRuleset:parsed.explicitRuleset};
}
