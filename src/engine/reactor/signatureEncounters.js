// One deterministic transit chamber before each later boss. Existing
// terrain primitives own contacts, scoring, events and animation. No extra
// random draw, launch, currency, or persistent field/clock is introduced.
import {signatureCampaign,ECHO_CAMPAIGN_IDS,ECHO_STAGES} from './campaignLayout.js';
import {mapVisualToBoardCoords} from '../grid';
const chambers=Object.freeze({
    5:Object.freeze({id:'crucible',it:'Crogiolo',en:'Crucible',detailIt:'A ogni rotazione reale: due celle termiche e una corrosiva.',detailEn:'Each actual rotation: two thermal cells and one corrosive cell.'}),
    9:Object.freeze({id:'interference-chamber',it:'Camera di interferenza',en:'Interference chamber',detailIt:'A ogni rotazione reale: prisma, cella termica e scambio tra due cubi.',detailEn:'Each actual rotation: prism, thermal cell and an exchange between two cubes.'}),
    13:Object.freeze({id:'tidal-well',it:'Pozzo di marea',en:'Tidal well',detailIt:'A ogni rotazione reale: coppia di buchi nero e bianco, più una cella termica.',detailEn:'Each actual rotation: paired black and white holes, plus a thermal cell.'})
});
export function signatureEncounter(type,phase,campaignId){
    const echo=ECHO_STAGES[ECHO_CAMPAIGN_IDS.indexOf(campaignId)];
    if(echo&&type==='transit'&&phase===1)return Object.values(chambers).find(c=>c.id===echo.chamber);
    return signatureCampaign(campaignId)&&type==='transit'&&Object.hasOwn(chambers,phase)?chambers[phase]:null;
}
// Desired positions in the CURRENT visual gravity frame. Find nearest
// available interior cell, deterministic row/column tie-break. Never occupy
// a wall, a cube, the entry row or a permanent relic/anomaly field.
// A paired hole pattern is atomic; if fewer than two cells are available,
// skip both. No retry loop or hidden RNG when geometry is saturated.
export function planSignaturePulse(chamber,blocks,angle,permanent=[]){
    const fields=permanent.map(f=>({...f}));
    const free=()=>{
        const result=[];
        for(let vr=1;vr<5;vr++)for(let vc=0;vc<5;vc++){
            const cell=mapVisualToBoardCoords(vc,vr,angle);
            if(!blocks.some(b=>!b.isDestroyed&&b.r===cell.r&&b.c===cell.c)&&!fields.some(f=>f.r===cell.r&&f.c===cell.c))result.push({vr,vc,cell});
        }
        return result;
    };
    const place=(type,vr,vc)=>{
        const chosen=free().sort((a,b)=>Math.abs(a.vr-vr)+Math.abs(a.vc-vc)-Math.abs(b.vr-vr)-Math.abs(b.vc-vc)||a.vr-b.vr||a.vc-b.vc)[0];
        if(chosen)fields.push({type,...chosen.cell});
    };
    let instant=null;
    switch(chamber?.id){
        case 'crucible':place('hotzone',3,1);place('hotzone',3,3);place('corrosive',2,2);break;
        case 'interference-chamber':place('prism',2,2);place('hotzone',3,2);instant='portal';break;
        case 'tidal-well':
            if(free().length>=2){place('blackhole',2,1);place('whitehole',2,3);}
            place('hotzone',3,2);break;
        default:throw Error('Unknown signature chamber');
    }
    return {fields,instant};
}
