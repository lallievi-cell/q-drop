// Explicitly admitted Reactor fusion modifiers. Shared V1 candidate finder
// owns geometry, Joker matching, minimum-group precedence and precision.
// V2 controls score and bounded side effects separately.
import {findFusions} from '../fusions';
import {selectNonOverlappingFusions} from '../turnRules';
const level=(relics,id)=>relics.find(r=>r.id===id)?.level??0;
const allowed=new Set(['discount','critical_mass','permafrost']);
export function reactorFusions(blocks,dir,relics,fields,precision){
    return selectNonOverlappingFusions(findFusions(blocks,dir,relics.filter(r=>allowed.has(r.id)),fields,precision));
}
export function fusionModifiers(f,relics){
    const critical=level(relics,'critical_mass'),discount=level(relics,'discount'),frost=level(relics,'permafrost');
    const thawed=f.group.filter(b=>b.isFrozen);
    const sources=[];
    if(discount&&f.val<=discount&&f.group.length<3+Number(critical>0))sources.push('discount');
    if(critical)sources.push('critical_mass');
    if(frost&&thawed.length)sources.push('permafrost');
    return {factor:(critical===1?2:critical>=2?3:1)*(frost>=2&&thawed.length?2:1),
        promotion:critical===3?2:1,thawed,sources,refreeze:frost===3&&thawed.length>0};
}
