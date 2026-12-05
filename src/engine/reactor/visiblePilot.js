// Diagnostic only. Uses the visible piece, reserve, terrain, legal lanes and
// first-wave fusion rules. Never calls the real resolver or draws future RNG.
import {getGravityDir} from '../grid';
import {reactorFusions,scoreFusion} from './fusionRules.js';
import {planSpecialLaunch} from './specialLaunch.js';
import {legalReactorLane,predictedSignalValue} from './navigation.js';
import {reserveAvailable} from './anomalyLoadout.js';
import {canActivate} from './gadgets.js';
import {supernovaTargets} from './rareRelics.js';
import {buildPartners} from './marketResearch.js';
const lanes=s=>[0,1,2,3,4].filter(l=>legalReactorLane(s.board,s.seed,s.encounter.contract.phase,l,s.relics));
const adjacent=(a,b)=>Math.abs(a.r-b.r)+Math.abs(a.c-b.c)===1;
export function visibleWave(s,lane,joker=false){
    const plan=planSpecialLaunch(s,lane,joker);
    if(!plan)return {rank:-1e6,points:0,cleared:0};
    const blocks=s.board.blocks.map(b=>({...b})),added=[],fields=s.board.fields;
    let setup=0;
    for(const [i,shot] of plan.shots.entries()){
        const p=shot.path;
        if(!p||p.absorbed){setup-=50;continue;}
        if(blocks.some(b=>b.r===p.r&&b.c===p.c))continue;
        const val=joker?0:predictedSignalValue(s,shot,plan.value,i),id='visible-pilot-'+i;
        const b={id,r:p.r,c:p.c,val,isFrozen:false};
        const matches=blocks.filter(x=>x.val>0&&(joker||x.val===val)&&!x.isFrozen&&adjacent(x,b));
        setup+=matches.length*10+Math.abs(p.r-shot.from.r)+Math.abs(p.c-shot.from.c);
        added.push(id);blocks.push(b);
    }
    const context={configurationId:s.configurationId,multiplier:s.board.runMultiplier};
    const groups=reactorFusions(blocks,getGravityDir(s.board.angle),s.relics,fields,null,context).fusions.filter(f=>f.group.some(b=>added.includes(b.id)));
    const points=groups.reduce((sum,f)=>sum+scoreFusion(f,s.relics,fields,context).points,0),cleared=groups.reduce((sum,f)=>sum+f.group.length-1,0);
    // Compare one visible wave; later gravity, random triggers and cascades
    // are intentionally not predicted. Large scores saturate logarithmically.
    return {points,cleared,rank:setup+Math.log1p(points)*12+cleared*9};
}
function best(s,joker=false){
    return lanes(s).map(lane=>({lane,...visibleWave(s,lane,joker)})).sort((a,b)=>b.rank-a.rank||a.lane-b.lane)[0];
}
export function chooseVisiblePilot(s,{allowReserve=true,portal=false}={}){
    const e=s.encounter,b=s.board,normal=best(s),rotation=null; // rotation is a separate journal prompt
    if(!normal)return portal?{kind:'extract'}:null;
    const reserve=allowReserve&&reserveAvailable(e.contract.anomalyId)&&b.reservedPiece!==null&&b.reservedPiece!==b.nextPiece?
        best({...s,board:{...b,nextPiece:b.reservedPiece}}):null;
    const joker=canActivate(s.gadgets,'dark_matter','launch')?best(s,true):null;
    const shot=joker&&joker.points>0&&joker.rank>normal.rank+8&&(!reserve||joker.rank>reserve.rank+8)?{...joker,joker:true}:normal;
    if(portal){
        // Never gamble on an invisible cascade: seek the actual displayed
        // bonus only when this one-wave estimate covers it and carry survives.
        if(e.portal.bonusEarned||e.energy.current<5||shot.points<e.portal.extraTarget-e.score)return {kind:'extract'};
    }else if(canActivate(s.gadgets,'disruptor','gadget')&&b.blocks.length>=10){
        const pressure=b.blocks.length>=18;
        const targets=b.blocks.map(target=>{
            const after={...s,board:{...b,blocks:b.blocks.filter(x=>x.id!==target.id)}};
            const candidate=best(after);
            const gain=(candidate?.rank??-100)-shot.rank;
            return {target,utility:gain+Number(target.val<0)*8+Number(pressure)*12};
        }).sort((a,b)=>b.utility-a.utility||a.target.r-b.target.r||a.target.c-b.target.c);
        const first=targets[0];
        if(first&&first.utility>=28)return {kind:'gadget',id:'disruptor',r:first.target.r,c:first.target.c};
    }
    if(!portal&&e.energy.current<=6&&canActivate(s.gadgets,'supernova','gadget')&&supernovaTargets(b.blocks).filter(x=>x.val>=4).length>=4)
        return {kind:'gadget',id:'supernova'};
    if(!portal&&reserve&&reserve.rank>shot.rank+8)return {kind:'reserve'};
    return {kind:'launch',lane:shot.lane,rotation,...(shot.joker?{joker:true}:{})};
}
const weights={multiplier:8,discount:9,metronomo:7,superconduttore:8,cascade_amp:7,thermal_core:6,recycler:6,condensatore:6,modular_interface:7,combustion_engine:6,diagonal:8,magnet:6};
export function choosePilotPurchase(s,offers){
    return [...offers].sort((a,b)=>{
        const value=o=>((weights[o.id]??3)+buildPartners(o.id,s.relics).length*3+Number(o.level>1)*3)/Math.sqrt(Math.max(1,o.price));
        return value(b)-value(a)||a.price-b.price||a.id.localeCompare(b.id);
    })[0];
}
export function choosePilotRoute(s,p){
    const crowded=s.board.blocks.length>=10;
    const routes=[...p.routeOffers].sort((a,b)=>{
        const merit=r=>r.target/r.startEnergy*(r.type==='shelter'&&crowded?.75:1)*(r.anomalyId==='photonic'?.65:1);
        return merit(a)-merit(b)||a.type.localeCompare(b.type);
    });
    const r=routes[0];if(!r)return null;
    const wall=s.board.blocks.filter(b=>b.val<0).sort((a,b)=>a.val-b.val)[0];
    const maintenance=r.type==='shelter'?(wall?[wall.id]:s.board.blocks.filter(b=>b.val>=1&&b.val<=2).slice(0,2).map(b=>b.id)):[];
    return {kind:'enter',type:r.type,maintenance,...(r.anomalyId?{anomalyId:r.anomalyId}:{})};
}

// Same board pilot, different visible market discipline. No inspection of the
// next seeded batch. One paid reroll maximum per workshop, only if a useful
// purchase remains affordable in principle; otherwise keep the gold.
export function choosePilotInvestment(s,shop){
    if(!shop)return null;
    const value=o=> (weights[o.id]??3)+buildPartners(o.id,s.relics).length*3+Number(o.level>1)*5;
    const eligible=shop.offers.filter(o=>o.available&&value(o)>=6);
    const buy=[...eligible].sort((a,b)=>value(b)/Math.sqrt(Math.max(1,b.price))-value(a)/Math.sqrt(Math.max(1,a.price))||a.price-b.price||a.id.localeCompare(b.id))[0];
    if(buy)return {kind:'buy',id:buy.id};
    if(shop.rerolls===0&&Number.isInteger(shop.rerollPrice)&&shop.rerollPrice>0&&shop.wallet>=shop.rerollPrice+60)return {kind:'reroll'};
    return null;
}
