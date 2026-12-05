// M3.5f: all eighteen legacy configurations admitted to isolated Reactor fixtures. V1 registry and rules
// remain read-only; the GDD preserves these two exact score percentages.
// No profile unlock grants or public configuration selection.
import {resolveCoreRules,fusionPercent} from '../coreRules';
export const STANDARD_CONFIGURATION='core_standard:equilibrium';
const ids=[STANDARD_CONFIGURATION,'core_standard:synthesis','core_standard:resonance','core_caliber:mandrel','core_caliber:frequency','core_caliber:compression','core_cartographer:tracker','core_cartographer:geometer','core_cartographer:explorer','core_heavy:demolisher','core_heavy:recycler','core_heavy:titan','core_chaotic:vortex','core_chaotic:inversion','core_chaotic:pendulum','core_greedy:merchant','core_greedy:investor','core_greedy:transmuter'];
const rules=new Map(ids.map(id=>[id,resolveCoreRules(id.split(':')[0],id)]));
export const validReactorConfiguration=id=>rules.has(id);
export function reactorCoreRules(id=STANDARD_CONFIGURATION){
    if(!rules.has(id))throw new RangeError('Unsupported Reactor configuration');
    return rules.get(id);
}
// Preserve innate starter ownership without duplicating explicit fixture relics.
export function reactorStarterRelics(configurationId,relics){
    const core=reactorCoreRules(configurationId);
    return core.starterBulldozer&&!relics.some(r=>r.id==='bulldozer')?[{id:'bulldozer',level:1},...relics]:relics;
}
export function reactorWallCount(configurationId,phase){
    const core=reactorCoreRules(configurationId);
    // Titan has the two starting walls, but no Heavy-only later-phase wall.
    return phase>=3?Math.max(1,Math.floor(phase/2)):phase===2&&core.coreId==='core_heavy'&&!core.impact?1:0;
}
// V2 economy differs deliberately from the immutable V1 core registry.
export function reactorEconomy(configurationId=STANDARD_CONFIGURATION){
    const core=reactorCoreRules(configurationId);
    switch(core.configurationId){
        case 'core_greedy:merchant':return {newPercent:80,upgradePercent:80,merchant:true,investor:false};
        case 'core_greedy:investor':return {newPercent:85,upgradePercent:85,merchant:false,investor:true};
        case 'core_greedy:transmuter':return {newPercent:100,upgradePercent:65,merchant:false,investor:false};
        default:return {newPercent:100,upgradePercent:100,merchant:false,investor:false};
    }
}
export function reactorContractModifiers(configurationId){
    return {accumulatorLevel:0,merchant:reactorEconomy(configurationId).merchant};
}
export const coreRefundLevel=(configurationId,sourceId)=>Number(sourceId==='geometer'&&configurationId==='core_cartographer:geometer'||sourceId==='pendulum'&&configurationId==='core_chaotic:pendulum');
export function standardFusionPercent(id,fusion,wave,rotation=false){
    if(!rules.has(id)||!Number.isInteger(wave)||wave<1)throw new RangeError('Invalid Reactor configuration or wave');
    return fusionPercent(rules.get(id),fusion,wave,rotation);
}
