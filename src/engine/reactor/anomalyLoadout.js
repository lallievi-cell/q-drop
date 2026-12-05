// Explicit internal P3 admission. The final two-choice seeded boss graph
// belongs to M4/M5; do not silently substitute an unimplemented anomaly.
import {reactorCoreRules} from './coreLoadout.js';
export const PILOT_BOSS_ANOMALIES=Object.freeze(['kinetic','photonic','parallax','gatekeeper','entropic','petrifying']);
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
