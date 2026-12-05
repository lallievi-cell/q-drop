// Restricted field adapter: only explicitly admitted mechanics.
// Coordinates are board-space, not screen-space. No permanent field until
// Thermal Core and Event Horizon contracts are implemented.
const types=new Set(['hotzone','stasis','nebula','corrosive','blackhole']);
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
export const contactFlags=Object.freeze(['isMutated','isCorroded']);
export function cleanTerrainBlock({id,r,c,val,isFrozen,isMutated,isCorroded}){
    return {id,r,c,val,isFrozen:Boolean(isFrozen),...(isMutated?{isMutated:true}:{}),...(isCorroded?{isCorroded:true}:{})};
}
