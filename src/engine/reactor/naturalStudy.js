// M6 baseline study: only authentic runtime transactions; no mutation of
// the game snapshot, no prepared boards, no hidden RNG lookahead. Policies
// are diagnostic proxies, not validated models of human skill.
import {createReactorRuntime} from './runtime.js';
import {FULL_ATLAS} from './atlas.js';
import {buildResearchSnapshot,MARKET_NORMAL_IDS} from './marketResearch.js';
import {createSeededRng} from '../prng';
import {legalReactorLane,predictedSignalValue} from './navigation.js';
import {planSpecialLaunch} from './specialLaunch.js';
import {rotationOptions} from './temporalRelics.js';
import {reserveAvailable} from './anomalyLoadout.js';
import {canActivate} from './gadgets.js';
import {RELICS_DB} from '../../utils/constants';
import {terminalReceipt,claimTerminalReceipt} from './progressionReceipts.js';
export const STUDY_VERSION='reactor-natural-baseline-v1';
export const STUDY_POLICIES=Object.freeze(['random-legal','visible-greedy']);
export const STUDY_PROFILES=Object.freeze(['starter','researched']);
function memoryStorage(){
    const map=new Map();
    return {get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
}
const legalLanes=s=>[0,1,2,3,4].filter(l=>legalReactorLane(s.board,s.seed,s.encounter.contract.phase,l,s.relics));
const neighbors=(blocks,r,c)=>blocks.filter(b=>Math.abs(b.r-r)+Math.abs(b.c-c)===1);
function aimScore(s,lane,joker=false){
    const plan=planSpecialLaunch(s,lane,joker);
    if(!plan)return -1e6;
    let score=0;
    for(const [i,shot] of plan.shots.entries()){
        if(!shot.path||shot.path.absorbed){score-=50;continue;}
        const {r,c}=shot.path,adj=neighbors(s.board.blocks,r,c);
        const value=predictedSignalValue(s,shot,plan.value,i);
        const matches=adj.filter(b=>b.val>0&&(joker||b.val===value));
        score+=matches.length*12+(matches.length>=2?15:0)+matches.reduce((n,b)=>n+Math.min(b.val,6),0);
        // Prefer leaving the entry line clear (distance from visible start).
        score+=Math.abs(r-shot.from.r)+Math.abs(c-shot.from.c);
    }
    return score;
}
function chooseShot(s,policy,rng,allowReserve){
    const lanes=legalLanes(s);
    if(!lanes.length)throw Error('Playing without legal lane');
    const rotations=rotationOptions(s),rotation=rotations.length?rotations[0]:null;
    const randomShot=()=>({kind:'launch',lane:lanes[Math.floor(rng()*lanes.length)],rotation});
    if(policy==='random-legal'||!reserveAvailable(s.encounter.contract.anomalyId))return randomShot();
    const ranked=lanes.map(lane=>({lane,score:aimScore(s,lane)})).sort((a,b)=>b.score-a.score||a.lane-b.lane);
    const best=ranked[0];
    if(allowReserve&&s.board.reservedPiece!==null&&s.board.reservedPiece!==s.board.nextPiece){
        // A hypothetical displayed reserve value, not a game-state write.
        const held={...s,board:{...s.board,nextPiece:s.board.reservedPiece}};
        if(Math.max(...lanes.map(l=>aimScore(held,l)))>best.score+8)return {kind:'reserve'};
    }
    if(canActivate(s.gadgets,'dark_matter','launch')){
        const j=lanes.map(lane=>({lane,score:aimScore(s,lane,true)})).sort((a,b)=>b.score-a.score||a.lane-b.lane)[0];
        if(j.score>=30&&j.score>best.score+10)return {kind:'launch',lane:j.lane,rotation,joker:true};
    }
    if(s.board.blocks.length>=15&&best.score<12&&canActivate(s.gadgets,'disruptor','gadget')){
        const wall=s.board.blocks.filter(b=>b.val<0).sort((a,b)=>a.val-b.val||a.r-b.r||a.c-b.c)[0];
        if(wall)return {kind:'gadget',id:'disruptor',r:wall.r,c:wall.c};
    }
    return {kind:'launch',lane:best.lane,rotation};
}
const priority=id=>['recycler','multiplier','combustion_engine','golden_contract','modular_interface','thermal_core','gravity_bounce','superconduttore','condensatore'].includes(id)?2:1;
function chooseRoute(s,p,policy){
    if(policy==='visible-greedy'&&s.board.blocks.length>=12){
        const refuge=p.routeOffers.find(r=>r.type==='shelter');
        if(refuge){
            const wall=s.board.blocks.find(b=>b.val<0);
            const maintenance=wall?[wall.id]:s.board.blocks.filter(b=>b.val>=1&&b.val<=2).slice(0,2).map(b=>b.id);
            return {kind:'enter',type:'shelter',maintenance};
        }
    }
    const route=p.routeOffers.find(r=>r.type==='transit')??p.routeOffers[0];
    if(!route)throw Error('No offered destination');
    return {kind:'enter',type:route.type,maintenance:[],...(route.anomalyId?{anomalyId:route.anomalyId}:{})};
}
export function runNaturalStudy({seed,configurationId,policy='visible-greedy',profile='starter',maxActions=2400}){
    if(!STUDY_POLICIES.includes(policy)||!STUDY_PROFILES.includes(profile))throw Error('Invalid study cell');
    const rng=createSeededRng(JSON.stringify([STUDY_VERSION,'policy',seed])),db=memoryStorage(),rt=createReactorRuntime(db);
    const unlocks=profile==='researched'?RELICS_DB.filter(r=>r.isUnlockable&&MARKET_NORMAL_IDS.includes(r.id)).map(r=>r.id):[];
    const research=buildResearchSnapshot({seed,configurationId,unlockedRelics:unlocks});
    const options={runId:'natural-study',seed,configurationId,research,atlasMode:FULL_ATLAS,progressionMode:'random'};
    let result=rt.initialize(options),actions=0,lastReserve=null,command=null;
    const counts={},phaseActions={},routeChoices=[],purchases=[];
    const row=(status,error=null)=>{
        const s=rt.read(),e=s?.encounter;
        const cleared=s?s.history.length+Number(['shop','victory'].includes(e.status)):0;
        return {seed,configurationId,policy,profile,status,error,cleared,phase:e?.contract.phase??0,actions,
            score:s?[...s.history,e].reduce((n,x)=>n+x.score,0):0,
            paidLaunches:s?[...s.history,e].reduce((n,x)=>n+x.energy.spent-(x.portal?.launchesUsed??0),0):0,
            counts,phaseActions,routeChoices,purchases,finalRelics:s?.relics??[],lastCommand:command};
    };
    try{
        if(!result.ok)return row('blocked',result.error);
        while(actions<maxActions){
            const s=rt.read(),e=s.encounter,phase=e.contract.phase;
            if(['shop','victory'].includes(e.status)){
                const p=rt.project();
                if(p.rareDraft?.offers.length)command={kind:'claim-rare',id:p.rareDraft.offers[0]};
                else if(p.sliceComplete){
                    const receipt=terminalReceipt(s);
                    if(!receipt)return row('blocked','missing-terminal-receipt');
                    const claim=claimTerminalReceipt(db,{runId:s.runId,revision:s.revision});
                    return claim.ok?row('victory'):row('blocked',claim.error);
                }else{
                    const offers=p.shop?.offers.filter(o=>o.available)??[];
                    const buy=offers.sort((a,b)=>policy==='visible-greedy'?priority(b.id)-priority(a.id)||a.price-b.price:a.price-b.price)[0];
                    command=buy?{kind:'buy',id:buy.id}:chooseRoute(s,p,policy);
                }
            }else if(e.status==='gameover'){
                const receipt=terminalReceipt(s);
                if(!receipt)return row('blocked','missing-loss-receipt');
                const claim=claimTerminalReceipt(db,{runId:s.runId,revision:s.revision});
                return claim.ok?row('lost'):row('blocked',claim.error);
            }else if(['portal','extract'].includes(e.status))command={kind:'extract'};
            else if(e.status==='shield')command={kind:'shield'};
            else if(e.status==='playing')command=chooseShot(s,policy,rng,lastReserve!==phase+':'+s.board.launchCount);
            else return row('blocked','unexpected-status:'+e.status);
            result=rt.dispatch(command,s.revision);
            if(!result.ok&&result.error==='rotation-required'){
                const pending=rt.read();result=rt.chooseRotation(rotationOptions(pending)[0],pending.revision);
            }
            if(!result.ok)return row('blocked',result.error);
            actions++;counts[command.kind]=(counts[command.kind]??0)+1;phaseActions[phase]=(phaseActions[phase]??0)+1;
            if(command.kind==='reserve')lastReserve=phase+':'+s.board.launchCount;
            if(command.kind==='enter')routeChoices.push({phase:phase+1,type:command.type,anomalyId:command.anomalyId??null});
            if(command.kind==='buy')purchases.push({phase,id:command.id});
        }
        return row('blocked','action-cap');
    }catch(error){return row('blocked',String(error?.message??error));}
}
export function summarizeNaturalStudy(rows){
    const cells=[];
    for(const policy of STUDY_POLICIES)for(const profile of STUDY_PROFILES){
        const selected=rows.filter(r=>r.policy===policy&&r.profile===profile);
        if(!selected.length)continue;
        cells.push({policy,profile,n:selected.length,losses:selected.filter(r=>r.status==='lost').length,victories:selected.filter(r=>r.status==='victory').length,blocked:selected.filter(r=>r.status==='blocked').length,
            clears:Array.from({length:12},(_,i)=>selected.filter(r=>r.cleared>=i+1).length),
            meanPaidLaunches:selected.reduce((n,r)=>n+r.paidLaunches,0)/selected.length,
            meanPurchases:selected.reduce((n,r)=>n+r.purchases.length,0)/selected.length});
    }
    return {version:STUDY_VERSION,n:rows.length,cells,blocked:rows.filter(r=>r.status==='blocked')};
}
