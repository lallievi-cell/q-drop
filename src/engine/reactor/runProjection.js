import {readMarket,replayMarket,readRareDraft} from './market.js';
import {validDraft} from './saveDraft.js';
import {requireThat,add} from './rules.js';
import {createContract} from './contract.js';
import {projectBossMission} from './bossMissions.js';
import {ordinaryRouteMission,ordinaryRouteProgress} from './routeIdentity.js';
import {availableAtlasDestinations,atlasFrontier,atlasLimit} from './atlas.js';
import {campaignForId,campaignPhase,campaignBaseSlots} from './campaignLayout.js';
import {signatureEncounter} from './signatureEncounters.js';
import {oathFor} from './endgame.js';
import {finalBossPreview,projectFinalBoss} from './finalBoss.js';
import {researchNormalLimit} from './marketResearch.js';

// Read-only projection. Earlier modes end at their own checkpoint; the
// full campaign has a distinct P12 victory. Fragments remain run-local.
export function projectReactorRun(s){
    requireThat(validDraft(s),'Invalid Reactor projection');
    const e=s.encounter,p=e.contract.phase;
    const encounters=[...s.history,e];
    const market=replayMarket(s.seed,s.initialRelics,s.market,[...s.history,...(['shop','victory'].includes(e.status)?[e]:[])],s.configurationId,s.research,s.encounter.contract.campaignId);
    const rareDraft=readRareDraft(s),rarePending=Boolean(rareDraft?.offers.length),limit=atlasLimit(s.atlasMode);
    const shop=readMarket(s),wallet=shop?shop.wallet:e.wallet;
    const routes=e.status==='shop'&&p<limit&&!rarePending?availableAtlasDestinations(s):[];
    const atlas=atlasFrontier(s,{reveal:!rarePending});
    const routeOffers=routes.map(({type,anomalyId,...identity})=>{
        const contract=createContract({phase:p+1,type,anomalyId,carryIn:e.reward.breakdown.carry,modifiers:e.contract.modifiers,campaignId:e.contract.campaignId});
        const signature=signatureEncounter(type,p+1,e.contract.campaignId),finalBoss=finalBossPreview(contract);
        return {type,anomalyId,...identity,...(signature?{signatureEncounter:signature}:{}),...(finalBoss?{finalBoss}:{}),target:contract.target,startEnergy:contract.energy.start,baseGold:contract.baseGold,carryUsed:contract.energy.carryUsed,...(s.research?{mission:ordinaryRouteMission(type,p+1,e.contract.campaignId),pointsPerEnergy:Math.ceil(contract.target/contract.energy.start)}:{})};
    });
    const fragments=encounters.reduce((n,x)=>add(n,add(x.eventFragments,x.reward?.breakdown.fragments??0)),0);
    const totalScore=encounters.reduce((n,x)=>add(n,x.score),0);
    const totalSpent=market.spent.reduce(add,0),totalSales=market.sales.reduce(add,0);
    const campaignId=e.contract.campaignId,layout=campaignForId(campaignId),signature=signatureEncounter(e.contract.type,p,campaignId),finalBoss=projectFinalBoss(e);
    const baseSlots=campaignBaseSlots(campaignId,p),nextSlots=campaignBaseSlots(campaignId,Math.min(p+1,layout.length));
    const capacityReward=e.status==='shop'&&nextSlots>baseSlots?{from:baseSlots,to:nextSlots,gain:nextSlots-baseSlots,effectiveBefore:researchNormalLimit(s.relics,campaignId,p),effectiveAfter:researchNormalLimit(s.relics,campaignId,p+1)}:null;
    return {phase:p,...(capacityReward?{capacityReward}:{}),...(oathFor(campaignId)?{oath:oathFor(campaignId)}:{}),...(signature?{signatureEncounter:signature}:{}),...(finalBoss?{finalBoss}:{}),...(campaignId?{campaignId,phaseCount:layout.length,bossPhases:[...layout.bossPhases],sector:campaignPhase(p,campaignId).sector,masteryCheckpointPhase:layout.masteryCheckpoint}:{}),status:e.status,sliceComplete:p===limit&&['shop','victory'].includes(e.status),...(e.status==='victory'?{victory:true}:{}),cleared:encounters.filter(x=>['shop','victory'].includes(x.status)).length,
        totalScore,fragments,wallet,grossGold:wallet+totalSpent-totalSales,spentGold:totalSpent,...(totalSales?{salesGold:totalSales}:{}),
        energy:e.energy.current,energyStart:e.energy.start,carry:e.reward?.breakdown.carry??null,
        portal:e.portal?structuredClone(e.portal):null,...(e.contract.anomalyId?{bossMission:projectBossMission(e)}:{}),...(s.research&&ordinaryRouteProgress(s)?{routeMission:ordinaryRouteProgress(s)}:{}),...(atlas?{atlas}:{}),shop,routeOffers,rareDraft};
}
