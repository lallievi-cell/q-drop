import { createSeededRng, hashSeed, shuffleArray } from './prng';
import { ATLAS_VERSION, LATERAL_TYPES, SECTOR_DEPTH, assertPhase, depthForPhase, sectorForPhase, themeForSector } from './atlasCatalog';

function phaseNodes(seed, p) {
    const sector = sectorForPhase(p), prefix = 'v1:s'+sector+':p'+p+':';
    if (depthForPhase(p) === SECTOR_DEPTH) {
        return [0,1].map(slot => Object.freeze({id:prefix+'b'+slot,p,type:'boss',slot,lane:null}));
    }
    const node=(lane,type)=>Object.freeze({id:prefix+'l'+lane,p,type,lane,slot:null});
    if (p===1) return [node(0,'transit')];
    const rng=createSeededRng(hashSeed(JSON.stringify(['qdrop-atlas',ATLAS_VERSION,seed,sector,p])));
    const [left,right]=shuffleArray(LATERAL_TYPES,rng);
    return p===4 ? [node(-1,'quarry'),node(0,'transit'),node(1,left)]
        : [node(-1,left),node(0,'transit'),node(1,right)];
}

// Only use with validated canonical nodes. Cross-sector edges always leave a boss.
export function isAdjacent(from,to) {
    if(!from||!to||to.p!==from.p+1) return false;
    if(from.p===1||from.type==='boss'||to.type==='boss') return true;
    return Number.isInteger(from.lane)&&Number.isInteger(to.lane)&&Math.abs(to.lane-from.lane)<=1;
}
export function generateSectorGraph(seed,sector,version=ATLAS_VERSION) {
    if(version!==ATLAS_VERSION) throw new RangeError('Unsupported atlas version');
    if(typeof seed!=='string'||!seed.trim()||seed.length>32) throw new RangeError('Invalid run seed');
    if(!Number.isSafeInteger(sector)||sector<1) throw new RangeError('Invalid sector');
    const end=assertPhase(sector*SECTOR_DEPTH);
    const rows=Object.freeze(Array.from({length:SECTOR_DEPTH},(_,i)=>Object.freeze(phaseNodes(seed,end-SECTOR_DEPTH+1+i))));
    const edges=[];
    for(let i=1;i<rows.length;i++) {
        for(const from of rows[i-1]) for(const to of rows[i]) if(isAdjacent(from,to)) edges.push(Object.freeze([from.id,to.id]));
    }
    return Object.freeze({version,sector,theme:themeForSector(sector),rows,edges:Object.freeze(edges)});
}
export function canonicalNode(seed,p,id,version=ATLAS_VERSION) {
    const graph=generateSectorGraph(seed,sectorForPhase(p),version);
    return graph.rows[depthForPhase(p)-1].find(n=>n.id===id)||null;
}
// Actual boss identities are installed from the legacy shop offer, never rolled here.
export function bindBossOffer(nodes,offer,allowedIds) {
    if(!Array.isArray(nodes)||nodes.length!==2||nodes.some(n=>n?.type!=='boss'||n.p!==nodes[0].p)||nodes[0].slot!==0||nodes[1].slot!==1) throw new RangeError('Invalid boss slots');
    if(!Array.isArray(offer)||offer.length!==2||new Set(offer).size!==2||offer.some(id=>typeof id!=='string'||!allowedIds?.includes(id))) throw new RangeError('Invalid boss offer');
    return Object.freeze(nodes.map(n=>Object.freeze({...n,anomalyId:offer[n.slot]})));
}
// No route state changes here. Cava is disabled unless an authoritative preview says yes.
export function availableNodes({seed,phase,currentId,quarryFeasible=false,version=ATLAS_VERSION}) {
    const current=canonicalNode(seed,phase,currentId,version);
    if(!current) throw new RangeError('Invalid current node');
    const next=assertPhase(phase+1);
    const graph=generateSectorGraph(seed,sectorForPhase(next),version);
    return Object.freeze(graph.rows[depthForPhase(next)-1].map(node=>{
        const adjacent=isAdjacent(current,node);
        const reason=!adjacent?'edge':node.type==='quarry'&&!quarryFeasible?'quarry-space':null;
        return Object.freeze({...node,available:reason===null,reason});
    }));
}
export function validateGraph(seed,graph) {
    try {
        const expected=generateSectorGraph(seed,graph.sector,graph.version);
        // Explicit schema comparison also rejects extra properties and reordered edges.
        return JSON.stringify(expected)===JSON.stringify(graph);
    } catch { return false; }
}
