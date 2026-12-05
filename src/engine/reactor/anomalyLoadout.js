// Explicit internal P3 admission. The final two-choice seeded boss graph
// belongs to M4/M5; do not silently substitute an unimplemented anomaly.
import {reactorCoreRules} from './coreLoadout.js';
export const PILOT_BOSS_ANOMALIES=Object.freeze(['kinetic','photonic','parallax','gatekeeper','entropic','petrifying','event_horizon','seismic','mutant']);
export function navigationModeFor(configurationId,anomalyId){
    const cartographer=reactorCoreRules(configurationId).coreId==='core_cartographer';
    if(anomalyId==='parallax')return 'parallax';
    if(anomalyId==='gatekeeper')return cartographer?'gatekeeper_beacon':'gatekeeper';
    return cartographer?'beacon':null;
}

export const reserveAvailable=anomalyId=>anomalyId!=='entropic';
// V2 safety: never place a freshly generated wall on an entry cell or
// occupied floor field. Full/no-safe-cell boards defer the spawn, no RNG draw.
export function petrifyingCells(blocks,fields,dir){
    const cells=[];
    for(let r=0;r<5;r++)for(let c=0;c<5;c++){
        const entry=dir==='down'?r===0:dir==='up'?r===4:dir==='right'?c===0:c===4;
        if(!entry&&!blocks.some(b=>!b.isDestroyed&&b.r===r&&b.c===c)&&!fields.some(f=>f.r===r&&f.c===c))cells.push({r,c});
    }
    return cells;
}

// Original V1 draw order: choose a movable cube first, then an empty
// orthogonal neighbor. An isolated selected cube does not get a reroll.
export function seismicShift(blocks,rng){
    const candidates=blocks.filter(b=>!b.isDestroyed&&b.val>0&&!b.isFrozen);
    if(!candidates.length)return null;
    const target=candidates[Math.floor(rng()*candidates.length)];
    const neighbors=[[0,-1],[0,1],[-1,0],[1,0]].map(([dr,dc])=>({r:target.r+dr,c:target.c+dc})).filter(p=>p.r>=0&&p.r<5&&p.c>=0&&p.c<5&&!blocks.some(b=>!b.isDestroyed&&b.r===p.r&&b.c===p.c));
    if(!neighbors.length)return null;
    const from={r:target.r,c:target.c},to=neighbors[Math.floor(rng()*neighbors.length)];
    Object.assign(target,to);
    return {type:'seismic-shift',id:target.id,...from,values:{to,source:'seismic'}};
}
export function mutantDecay(blocks,rng){
    const numeric=blocks.filter(b=>!b.isDestroyed&&b.val>0);
    if(!numeric.length)return null;
    const max=Math.max(...numeric.map(b=>b.val)),candidates=numeric.filter(b=>b.val===max);
    const target=candidates[Math.floor(rng()*candidates.length)];
    const before=target.val;target.val--;
    if(!target.val)target.isDestroyed=true;
    return {type:'mutant-decay',id:target.id,r:target.r,c:target.c,values:{before,after:target.val,source:'mutant'}};
}
