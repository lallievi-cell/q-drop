// GDD §5 optional boss missions: one +10G reward, frozen at portal.
import {wallDestructionPolicy} from './economyRelics.js';
import {count} from './rules.js';
import {sectorMission,sectorMissionAction} from './sectorMissions.js';
const definitions={
    parallax:[3,'Cattura fari','Capture beacons'],
    gatekeeper:[4,'Corsie diverse','Distinct lanes'],
    kinetic:[2,'Rotazioni produttive','Productive rotations'],
    entropic:[2,'Fusioni senza riserva','Fusions without reserve'],
    petrifying:[2,'Muri distrutti','Walls destroyed'],
    photonic:[2,'Energia all’estrazione','Energy at extraction'],
    event_horizon:[2,'Fusioni vicino al centro','Fusions near center'],
    seismic:[2,'Lanci con cascate','Launches with cascades'],
    mutant:[1,'Crea un cubo ≥4','Create a cube ≥4']
};
export const bossMission=id=>Object.hasOwn(definitions,id)?{id,target:definitions[id][0],it:definitions[id][1],en:definitions[id][2],gold:10,atExtraction:id==='photonic'}:null;
export const encounterMission=c=>bossMission(c.anomalyId)??sectorMission(c.type,c.phase,c.campaignId);
const actionToken=(token,phase,maxRevision)=>{const match=typeof token==='string'&&token.match(/^p(\d+):a(\d+)(?::f(\d+))?$/);return Boolean(match&&Number(match[1])===phase&&count(Number(match[2]))&&Number(match[2])>=2&&Number(match[2])<=maxRevision&&(!match[3]||count(Number(match[3]))&&Number(match[3])<=640));};
export function validBossProgress(e){
    const m=encounterMission(e.contract),p=e.bossProgress;
    if(!Array.isArray(p)||new Set(p).size!==p.length)return false;
    if(!m||m.atExtraction)return p.length===0;
    if(p.length>m.target)return false;
    if(sectorMission(e.contract.type,e.contract.phase,e.contract.campaignId)&&e.mission!==(p.length===m.target))return false;
    const max=e.portal?Number(e.portal.openedAtAction.split(':a')[1]):e.revision;
    return p.every(token=>m.id==='gatekeeper'?Number.isInteger(token)&&token>=0&&token<5:
        m.id==='petrifying'?typeof token==='string'&&token.length>0&&token.length<=120&&[...token].every(c=>c.charCodeAt(0)>=32):
        actionToken(token,e.contract.phase,max));
}
// Journal, not UI or a resolver-supplied boolean, determines progress.
// Gate uses only the primary accepted lane. Wall identity is distinct.
// Cascades mean >=2 distinct resolution waves in the same paid launch.
// Horizon uses actual pre-fusion member coordinates, Manhattan distance 1
// from center (or center itself when protected by Controlled Paradox).
export function advanceBossProgress(e,command,events,actionId){
    const m=encounterMission(e.contract),old=e.bossProgress;
    if(!m||m.atExtraction||e.portal||!['launch','gadget'].includes(command.kind)||old.length===m.target)return [...old];
    const fusion=events.filter(q=>q.type==='fusion'),launch=command.kind==='launch';
    let tokens=[];
    switch(m.id){
        case 'forge-anneal':case 'probability-interference':case 'entropy-distortion':if(launch&&sectorMissionAction(m,events))tokens=[actionId];break;
        case 'parallax':if(launch&&events.some(q=>q.type==='beacon'))tokens=[actionId];break;
        case 'gatekeeper':if(launch)tokens=[command.lane];break;
        case 'fracture-turn':case 'kinetic':if(launch&&events.some(q=>q.type==='rotation'&&Number.isFinite(q.delta)&&q.delta%360!==0)&&fusion.some(q=>q.rotation===true))tokens=[actionId];break;
        case 'entropic':tokens=fusion.map((q,i)=>actionId+':f'+i);break;
        case 'petrifying':tokens=events.filter(q=>q.type==='wall-destroyed'&&wallDestructionPolicy(q.source,{kind:command.kind}).crusher).map(q=>q.id);break;
        case 'event_horizon':tokens=fusion.flatMap((q,i)=>Array.isArray(q.cells)&&q.cells.some(c=>Math.abs(c.r-2)+Math.abs(c.c-2)<=1)?[actionId+':f'+i]:[]);break;
        case 'seismic':if(launch&&new Set(fusion.map(q=>q.wave)).size>=2)tokens=[actionId];break;
        case 'mutant':if(fusion.some(q=>count(q.resultValue)&&q.resultValue>=4))tokens=[actionId];break;
    }
    return [...new Set([...old,...tokens])].slice(0,m.target);
}
export function projectBossMission(e){
    const m=bossMission(e.contract.anomalyId);
    if(!m)return null;
    const progress=m.atExtraction?Math.min(m.target,e.energy.current):e.bossProgress.length;
    return {...m,progress,complete:m.atExtraction?['shop','victory'].includes(e.status)&&e.mission:e.mission,
        locked:!m.atExtraction&&Boolean(e.portal)};
}
