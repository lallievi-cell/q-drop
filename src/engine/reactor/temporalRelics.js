// Shared approved cadence descriptor: Kinetic and Time Warp override
// natural intervals; the alternating index advances only on a natural auto turn.
import {rotationInterval as coreInterval} from '../coreRules';
import {reactorCoreRules} from './coreLoadout.js';
export function rotationDescriptor(relics,anomalyId,configurationId,intervalIndex=0){
    return coreInterval(reactorCoreRules(configurationId),relics,anomalyId?{id:anomalyId}:null,intervalIndex);
}
export function rotationInterval(relics,anomalyId,configurationId,intervalIndex=0){
    return rotationDescriptor(relics,anomalyId,configurationId,intervalIndex).moves;
}
export function advancesPendulum(configurationId,descriptor,manual){
    return reactorCoreRules(configurationId).alternatingInterval&&!descriptor.overridden&&!manual;
}
export const eclipseInterval=level=>[0,10,7,7][level];
export function eclipseDue(level,launches){
    const interval=eclipseInterval(level);
    return interval>0&&launches>0&&launches%interval===0;
}
// Original lowest-positive selection. III never downgrades a cube or
// wastes randomness on an unchanged high-value board.
export function eclipseTarget(blocks,level,rng){
    if(!level)return null;
    const candidates=blocks.filter(b=>!b.isDestroyed&&b.val>0&&(level!==3||b.val<3));
    if(!candidates.length)return null;
    const min=Math.min(...candidates.map(b=>b.val));
    const pool=candidates.filter(b=>b.val===min).sort((a,b)=>a.r-b.r||a.c-b.c||a.id.localeCompare(b.id));
    return pool[Math.floor(rng()*pool.length)];
}

// The resolver, journal command validator and commit guard must agree on
// the pre-action snapshot. The final paused launch is still paused.
export function requiresManualRotation(board,relics){
    return board.stasisLaunches===0&&board.rotationRemaining===1&&relics.some(r=>r.id==='giroscopio'&&r.level===3);
}

// Drift is a single +/-90 choice at the first natural turn. Existing
// Gyroscope III takes priority (all directions); forced inversion and
// cadence overrides suppress the Drift prompt, not the mission.
export function driftChoice(s){
    const b=s.board;
    return s.encounter.contract.type==='drift'&&!b.driftUsed&&!b.stasisLaunches&&b.rotationRemaining===1&&
        reactorCoreRules(s.configurationId).rotationDelta==null&&
        !rotationDescriptor(s.relics,s.encounter.contract.anomalyId,s.configurationId,b.intervalIndex).overridden&&
        !requiresManualRotation(b,s.relics);
}
export function rotationOptions(s){
    if(requiresManualRotation(s.board,s.relics))return ['up','left','down','right'];
    return driftChoice(s)?['down','right','up','left'].filter(d=>Math.abs(manualRotationDelta(s.board.angle,d))===90):[];
}
// Absolute manual direction uses the shortest signed turn, with +180 tie.
export function manualRotationDelta(angle,direction){
    const directions={down:0,right:90,up:180,left:270};
    if(!Object.hasOwn(directions,direction))throw new RangeError('Invalid manual direction');
    let delta=directions[direction]-((angle%360+360)%360);
    if(delta>180)delta-=360;if(delta<=-180)delta+=360;
    return delta;
}
