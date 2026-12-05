import {generateSectorGraph,availableNodes,isAdjacent} from './atlasGraph';
import {sectorForPhase,themeForSector} from './atlasCatalog';

// Presentation-only projection. Future boss identities are never rolled here.
export function buildAtlasView(route,quarryFeasible=false){
    if(route?.mode!=='expedition'||route.status!=='shop')return null;
    const phase=route.activeNode.p,next=phase+1,sector=sectorForPhase(next);
    const graph=generateSectorGraph(route.seed,sector);
    const cross=sectorForPhase(phase)!==sector;
    const rows=cross?[[route.activeNode],...graph.rows]:graph.rows;
    const available=new Map(availableNodes({seed:route.seed,phase,currentId:route.activeNode.id,quarryFeasible}).map(n=>[n.id,n]));
    const visited=new Map(route.history.map(n=>[n.p,n]));
    const mapped=rows.map((row,index)=>row.map(n=>{
        const current=n.id===route.activeNode.id,done=visited.get(n.p);
        const choice=available.get(n.id);
        const anomalyId=n.type==='boss'?(done?.bossIds?.[n.slot]??(n.p===next?route.bossOffer?.ids[n.slot]:null)):null;
        const status=current?'current':n.p<=phase?(done?.id===n.id?'visited':'excluded'):n.p===next?(choice?.available?'available':'blocked'):'future';
        return {...n,anomalyId,status,reason:choice?.reason??null,x:n.type==='boss'&&row.length>1?(n.slot===0?36:78):n.lane===-1?23:n.lane===1?85:54,y:(index+.5)*100/rows.length};
    }));
    const nodes=mapped.flat(),edges=[];
    for(let i=1;i<mapped.length;i++)for(const from of mapped[i-1])for(const to of mapped[i]){
        if(!isAdjacent(from,to))continue;
        const passed=['current','visited'].includes(from.status)&&['current','visited'].includes(to.status);
        const reachable=from.status==='current'&&to.status==='available';
        const future=from.p>=next&&!['blocked','excluded'].includes(from.status)&&to.status==='future';
        edges.push({from:from.id,to:to.id,x1:from.x,y1:from.y,x2:to.x,y2:to.y,status:passed?'visited':reachable?'available':future?'future':'excluded'});
    }
    return {sector,theme:themeForSector(sector),phase,next,rows:mapped,nodes,edges};
}
