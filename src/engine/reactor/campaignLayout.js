// Explicit candidate schedules. The P12 reference is playable; P14/P16
// are comparison plans until contract/save/market migrations are complete.
// Preserve the original difficulty anchors, inserting a geometric midpoint
// before each moved boss. Do not silently multiply late difficulty by length.
import {TARGETS,canonicalBudget,baseGold,requireThat} from './rules.js';
const specs=Object.freeze({
    12:[3,3,3,3],14:[3,3,4,4],16:[4,4,4,4]
});
const sectors=['fracture','forge','probability','entropy'];
export const CAMPAIGN_LENGTHS=Object.freeze([12,14,16]);
export const PREFERRED_CAMPAIGN_LENGTH=14;
function makeLayout(length){
    const sizes=specs[length];requireThat(Boolean(sizes),'Unknown campaign length');
    const rows=[];
    for(const [index,size] of sizes.entries()){
        const first=index*3+1,last=first+2;
        const anchors=size===3?[first,first+1,last]:[first,first+1,first+1.5,last];
        for(const [offset,anchor] of anchors.entries()){
            const lo=Math.floor(anchor),hi=Math.ceil(anchor),inserted=lo!==hi,boss=offset===size-1;
            const target=inserted?Math.round(Math.sqrt(TARGETS[lo]*TARGETS[hi])/100)*100:TARGETS[anchor];
            rows.push(Object.freeze({phase:rows.length+1,sector:sectors[index],sectorIndex:index+1,encounter:offset+1,
                boss,anchor,inserted,target,canonicalEnergy:Math.round((canonicalBudget(lo)+canonicalBudget(hi))/2),
                baseGold:Math.round((baseGold(lo)+baseGold(hi))/2),
                photonicEnergy:boss?[10,15,20,20][index]:null,photonicMultiplier:boss?[3,5,8,8][index]:null}));
        }
    }
    return Object.freeze({length,playable:length===12,phases:Object.freeze(rows),bossPhases:Object.freeze(rows.filter(p=>p.boss).map(p=>p.phase)),
        ordinaryShops:rows.filter(p=>!p.boss).length,rareDrafts:4,masteryCheckpoint:rows.filter(p=>p.boss)[1].phase});
}
const layouts=Object.freeze(Object.fromEntries(CAMPAIGN_LENGTHS.map(n=>[n,makeLayout(n)])));
export function campaignLayout(length=12){const layout=layouts[length];requireThat(Boolean(layout),'Unknown campaign length');return layout;}
export const referenceBoss=phase=>campaignLayout().bossPhases.includes(phase);
export const referencePreviousBosses=phase=>campaignLayout().bossPhases.filter(p=>p<phase);
export const referenceNextBoss=phase=>campaignLayout().bossPhases.find(p=>p>=phase)??null;
