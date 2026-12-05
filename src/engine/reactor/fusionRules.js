// Explicitly admitted Reactor fusion modifiers. Shared V1 candidate finder
// owns geometry, Joker matching, minimum-group precedence and precision.
// V2 controls score and bounded side effects separately.
import {findFusions,findSequentialFusions} from '../fusions';
import {selectNonOverlappingFusions} from '../turnRules';
import {getBlockBaseValuePoints} from '../scoring';
import {buildGrid} from '../grid';
import {thermalFusion} from './terrain.js';
import {standardFusionPercent,STANDARD_CONFIGURATION} from './coreLoadout.js';
const level=(relics,id)=>relics.find(r=>r.id===id)?.level??0;
const allowed=new Set(['discount','critical_mass','permafrost','diagonal','mobius_strip','assimilation','sequencer']);
export function reactorFusions(blocks,dir,relics,fields,precision,context={}){
    const active=relics.filter(r=>allowed.has(r.id));
    const candidates=[...findFusions(blocks,dir,active,fields,precision,{strictAssimilation:true,annotateParadox:false}),
        ...findSequentialFusions(blocks,active,fields,{allCandidates:true})];
    // Deterministic greedy priority, not an optimal global packing search.
    // Use the exact same group-local score as the resolver, including heat,
    // frost, diagonal and paradox. Stable ties retain canonical candidate order.
    const legal=candidates.filter(f=>{
        if(!f.isAssimilation)return true;
        const values=f.group.filter(b=>b.val>0).map(b=>b.val);
        const max=Math.max(...values),min=Math.min(...values),gap=level(relics,'assimilation')===1?1:2;
        return max>=6&&max<10&&max===f.val&&max-min<=gap;
    });
    const scores=new Map(legal.map(f=>[f,scoreFusion(f,relics,fields,context).points]));
    return selectNonOverlappingFusions(legal,f=>scores.get(f));
}
export function fusionGroupFactor(f){
    if(f.isSequential)return {3:1.5,4:3,5:5}[f.length];
    if(f.isAssimilation)return .5;
    const n=f.group.length;return n>=6?3:n===5?2:n===4?1.5:1;
}
export function fusionModifiers(f,relics){
    const critical=level(relics,'critical_mass'),discount=level(relics,'discount'),frost=level(relics,'permafrost');
    const diagonal=level(relics,'diagonal'),mobius=level(relics,'mobius_strip');
    const arch=level(relics,'architect'),center=f.center;
    const outerRow=center.r===0||center.r===4,outerCol=center.c===0||center.c===4;
    const position=arch&&outerRow&&outerCol?'corner':arch>=2&&(outerRow||outerCol)?'edge':null;
    const archFactor=position==='corner'?3:position==='edge'?(arch===3?2:1.5):1;
    const sniperTriple=level(relics,'sniper')===3&&f.group.some(b=>b.isSniperPromoted);
    const thawed=f.group.filter(b=>b.isFrozen);
    const sources=[];
    if(discount&&f.val<=discount&&f.group.length<3+Number(critical>0))sources.push('discount');
    if(critical)sources.push('critical_mass');
    if(frost&&thawed.length)sources.push('permafrost');
    if(diagonal&&f.isDiagonal)sources.push('diagonal');
    if(mobius&&f.isParadox)sources.push('mobius_strip');
    if(f.isSequential)sources.push('sequencer');
    if(f.isAssimilation)sources.push('assimilation');
    if(position)sources.push('architect');
    if(sniperTriple)sources.push('sniper');
    return {factor:(critical===1?2:critical>=2?3:1)*(frost>=2&&thawed.length?2:1)*(diagonal>=2&&f.isDiagonal?2:1)*(mobius===3&&f.isParadox?3:1)*archFactor*(sniperTriple?3:1),
        position,archFactor,sniperTriple,
        diagonalGold:diagonal>=2&&f.isDiagonal,paradox:mobius>0&&f.isParadox,paradoxTriple:mobius===3&&f.isParadox,
        promotion:arch===3&&position==='corner'?3:critical===3?2:1,thawed,sources,refreeze:frost===3&&thawed.length>0};
}


// One authoritative group score. The wave multiplier and combo are fixed
// before candidate selection; later side effects cannot alter priority.
export function scoreFusion(f,relics,fields,{combo=1,multiplier=1,rotationFactor=1,entangledPairs=[],configurationId=STANDARD_CONFIGURATION,wave=1,rotation=false}={}){
    const rules=fusionModifiers(f,relics),heat=thermalFusion(f.group,fields);
    // Equal-value portal partners must both participate in a genuine group.
    // Multiple pairs within one fusion never stack this factor.
    const groupIds=new Set(f.group.map(b=>b.id));
    const entangled=level(relics,'entanglement')>=2&&entangledPairs.some(pair=>pair.every(id=>groupIds.has(id)));
    if(entangled){rules.factor*=2;rules.sources.push('entanglement');}
    const basePoints=Math.floor(getBlockBaseValuePoints(f.val)*f.group.length*fusionGroupFactor(f)*combo*rotationFactor*multiplier*rules.factor)*heat.factor;
    const configurationPercent=standardFusionPercent(configurationId,f,wave,rotation);
    const points=configurationPercent===100?basePoints:Math.floor(basePoints*configurationPercent/100);
    return {points,rules,heat,configurationPercent};
}

// Axes are board-space, exactly as V1; one wrapped cell appears only once.
export function wrappedCell(r,c,mobius){
    if(mobius>=1)c=(c%5+5)%5;
    if(mobius>=2)r=(r%5+5)%5;
    return r>=0&&r<5&&c>=0&&c<5?{r,c}:null;
}
export function fusionWalls(group,blocks,grid,mobius,paradoxTriple){
    const walls=new Map();
    const add=b=>{if(b&&b.val<0&&!b.isDestroyed)walls.set(b.id,b);};
    for(const block of group)for(const [dr,dc] of [[0,1],[0,-1],[1,0],[-1,0]]){
        const cell=wrappedCell(block.r+dr,block.c+dc,mobius);
        if(cell)add(grid[cell.r]?.[cell.c]);
    }
    if(paradoxTriple)for(const b of blocks)add(b);
    return [...walls.values()];
}
export function singularityArea(blocks,center,mobius){
    const cells=new Set();
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
        const cell=wrappedCell(center.r+dr,center.c+dc,mobius);
        if(cell)cells.add(cell.r+':'+cell.c);
    }
    return blocks.filter(b=>!b.isDestroyed&&(cells.has(b.r+':'+b.c)||b.val===-1));
}
// Only gold generated by the actual group itself, not unrelated contact,
// rotation, other groups, or preexisting wallet. Separate phase cap.
export function diagonalBonus(baseGold,credited){return Math.min(baseGold,Math.max(0,20-credited));}


// Single pre-fusion pass after the paid drop, no wrap, no recursion.
// Only numeric 1/2 prey; wall, Joker and environmental fields are not
// consumed and no wall/score/gold/fragment reward is implied.
export function assimilationPrey(blocks,dir){
    const vector={down:[1,0],up:[-1,0],right:[0,1],left:[0,-1]}[dir];
    if(!vector)return [];
    const grid=buildGrid(blocks),prey=new Map();
    for(const predator of blocks){
        if(predator.isDestroyed||predator.val<8)continue;
        const target=grid[predator.r+vector[0]]?.[predator.c+vector[1]];
        if(target&&(target.val===1||target.val===2))prey.set(target.id,target);
    }
    return [...prey.values()];
}
