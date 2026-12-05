// Restricted field adapter: only explicitly admitted mechanics.
// Coordinates are board-space, not screen-space. Permanent thermal fields
// are derived from owned relic level and the active boss.
import {shuffleArray} from '../prng';
import {campaignPhase,campaignDifficultyPhase,P14_SECTOR_CAMPAIGN_ID} from './campaignLayout.js';
const types=new Set(['hotzone','stasis','nebula','corrosive','blackhole','prism','repulsor','whitehole']);
const coord=n=>Number.isInteger(n)&&n>=0&&n<5;
export function validTerrain(fields){
    if(!Array.isArray(fields)||fields.length>25)return false;
    const cells=new Set();
    for(const f of fields){
        if(!f||Object.getPrototypeOf(f)!==Object.prototype||Object.keys(f).length!==3||
            !Object.hasOwn(f,'type')||!Object.hasOwn(f,'r')||!Object.hasOwn(f,'c')||
            !types.has(f.type)||!coord(f.r)||!coord(f.c))return false;
        const key=f.r+':'+f.c;if(cells.has(key))return false;cells.add(key);
    }
    return true;
}
export function thermalFusion(group,fields){
    const cells=group.filter(b=>fields.some(f=>f.type==='hotzone'&&f.r===b.r&&f.c===b.c))
        .map(({r,c})=>({r,c}));
    return {factor:1+4*cells.length,gold:10*cells.length,cells};
}
// Original positive-field frequency and counts across the full phase ladder.
// Reactor uses a dedicated deterministic terrain stream. The runtime maps
// physical encounters to reference difficulty anchors before calling this.
export function permanentThermal(level){
    if(!level)return [];
    return [[2,2],...(level===3?[[0,0],[0,4],[4,0],[4,4]]:[])].map(([r,c])=>({type:'hotzone',r,c}));
}
// Anomaly center takes precedence over thermal center; corners remain owned.
export function permanentFields(level,anomalyId){
    const thermal=permanentThermal(level);
    return anomalyId==='event_horizon'?[{type:'blackhole',r:2,c:2},...thermal.filter(f=>f.r!==2||f.c!==2)]:thermal;
}
export const thermalCap=level=>[0,30,50,70][level];
export function thermalReward(heat,level,credited,{opening=false}={}){
    const permanent=permanentThermal(level);
    let normal=0,raw=0;
    for(const cell of heat.cells){
        if(permanent.some(f=>f.r===cell.r&&f.c===cell.c))raw+=level>=2&&cell.r===2&&cell.c===2?20:10;
        else normal+=10;
    }
    const relicGold=opening?0:Math.min(raw,Math.max(0,thermalCap(level)-credited));
    return {gold:normal+relicGold,relicGold,heatedByRelic:raw>0};
}
export function terrainSchedule(phase){
    const thermalChance=Number.isInteger(phase)&&phase>=2?(phase>=10?.95:phase>=6?.8:.6):0;
    return {thermalChance,thermalCount:thermalChance?(phase>=9?4:phase>=6?3:phase>=3?2:1):0,
        malusChance:phase<4?0:phase>=10?.8:phase>=6?.6:.4,
        malusPool:phase<4?[]:phase>=10?['ice','nebula','blackhole','portal','corrosive','stasis','whitehole','prism','repulsor']:
            phase>=6?['ice','ice','nebula','blackhole','portal','corrosive','stasis']:['ice','corrosive','stasis'],
        freezeCount:phase>=10?3:phase>=6?2:1};
}
// Sector A: a distinct environmental ecology, not a second board engine.
// Bosses keep the original schedule; their anomaly/mission is the signature.
// Only ordinary encounters in this immutable campaign opt in. Permanent
// relic/anomaly cells still take precedence and saturated boards defer spawns.
export function campaignTerrainSchedule(phase,campaignId){
    const row=campaignPhase(phase,campaignId),base=terrainSchedule(campaignDifficultyPhase(phase,campaignId));
    if(campaignId!==P14_SECTOR_CAMPAIGN_ID||row.boss||row.sector==='fracture')return base;
    if(row.sector==='forge')return {...base,thermalChance:1,thermalCount:Math.max(2,base.thermalCount),
        malusPool:['ice','corrosive','corrosive','stasis']};
    if(row.sector==='probability')return {...base,malusChance:.65,
        malusPool:['ice','nebula','nebula','blackhole','portal','portal','corrosive','stasis','prism','prism']};
    return {...base,malusPool:['ice','nebula','blackhole','blackhole','portal','corrosive','stasis','whitehole','whitehole','prism','repulsor','repulsor']};
}
export function planThermalFields(blocks,phase,rng,permanent=[],schedule=terrainSchedule(phase)){
    const result=permanent.map(f=>({...f})),{thermalChance,thermalCount}=schedule;
    if(!thermalChance||rng()>=thermalChance)return result;
    const occupied=new Set(blocks.filter(b=>!b.isDestroyed).map(b=>b.r+':'+b.c));
    for(let i=0;i<thermalCount;i++){
        const free=[];
        for(let r=0;r<5;r++)for(let c=0;c<5;c++){
            if(!occupied.has(r+':'+c)&&!result.some(f=>f.r===r&&f.c===c))free.push({r,c});
        }
        if(!free.length)break;
        const near=free.filter(f=>blocks.some(b=>!b.isDestroyed&&b.val!==0&&Math.abs(b.r-f.r)+Math.abs(b.c-f.c)===1));
        const pool=near.length?near:free;
        result.push({type:'hotzone',...pool[Math.floor(rng()*pool.length)]});
    }
    return result;
}

// Canonical contact flags survive ordinary settling, rotation, hold,
// administrative purge and phase cleanup for the lifetime of that cube.
// Omit false flags so untouched legacy-style blocks keep their compact shape.
export const contactFlags=Object.freeze(['isMutated','isCorroded','isPrismed','isSniperPromoted']);
export function cleanTerrainBlock({id,r,c,val,isFrozen,isMutated,isCorroded,isPrismed,isSniperPromoted,parallaxFrost}){
    return {id,r,c,val,isFrozen:Boolean(isFrozen),...(isMutated?{isMutated:true}:{}),...(isCorroded?{isCorroded:true}:{}),...(isPrismed?{isPrismed:true}:{}),...(isSniperPromoted?{isSniperPromoted:true}:{}),...(isFrozen&&Number.isSafeInteger(parallaxFrost)?{parallaxFrost}:{})};
}


// Legacy white holes emit once at rotation, before the old terrain expires.
// Stable board-space order; never place two cubes in the same cell.
// IDs are action-derived rather than Date.now, with the original 60/40 value draw.
export function emitWhiteHoles(blocks,fields,rng,actionId){
    const events=[];
    for(const [index,field] of fields.entries()){
        if(field.type!=='whitehole')continue;
        const to=[[-1,0],[1,0],[0,-1],[0,1]].map(([dr,dc])=>({r:field.r+dr,c:field.c+dc}))
            .find(c=>coord(c.r)&&coord(c.c)&&!blocks.some(b=>!b.isDestroyed&&b.r===c.r&&b.c===c.c));
        if(!to)continue;
        const id='reactor-'+actionId.replaceAll(':','-')+'-wh-'+index;
        if(blocks.some(b=>b.id===id))throw Error('Duplicate white hole ID');
        const value=rng()<.6?1:2;
        blocks.push({id,...to,val:value,isFrozen:false});
        events.push({type:'emission',...to,values:{from:{r:field.r,c:field.c},value},id});
    }
    return events;
}
// The original portal is a rotation-triggered exchange, not persistent
// teleport pads. Ice and portal are explicit one-shot fixture intents.
export function resolveInstantTerrain(blocks,type,phase,rng,entanglement=0){
    const candidates=blocks.filter(b=>!b.isDestroyed&&b.val>0&&(type!=='ice'||!b.isFrozen));
    if(type==='portal'&&candidates.length>=2){
        const shuffled=shuffleArray(candidates,rng),events=[];
        for(let i=0;i<(entanglement===3?2:1)&&shuffled.length>=2;i++){
            const a=shuffled.shift(),b=shuffled.shift();
            const from={r:a.r,c:a.c},to={r:b.r,c:b.c},equal=a.val===b.val;
            if(entanglement){a.val=Math.min(10,a.val+1);b.val=Math.min(10,b.val+1);}
            Object.assign(a,to);Object.assign(b,from);
            events.push({type:'exchange',...from,values:{toR:to.r,toC:to.c,...(entanglement?{relic:'entanglement',promoted:[a.val,b.val]}:{})},ids:[a.id,b.id],...(entanglement>=2&&equal?{equalPair:true}:{})});
        }
        return events;
    }
    if(type==='ice'&&candidates.length){
        return shuffleArray(candidates,rng).slice(0,terrainSchedule(phase).freezeCount).map(b=>{
            b.isFrozen=true;return {type:'freeze',r:b.r,c:b.c,values:{value:b.val},id:b.id};
        });
    }
    return [];
}


// Normal terrain is planned only after actual rotation and physical settling.
// Distinct free board cells, no mutation of the input, no wall overlap.
// Phase thresholds and probabilities are the original V1 ones.
export function planTerrain(blocks,phase,rng,permanent=[],schedule=terrainSchedule(phase)){
    const fields=planThermalFields(blocks,phase,rng,permanent,schedule);
    const {malusChance,malusPool:pool}=schedule;
    if(!malusChance||rng()>=malusChance)return {fields,instant:null};
    const type=pool[Math.floor(rng()*pool.length)];
    if(type==='ice'||type==='portal')return {fields,instant:type};
    const free=[];
    for(let r=0;r<5;r++)for(let c=0;c<5;c++){
        if(!blocks.some(b=>!b.isDestroyed&&b.r===r&&b.c===c)&&!fields.some(b=>b.r===r&&b.c===c))free.push({r,c});
    }
    if(free.length)fields.push({type,...free[Math.floor(rng()*free.length)]});
    return {fields,instant:null};
}
// Action-independent randomness: reserve, gadget, restore, rendering and
// market never reroll terrain. A rotation at a given phase launch count
// has one canonical stream. The board may legitimately alter eligible cells.
export function terrainSeed(seed,phase,launchCount){
    return JSON.stringify(['reactor-terrain-v1',seed,phase,launchCount]);
}
