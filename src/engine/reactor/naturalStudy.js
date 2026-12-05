// M6 baseline study: only authentic runtime transactions; no mutation of
// the game snapshot, no prepared boards, no hidden RNG lookahead. Policies
// are diagnostic proxies, not validated models of human skill.
import {createReactorRuntime} from './runtime.js';
import {resolveReactorBoard} from './boardResolver.js';
import {FULL_ATLAS,P14_ATLAS,P16_ATLAS,P14_TARGET_ATLAS,P14_GROWTH_ATLAS,P14_SIGNATURE_ATLAS,P14_FINALE_ATLAS,P14_BALANCE_ATLAS,P14_POWER_ATLAS,P14_SYNERGY_ATLAS,P14_ASCENT_ATLAS,P14_ASCENT_VOID_ATLAS,P14_ASCENT_SCARCITY_ATLAS,P14_ASCENT_DUAL_ATLAS,P14_ASCENT_COMPRESSION_ATLAS,atlasCampaignId} from './atlas.js';
import {campaignForId,campaignLayout} from './campaignLayout.js';
import {buildResearchSnapshot,MARKET_NORMAL_IDS,MARKET_RARE_IDS} from './marketResearch.js';
import {createSeededRng} from '../prng';
import {legalReactorLane,predictedSignalValue} from './navigation.js';
import {planSpecialLaunch} from './specialLaunch.js';
import {rotationOptions} from './temporalRelics.js';
import {reserveAvailable} from './anomalyLoadout.js';
import {canActivate} from './gadgets.js';
import {RELICS_DB} from '../../utils/constants';
import {terminalReceipt,claimTerminalReceipt} from './progressionReceipts.js';
import {prepareProfileRun} from './profileBridge.js';
import {boardPressure,classifyGridLoss} from './boardPressure.js';
import {chooseVisiblePilot,choosePilotPurchase,choosePilotRoute,choosePilotInvestment} from './visiblePilot.js';
export const STUDY_VERSION='reactor-natural-baseline-v1';
export const STUDY_POLICIES=Object.freeze(['random-legal','visible-greedy']);
export const STUDY_PROFILES=Object.freeze(['starter','researched']);
export const COMPARISON_VERSION='reactor-length-comparison-v1';
export const COMPARISON_MODES=Object.freeze([FULL_ATLAS,P14_ATLAS,P16_ATLAS]);
export const TARGET_STUDY_MODES=Object.freeze([P14_ATLAS,P14_TARGET_ATLAS]);
export const GROWTH_PROFILES=Object.freeze(['starter','researched','prepared']);
export const COMPARISON_POLICIES=Object.freeze([...STUDY_POLICIES,'visible-tactical']);
export const PILOT_POLICY='visible-pilot-v1';
export const INVESTMENT_POLICY='visible-investment-v1';
const pilotPolicy=policy=>[PILOT_POLICY,INVESTMENT_POLICY].includes(policy);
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
// Visible-only heuristic: connected equal-value groups, usable thermal cells,
// blocked fusion cells and remaining entry depth. No simulation of hidden
// draws or use of the board RNG; a heuristic, not a human skill estimate.
function tacticalScore(s,lane,joker=false){
    const plan=planSpecialLaunch(s,lane,joker);
    if(!plan)return -1e6;
    const blocks=s.board.blocks,fields=s.board.fields,permafrost=s.relics.some(r=>r.id==='permafrost');
    const eligible=b=>b.val>0&&(!b.isFrozen||permafrost)&&!fields.some(f=>f.type==='stasis'&&f.r===b.r&&f.c===b.c);
    let total=0;
    for(const [index,shot] of plan.shots.entries()){
        if(!shot.path||shot.path.absorbed){total-=65;continue;}
        const {r,c}=shot.path,adj=neighbors(blocks,r,c),value=predictedSignalValue(s,shot,plan.value,index);
        const possible=joker?[...new Set(adj.filter(eligible).map(b=>b.val))]:[value];
        let best=0;
        for(const target of possible){
            const seen=new Set(),queue=adj.filter(b=>eligible(b)&&b.val===target);
            while(queue.length){
                const b=queue.pop();if(seen.has(b.id))continue;seen.add(b.id);
                queue.push(...neighbors(blocks,b.r,b.c).filter(n=>eligible(n)&&n.val===target&&!seen.has(n.id)));
            }
            const n=seen.size;
            best=Math.max(best,n*12+(n>=2?28+n*n*2:0)+n*Math.min(target,10));
        }
        const field=fields.find(f=>f.r===r&&f.c===c)?.type;
        if(field==='stasis')best*=.15;
        if(field==='hotzone')best*=1.6;
        if(['nebula','corrosive','prism','repulsor'].includes(field))best*=.7;
        total+=best+3*(Math.abs(r-shot.from.r)+Math.abs(c-shot.from.c))-3*adj.filter(b=>b.val<0).length;
    }
    return total;
}
function chooseShot(s,policy,rng,allowReserve){
    const lanes=legalLanes(s);
    if(!lanes.length)throw Error('Playing without legal lane');
    const rotation=null; // submit first; resolve a manual rotation only after the runtime prompt
    const randomShot=()=>({kind:'launch',lane:lanes[Math.floor(rng()*lanes.length)],rotation});
    if(policy==='random-legal'||!reserveAvailable(s.encounter.contract.anomalyId))return randomShot();
    const score=policy==='visible-tactical'?tacticalScore:aimScore;
    const ranked=lanes.map(lane=>({lane,score:score(s,lane)})).sort((a,b)=>b.score-a.score||a.lane-b.lane);
    const best=ranked[0];
    if(allowReserve&&s.board.reservedPiece!==null&&s.board.reservedPiece!==s.board.nextPiece){
        // A hypothetical displayed reserve value, not a game-state write.
        const held={...s,board:{...s.board,nextPiece:s.board.reservedPiece}};
        if(Math.max(...lanes.map(l=>score(held,l)))>best.score+8)return {kind:'reserve'};
    }
    if(canActivate(s.gadgets,'dark_matter','launch')){
        const j=lanes.map(lane=>({lane,score:score(s,lane,true)})).sort((a,b)=>b.score-a.score||a.lane-b.lane)[0];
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
    if(policy!=='random-legal'&&s.board.blocks.length>=12){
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
export function runNaturalStudy({seed,configurationId,policy='visible-greedy',profile='starter',maxActions=2400,atlasMode=FULL_ATLAS,comparison=false,career=null}){
    if(!(comparison?[...COMPARISON_POLICIES,PILOT_POLICY,INVESTMENT_POLICY]:STUDY_POLICIES).includes(policy)||!(comparison?GROWTH_PROFILES:STUDY_PROFILES).includes(profile)||!(comparison?[...COMPARISON_MODES,P14_TARGET_ATLAS,P14_GROWTH_ATLAS,P14_SIGNATURE_ATLAS,P14_FINALE_ATLAS,P14_BALANCE_ATLAS,P14_POWER_ATLAS,P14_SYNERGY_ATLAS,P14_ASCENT_ATLAS,...(career?[P14_ASCENT_VOID_ATLAS,P14_ASCENT_SCARCITY_ATLAS,P14_ASCENT_DUAL_ATLAS,P14_ASCENT_COMPRESSION_ATLAS]:[])]:[FULL_ATLAS]).includes(atlasMode))throw Error('Invalid study cell');
    const layout=campaignForId(atlasCampaignId(atlasMode));
    let resolutionDetail=null;
    const rng=createSeededRng(JSON.stringify([STUDY_VERSION,'policy',seed])),db=career?.storage??memoryStorage(),rt=createReactorRuntime(db,{onResolutionError:detail=>{resolutionDetail=detail;}});
    const unlocks=profile!=='starter'?RELICS_DB.filter(r=>r.isUnlockable&&MARKET_NORMAL_IDS.includes(r.id)).map(r=>r.id):[];
    // Career runs must use the same rights/ownership bridge as the preview.
    // Never grant the synthetic fully researched profile in a career.
    const prepared=career?prepareProfileRun(db,{seed,configurationId,preparation:career.preparation}):null;
    const research=career?prepared.options?.research:buildResearchSnapshot({seed,configurationId,unlockedRelics:unlocks});
    const options={runId:career?.runId??'natural-study',seed,configurationId,research,atlasMode,progressionMode:'random',...(career?prepared.options:profile==='prepared'?{preparation:'prep_energy_2'}:{})};
    let result=career&&!prepared.ok?{ok:false,error:prepared.error}:rt.initialize(options),actions=0,lastReserve=null,command=null;
    const counts={},phaseActions={},routeChoices=[],purchases=[],environment={},phaseOutcomes={},gadgetUses={laser:0,joker:0},investmentActions=[],entryPressure={};
    const track=(phase)=>environment[phase]??={rotations:0,fieldSnapshots:{},contacts:{},entryWalls:{},maxWalls:0,maxOccupancy:0};
    const row=(status,error=null)=>{
        const s=rt.read(),e=s?.encounter;
        // On a blocked transaction only, retain the exact staged input and a
        // pure diagnostic replay. Never change or commit this evidence.
        let resolutionEvidence=null;
        if(status==='blocked'&&error==='resolution-error'&&s?.pending&&['launch','gadget','opening'].includes(s.pending.command.kind)){
            try{const replay=resolveReactorBoard(structuredClone(s),structuredClone(s.pending.command));resolutionEvidence={before:s,afterBoard:replay.board,events:replay.events,evidence:replay.evidence};}
            catch(error){resolutionEvidence={before:s,replayError:String(error?.message??error)};}
        }
        const cleared=s?s.history.length+Number(['shop','victory'].includes(e.status)):0;
        return {seed,configurationId,policy,profile,status,error,...(status==='blocked'&&resolutionDetail?{resolutionDetail}:{}),...(resolutionEvidence?{resolutionEvidence}:{}),cleared,phase:e?.contract.phase??0,actions,
            score:s?[...s.history,e].reduce((n,x)=>n+x.score,0):0,
            paidLaunches:s?[...s.history,e].reduce((n,x)=>n+x.energy.spent-(x.portal?.launchesUsed??0),0):0,
            counts,phaseActions,routeChoices,purchases,gadgetUses:{...gadgetUses},investmentActions,finalRelics:s?.relics??[],lastCommand:command,
            ...(comparison?{length:layout.length,atlasMode,sectorClears:layout.bossPhases.filter(p=>p<=cleared).length,referenceClears:layout.phases.filter(p=>!p.inserted&&p.phase<=cleared).length,environment,phaseOutcomes,entryPressure,fragments:s?(terminalReceipt(s)?.fragments??[...s.history,e].reduce((n,x)=>n+x.eventFragments+(x.reward?.breakdown.fragments??0),0)):0}:{})};
    };
    try{
        if(!result.ok)return row('blocked',result.error);
        if(comparison){const initial=rt.read();entryPressure[1]=boardPressure(initial);}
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
                    const buy=policy===PILOT_POLICY?choosePilotPurchase(s,offers):offers.sort((a,b)=>policy!=='random-legal'?priority(b.id)-priority(a.id)||a.price-b.price:a.price-b.price)[0];
                    command=policy===INVESTMENT_POLICY?(choosePilotInvestment(s,p.shop)??choosePilotRoute(s,p)):buy?{kind:'buy',id:buy.id}:policy===PILOT_POLICY?choosePilotRoute(s,p):chooseRoute(s,p,policy);
                }
            }else if(e.status==='gameover'){
                const receipt=terminalReceipt(s);
                if(!receipt)return row('blocked','missing-loss-receipt');
                const claim=claimTerminalReceipt(db,{runId:s.runId,revision:s.revision});
                return claim.ok?row('lost'):row('blocked',claim.error);
            }else if(['portal','extract'].includes(e.status))command=pilotPolicy(policy)&&e.status==='portal'?chooseVisiblePilot(s,{allowReserve:false,portal:true}):{kind:'extract'};
            else if(e.status==='shield')command={kind:'shield'};
            else if(e.status==='playing')command=pilotPolicy(policy)?chooseVisiblePilot(s,{allowReserve:lastReserve!==phase+':'+s.board.launchCount}):chooseShot(s,policy,rng,lastReserve!==phase+':'+s.board.launchCount);
            else return row('blocked','unexpected-status:'+e.status);
            const marketBefore=['buy','reroll'].includes(command?.kind)?rt.project().shop:null;
            result=rt.dispatch(command,s.revision);
            if(!result.ok&&result.error==='rotation-required'){
                const pending=rt.read();result=rt.chooseRotation(rotationOptions(pending)[0],pending.revision);
            }
            if(!result.ok)return row('blocked',result.error);
            if(marketBefore){
                const offer=command.kind==='buy'?marketBefore.offers.find(o=>o.id===command.id):null;
                const marketAfter=rt.project().shop;
                investmentActions.push({phase,kind:command.kind,...(offer?{id:offer.id,level:offer.level}:{}),cost:marketBefore.wallet-marketAfter.wallet,walletAfter:marketAfter.wallet});
            }
            if(comparison){
                const next=result.snapshot,after=next.encounter,feedback=rt.readFeedback(),q=track(after.contract.phase);
                if(command.kind==='enter')entryPressure[after.contract.phase]=boardPressure(next);
                q.maxWalls=Math.max(q.maxWalls,next.board.blocks.filter(b=>b.val<0).length);q.maxOccupancy=Math.max(q.maxOccupancy,next.board.blocks.length);
                if(command.kind==='enter'||actions===0)for(const wall of next.board.blocks.filter(b=>b.val<0))q.entryWalls[wall.val]=(q.entryWalls[wall.val]??0)+1;
                if(feedback?.rotation){q.rotations++;for(const f of next.board.fields)q.fieldSnapshots[f.type]=(q.fieldSnapshots[f.type]??0)+1;}
                for(const contact of feedback?.terrainContacts??[])q.contacts[contact]=(q.contacts[contact]??0)+1;
                if(command.kind==='extract'||after.status==='gameover')phaseOutcomes[after.contract.phase]={status:after.status,score:after.score,target:after.contract.target,paid:after.energy.spent-(after.portal?.launchesUsed??0),energy:after.energy.current,wallCount:next.board.blocks.filter(b=>b.val<0).length,reason:after.reason,occupancy:next.board.blocks.length,energyStart:after.energy.start,rareCount:next.relics.filter(r=>MARKET_RARE_IDS.includes(r.id)).length,normalCount:next.relics.filter(r=>MARKET_NORMAL_IDS.includes(r.id)).length,finalBreaks:after.finalBreaks?.length??0,terminalPressure:boardPressure(next)};
            }
            if(command.kind==='gadget'&&command.id==='disruptor')gadgetUses.laser++;
            if(command.kind==='launch'&&command.joker===true)gadgetUses.joker++;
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

export function summarizeLengthComparison(rows){
    const lengths=[12,14,16],pairs=new Map();
    for(const r of rows){
        if(!lengths.includes(r.length)||!COMPARISON_POLICIES.includes(r.policy)||!STUDY_PROFILES.includes(r.profile))throw Error('Invalid comparison row');
        const key=JSON.stringify([r.seed,r.configurationId,r.policy,r.profile]),group=pairs.get(key)??new Map();
        if(group.has(r.length))throw Error('Duplicate comparison cell');
        group.set(r.length,r);pairs.set(key,group);
    }
    if([...pairs.values()].some(p=>p.size!==3))throw Error('Incomplete paired comparison');
    const mean=(arr,fn)=>arr.length?arr.reduce((n,r)=>n+fn(r),0)/arr.length:null;
    const cells=[];
    for(const length of lengths)for(const policy of COMPARISON_POLICIES)for(const profile of STUDY_PROFILES){
        const all=rows.filter(r=>r.length===length&&r.policy===policy&&r.profile===profile);
        if(!all.length)continue;
        const terminal=all.filter(r=>r.status!=='blocked'),blocked=all.filter(r=>r.status==='blocked'),layout=campaignLayout(length);
        cells.push({length,policy,profile,n:all.length,terminal:terminal.length,blocked:blocked.length,losses:terminal.filter(r=>r.status==='lost').length,victories:terminal.filter(r=>r.status==='victory').length,
            phaseClears:layout.phases.map(p=>terminal.filter(r=>r.cleared>=p.phase).length),
            anchorClears:layout.phases.filter(p=>!p.inserted).map(p=>terminal.filter(r=>r.cleared>=p.phase).length),
            sectorClears:layout.bossPhases.map(p=>terminal.filter(r=>r.cleared>=p).length),
            meanPaidLaunches:mean(terminal,r=>r.paidLaunches),meanPurchases:mean(terminal,r=>r.purchases.length),meanFragments:mean(terminal,r=>r.fragments)});
    }
    const contrasts=[];
    for(const length of [14,16])for(const policy of COMPARISON_POLICIES)for(const profile of STUDY_PROFILES){
        const matched=[...pairs.values()].filter(p=>p.get(12).policy===policy&&p.get(12).profile===profile);
        if(!matched.length)continue;
        const valid=matched.filter(p=>p.get(12).status!=='blocked'&&p.get(length).status!=='blocked');
        contrasts.push({length,policy,profile,matched:matched.length,valid:valid.length,excluded:matched.length-valid.length,
            deltaReferenceClears:mean(valid,p=>p.get(length).referenceClears-p.get(12).referenceClears),
            deltaSectors:mean(valid,p=>p.get(length).sectorClears-p.get(12).sectorClears),
            deltaPaidLaunches:mean(valid,p=>p.get(length).paidLaunches-p.get(12).paidLaunches),
            deltaPurchases:mean(valid,p=>p.get(length).purchases.length-p.get(12).purchases.length)});
    }
    return {version:COMPARISON_VERSION,n:rows.length,pairs:pairs.size,cells,contrasts,blocked:rows.filter(r=>r.status==='blocked')};
}

 // Same length, same policy/seed/research/preparation; only target curve differs.
 // Report permanent preparation contrasts independently, never confound them
 // with the target treatment. Profiles are proxies, not actual career history.
export function summarizeTargetStudy(rows){
    const pairs=new Map(),mean=(a,f)=>a.length?a.reduce((n,x)=>n+f(x),0)/a.length:null;
    for(const row of rows){
        if(row.length!==14||!TARGET_STUDY_MODES.includes(row.atlasMode)||!GROWTH_PROFILES.includes(row.profile))throw Error('Invalid target study row');
        const key=JSON.stringify([row.seed,row.configurationId,row.policy,row.profile]),p=pairs.get(key)??new Map();
        if(p.has(row.atlasMode))throw Error('Duplicate target arm');
        p.set(row.atlasMode,row);pairs.set(key,p);
    }
    if([...pairs.values()].some(p=>p.size!==2))throw Error('Missing target arm');
    const cells=[],contrasts=[],growth=[];
    for(const policy of COMPARISON_POLICIES)for(const profile of GROWTH_PROFILES){
        const matched=[...pairs.values()].filter(p=>{const r=p.get(P14_ATLAS);return r.policy===policy&&r.profile===profile;});
        if(!matched.length)continue;
        for(const mode of TARGET_STUDY_MODES){
            const all=matched.map(p=>p.get(mode)),ok=all.filter(r=>r.status!=='blocked');
            cells.push({mode,policy,profile,n:all.length,blocked:all.length-ok.length,victories:ok.filter(r=>r.status==='victory').length,losses:ok.filter(r=>r.status==='lost').length,
                clears:Array.from({length:14},(_,i)=>ok.filter(r=>r.cleared>=i+1).length),
                sectors:[3,6,10,14].map(p=>ok.filter(r=>r.cleared>=p).length),
                meanFragments:mean(ok,r=>r.fragments),meanPaid:mean(ok,r=>r.paidLaunches),meanPurchases:mean(ok,r=>r.purchases.length)});
        }
        const ok=matched.filter(p=>TARGET_STUDY_MODES.every(m=>p.get(m).status!=='blocked'));
        const delta=fn=>mean(ok,p=>fn(p.get(P14_TARGET_ATLAS))-fn(p.get(P14_ATLAS)));
        contrasts.push({policy,profile,matched:matched.length,valid:ok.length,deltaClears:delta(r=>r.cleared),deltaSectors:delta(r=>r.sectorClears),deltaFragments:delta(r=>r.fragments),deltaPaid:delta(r=>r.paidLaunches)});
    }
    // Same mode, seed, configuration and policy; compare research alone and
    // research + the existing battery II against their immediate predecessor.
    for(const mode of TARGET_STUDY_MODES)for(const policy of COMPARISON_POLICIES){
        const group=new Map();
        for(const row of rows.filter(r=>r.atlasMode===mode&&r.policy===policy)){
            const key=JSON.stringify([row.seed,row.configurationId]),p=group.get(key)??new Map();
            p.set(row.profile,row);group.set(key,p);
        }
        for(const [from,to] of [['starter','researched'],['researched','prepared']]){
            const matched=[...group.values()].filter(p=>p.has(from)&&p.has(to)),ok=matched.filter(p=>p.get(from).status!=='blocked'&&p.get(to).status!=='blocked');
            if(matched.length)growth.push({mode,policy,from,to,matched:matched.length,valid:ok.length,deltaClears:mean(ok,p=>p.get(to).cleared-p.get(from).cleared),deltaFragments:mean(ok,p=>p.get(to).fragments-p.get(from).fragments)});
        }
    }
    return {version:'reactor-p14-target-a-study-v1',n:rows.length,pairs:pairs.size,cells,contrasts,growth,blocked:rows.filter(r=>r.status==='blocked')};
}

 // Keep tuning and held-out seeds separate. No aggregate mixes unpaired
 // outcomes or silently treats an engine block as a gameplay defeat.
export function summarizeBalanceStudy(rows,{modes=[P14_FINALE_ATLAS,P14_BALANCE_ATLAS],version='reactor-p14-balance-b-study-v1'}={}){
    const pairs=new Map();
    for(const row of rows){
        if(!modes.includes(row.atlasMode)||row.length!==14)throw Error('Invalid balance row');
        const key=JSON.stringify([row.seed,row.configurationId,row.policy,row.profile]),pair=pairs.get(key)??new Map();
        if(pair.has(row.atlasMode))throw Error('Duplicate balance row');pair.set(row.atlasMode,row);pairs.set(key,pair);
    }
    if([...pairs.values()].some(p=>p.size!==2))throw Error('Incomplete balance pair');
    const mean=(a,fn)=>a.length?a.reduce((n,r)=>n+fn(r),0)/a.length:null;
    const valid=[...pairs.values()].filter(p=>modes.every(mode=>p.get(mode).status!=='blocked'));
    const cells=[];
    for(const mode of modes)for(const policy of [...new Set(rows.map(r=>r.policy))])for(const profile of GROWTH_PROFILES){
        const all=rows.filter(r=>r.atlasMode===mode&&r.policy===policy&&r.profile===profile);if(!all.length)continue;
        const terminal=all.filter(r=>r.status!=='blocked');
        cells.push({mode,policy,profile,n:all.length,blocked:all.length-terminal.length,victories:terminal.filter(r=>r.status==='victory').length,
            clears:Array.from({length:14},(_,i)=>terminal.filter(r=>r.cleared>=i+1).length),
            meanCleared:mean(terminal,r=>r.cleared),meanFragments:mean(terminal,r=>r.fragments),meanPaid:mean(terminal,r=>r.paidLaunches),meanPurchases:mean(terminal,r=>r.purchases.length),
            failedByPhase:Array.from({length:14},(_,i)=>{const failed=terminal.filter(r=>r.status==='lost'&&r.phase===i+1);return {n:failed.length,meanTargetRatio:mean(failed,r=>{const p=r.phaseOutcomes[i+1];return p?p.score/p.target:0;})};})});
    }
    return {version,n:rows.length,pairs:pairs.size,validPairs:valid.length,cells,
        meanDelta:mean(valid,p=>p.get(modes[1]).cleared-p.get(modes[0]).cleared),
        ...(rows.every(r=>r.status!=='lost'||r.phaseOutcomes[r.phase]?.reason)?{diagnostics:modes.map(mode=>({mode,phases:diagnosePhaseFailures(rows.filter(r=>r.atlasMode===mode))}))}:{}),
        blocked:rows.filter(r=>r.status==='blocked').map(r=>({seed:r.seed,configurationId:r.configurationId,policy:r.policy,profile:r.profile,mode:r.atlasMode,phase:r.phase,error:r.error,resolutionDetail:r.resolutionDetail,lastCommand:r.lastCommand}))};
}

export function summarizePilotStudy(rows,{policies=['visible-tactical',PILOT_POLICY],atlasMode=P14_SYNERGY_ATLAS,version='reactor-visible-pilot-study-v1'}={}){
    const groups=new Map();
    for(const r of rows){
        if(r.atlasMode!==atlasMode||!policies.includes(r.policy))throw Error('Invalid pilot row');
        const key=JSON.stringify([r.seed,r.configurationId,r.profile]),g=groups.get(key)??new Map();
        if(g.has(r.policy))throw Error('Duplicate pilot row');g.set(r.policy,r);groups.set(key,g);
    }
    if([...groups.values()].some(g=>g.size!==2))throw Error('Missing matched pilot row');
    const mean=(xs,f)=>xs.length?xs.reduce((sum,r)=>sum+f(r),0)/xs.length:null;
    const valid=[...groups.values()].filter(g=>policies.every(p=>g.get(p).status!=='blocked'));
    const cells=policies.flatMap(policy=>GROWTH_PROFILES.map(profile=>{
        const rs=rows.filter(r=>r.policy===policy&&r.profile===profile),ok=rs.filter(r=>r.status!=='blocked');
        return {policy,profile,n:rs.length,blocked:rs.length-ok.length,victories:ok.filter(r=>r.status==='victory').length,clears:Array.from({length:14},(_,i)=>ok.filter(r=>r.cleared>=i+1).length),meanCleared:mean(ok,r=>r.cleared),meanLaser:mean(ok,r=>r.gadgetUses.laser),meanJoker:mean(ok,r=>r.gadgetUses.joker),meanPurchases:mean(ok,r=>r.purchases.length),meanUpgrades:mean(ok,r=>r.investmentActions.filter(a=>a.kind==='buy'&&a.level>1).length),meanRerolls:mean(ok,r=>r.investmentActions.filter(a=>a.kind==='reroll').length),meanInvestedGold:mean(ok,r=>r.investmentActions.reduce((sum,a)=>sum+a.cost,0))};
    }));
    return {version,n:rows.length,pairs:groups.size,validPairs:valid.length,cells,meanDelta:mean(valid,g=>g.get(policies[1]).cleared-g.get(policies[0]).cleared),diagnostics:policies.map(policy=>({policy,phases:diagnosePhaseFailures(rows.filter(r=>r.policy===policy))})),blocked:rows.filter(r=>r.status==='blocked')};
}

// Exposure denominators distinguish difficult phases from rarely reached ones.
// A blocked transaction is excluded, never classified as a player defeat.
export function diagnosePhaseFailures(rows){
    const terminal=rows.filter(r=>['lost','victory'].includes(r.status));
    const mean=(xs,fn)=>xs.length?xs.reduce((sum,r)=>sum+fn(r),0)/xs.length:null;
    return Array.from({length:14},(_,i)=>{
        const phase=i+1,entered=terminal.filter(r=>r.phase>=phase),cleared=entered.filter(r=>r.cleared>=phase),failed=entered.filter(r=>r.status==='lost'&&r.phase===phase);
        const outcomes=failed.map(r=>r.phaseOutcomes[phase]);
        if(outcomes.some(o=>!o||!['energy','grid','shield-failed'].includes(o.reason)||o.target<=0))throw Error('Missing terminal failure evidence');
        return {phase,entered:entered.length,cleared:cleared.length,failed:failed.length,clearRate:entered.length?cleared.length/entered.length:null,
            causes:Object.fromEntries(['energy','grid','shield-failed'].map(reason=>[reason,outcomes.filter(o=>o.reason===reason).length])),
            meanTargetRatio:mean(outcomes,o=>o.score/o.target),nearMisses:outcomes.filter(o=>o.score/o.target>=.8).length,
            meanEnergyRemaining:mean(outcomes,o=>o.energy),meanOccupancy:mean(outcomes,o=>o.occupancy),meanWalls:mean(outcomes,o=>o.wallCount),
            meanNormalRelics:mean(outcomes,o=>o.normalCount),meanRareRelics:mean(outcomes,o=>o.rareCount),meanFinalBreaks:mean(outcomes,o=>o.finalBreaks),
            ...(entered.every(r=>r.entryPressure?.[phase])?{entryEvidence:entered.length,meanEntryOccupancy:mean(entered,r=>r.entryPressure[phase].occupied),meanEntryLanes:mean(entered,r=>r.entryPressure[phase].openLanes),
                meanFailedEntryOccupancy:mean(failed,r=>r.entryPressure[phase].occupied),meanFailedEntryLanes:mean(failed,r=>r.entryPressure[phase].openLanes),
                gridLossOrigins:Object.fromEntries(['opening','crowded-entry','developed','unknown'].map(kind=>[kind,failed.filter(r=>r.phaseOutcomes[phase].reason==='grid'&&classifyGridLoss(r.entryPressure[phase],r.phaseOutcomes[phase].terminalPressure)===kind).length]))}: {})};
    });
}
