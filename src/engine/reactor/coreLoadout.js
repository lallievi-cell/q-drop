// M3.5b: isolated Standard, Caliber and Cartographer configuration admission. V1 registry and rules
// remain read-only; the GDD preserves these two exact score percentages.
// No profile unlock grants or public configuration selection.
import {resolveCoreRules,fusionPercent} from '../coreRules';
export const STANDARD_CONFIGURATION='core_standard:equilibrium';
const ids=[STANDARD_CONFIGURATION,'core_standard:synthesis','core_standard:resonance','core_caliber:mandrel','core_caliber:frequency','core_caliber:compression','core_cartographer:tracker','core_cartographer:geometer','core_cartographer:explorer'];
const rules=new Map(ids.map(id=>[id,resolveCoreRules(id.split(':')[0],id)]));
export const validReactorConfiguration=id=>rules.has(id);
export function reactorCoreRules(id=STANDARD_CONFIGURATION){
    if(!rules.has(id))throw new RangeError('Unsupported Reactor configuration');
    return rules.get(id);
}
export const coreRefundLevel=(configurationId,sourceId)=>Number(sourceId==='geometer'&&configurationId==='core_cartographer:geometer');
export function standardFusionPercent(id,fusion,wave){
    if(!rules.has(id)||!Number.isInteger(wave)||wave<1)throw new RangeError('Invalid Reactor configuration or wave');
    return fusionPercent(rules.get(id),fusion,wave);
}
