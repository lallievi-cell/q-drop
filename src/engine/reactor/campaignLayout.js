// Explicit candidate schedules. P14/P16 are admitted only by the internal
// schema36 runtime; playable remains the preview release eligibility flag.
// Preserve the original difficulty anchors, inserting a geometric midpoint
// before each moved boss. Do not silently multiply late difficulty by length.
import {TARGETS,canonicalBudget,baseGold,requireThat,count,validateRoute,ROUTES,ANOMALIES} from './rules.js';
const specs=Object.freeze({
    12:[3,3,3,3],14:[3,3,4,4],16:[4,4,4,4]
});
const sectors=['fracture','forge','probability','entropy'];
export const CAMPAIGN_LENGTHS=Object.freeze([12,14,16]);
export const PREFERRED_CAMPAIGN_LENGTH=14;
export const REFERENCE_CAMPAIGN_ID='reactor-p12-v1';
export const P14_CAMPAIGN_ID='reactor-p14-v1';
export const P16_CAMPAIGN_ID='reactor-p16-v1';
// Target-only tuning candidate; neither old P14 nor its saved contracts change.
export const P14_TARGET_CAMPAIGN_ID='reactor-p14-target-a-v1';
export const P14_GROWTH_CAMPAIGN_ID='reactor-p14-growth-a-v1';
export const P14_SECTOR_CAMPAIGN_ID='reactor-p14-sector-a-v1';
export const P14_MISSION_CAMPAIGN_ID='reactor-p14-mission-a-v1';
export const P14_SIGNATURE_CAMPAIGN_ID='reactor-p14-signature-a-v1';
export const P14_FINALE_CAMPAIGN_ID='reactor-p14-finale-a-v1';
export const P14_VOID_CAMPAIGN_ID='reactor-p14-void-oath-v1';
export const P14_SCARCITY_CAMPAIGN_ID='reactor-p14-scarcity-oath-v1';
export const P14_DUAL_CAMPAIGN_ID='reactor-p14-dual-oath-v1';
export const P14_BALANCE_CAMPAIGN_ID='reactor-p14-balance-b-v1';
export const P14_POWER_CAMPAIGN_ID='reactor-p14-power-c-v1';
export const P14_SYNERGY_CAMPAIGN_ID='reactor-p14-synergy-d-v1';
export const P14_ASCENT_CAMPAIGN_ID='reactor-p14-ascent-e-v1';
export const P14_ASCENT_VOID_CAMPAIGN_ID='reactor-p14-ascent-void-v1';
export const P14_ASCENT_SCARCITY_CAMPAIGN_ID='reactor-p14-ascent-scarcity-v1';
export const P14_ASCENT_DUAL_CAMPAIGN_ID='reactor-p14-ascent-dual-v1';
export const P14_ASCENT_COMPRESSION_CAMPAIGN_ID='reactor-p14-ascent-compression-v1';
export const ascentFamily=id=>[P14_ASCENT_CAMPAIGN_ID,P14_ASCENT_VOID_CAMPAIGN_ID,P14_ASCENT_SCARCITY_CAMPAIGN_ID,P14_ASCENT_DUAL_CAMPAIGN_ID,P14_ASCENT_COMPRESSION_CAMPAIGN_ID].includes(id);
export const ECHO_CAMPAIGN_IDS=Object.freeze(['reactor-echo-forge-v1','reactor-echo-probability-v1','reactor-echo-entropy-v1']);
export const ECHO_STAGES=Object.freeze([
    Object.freeze({id:'aftershock',it:'Eco della Forgia',en:'Forge echo',targetPercent:110,ecology:'thermal',sector:'forge',chamber:'crucible',energy:40}),
    Object.freeze({id:'refraction',it:'Eco della Probabilità',en:'Probability echo',targetPercent:125,ecology:'prismatic',sector:'probability',chamber:'interference-chamber',energy:42}),
    Object.freeze({id:'collapse',it:'Eco dell’Entropia',en:'Entropy echo',targetPercent:145,ecology:'gravitational',sector:'entropy',chamber:'tidal-well',energy:44})
]);
export const ECHO_BALANCE_CAMPAIGN_IDS=Object.freeze(['reactor-echo-forge-b-v1','reactor-echo-probability-b-v1','reactor-echo-entropy-b-v1']);
export const ECHO_BALANCE_STAGES=Object.freeze(ECHO_STAGES.map((s,i)=>Object.freeze({...s,targetPercent:[55,75,95][i],energy:[44,45,46][i],wallCap:[2,3,4][i],entryOccupancyCap:16})));
export const ALL_ECHO_CAMPAIGN_IDS=Object.freeze([...ECHO_CAMPAIGN_IDS,...ECHO_BALANCE_CAMPAIGN_IDS]);
export const echoCampaign=id=>ALL_ECHO_CAMPAIGN_IDS.includes(id);
export const echoStageFor=id=>[...ECHO_STAGES,...ECHO_BALANCE_STAGES][ALL_ECHO_CAMPAIGN_IDS.indexOf(id)];
// Cap only NEW walls; never silently purge the inherited build.
export function echoOpeningWallCount(id,normal,occupied){
    const stage=echoStageFor(id);
    return stage?.wallCap===undefined?normal:Math.max(0,Math.min(normal,stage.wallCap,stage.entryOccupancyCap-occupied));
}
export const P14_BALANCE_PERCENT=Object.freeze([100,100,100,100,100,90,85,75,70,65,60,55,50,45]);
export const finaleCampaign=id=>[P14_FINALE_CAMPAIGN_ID,P14_VOID_CAMPAIGN_ID,P14_SCARCITY_CAMPAIGN_ID,P14_DUAL_CAMPAIGN_ID,P14_BALANCE_CAMPAIGN_ID,P14_POWER_CAMPAIGN_ID,P14_SYNERGY_CAMPAIGN_ID,P14_ASCENT_CAMPAIGN_ID,P14_ASCENT_VOID_CAMPAIGN_ID,P14_ASCENT_SCARCITY_CAMPAIGN_ID,P14_ASCENT_DUAL_CAMPAIGN_ID,P14_ASCENT_COMPRESSION_CAMPAIGN_ID].includes(id);
export const signatureCampaign=id=>[P14_SIGNATURE_CAMPAIGN_ID,P14_FINALE_CAMPAIGN_ID,P14_VOID_CAMPAIGN_ID,P14_SCARCITY_CAMPAIGN_ID,P14_DUAL_CAMPAIGN_ID,P14_BALANCE_CAMPAIGN_ID,P14_POWER_CAMPAIGN_ID,P14_SYNERGY_CAMPAIGN_ID,P14_ASCENT_CAMPAIGN_ID,P14_ASCENT_VOID_CAMPAIGN_ID,P14_ASCENT_SCARCITY_CAMPAIGN_ID,P14_ASCENT_DUAL_CAMPAIGN_ID,P14_ASCENT_COMPRESSION_CAMPAIGN_ID].includes(id);
export const sectorMissionCampaign=id=>[P14_MISSION_CAMPAIGN_ID,P14_SIGNATURE_CAMPAIGN_ID,P14_FINALE_CAMPAIGN_ID,P14_VOID_CAMPAIGN_ID,P14_SCARCITY_CAMPAIGN_ID,P14_DUAL_CAMPAIGN_ID,P14_BALANCE_CAMPAIGN_ID,P14_POWER_CAMPAIGN_ID,P14_SYNERGY_CAMPAIGN_ID,P14_ASCENT_CAMPAIGN_ID,P14_ASCENT_VOID_CAMPAIGN_ID,P14_ASCENT_SCARCITY_CAMPAIGN_ID,P14_ASCENT_DUAL_CAMPAIGN_ID,P14_ASCENT_COMPRESSION_CAMPAIGN_ID].includes(id);
export const sectorEcologyCampaign=id=>[P14_SECTOR_CAMPAIGN_ID,P14_MISSION_CAMPAIGN_ID,P14_SIGNATURE_CAMPAIGN_ID,P14_FINALE_CAMPAIGN_ID,P14_VOID_CAMPAIGN_ID,P14_SCARCITY_CAMPAIGN_ID,P14_DUAL_CAMPAIGN_ID,P14_BALANCE_CAMPAIGN_ID,P14_POWER_CAMPAIGN_ID,P14_SYNERGY_CAMPAIGN_ID,P14_ASCENT_CAMPAIGN_ID,P14_ASCENT_VOID_CAMPAIGN_ID,P14_ASCENT_SCARCITY_CAMPAIGN_ID,P14_ASCENT_DUAL_CAMPAIGN_ID,P14_ASCENT_COMPRESSION_CAMPAIGN_ID].includes(id);
export const sustainedBatteryCampaign=id=>[P14_GROWTH_CAMPAIGN_ID,P14_SECTOR_CAMPAIGN_ID,P14_MISSION_CAMPAIGN_ID,P14_SIGNATURE_CAMPAIGN_ID,P14_FINALE_CAMPAIGN_ID,P14_VOID_CAMPAIGN_ID,P14_SCARCITY_CAMPAIGN_ID,P14_DUAL_CAMPAIGN_ID,P14_BALANCE_CAMPAIGN_ID,P14_POWER_CAMPAIGN_ID,P14_SYNERGY_CAMPAIGN_ID,P14_ASCENT_CAMPAIGN_ID,P14_ASCENT_VOID_CAMPAIGN_ID,P14_ASCENT_SCARCITY_CAMPAIGN_ID,P14_ASCENT_DUAL_CAMPAIGN_ID,P14_ASCENT_COMPRESSION_CAMPAIGN_ID].includes(id);
export const P14_TARGET_PERCENT=Object.freeze([100,100,100,100,90,85,80,75,75,70,65,60,55,55]);
const campaignIds=Object.freeze({[REFERENCE_CAMPAIGN_ID]:12,[P14_CAMPAIGN_ID]:14,[P16_CAMPAIGN_ID]:16,[P14_TARGET_CAMPAIGN_ID]:14,[P14_GROWTH_CAMPAIGN_ID]:14,[P14_SECTOR_CAMPAIGN_ID]:14,[P14_MISSION_CAMPAIGN_ID]:14,[P14_SIGNATURE_CAMPAIGN_ID]:14,[P14_FINALE_CAMPAIGN_ID]:14,[P14_VOID_CAMPAIGN_ID]:14,[P14_SCARCITY_CAMPAIGN_ID]:14,[P14_DUAL_CAMPAIGN_ID]:14,[P14_BALANCE_CAMPAIGN_ID]:14,[P14_POWER_CAMPAIGN_ID]:14,[P14_SYNERGY_CAMPAIGN_ID]:14,[P14_ASCENT_CAMPAIGN_ID]:14,[P14_ASCENT_VOID_CAMPAIGN_ID]:14,[P14_ASCENT_SCARCITY_CAMPAIGN_ID]:14,[P14_ASCENT_DUAL_CAMPAIGN_ID]:14,[P14_ASCENT_COMPRESSION_CAMPAIGN_ID]:14});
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
const targetLayout=Object.freeze({...layouts[14],phases:Object.freeze(layouts[14].phases.map((row,i)=>Object.freeze({...row,target:Math.round(row.target*P14_TARGET_PERCENT[i]/100)})))});
const balanceLayout=Object.freeze({...targetLayout,phases:Object.freeze(targetLayout.phases.map((row,i)=>Object.freeze({...row,target:Math.round(row.target*P14_BALANCE_PERCENT[i]/100)})))});
const echoLayouts=Object.freeze(Object.fromEntries(ALL_ECHO_CAMPAIGN_IDS.map((id)=>{
    const stage=echoStageFor(id),i=ECHO_STAGES.findIndex(s=>s.id===stage.id),final=balanceLayout.phases[13];
    const row=Object.freeze({...final,phase:1,sector:stage.sector,sectorIndex:i+2,encounter:1,boss:false,inserted:false,target:Math.ceil(final.target*stage.targetPercent/100),canonicalEnergy:stage.energy,photonicEnergy:null,photonicMultiplier:null});
    return [id,Object.freeze({length:1,playable:false,phases:Object.freeze([row]),bossPhases:Object.freeze([]),ordinaryShops:0,rareDrafts:0,masteryCheckpoint:1})];
})));
export function campaignLayout(length=12){requireThat(Number.isInteger(length)&&Object.hasOwn(layouts,length),'Unknown campaign length');return layouts[length];}
// Absence is the canonical legacy P12 identity. Explicit new IDs are immutable
// domain candidates, admitted only via explicitly selected schema36 modes.
export function campaignForId(id=REFERENCE_CAMPAIGN_ID){
    if(echoCampaign(id))return echoLayouts[id];
    requireThat(typeof id==='string'&&Object.hasOwn(campaignIds,id),'Unknown campaign identity');
    if(id===P14_BALANCE_CAMPAIGN_ID||id===P14_POWER_CAMPAIGN_ID||id===P14_SYNERGY_CAMPAIGN_ID||ascentFamily(id))return balanceLayout;
    return [P14_TARGET_CAMPAIGN_ID,P14_GROWTH_CAMPAIGN_ID,P14_SECTOR_CAMPAIGN_ID,P14_MISSION_CAMPAIGN_ID,P14_SIGNATURE_CAMPAIGN_ID,P14_FINALE_CAMPAIGN_ID,P14_VOID_CAMPAIGN_ID,P14_SCARCITY_CAMPAIGN_ID,P14_DUAL_CAMPAIGN_ID,P14_BALANCE_CAMPAIGN_ID,P14_POWER_CAMPAIGN_ID,P14_SYNERGY_CAMPAIGN_ID,P14_ASCENT_CAMPAIGN_ID,P14_ASCENT_VOID_CAMPAIGN_ID,P14_ASCENT_SCARCITY_CAMPAIGN_ID,P14_ASCENT_DUAL_CAMPAIGN_ID,P14_ASCENT_COMPRESSION_CAMPAIGN_ID].includes(id)?targetLayout:campaignLayout(campaignIds[id]);
}
export function campaignPhase(phase,id){
    const layout=campaignForId(id);
    requireThat(count(phase)&&phase>=1&&phase<=layout.length,'Invalid campaign phase');
    return layout.phases[phase-1];
}
export function campaignRoute(phase,type,anomalyId=null,id){
    const row=campaignPhase(phase,id);
    if(id===undefined||id===REFERENCE_CAMPAIGN_ID)return validateRoute(phase,type,anomalyId);
    requireThat(Object.hasOwn(ROUTES,type),'Unknown Reactor route');
    requireThat(row.boss?type==='boss'&&ANOMALIES.includes(anomalyId):type!=='boss'&&anomalyId===null,'Invalid anomaly binding');
    requireThat(phase!==1||type==='transit','First encounter must be transit');
    requireThat(type!=='quarry'||row.sector==='forge'&&row.encounter===1,'Quarry available only at first Forge encounter');
    return ROUTES[type];
}
export function campaignBudget(phase,anomalyId=null,id){
    const row=campaignPhase(phase,id);
    if(anomalyId==='photonic'){requireThat(row.boss,'Invalid photonic phase');return row.photonicEnergy;}
    return row.canonicalEnergy;
}
export const referenceBoss=phase=>campaignLayout().bossPhases.includes(phase);
export const referencePreviousBosses=phase=>campaignLayout().bossPhases.filter(p=>p<phase);
export const referenceNextBoss=phase=>campaignLayout().bossPhases.find(p=>p>=phase)??null;

// Difficulty thresholds use the preceding reference anchor for inserted
// encounters. Physical phase remains the journal/action identity.
export const campaignDifficultyPhase=(phase,id)=>Math.floor(campaignPhase(phase,id).anchor);
export const campaignQuarryPhase=id=>campaignForId(id).phases.find(p=>p.sector==='forge'&&p.encounter===1)?.phase??null;

// Power C retains Balance B targets. Only an equipped, earned battery changes
// recharge. Phase 1 retains the existing preparation boost; later sectors
// grant increasing recharge, with Photonic rounded down per battery level.
export function batteryRechargeBonus(campaignId,phase,level,photonic=false){
    if([P14_POWER_CAMPAIGN_ID,P14_SYNERGY_CAMPAIGN_ID,P14_ASCENT_CAMPAIGN_ID,P14_ASCENT_VOID_CAMPAIGN_ID,P14_ASCENT_SCARCITY_CAMPAIGN_ID,P14_ASCENT_DUAL_CAMPAIGN_ID,P14_ASCENT_COMPRESSION_CAMPAIGN_ID].includes(campaignId)){
        const factor=phase===1?0:phase<=3?1:phase<=6?2:phase<=10?3:4;
        return photonic?Math.floor(level*factor/2):level*factor;
    }
    return sustainedBatteryCampaign(campaignId)&&phase>=4?level*(photonic?1:2):0;
}

export const complementaryMarketCampaign=id=>[P14_SYNERGY_CAMPAIGN_ID,P14_ASCENT_CAMPAIGN_ID,P14_ASCENT_VOID_CAMPAIGN_ID,P14_ASCENT_SCARCITY_CAMPAIGN_ID,P14_ASCENT_DUAL_CAMPAIGN_ID,P14_ASCENT_COMPRESSION_CAMPAIGN_ID].includes(id);
// Capacity is tied to the immutable encounter index; no extra mutable reward.
export function campaignBaseSlots(id,phase=1){
    if(echoCampaign(id))return 7;
    if(!ascentFamily(id)||id===P14_ASCENT_COMPRESSION_CAMPAIGN_ID)return 4;
    return 4+campaignForId(id).bossPhases.filter(p=>p<14&&p<phase).length;
}
