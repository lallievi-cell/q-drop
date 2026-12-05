// Restricted field adapter: only explicitly admitted mechanics.
// Coordinates are board-space, not screen-space. No permanent field until
// Thermal Core and Event Horizon contracts are implemented.
import {shuffleArray} from '../prng';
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
// Original phase 2/3 positive-field generation, isolated candidate.
// Caller supplies a dedicated deterministic RNG. Not wired to ordinary
// preview play: existing browser seeds and economy stay unchanged until QA.
export function planThermalFields(blocks,phase,rng){
    if(![2,3].includes(phase)||rng()>=.6)return [];
    const result=[];
    const occupied=new Set(blocks.filter(b=>!b.isDestroyed).map(b=>b.r+':'+b.c));
    for(let i=0;i<(phase===3?2:1);i++){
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
export const contactFlags=Object.freeze(['isMutated','isCorroded','isPrismed']);
export function cleanTerrainBlock({id,r,c,val,isFrozen,isMutated,isCorroded,isPrismed}){
    return {id,r,c,val,isFrozen:Boolean(isFrozen),...(isMutated?{isMutated:true}:{}),...(isCorroded?{isCorroded:true}:{}),...(isPrismed?{isPrismed:true}:{})};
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
export function resolveInstantTerrain(blocks,type,phase,rng){
    const candidates=blocks.filter(b=>!b.isDestroyed&&b.val>0&&(type!=='ice'||!b.isFrozen));
    if(type==='portal'&&candidates.length>=2){
        const [a,b]=shuffleArray(candidates,rng);
        const from={r:a.r,c:a.c},to={r:b.r,c:b.c};
        Object.assign(a,to);Object.assign(b,from);
        return [{type:'exchange',...from,values:{toR:to.r,toC:to.c},ids:[a.id,b.id]}];
    }
    if(type==='ice'&&candidates.length){
        return shuffleArray(candidates,rng).slice(0,phase>=10?3:phase>=6?2:1).map(b=>{
            b.isFrozen=true;return {type:'freeze',r:b.r,c:b.c,values:{value:b.val},id:b.id};
        });
    }
    return [];
}
