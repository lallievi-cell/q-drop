// Read-only preflight presentation; derived from the canonical energy rules.
import {batteryRechargeBonus,campaignForId} from './campaignLayout.js';
export function batterySchedule(campaignId,level){
    const groups=[];
    for(const {phase} of campaignForId(campaignId).phases.slice(1)){
        const normal=batteryRechargeBonus(campaignId,phase,level),photonic=batteryRechargeBonus(campaignId,phase,level,true),last=groups.at(-1);
        if(last&&last.normal===normal&&last.photonic===photonic)last.to=phase;
        else groups.push({from:phase,to:phase,normal,photonic});
    }
    return groups.filter(g=>g.normal>0);
}
export function protocolSummary(p,campaignId,lang='en'){
    const it=lang==='it';
    if(p.control)return '+'+p.control+' '+(it?'cariche/fase':'charges/encounter');
    if(p.gold)return '+'+p.gold+' G';
    return '+'+p.energy+' E'+(batterySchedule(campaignId,p.energy).length?(it?' · ricarica progressiva':' · sustained recharge'):'');
}
export function protocolDetail(p,campaignId,lang='en'){
    const it=lang==='it';
    if(p.control)return it?'Ogni fase: Laser, oppure Joker per Caliber · limite 3 cariche.':'Each encounter: Laser, or Joker for Caliber · 3-charge cap.';
    if(p.gold)return it?'Oro iniziale · nessun bonus energia':'Starting gold · no energy boost';
    const groups=batterySchedule(campaignId,p.energy);
    return [it?'Fase 1':'Phase 1',...groups.map(g=>'P'+g.from+(g.from===g.to?'':'–'+g.to)+' +'+g.normal+' E (Photonic +'+g.photonic+')'),...(groups.length?['cap 48 E']:[])].join(' · ');
}
