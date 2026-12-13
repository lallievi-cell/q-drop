// Transit contracts count distinct paid launches up to portal opening.
import {campaignPhase,sectorMissionCampaign,P14_ASCENT_CAMPAIGN_ID} from './campaignLayout.js';
const definitions=Object.freeze({
    turn:Object.freeze({id:'fracture-turn',target:1,gold:8,it:'Fusione da rotazione',en:'Merge from rotation',atExtraction:false}),
    forge:Object.freeze({id:'forge-anneal',target:2,gold:20,it:'Lanci con fusione termica',en:'Launches with thermal fusion',atExtraction:false}),
    probability:Object.freeze({id:'probability-interference',target:2,gold:25,it:'Lanci con scambio o scissione',en:'Launches with exchange or split',atExtraction:false}),
    entropy:Object.freeze({id:'entropy-distortion',target:2,gold:30,it:'Lanci con distorsione gravitazionale',en:'Launches with gravitational distortion',atExtraction:false})
});
export const isTurnTrial=(type,phase,campaignId)=>type==='transit'&&phase===2&&campaignId===P14_ASCENT_CAMPAIGN_ID;
export function sectorMission(type,phase,campaignId){
    if(!sectorMissionCampaign(campaignId)||type!=='transit')return null;
    if(isTurnTrial(type,phase,campaignId))return definitions.turn;
    const row=campaignPhase(phase,campaignId);
    return row.boss?null:definitions[row.sector]??null;
}
export function sectorMissionAction(m,events){
    if(m.id==='forge-anneal')return events.some(e=>e.type==='fusion')&&events.some(e=>e.type==='hotzone'&&Array.isArray(e.cells)&&e.cells.length>0);
    if(m.id==='probability-interference')return events.some(e=>['exchange','refract'].includes(e.type));
    if(m.id==='entropy-distortion')return events.some(e=>['absorb','repulse','emission'].includes(e.type));
    return false;
}
