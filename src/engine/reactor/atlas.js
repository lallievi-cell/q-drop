// Versioned route graph. Dedicated deterministic stream; never read board
// RNG, wallet, research ownership, reroll count, or performance.
import {createSeededRng,shuffleArray,hashSeed} from '../prng';
import {PILOT_BOSS_ANOMALIES} from './anomalyLoadout.js';
import {ordinaryPilotRoutes} from './routeIdentity.js';
import {requireThat} from './rules.js';
import {quarryFeasible} from './phaseEntry.js';
import {campaignForId,campaignPhase,campaignQuarryPhase,P14_CAMPAIGN_ID,P16_CAMPAIGN_ID,P14_TARGET_CAMPAIGN_ID,P14_GROWTH_CAMPAIGN_ID,P14_SECTOR_CAMPAIGN_ID,P14_MISSION_CAMPAIGN_ID,P14_SIGNATURE_CAMPAIGN_ID,P14_FINALE_CAMPAIGN_ID,P14_VOID_CAMPAIGN_ID,P14_SCARCITY_CAMPAIGN_ID,P14_DUAL_CAMPAIGN_ID,P14_BALANCE_CAMPAIGN_ID,P14_POWER_CAMPAIGN_ID,P14_SYNERGY_CAMPAIGN_ID,P14_ASCENT_CAMPAIGN_ID,P14_ASCENT_VOID_CAMPAIGN_ID,P14_ASCENT_SCARCITY_CAMPAIGN_ID,P14_ASCENT_DUAL_CAMPAIGN_ID,P14_ASCENT_COMPRESSION_CAMPAIGN_ID,ALL_ECHO_CAMPAIGN_IDS} from './campaignLayout.js';
export const SEEDED_ATLAS='seeded-v1';
export const OPEN_ATLAS='open';
export const ATLAS_VERSION='reactor-atlas-v1';
// v2 opens the first Forge encounter while preserving v1's P2/P3 draws.
export const FORGE_ATLAS='seeded-v2';
export const FORGE_COMPLETE_ATLAS='seeded-v3';
export const PROBABILITY_ATLAS='seeded-v4';
export const FULL_ATLAS='seeded-v5';
// Expanded graph modes require schema36 and explicit runtime selection;
// the public/preview start remains unchanged until UI integration.
export const P14_ATLAS='seeded-p14-v1';
export const P16_ATLAS='seeded-p16-v1';
export const P14_TARGET_ATLAS='seeded-p14-target-a-v1';
export const P14_GROWTH_ATLAS='seeded-p14-growth-a-v1';
export const P14_SECTOR_ATLAS='seeded-p14-sector-a-v1';
export const P14_MISSION_ATLAS='seeded-p14-mission-a-v1';
export const P14_SIGNATURE_ATLAS='seeded-p14-signature-a-v1';
export const P14_FINALE_ATLAS='seeded-p14-finale-a-v1';
export const P14_VOID_ATLAS='seeded-p14-void-oath-v1';
export const P14_SCARCITY_ATLAS='seeded-p14-scarcity-oath-v1';
export const P14_DUAL_ATLAS='seeded-p14-dual-oath-v1';
export const P14_BALANCE_ATLAS='seeded-p14-balance-b-v1';
export const P14_POWER_ATLAS='seeded-p14-power-c-v1';
export const P14_SYNERGY_ATLAS='seeded-p14-synergy-d-v1';
export const P14_ASCENT_ATLAS='seeded-p14-ascent-e-v1';
export const P14_ASCENT_VOID_ATLAS='seeded-p14-ascent-void-v1';
export const P14_ASCENT_SCARCITY_ATLAS='seeded-p14-ascent-scarcity-v1';
export const P14_ASCENT_DUAL_ATLAS='seeded-p14-ascent-dual-v1';
export const P14_ASCENT_COMPRESSION_ATLAS='seeded-p14-ascent-compression-v1';
export const ECHO_ATLAS_MODES=Object.freeze(['echo-forge-v1','echo-probability-v1','echo-entropy-v1','echo-forge-b-v1','echo-probability-b-v1','echo-entropy-b-v1']);
export const atlasCampaignId=mode=>ECHO_ATLAS_MODES.includes(mode)?ALL_ECHO_CAMPAIGN_IDS[ECHO_ATLAS_MODES.indexOf(mode)]:mode===P14_ATLAS?P14_CAMPAIGN_ID:mode===P16_ATLAS?P16_CAMPAIGN_ID:mode===P14_TARGET_ATLAS?P14_TARGET_CAMPAIGN_ID:mode===P14_GROWTH_ATLAS?P14_GROWTH_CAMPAIGN_ID:mode===P14_SECTOR_ATLAS?P14_SECTOR_CAMPAIGN_ID:mode===P14_MISSION_ATLAS?P14_MISSION_CAMPAIGN_ID:mode===P14_SIGNATURE_ATLAS?P14_SIGNATURE_CAMPAIGN_ID:mode===P14_FINALE_ATLAS?P14_FINALE_CAMPAIGN_ID:mode===P14_VOID_ATLAS?P14_VOID_CAMPAIGN_ID:mode===P14_SCARCITY_ATLAS?P14_SCARCITY_CAMPAIGN_ID:mode===P14_DUAL_ATLAS?P14_DUAL_CAMPAIGN_ID:mode===P14_BALANCE_ATLAS?P14_BALANCE_CAMPAIGN_ID:mode===P14_POWER_ATLAS?P14_POWER_CAMPAIGN_ID:mode===P14_SYNERGY_ATLAS?P14_SYNERGY_CAMPAIGN_ID:mode===P14_ASCENT_ATLAS?P14_ASCENT_CAMPAIGN_ID:mode===P14_ASCENT_VOID_ATLAS?P14_ASCENT_VOID_CAMPAIGN_ID:mode===P14_ASCENT_SCARCITY_ATLAS?P14_ASCENT_SCARCITY_CAMPAIGN_ID:mode===P14_ASCENT_DUAL_ATLAS?P14_ASCENT_DUAL_CAMPAIGN_ID:mode===P14_ASCENT_COMPRESSION_ATLAS?P14_ASCENT_COMPRESSION_CAMPAIGN_ID:undefined;
export const atlasLimit=mode=>atlasCampaignId(mode)?campaignForId(atlasCampaignId(mode)).length:mode===FULL_ATLAS?12:mode===PROBABILITY_ATLAS?9:mode===FORGE_COMPLETE_ATLAS?6:mode===FORGE_ATLAS?4:3;
export const seededAtlas=mode=>[SEEDED_ATLAS,FORGE_ATLAS,FORGE_COMPLETE_ATLAS,PROBABILITY_ATLAS,FULL_ATLAS,P14_ATLAS,P16_ATLAS,P14_TARGET_ATLAS,P14_GROWTH_ATLAS,P14_SECTOR_ATLAS,P14_MISSION_ATLAS,P14_SIGNATURE_ATLAS,P14_FINALE_ATLAS,P14_VOID_ATLAS,P14_SCARCITY_ATLAS,P14_DUAL_ATLAS,P14_BALANCE_ATLAS,P14_POWER_ATLAS,P14_SYNERGY_ATLAS,P14_ASCENT_ATLAS,P14_ASCENT_VOID_ATLAS,P14_ASCENT_SCARCITY_ATLAS,P14_ASCENT_DUAL_ATLAS,P14_ASCENT_COMPRESSION_ATLAS,...ECHO_ATLAS_MODES].includes(mode);
export const atlasBossPhases=mode=>campaignForId(atlasCampaignId(mode)).bossPhases.filter(p=>p<=atlasLimit(mode));
export const atlasQuarryPhase=mode=>campaignQuarryPhase(atlasCampaignId(mode));
const graphVersion=mode=>atlasCampaignId(mode)?'reactor-atlas-v2:'+atlasCampaignId(mode):ATLAS_VERSION;
export function atlasDestinations(seed,phase,{mode=OPEN_ATLAS,research=null}={}){
    requireThat(typeof seed==='string'&&Number.isInteger(phase)&&phase>=2&&phase<=atlasLimit(mode)&&(mode===OPEN_ATLAS||seededAtlas(mode)),'Invalid atlas request');
    const row=campaignPhase(phase,atlasCampaignId(mode)),boss=row.boss;
    const all=boss?PILOT_BOSS_ANOMALIES.map(anomalyId=>({type:'boss',anomalyId})):
        ordinaryPilotRoutes(research).map(type=>({type,anomalyId:null}));
    if(mode===OPEN_ATLAS)return all;
    requireThat(research!==null,'Seeded atlas requires curated run');
    // Common anchors preserve the old seed stream, including moved bosses.
    // Inserted encounters use fractional anchor keys, never existing draws.
    const rng=createSeededRng(JSON.stringify([ATLAS_VERSION,seed,row.anchor]));
    const previous=new Set();
    if(boss)for(const p of atlasBossPhases(mode).filter(p=>p<phase))for(const route of atlasDestinations(seed,p,{mode,research}))previous.add(route.anomalyId);
    const selected=boss?shuffleArray(all.filter(r=>!previous.has(r.anomalyId)),rng).slice(0,2):[...shuffleArray(all.filter(r=>r.type!=='transit'),rng).slice(0,2),all[0]];
    const ordered=boss?selected:[selected[0],selected[2],selected[1]];
    const lanes=boss?[-1,1]:[-1,0,1];
    return ordered.map((r,i)=>({...r,lane:lanes[i],nodeId:graphVersion(mode)+':p'+phase+':'+(r.anomalyId??r.type)}));
}
// A completed Phase 2 Transit survey exchanges two boss identities across
// the seeded graph. Keep both lanes distinct and preserve later boss variety.
function expeditionDestinations(s,phase){
    const options={mode:s.atlasMode,research:s.research};
    const routes=atlasDestinations(s.seed,phase,options);
    if(s.atlasMode!==P14_ASCENT_ATLAS||routes[0].type!=='boss')return routes;
    const survey=s.history?.[1]??s.encounter;
    if(survey?.contract.phase!==2||survey.contract.type!=='transit'||survey.status!=='shop'||!survey.mission)return routes;
    const first=phase===3?routes:atlasDestinations(s.seed,3,options);
    if(first.some(r=>r.anomalyId==='kinetic'))return routes;
    const displaced=first[0].anomalyId;
    return routes.map(route=>{
        if(route.anomalyId!==displaced&&route.anomalyId!=='kinetic')return route;
        const anomalyId=route.anomalyId===displaced?'kinetic':displaced;
        return {...route,anomalyId,nodeId:graphVersion(s.atlasMode)+':p'+phase+':'+anomalyId};
    });
}
export function routeAdmitted(s,phase,type,anomalyId=null){
    if(phase===1)return type==='transit'&&anomalyId===null;
    // Historical admission permits either original side route or feasible
    // Quarry replacement. Exact live admission is enforced at staging.
    if(phase===atlasQuarryPhase(s.atlasMode)&&phase<=atlasLimit(s.atlasMode)&&type==='quarry'&&anomalyId===null)return true;
    return expeditionDestinations(s,phase).some(r=>r.type===type&&r.anomalyId===anomalyId);
}
export function availableAtlasDestinations(s){
    const phase=s.encounter.contract.phase+1;
    if(s.encounter.status!=='shop'||phase>atlasLimit(s.atlasMode))return [];
    const routes=expeditionDestinations(s,phase);
    if(phase===atlasQuarryPhase(s.atlasMode)&&quarryFeasible(s))routes[0]={type:'quarry',anomalyId:null,lane:-1,nodeId:graphVersion(s.atlasMode)+':p'+phase+':quarry'};
    return routes;
}
// Public view of the current available frontier only. Later encounters are
// silhouettes: no boss IDs, random draws, or enemy mechanics revealed.
export function atlasFrontier(s,{reveal=true}={}){
    const phase=s.encounter.contract.phase;
    if(!seededAtlas(s.atlasMode))return null;
    const routes=reveal&&phase<atlasLimit(s.atlasMode)&&s.encounter.status==='shop'?availableAtlasDestinations(s):[];
    const version=graphVersion(s.atlasMode),row=campaignPhase(phase,atlasCampaignId(s.atlasMode)),nextBoss=atlasBossPhases(s.atlasMode).find(p=>p>=phase);
    return {version,fingerprint:hashSeed(JSON.stringify([version,s.seed,phase,routes])).toString(16).padStart(8,'0'),
        visited:[...s.history,s.encounter].map(e=>({phase:e.contract.phase,type:e.contract.type,anomalyId:e.contract.anomalyId,cleared:['shop','victory'].includes(e.status)})),
        next:routes.map(r=>({nodeId:r.nodeId,lane:r.lane})),unknown:row.encounter===1&&nextBoss!==undefined?[{phase:nextBoss,kind:'boss'}]:[]};
}
