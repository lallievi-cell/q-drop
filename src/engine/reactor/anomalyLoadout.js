// Explicit internal P3 admission. The final two-choice seeded boss graph
// belongs to M4/M5; do not silently substitute an unimplemented anomaly.
import {reactorCoreRules} from './coreLoadout.js';
export const PILOT_BOSS_ANOMALIES=Object.freeze(['kinetic','photonic','parallax','gatekeeper']);
export function navigationModeFor(configurationId,anomalyId){
    const cartographer=reactorCoreRules(configurationId).coreId==='core_cartographer';
    if(anomalyId==='parallax')return 'parallax';
    if(anomalyId==='gatekeeper')return cartographer?'gatekeeper_beacon':'gatekeeper';
    return cartographer?'beacon':null;
}
