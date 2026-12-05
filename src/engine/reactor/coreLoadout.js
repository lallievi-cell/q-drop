// M3.5a: isolated Standard configuration admission. V1 registry and rules
// remain read-only; the GDD preserves these two exact score percentages.
// No profile unlock grants or public configuration selection.
import {resolveCoreRules,fusionPercent} from '../coreRules';
export const STANDARD_CONFIGURATION='core_standard:equilibrium';
const ids=[STANDARD_CONFIGURATION,'core_standard:synthesis','core_standard:resonance'];
const rules=new Map(ids.map(id=>[id,resolveCoreRules('core_standard',id)]));
export const validStandardConfiguration=id=>rules.has(id);
export function standardFusionPercent(id,fusion,wave){
    if(!rules.has(id)||!Number.isInteger(wave)||wave<1)throw new RangeError('Invalid Reactor Standard configuration or wave');
    return fusionPercent(rules.get(id),fusion,wave);
}
