import {settleEnergy,REFUND_SOURCES,validEnergy} from './energyLedger.js';
import {count,requireThat} from './rules.js';

// Translate real legacy engine observations into candidate V2 proposals.
// This is a shadow calculation, not a second board simulation and not
// permission to mutate a V1 turn. Evidence after the first boundary belongs
// to legacy shield recovery, not to the launch that triggered it.
export function shadowEnergy(energy,{kind,actionId,events}){
    requireThat(validEnergy(energy)&&Array.isArray(events),'Invalid shadow input');
    const end=events.findIndex(e=>e.type==='boundary');
    requireThat(end>=0,'Incomplete real engine resolution');
    const boundary=events[end];
    requireThat(count(boundary.phase)&&count(boundary.score)&&count(boundary.target)&&typeof boundary.hasGeometricEntry==='boolean','Invalid engine boundary');
    const before=events.slice(0,end),legacyOnly=before.filter(e=>e.type==='legacy-only-refund');
    const proposals=before.flatMap((e,i)=>{
        if(e.type!=='refund')return [];
        requireThat(Object.hasOwn(REFUND_SOURCES,e.sourceId),'Unknown engine refund');
        return [{sourceId:e.sourceId,actionId,eventId:'e'+String(i).padStart(4,'0'),amount:e.amount,eligible:e.eligible,level:e.level}];
    });
    const result=settleEnergy(energy,{actionId,kind,proposals});
    return {...result,boundary:{...boundary},legacyOnly,proposals,legacyShield:events.slice(end+1).some(e=>e.type==='legacy-shield')};
}
