// V5 draft for the restricted M1 pilot. This is not a production save codec.
// It deliberately uses its own key and schema. Full relic/core/anomaly,
// shop, route graph and meta receipts must be added before enabling in App.
import {count,requireThat} from './rules.js';
import {campaignDifficultyPhase,campaignForId,campaignPhase} from './campaignLayout.js';
import {validateEconomyReceipts} from './economyReceipts.js';
import {validOwnedRefunds} from './energyLedger.js';
import {validPhaseBoundary} from './phaseCounters.js';
import {validEncounter,nextActionId,settleEncounter,settleShield,settleReserve,extractEncounter,nextEncounter} from './encounter.js';
import {validGadgets,canActivate,consumeGadget,baseGadgetUse,createGadgetLedger,rechargeGadgets,realRotation} from './gadgets.js';
import {portalActionAllowed} from './portal.js';
import {planShieldPurge} from './shieldPurge.js';
import {newNavigation,validNavigation,legalReactorLane,reactorLanePlan,trackerCap} from './navigation.js';
import {validTerrain,contactFlags,cleanTerrainBlock,permanentFields,thermalCap} from './terrain.js';
import {validPilotRelics,replayMarket,planMarketAction,planRareClaim,readRareDraft} from './market.js';

import {reactorStarterRelics,STANDARD_CONFIGURATION,validReactorConfiguration,reactorCoreRules,coreRefundLevel,reactorEconomy} from './coreLoadout.js';
import {PILOT_BOSS_ANOMALIES,navigationModeFor,reserveAvailable} from './anomalyLoadout.js';
import {reactorPrecisionRules,precisionCandidate} from './specialLaunch.js';

export const DRAFT_KEY='qdrop_reactor_v5_draft_m1';
import {scavengerCap,bulldozerCap,resonanceCap} from './economyRelics.js';
import {mirrorCap} from './physicalRelics.js';
import {rotationInterval,rotationDescriptor,advancesPendulum,manualRotationDelta,rotationOptions} from './temporalRelics.js';
import {admittedRareActives,hasControlledParadox,blastTargets,supernovaTargets,wormholePair} from './rareRelics.js';
import {phoenixCap} from './destructionRelics.js';
import {encounterMission,advanceBossProgress} from './bossMissions.js';
import {finalBossFeedback} from './finalBoss.js';
import {relicActivations} from './relicFeedback.js';
import {validResearchSnapshot,researchRareDraft} from './marketResearch.js';
import {preparationFor} from './preparation.js';
import {emptyReactorMastery,validMasteryTotals,advanceReactorMastery,advanceGravityMask,validProofEvidence,validMasteryCheckpoint} from './masteryProgress.js';
import {routeMissionEvidence} from './routeIdentity.js';
import {routeAdmitted,OPEN_ATLAS,SEEDED_ATLAS,FORGE_ATLAS,FORGE_COMPLETE_ATLAS,PROBABILITY_ATLAS,FULL_ATLAS,P14_ATLAS,P16_ATLAS,P14_TARGET_ATLAS,P14_GROWTH_ATLAS,P14_SECTOR_ATLAS,P14_MISSION_ATLAS,P14_SIGNATURE_ATLAS,P14_FINALE_ATLAS,P14_VOID_ATLAS,P14_SCARCITY_ATLAS,P14_DUAL_ATLAS,P14_BALANCE_ATLAS,P14_POWER_ATLAS,P14_SYNERGY_ATLAS,P14_ASCENT_ATLAS,P14_ASCENT_VOID_ATLAS,P14_ASCENT_SCARCITY_ATLAS,P14_ASCENT_DUAL_ATLAS,P14_ASCENT_COMPRESSION_ATLAS,ECHO_ATLAS_MODES,atlasCampaignId,atlasBossPhases,atlasLimit,seededAtlas,availableAtlasDestinations} from './atlas.js';
import {validQuarryBoard,quarrySurvivors,quarryDestruction} from './quarry.js';
export const DRAFT_SCHEMA='reactor-v5-draft-35';
export const EXPANDED_DRAFT_SCHEMA='reactor-v5-draft-36';
const schemaFor=mode=>atlasCampaignId(mode)?EXPANDED_DRAFT_SCHEMA:DRAFT_SCHEMA;
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const exact=(x,keys)=>plain(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const token=(x,max=120)=>typeof x==='string'&&x.length>0&&x.length<=max&&[...x].every(ch=>ch.charCodeAt(0)>=32);
const coord=n=>count(n)&&n<5;
const piece=n=>count(n)&&n<=10;
const uint32=n=>count(n)&&n<=0xffffffff;
const bool=n=>typeof n==='boolean';
const safeId=x=>token(x)&&!['__proto__','prototype','constructor'].includes(x);
const fail=error=>({ok:false,error});
const blockKeys=['id','r','c','val','isFrozen'];
const boardKeys=['blocks','fields','rotationHazard','navigationMode','navigation','surveyGold','coreWallGold','intervalIndex','diagonalGold','scavengerGold','bulldozerGold','thermalGold','resonanceGold','crusherWalls','mirrorClones','phoenixRespawns','supernovaPhase','stasisLaunches','apocalypseEvents','overdriveTurns','superconductorTurns','superconductorUsed','metronomeUsed','twinDropCounter','angle','rngState','nextPiece','reservedPiece','launchCount','rotationRemaining','nextRotationDelta','streak','maxBlock','runMultiplier','shieldUsed','bounceGoldEvents','combustionWalls','productiveRotations','driftUsed','reserveRecalled','reservePromoted','nextPromoted','pocketGoldEvents'];
const keys=['schema','version','runId','seed','revision','configurationId','encounter','board','gadgets','relics','initialRelics','research','progressionMode','preparation','atlasMode','mastery','masteryGravityMask','masteryCheckpoint','market','history','pending'];
function validBoard(b,relics=[],campaignId){
    if(!exact(b,boardKeys)||!validTerrain(b.fields)||![null,'portal','ice'].includes(b.rotationHazard)||!Array.isArray(b.blocks)||b.blocks.length>25||!Number.isSafeInteger(b.angle)||b.angle%90!==0||
        !validNavigation(b)||!count(b.intervalIndex)||b.intervalIndex>Math.floor(b.launchCount/2)||!count(b.coreWallGold)||b.coreWallGold>36||b.coreWallGold%12!==0||!count(b.stasisLaunches)||b.stasisLaunches>5||!count(b.supernovaPhase)||b.supernovaPhase>campaignForId(campaignId).length||!count(b.phoenixRespawns)||b.phoenixRespawns>4||!count(b.apocalypseEvents)||b.apocalypseEvents>2||!count(b.mirrorClones)||b.mirrorClones>3||!count(b.crusherWalls)||b.crusherWalls>30||!count(b.overdriveTurns)||b.overdriveTurns>5||!count(b.superconductorTurns)||b.superconductorTurns>3||!bool(b.superconductorUsed)||b.superconductorUsed&&b.superconductorTurns!==0||!count(b.resonanceGold)||b.resonanceGold>50||!bool(b.metronomeUsed)||!count(b.thermalGold)||b.thermalGold>70||!count(b.scavengerGold)||b.scavengerGold>45||!count(b.bulldozerGold)||b.bulldozerGold>75||!count(b.diagonalGold)||b.diagonalGold>20||!count(b.twinDropCounter)||b.twinDropCounter>4||!uint32(b.rngState)||!piece(b.nextPiece)||!(b.reservedPiece===null||piece(b.reservedPiece))||!count(b.launchCount)||
        !count(b.rotationRemaining)||b.rotationRemaining<1||b.rotationRemaining>8||![null,-90,90,180].includes(b.nextRotationDelta)||
        !count(b.streak)||!piece(b.maxBlock)||b.maxBlock<1||!count(b.runMultiplier)||b.runMultiplier<1||b.runMultiplier>6||!bool(b.shieldUsed)||!count(b.bounceGoldEvents)||b.bounceGoldEvents>2||!count(b.combustionWalls)||b.combustionWalls>2||!count(b.productiveRotations)||b.productiveRotations>2||!bool(b.driftUsed)||!bool(b.reserveRecalled)||!bool(b.reservePromoted)||!bool(b.nextPromoted)||!count(b.pocketGoldEvents)||b.pocketGoldEvents>2||b.reservedPiece===null&&(b.reserveRecalled||b.reservePromoted))return false;
    return b.blocks.every(x=>exact(x,[...blockKeys,...contactFlags.filter(k=>Object.hasOwn(x,k)),...(Object.hasOwn(x,'parallaxFrost')?['parallaxFrost']:[])])&&contactFlags.every(k=>!Object.hasOwn(x,k)||x[k]===true)&&(!Object.hasOwn(x,'parallaxFrost')||count(x.parallaxFrost)&&x.parallaxFrost<b.launchCount&&x.isFrozen&&b.navigationMode==='parallax')&&safeId(x.id)&&coord(x.r)&&coord(x.c)&&Number.isInteger(x.val)&&x.val>=-3&&x.val<=10&&bool(x.isFrozen))&&
        !b.blocks.some(x=>(!hasControlledParadox(relics)||x.val<0)&&b.fields.some(f=>f.type==='blackhole'&&f.r===x.r&&f.c===x.c))&&
        new Set(b.blocks.map(x=>x.id)).size===b.blocks.length&&new Set(b.blocks.map(x=>x.r+':'+x.c)).size===b.blocks.length;
}
const pendingId=(s,c)=>['buy','sell','reroll','enter','claim-rare'].includes(c.kind)?'run:a'+(s.revision+1):nextActionId(s.encounter);
const hasEntry=(b,seed,phase,relics)=>[0,1,2,3,4].some(l=>legalReactorLane(b,seed,phase,l,relics));
export function validMaintenance(blocks,type,ids){
    if(!Array.isArray(ids)||ids.length>2||new Set(ids).size!==ids.length||!ids.every(safeId))return false;
    if(type!=='shelter')return ids.length===0;
    const picked=ids.map(id=>blocks.find(b=>b.id===id));
    return picked.every(Boolean)&&(picked.every(b=>b.val>=1&&b.val<=2)||picked.length===1&&picked[0].val<0);
}
function validCommand(c,s){
    if(!plain(c)||typeof c.kind!=='string')return false;
    const e=s.encounter,b=s.board;
    if(c.kind==='claim-rare'){
        if(!exact(c,['kind','id']))return false;
        try{planRareClaim(s,c);return true;}catch{return false;}
    }
    if(['buy','sell','reroll'].includes(c.kind)){
        if(!exact(c,c.kind==='reroll'?['kind']:['kind','id']))return false;
        try{planMarketAction(s,c);return true;}catch{return false;}
    }
    if(c.kind==='enter'){
        const nextPhase=e.contract.phase+1;
        return e.status==='shop'&&nextPhase<=atlasLimit(s.atlasMode)&&!readRareDraft(s)?.offers.length&&
            exact(c,campaignPhase(nextPhase,e.contract.campaignId).boss?['kind','type','maintenance','anomalyId']:['kind','type','maintenance'])&&
            availableAtlasDestinations(s).some(r=>r.type===c.type&&r.anomalyId===(c.anomalyId??null))&&validMaintenance(b.blocks,c.type,c.maintenance);
    }
    if(c.kind==='shield')return exact(c,['kind'])&&e.status==='shield';
    if(c.kind==='extract')return exact(c,['kind'])&&['portal','extract'].includes(e.status);
    if(c.kind==='reserve')return exact(c,['kind'])&&reserveAvailable(e.contract.anomalyId)&&e.openingResolved&&['playing','portal'].includes(e.status);
    if(!e.openingResolved||!['playing','portal'].includes(e.status)||e.portal&&!portalActionAllowed(e.portal,c.kind))return false;
    if(c.kind==='launch')return (exact(c,['kind','lane','rotation'])||exact(c,['kind','lane','rotation','joker'])&&c.joker===true&&canActivate(s.gadgets,'dark_matter','launch'))&&coord(c.lane)&&e.energy.current>0&&legalReactorLane(b,s.seed,e.contract.phase,c.lane,s.relics)&&
        [null,'down','right','up','left'].includes(c.rotation)&&
        (c.rotation===null||rotationOptions(s).includes(c.rotation));
    if(c.kind==='gadget'&&c.id==='wormhole')return exact(c,['kind','id','first','second'])&&canActivate(s.gadgets,c.id,c.kind)&&Boolean(wormholePair(b.blocks,b.fields,c.first,c.second));
    if(c.kind==='gadget'&&['big_bang','time_stasis'].includes(c.id))return exact(c,['kind','id'])&&canActivate(s.gadgets,c.id,c.kind)&&(c.id==='big_bang'?b.blocks.length>=2:b.stasisLaunches===0);
    if(c.kind==='gadget'&&c.id==='supernova')return exact(c,['kind','id'])&&canActivate(s.gadgets,c.id,c.kind)&&supernovaTargets(b.blocks).length>0;
    if(c.kind==='gadget')return exact(c,['kind','id','r','c'])&&['disruptor','unstable_core'].includes(c.id)&&coord(c.r)&&coord(c.c)&&
        canActivate(s.gadgets,c.id,c.kind)&&(c.id==='unstable_core'?blastTargets(b.blocks,c.r,c.c).length>0:b.blocks.some(x=>x.r===c.r&&x.c===c.c));
    return false;
}
function badSpecialCounters(b,relics,threshold,configurationId,anomalyId){
    const precision=reactorPrecisionRules({configurationId,relics});
    const thermal=relics.find(r=>r.id==='thermal_core')?.level??0;
    if(b.resonanceGold>resonanceCap(relics.find(r=>r.id==='resonance')?.level??0))return true;
    if(b.crusherWalls&&!relics.some(r=>r.id==='sbriciolatore')||b.overdriveTurns>(relics.some(r=>r.id==='overdrive'&&r.level>=2)?5:relics.some(r=>r.id==='overdrive')?3:0)||
        (b.superconductorTurns||b.superconductorUsed)&&!relics.some(r=>r.id==='superconduttore'&&r.level===3))return true;
    if(b.phoenixRespawns>phoenixCap(relics.find(r=>r.id==='phoenix')?.level??0)||b.apocalypseEvents&&!relics.some(r=>r.id==='apocalypse'))return true;
    if(b.mirrorClones>mirrorCap(relics.find(r=>r.id==='mirror')?.level??0))return true;
    if(b.blocks.some(x=>x.isSniperPromoted)&&!relics.some(r=>r.id==='sniper'&&r.level===3))return true;
    if(b.metronomeUsed&&!relics.some(r=>r.id==='metronomo'&&r.level===3))return true;
    if(b.thermalGold>thermalCap(thermal)||!permanentFields(thermal,anomalyId).every(p=>b.fields.some(f=>f.type===p.type&&f.r===p.r&&f.c===p.c)))return true;
    return b.scavengerGold>scavengerCap(relics.find(r=>r.id==='scavenger')?.level??0)||b.bulldozerGold>bulldozerCap(relics.find(r=>r.id==='bulldozer')?.level??0)||(b.diagonalGold>0&&!relics.some(r=>r.id==='diagonal'&&r.level>=2))||b.surveyGold>trackerCap(relics)||b.surveyGold>b.navigation.captures*(1+2*(relics.find(r=>r.id==='survey_tracker')?.level??0))||
        (!reactorCoreRules(configurationId).impact&&!relics.some(r=>r.id==='breach_bit')&&b.navigation.lastBreach!==-1)||b.coreWallGold>reactorCoreRules(configurationId).wallGoldCap||
        (!['beacon','parallax','gatekeeper_beacon'].includes(b.navigationMode)&&!relics.some(r=>['survey_coil','survey_tracker','parallax_recall'].includes(r.id))&&b.navigation.captures!==0)||
        b.twinDropCounter>Math.min(b.launchCount,Math.max(0,threshold-1))||(b.navigation.lastPrecision<0&&b.navigation.lastPrecision!==-precision.cooldown)||(!precision.limit&&b.navigation.lastPrecision!==-precision.cooldown);
}
export function validDraft(s){
    try{
        if(!exact(s,keys)||s.schema!==schemaFor(s.atlasMode)||s.version!==5||!safeId(s.runId)||!token(s.seed,200)||!count(s.revision)||
            !validReactorConfiguration(s.configurationId)||!validEncounter(s.encounter)||!s.encounter.openingResolved||
            // The chosen Atlas mode, schema and every contract must agree.
            s.encounter.contract.campaignId!==atlasCampaignId(s.atlasMode)||
            s.encounter.contract.phase>atlasLimit(s.atlasMode)||(campaignPhase(s.encounter.contract.phase,s.encounter.contract.campaignId).boss?!PILOT_BOSS_ANOMALIES.includes(s.encounter.contract.anomalyId):s.encounter.contract.anomalyId!==null)||
            s.encounter.contract.modifiers.accumulatorLevel!==0||s.encounter.contract.modifiers.merchant!==reactorEconomy(s.configurationId).merchant||
            s.board.shieldUsed!==s.encounter.shieldUsed||s.board.launchCount!==s.encounter.energy.spent||
            !validGadgets(s.gadgets)||s.gadgets.coreId!==reactorCoreRules(s.configurationId).coreId||
            !validPilotRelics(s.relics)||!validPilotRelics(s.initialRelics))return false;
        if(reactorCoreRules(s.configurationId).starterBulldozer&&!s.initialRelics.some(r=>r.id==='bulldozer'))return false;
        if(s.research!==null&&!validResearchSnapshot(s.research,s.seed,s.configurationId))return false;
        if(![OPEN_ATLAS,SEEDED_ATLAS,FORGE_ATLAS,FORGE_COMPLETE_ATLAS,PROBABILITY_ATLAS,FULL_ATLAS,P14_ATLAS,P16_ATLAS,P14_TARGET_ATLAS,P14_GROWTH_ATLAS,P14_SECTOR_ATLAS,P14_MISSION_ATLAS,P14_SIGNATURE_ATLAS,P14_FINALE_ATLAS,P14_VOID_ATLAS,P14_SCARCITY_ATLAS,P14_DUAL_ATLAS,P14_BALANCE_ATLAS,P14_POWER_ATLAS,P14_SYNERGY_ATLAS,P14_ASCENT_ATLAS,P14_ASCENT_VOID_ATLAS,P14_ASCENT_SCARCITY_ATLAS,P14_ASCENT_DUAL_ATLAS,P14_ASCENT_COMPRESSION_ATLAS,...ECHO_ATLAS_MODES].includes(s.atlasMode)||seededAtlas(s.atlasMode)&&!s.research)return false;
        const protocol=preparationFor(s.preparation);if(!protocol||!s.research&&s.preparation!=='none'||(s.gadgets.controlLevel??0)!==(protocol.control??0))return false;
        if(ECHO_ATLAS_MODES.includes(s.atlasMode)&&(s.progressionMode!=='practice'||s.market.length||s.history.length))return false;
        if(!['practice','random'].includes(s.progressionMode)||s.progressionMode==='random'&&(!s.research||JSON.stringify(s.initialRelics)!==JSON.stringify(reactorStarterRelics(s.configurationId,[]))))return false;
        const phase=s.encounter.contract.phase;
        if(!Array.isArray(s.history)||s.history.length!==phase-1)return false;
        const clears=[...s.history,...(['shop','victory'].includes(s.encounter.status)?[s.encounter]:[])];
        const ledger=replayMarket(s.seed,s.initialRelics,s.market,clears,s.configurationId,s.research,s.encounter.contract.campaignId);
        if(JSON.stringify(ledger.relics)!==JSON.stringify(s.relics))return false;
        for(const bossPhase of atlasBossPhases(s.atlasMode).filter(p=>p<phase))if(!ledger.rareChoices[bossPhase]){
            const prior=s.history[bossPhase-1],owned=replayMarket(s.seed,s.initialRelics,s.market.filter(a=>a.phase<bossPhase),clears,s.configurationId,s.research,s.encounter.contract.campaignId).relics;
            if(researchRareDraft({seed:s.seed,phase:bossPhase,anomalyId:prior.contract.anomalyId,relics:owned,campaignId:s.encounter.contract.campaignId}).length)return false;
        }
        if(s.market.some(a=>a.phase>=atlasLimit(s.atlasMode)&&a.kind!=='claim-rare'))return false;
        if(!validMasteryTotals(s.mastery,s.revision,s.encounter.contract.campaignId)||!validProofEvidence({gravityMask:s.masteryGravityMask,purchases:s.progressionMode==='random'?ledger.acquisitions:[]},s.mastery)||s.progressionMode==='practice'&&s.masteryGravityMask!==0||s.mastery.validPurchases!==(s.progressionMode==='random'?ledger.acquisitions.length:0)||s.progressionMode==='practice'&&Object.values(s.mastery).some(Boolean))return false;
        const masteryPhase=campaignForId(s.encounter.contract.campaignId).masteryCheckpoint;
        const checkpointDue=s.progressionMode==='random'&&(phase>masteryPhase||phase===masteryPhase&&s.encounter.status==='shop');
        if(checkpointDue){
            const cp=s.masteryCheckpoint,proof={gravityMask:s.masteryGravityMask,purchases:ledger.acquisitions};
            if(!validMasteryCheckpoint(cp,s.mastery,proof,s.revision,s.encounter.contract.campaignId))return false;
            const paidAtCheckpoint=replayMarket(s.seed,s.initialRelics,s.market.filter(a=>a.phase<masteryPhase),clears,s.configurationId,s.research,s.encounter.contract.campaignId).acquisitions.sort();
            if(JSON.stringify(cp.purchases)!==JSON.stringify(paidAtCheckpoint))return false;
            if(phase===masteryPhase&&(JSON.stringify(cp.totals)!==JSON.stringify(s.mastery)||cp.gravityMask!==s.masteryGravityMask))return false;
        }else if(s.masteryCheckpoint!==null)return false;
        const phaseLoadout=['shop','victory'].includes(s.encounter.status)?replayMarket(s.seed,s.initialRelics,s.market.filter(a=>a.phase<phase),clears,s.configurationId,s.research,s.encounter.contract.campaignId).relics:s.relics;
        if(!validBoard(s.board,phaseLoadout,s.encounter.contract.campaignId)||!validQuarryBoard(s)||s.board.driftUsed&&(s.encounter.contract.type!=='drift'||s.board.launchCount===0)||s.encounter.contract.type==='drift'&&(!s.research||s.encounter.mission!==(s.board.productiveRotations===2))||JSON.stringify(s.gadgets.rareOwned)!==JSON.stringify(admittedRareActives(phaseLoadout)))return false;
        if(s.gadgets.supernovaUsed!==Boolean(s.board.supernovaPhase)||s.board.supernovaPhase>s.encounter.contract.phase||
            s.board.supernovaPhase&&!s.gadgets.rareOwned.includes('supernova')||s.gadgets.rareUses.supernova!==Number(s.board.supernovaPhase===s.encounter.contract.phase))return false;
        if(s.board.stasisLaunches&&!s.gadgets.rareUses.time_stasis)return false;
        const tuner=phaseLoadout.find(r=>r.id==='phase_tuner')?.level??0;
        const tracker=s.configurationId==='core_cartographer:tracker';
        const anomalyId=s.encounter.contract.anomalyId;
        if((['parallax','gatekeeper'].includes(anomalyId)||reactorCoreRules(s.configurationId).coreId==='core_cartographer')&&
            s.board.navigationMode!==navigationModeFor(s.configurationId,anomalyId))return false;
        if(s.board.blocks.filter(b=>Object.hasOwn(b,'parallaxFrost')).length>2)return false;
        const laserUses=s.gadgets.initial.disruptor+s.gadgets.recharges.tuner+s.gadgets.recharges.tracker-s.gadgets.charges.disruptor;
        if(s.gadgets.phaseTunerLevel!==tuner||!count(laserUses)||s.gadgets.baseUsed.disruptor!==Math.min(s.gadgets.base.disruptor,laserUses)||
            tuner!==3&&s.gadgets.tunerProgress!==0||s.gadgets.recharges.tracker>(tracker?Math.min(2,Math.floor(s.board.navigation.captures/2)):0))return false;
        const condenser=phaseLoadout.find(r=>r.id==='condensatore')?.level??0;
        const jokerUses=s.gadgets.initial.dark_matter+s.gadgets.recharges.condensatore-s.gadgets.charges.dark_matter;
        if(s.gadgets.condensatoreLevel!==condenser||!count(jokerUses)||jokerUses>s.board.launchCount||
            s.gadgets.baseUsed.dark_matter!==Math.min(s.gadgets.base.dark_matter,jokerUses)||s.gadgets.recharges.condensatore>s.board.launchCount)return false;
        const twin=phaseLoadout.find(r=>r.id==='twin_drop'),threshold=twin?(twin.level>=2?3:5):0;
        if(badSpecialCounters(s.board,phaseLoadout,threshold,s.configurationId,anomalyId)||(s.encounter.energy.refundBySource.geometer??0)>Math.floor(s.board.navigation.captures/3))return false;
        let prior=null,totalRevision=0;
        for(const [i,e] of [...s.history,s.encounter].entries()){
            if(!validEncounter(e)||e.contract.campaignId!==s.encounter.contract.campaignId||e.contract.type!=='quarry'&&e.markedWalls!==0||e.contract.phase!==i+1||(i<phase-1&&e.status!=='shop')||!routeAdmitted(s,i+1,e.contract.type,e.contract.anomalyId))return false;
            const missionRule=encounterMission(e.contract);
            if(missionRule&&e.mission!==(missionRule.atExtraction?['shop','victory'].includes(e.status)&&e.energy.current>=2:e.bossProgress.length===missionRule.target))return false;
            // Purchases after extraction belong to the following encounter,
            // even while the current snapshot is still in the shop.
            const phaseRelics=replayMarket(s.seed,s.initialRelics,s.market.filter(a=>a.phase<i+1),clears,s.configurationId,s.research,s.encounter.contract.campaignId).relics;
            if(!validOwnedRefunds(e.energy,phaseRelics,s.configurationId)||e.contract.modifiers.accumulatorLevel!==0||(e.contract.modifiers.initialBoost??0)!==protocol.energy||e.contract.modifiers.merchant!==reactorEconomy(s.configurationId).merchant||
                e.reward&&e.reward.inputs.investor!==reactorEconomy(s.configurationId).investor)return false;
            // Bind every reward to encounter-time ownership, not the next build.
            if(e.reward&&e.reward.inputs.contractLevel!==(phaseRelics.find(r=>r.id==='golden_contract')?.level??0))return false;
            if(prior&&(prior.reward.breakdown.carry!==e.contract.energy.carryIn||
                prior.wallet-ledger.spent[i]+ledger.sales[i]>e.wallet||prior.shieldUsed&&!e.shieldUsed))return false;
            totalRevision+=e.revision;prior=e;
        }
        if(s.revision!==totalRevision+s.market.length)return false;
        const core=reactorCoreRules(s.configurationId);
        if(s.board.rotationRemaining>rotationInterval(phaseLoadout,s.encounter.contract.anomalyId,s.configurationId,s.board.intervalIndex)||
            !core.alternatingInterval&&s.board.intervalIndex!==0||core.rotationDelta!==null&&s.board.nextRotationDelta!==core.rotationDelta||
            (s.encounter.energy.refundBySource.pendulum??0)>Math.ceil(s.board.intervalIndex/2))return false;
        if(['playing','portal'].includes(s.encounter.status)&&!hasEntry(s.board,s.seed,phase,s.relics))return false;
        if(s.pending===null)return true;
        const p=s.pending;
        return exact(p,['revision','actionId','rngState','command'])&&p.revision===s.revision&&p.rngState===s.board.rngState&&
            validCommand(p.command,s)&&p.actionId===pendingId(s,p.command);
    }catch{return false;}
}
export function createDraft({runId,seed,encounter,board,gadgets,relics=[],configurationId=STANDARD_CONFIGURATION,research=null,progressionMode='practice',preparation='none',atlasMode=OPEN_ATLAS}){
    const s={schema:schemaFor(atlasMode),version:5,runId,seed,revision:encounter.revision,configurationId,
        encounter,board:{fields:permanentFields(relics.find(r=>r.id==='thermal_core')?.level??0,encounter.contract.anomalyId),rotationHazard:null,navigationMode:reactorCoreRules(configurationId).coreId==='core_cartographer'?'beacon':null,navigation:newNavigation(reactorCoreRules(configurationId).precisionCooldown),surveyGold:0,coreWallGold:0,intervalIndex:0,diagonalGold:0,scavengerGold:0,bulldozerGold:0,thermalGold:0,resonanceGold:0,crusherWalls:0,mirrorClones:0,phoenixRespawns:0,supernovaPhase:0,stasisLaunches:0,apocalypseEvents:0,overdriveTurns:0,superconductorTurns:0,superconductorUsed:false,metronomeUsed:false,twinDropCounter:0,driftUsed:false,...board},gadgets,relics,initialRelics:structuredClone(relics),research,progressionMode,preparation,atlasMode,mastery:emptyReactorMastery(),masteryGravityMask:0,masteryCheckpoint:null,market:[],history:[],pending:null};
    requireThat(validDraft(s),'Invalid V5 draft');return structuredClone(s);
}
export function readDraft(storage){
    try{
        const raw=storage.getItem(DRAFT_KEY);if(raw===null)return fail('missing');
        let snapshot;try{snapshot=JSON.parse(raw);}catch{return {...fail('invalid-json'),raw};}
        if(!validDraft(snapshot))return {...fail('invalid-draft'),raw};
        return {ok:true,raw,snapshot};
    }catch{return fail('storage-read');}
}
function write(storage,expectedRaw,snapshot){
    if(!validDraft(snapshot))return fail('invalid-draft');
    try{
        if(storage.getItem(DRAFT_KEY)!==expectedRaw)return fail('stale-draft');
        const raw=JSON.stringify(snapshot);storage.setItem(DRAFT_KEY,raw);return {ok:true,raw,snapshot};
    }catch{return fail('storage-write');}
}
export function initializeDraft(storage,snapshot){
    if(!validDraft(snapshot)||snapshot.pending!==null)return fail('invalid-initial');
    return write(storage,null,snapshot);
}
export function stageDraft(storage,{expectedRaw,expectedRevision,command}){
    const r=readDraft(storage);if(!r.ok)return r;
    const s=r.snapshot;
    if(r.raw!==expectedRaw||s.revision!==expectedRevision)return fail('stale-draft');
    if(s.pending||!validCommand(command,s))return fail('invalid-command');
    // Initial command cannot anticipate a manual rotation selection.
    if(command.kind==='launch'&&command.rotation!==null)return fail('invalid-command');
    return write(storage,r.raw,{...s,pending:{revision:s.revision,actionId:pendingId(s,command),
        rngState:s.board.rngState,command:structuredClone(command)}});
}
// The manual decision is part of the ORIGINAL launch intent. No new revision,
// debit, score or RNG consumption. On reload replay the whole launch from the
// stable pre-launch board, never a partial animated state.
export function chooseDraftRotation(storage,{expectedRaw,direction}){
    const r=readDraft(storage);if(!r.ok)return r;
    if(r.raw!==expectedRaw)return fail('stale-draft');
    const s=r.snapshot,p=s.pending;
    if(!p||p.command.kind!=='launch'||p.command.rotation!==null||!['down','right','up','left'].includes(direction))return fail('invalid-rotation');
    const command={...p.command,rotation:direction};
    if(!validCommand(command,s))return fail('invalid-rotation');
    return write(storage,r.raw,{...s,pending:{...p,command}});
}
// Resolver contract is restricted to this draft's supported actions. It must
// be deterministic and side-effect free. The actual hook is NOT yet such a
// resolver. Administrative shield/extraction use real pure domain logic.
export function commitDraft(storage,{expectedRaw,resolve,resolveEntry,resolveReserve,onResolutionError}){
    const r=readDraft(storage);if(!r.ok)return r;
    if(r.raw!==expectedRaw)return fail('stale-draft');
    const s=r.snapshot,p=s.pending;
    if(!p)return fail('no-pending-command');
    try{
        let encounter=s.encounter,board=s.board,gadgets=s.gadgets,history=s.history,market=s.market,relics=s.relics;
        let events=[],records=[],motion=[],offeredGold=0,creditedGold=0,offeredFragments=0,creditedFragments=0,offeredScore=null;
        const localRevision=s.encounter.revision;
        if(p.command.kind==='reserve'){
            requireThat(typeof resolveReserve==='function','Missing reserve resolver');
            board=resolveReserve(structuredClone(s));
            requireThat(validBoard(board,s.relics,s.encounter.contract.campaignId),'Invalid reserve resolution');
            const {nextPiece,reservedPiece,rngState,reserveRecalled,reservePromoted,nextPromoted,...rest}=board;
            const {nextPiece:oldNext,reservedPiece:oldReserve,rngState:oldRng,reserveRecalled:oldRecall,reservePromoted:oldGlow,nextPromoted:oldNextGlow,...oldRest}=s.board;
            requireThat(JSON.stringify(rest)===JSON.stringify(oldRest)&&reservedPiece===oldNext&&
                reserveRecalled===(oldReserve===null?oldRecall:!oldRecall)&&reservePromoted===false&&
                nextPromoted===(oldReserve===null?false:oldGlow||s.relics.some(r=>r.id==='dimensional_pocket'&&r.level===3))&&
                (oldReserve===null||nextPiece===oldReserve&&rngState===oldRng)&&(!oldNextGlow||oldReserve!==null||!nextPromoted),'Invalid reserve transition');
            encounter=settleReserve(s.encounter,{expectedRevision:localRevision});
        }else if(p.command.kind==='claim-rare'){
            ({market,relics}=planRareClaim(s,p.command));
        }else if(['buy','sell','reroll'].includes(p.command.kind)){
            ({market,relics}=planMarketAction(s,p.command));
        }else if(p.command.kind==='enter'){
            requireThat(typeof resolveEntry==='function','Missing phase-entry resolver');
            const ledger=replayMarket(s.seed,s.initialRelics,s.market,[...s.history,s.encounter],s.configurationId,s.research,s.encounter.contract.campaignId);
            const next=nextEncounter(s.encounter,{expectedRevision:localRevision,type:p.command.type,anomalyId:p.command.anomalyId??null});
            next.wallet+=ledger.sales[s.encounter.contract.phase]-ledger.spent[s.encounter.contract.phase];
            const result=resolveEntry(structuredClone(s),structuredClone(p.command),structuredClone(next));
            requireThat(plain(result)&&validBoard(result.board,s.relics,s.encounter.contract.campaignId)&&plain(result.evidence)&&result.board.launchCount===0&&result.board.supernovaPhase===s.board.supernovaPhase&&result.board.stasisLaunches===0&&
                result.board.shieldUsed===next.shieldUsed,'Invalid phase preparation');
            board=result.board;
            requireThat(next.contract.type!=='quarry'||quarrySurvivors(board).length===2&&hasEntry(board,s.seed,next.contract.phase,s.relics),'Invalid Quarry opening');
            requireThat(board.phoenixRespawns===0&&board.mirrorClones===0&&board.apocalypseEvents===0&&
                Array.isArray(result.events??[])&&!(result.events??[]).some(e=>e.type==='rebirth'||e.type==='duplicate'&&e.values?.relic==='mirror'||e.type==='apocalypse'),'Invalid opening destruction counters');
            requireThat(validPhaseBoundary(s.board,board,s.relics,next.contract.anomalyId,result.events??[],s.configurationId,next.contract),'Invalid phase counter reset');
            validateEconomyReceipts(s.board,board,s.relics,result,{kind:'opening',configurationId:s.configurationId});
            const proposals=result.evidence.proposals??[];
            for(const q of proposals)requireThat(s.relics.some(x=>x.id===q.sourceId&&x.level===q.level),'Unowned opening source');
            const opening=settleEncounter(next,{...result.evidence,expectedRevision:0,actionId:nextActionId(next),kind:'opening',
                eventFragments:0,markedWalls:0,hasLegalEntry:hasEntry(board,s.seed,next.contract.phase,s.relics),shieldAvailable:s.relics.some(x=>x.id==='entropic_shield')});
            encounter=opening.encounter;events=result.events??[];records=opening.records;
            offeredGold=result.evidence.eventGold??0;creditedGold=opening.creditedGold;creditedFragments=opening.creditedFragments;
            board={...board,shieldUsed:encounter.shieldUsed};
            gadgets=createGadgetLedger({coreId:reactorCoreRules(s.configurationId).coreId,controlLevel:preparationFor(s.preparation).control??0,rareOwned:admittedRareActives(s.relics),supernovaUsed:s.gadgets.supernovaUsed,phaseTunerLevel:s.relics.find(r=>r.id==='phase_tuner')?.level??0,condensatoreLevel:s.relics.find(r=>r.id==='condensatore')?.level??0});
            history=[...history,s.encounter];
        }else if(p.command.kind==='extract'){
            encounter=extractEncounter(s.encounter,{expectedRevision:localRevision,...baseGadgetUse(gadgets),investor:reactorEconomy(s.configurationId).investor,contractLevel:s.relics.find(r=>r.id==='golden_contract')?.level??0});
        }else if(p.command.kind==='shield'){
            const plan=planShieldPurge(board.blocks,board.angle,{gatedLane:reactorLanePlan(board,s.seed,s.encounter.contract.phase,s.relics).gate,forbiddenCells:board.fields.filter(f=>f.type==='blackhole'),protectedNumeric:hasControlledParadox(s.relics)});
            board={...board,blocks:plan.blocks.map(cleanTerrainBlock),shieldUsed:true};
            encounter=settleShield(s.encounter,{expectedRevision:localRevision,hasLegalEntry:hasEntry(board,s.seed,s.encounter.contract.phase,s.relics),removed:plan.removedIds.length});
            events=plan.removedIds.map(id=>({type:'shield-purge',id}));
        }else{
            requireThat(typeof resolve==='function','Missing board resolver');
            const result=resolve(structuredClone(s),structuredClone(p.command));
            if(result?.needsRotation===true){
                requireThat(p.command.kind==='launch'&&p.command.rotation===null&&rotationOptions(s).length>0,'Unexpected rotation prompt');
                return {...fail('rotation-required'),raw:r.raw};
            }
            requireThat(plain(result)&&validBoard(result.board,s.relics,s.encounter.contract.campaignId)&&plain(result.evidence),'Invalid resolution');
            board=result.board;
            const stasis=p.command.kind==='gadget'&&p.command.id==='time_stasis'?5:Math.max(0,s.board.stasisLaunches-Number(p.command.kind==='launch'));
            requireThat(board.stasisLaunches===stasis&&(!(s.board.stasisLaunches||p.command.kind==='gadget'&&p.command.id==='time_stasis')||board.rotationRemaining===s.board.rotationRemaining&&board.angle===s.board.angle),'Invalid stasis transition');
            requireThat(board.supernovaPhase===(p.command.kind==='gadget'&&p.command.id==='supernova'?s.encounter.contract.phase:s.board.supernovaPhase)&&board.launchCount===s.board.launchCount+Number(p.command.kind==='launch')&&
                board.shieldUsed===s.board.shieldUsed&&board.bounceGoldEvents>=s.board.bounceGoldEvents&&board.combustionWalls>=s.board.combustionWalls&&board.pocketGoldEvents>=s.board.pocketGoldEvents&&board.surveyGold>=s.board.surveyGold&&board.diagonalGold>=s.board.diagonalGold&&board.scavengerGold>=s.board.scavengerGold&&board.bulldozerGold>=s.board.bulldozerGold&&board.thermalGold>=s.board.thermalGold&&board.resonanceGold>=s.board.resonanceGold&&board.crusherWalls>=s.board.crusherWalls&&board.phoenixRespawns>=s.board.phoenixRespawns&&board.apocalypseEvents>=s.board.apocalypseEvents&&board.apocalypseEvents-s.board.apocalypseEvents<=(p.command.kind==='launch'?1:0)&&board.mirrorClones>=s.board.mirrorClones&&board.mirrorClones-s.board.mirrorClones<=(p.command.kind==='launch'?2:0)&&(!s.board.superconductorUsed||board.superconductorUsed)&&(!s.board.metronomeUsed||board.metronomeUsed),'Invalid resolved counters');
            if(p.command.kind==='launch'&&rotationOptions(s).length)requireThat(p.command.rotation!==null,'Missing manual rotation');
            const actionEvents=result.events??[];
            if(!reserveAvailable(s.encounter.contract.anomalyId))requireThat(board.reservedPiece===s.board.reservedPiece&&board.reservePromoted===s.board.reservePromoted&&!actionEvents.some(e=>['reserve-copy','reserve-growth'].includes(e.type)),'Invalid Entropic reserve mutation');
            requireThat(Array.isArray(actionEvents),'Invalid action events');
            const precisionEvents=actionEvents.filter(e=>e.type==='precision'),precisionFusions=actionEvents.filter(e=>e.type==='fusion'&&e.precision===true);
            const primary=actionEvents.find(e=>e.type==='launch');
            const precision=primary&&p.command.kind==='launch'?precisionCandidate(s,primary.id,p.command.joker===true):null;
            // Precision reduces the effective ordinary minimum by one, not
            // necessarily to a pair. Critical Mass alone permits a triple;
            // Micro-Gravity can lower the effective minimum again.
            const precisionSize=value=>Math.max(2,(s.relics.some(r=>r.id==='discount'&&value<=r.level)?2:3)+Number(s.relics.some(r=>r.id==='critical_mass'))-1);
            requireThat(precisionEvents.length===precisionFusions.length&&precisionEvents.length<=1&&
                board.navigation.lastPrecision===(precisionEvents.length?s.board.launchCount:s.board.navigation.lastPrecision)&&
                (!precisionEvents.length||precision&&precisionFusions[0].wave===1&&precisionFusions[0].size===precisionSize(precisionFusions[0].value)&&precisionFusions[0].ids.length===precisionFusions[0].size&&new Set(precisionFusions[0].ids).size===precisionFusions[0].size&&precisionFusions[0].rotation===false&&
                    // A discounted ordinary pair is not a precision event.
                    !(precisionSize(precisionFusions[0].value)===2&&!s.relics.some(r=>r.id==='critical_mass')&&s.relics.some(r=>r.id==='discount'&&precisionFusions[0].value<=r.level))&&
                    precisionFusions[0].ids.includes(primary.id)&&precisionFusions[0].ids.includes(precisionEvents[0].id)&&precisionFusions[0].value<=precision.limit&&precisionFusions[0].value===precisionEvents[0].values.value),'Invalid precision receipt');
            const rotationEvents=actionEvents.filter(e=>e.type==='rotation');
            const due=p.command.kind==='launch'&&s.board.stasisLaunches===0&&s.board.rotationRemaining===1;
            const manual=rotationOptions(s).length>0,core=reactorCoreRules(s.configurationId);
            const descriptor=rotationDescriptor(s.relics,s.encounter.contract.anomalyId,s.configurationId,s.board.intervalIndex);
            const advance=due&&advancesPendulum(s.configurationId,descriptor,manual);
            const expectedIndex=s.board.intervalIndex+Number(advance),delta=board.angle-s.board.angle;
            const expectedDelta=!due?0:manual?manualRotationDelta(s.board.angle,p.command.rotation):core.rotationDelta??s.board.nextRotationDelta;
            requireThat(expectedDelta===null?[90,-90,180].includes(delta):delta===expectedDelta,'Invalid chosen or predicted rotation');
            requireThat(rotationEvents.length===Number(due)&&board.intervalIndex===expectedIndex&&
                board.rotationRemaining===(due?rotationInterval(s.relics,s.encounter.contract.anomalyId,s.configurationId,expectedIndex):s.board.rotationRemaining-Number(p.command.kind==='launch'&&!s.board.stasisLaunches))&&
                (due?rotationEvents[0].delta===delta&&rotationEvents[0].angle===board.angle&&(!manual&&core.rotationDelta!==null?delta===core.rotationDelta:true):delta===0&&board.nextRotationDelta===s.board.nextRotationDelta),'Invalid core rotation receipt');
            requireThat(board.driftUsed===(s.board.driftUsed||s.encounter.contract.type==='drift'&&due),'Invalid Drift turn receipt');
            if(s.encounter.contract.type==='drift'){
                const productive=due&&delta!==0&&!s.encounter.portal&&actionEvents.some(e=>e.type==='fusion'&&e.rotation===true);
                requireThat(board.productiveRotations===Math.min(2,s.board.productiveRotations+Number(productive)),'Invalid Drift mission receipt');
            }
            const formations=actionEvents.filter(e=>e.type==='wall-form');
            requireThat(formations.length<=1&&formations.every(e=>s.encounter.contract.anomalyId==='petrifying'&&due&&delta!==0&&
                e.id===p.actionId+'-petrifying-wall'&&coord(e.r)&&coord(e.c)&&e.values?.source==='petrifying'&&(campaignDifficultyPhase(s.encounter.contract.phase,s.encounter.contract.campaignId)>=7?[-1,-2,-3].includes(e.values.value):campaignDifficultyPhase(s.encounter.contract.phase,s.encounter.contract.campaignId)>=5?[-1,-2].includes(e.values.value):e.values.value===-1)&&
                !s.board.blocks.some(x=>x.id===e.id)),'Invalid Petrifying formation receipt');
            const shifts=actionEvents.filter(e=>e.type==='seismic-shift'),decays=actionEvents.filter(e=>e.type==='mutant-decay');
            requireThat(shifts.length<=1&&shifts.every(e=>s.encounter.contract.anomalyId==='seismic'&&p.command.kind==='launch'&&board.launchCount%3===0&&safeId(e.id)&&coord(e.r)&&coord(e.c)&&coord(e.values?.to?.r)&&coord(e.values?.to?.c)&&Math.abs(e.r-e.values.to.r)+Math.abs(e.c-e.values.to.c)===1&&e.values.source==='seismic'),'Invalid Seismic receipt');
            requireThat(decays.length<=1&&decays.every(e=>s.encounter.contract.anomalyId==='mutant'&&due&&delta!==0&&safeId(e.id)&&coord(e.r)&&coord(e.c)&&count(e.values?.before)&&e.values.before>=1&&e.values.before<=10&&e.values.after===e.values.before-1&&e.values.source==='mutant'),'Invalid Mutant receipt');
            const pendulumDue=Boolean(advance&&descriptor.short&&delta%360!==0&&actionEvents.some(e=>e.type==='fusion'&&e.rotation===true));
            const rebirths=actionEvents.filter(e=>e.type==='rebirth'),clones=actionEvents.filter(e=>e.type==='duplicate'&&e.values?.relic==='mirror'),devastations=actionEvents.filter(e=>e.type==='apocalypse');
            const originalIds=new Set([...s.board.blocks.map(b=>b.id),...actionEvents.filter(e=>e.type==='launch').map(e=>e.id)]);
            requireThat(board.phoenixRespawns-s.board.phoenixRespawns===rebirths.length&&new Set(rebirths.map(e=>e.id)).size===rebirths.length&&rebirths.every(e=>originalIds.has(e.id))&&
                board.mirrorClones-s.board.mirrorClones===clones.length&&new Set(clones.map(e=>e.id)).size===clones.length&&clones.every(e=>!originalIds.has(e.id))&&
                board.apocalypseEvents-s.board.apocalypseEvents===devastations.length,'Invalid destruction relic receipts');
            validateEconomyReceipts(s.board,board,s.relics,result,{kind:p.command.kind,overrun:Boolean(s.encounter.portal),configurationId:s.configurationId});
            const beacons=actionEvents.filter(e=>e.type==='beacon'),plan=reactorLanePlan(s.board,s.seed,s.encounter.contract.phase,s.relics);
            requireThat(beacons.length<=1&&board.navigation.captures===s.board.navigation.captures+beacons.length&&
                board.navigation.lastBeacon===(beacons.length?plan.cycle:s.board.navigation.lastBeacon)&&board.navigationMode===s.board.navigationMode&&
                (!beacons.length||p.command.kind==='launch'&&!p.command.joker&&!plan.claimed&&plan.beacon===p.command.lane&&primary?.id===beacons[0].id&&
                    beacons[0].values.count===board.navigation.captures&&beacons[0].values.cycle===plan.cycle&&beacons[0].values.lane===plan.beacon),'Invalid beacon receipt');
            const breaches=actionEvents.filter(e=>e.type==='breach');
            requireThat(breaches.length<=1&&board.navigation.lastBreach===(breaches.length?plan.cycle:s.board.navigation.lastBreach)&&
                (!breaches.length||p.command.kind==='launch'&&!p.command.joker&&plan.cycle!==s.board.navigation.lastBreach&&
                    (reactorCoreRules(s.configurationId).impact||s.relics.some(r=>r.id==='breach_bit'))&&s.board.blocks.some(b=>b.id===breaches[0].id&&b.val<0)&&
                    actionEvents.some(e=>['wall-damaged','wall-destroyed'].includes(e.type)&&e.id===breaches[0].id)),'Invalid breach receipt');
            const freezes=actionEvents.filter(e=>e.type==='freeze'&&e.values?.source==='parallax');
            requireThat(freezes.length<=1&&(!freezes.length||s.board.navigationMode==='parallax'&&p.command.kind==='launch'&&!p.command.joker&&
                !plan.claimed&&plan.beacon!==null&&plan.beacon!==p.command.lane&&plan.remaining===1&&freezes[0].id===primary?.id)&&
                board.blocks.filter(b=>Object.hasOwn(b,'parallaxFrost')).every(b=>b.parallaxFrost===s.board.launchCount?freezes.some(e=>e.id===b.id):
                    !delta&&s.board.blocks.some(x=>x.id===b.id&&x.parallaxFrost===b.parallaxFrost)),'Invalid Parallax frost receipt');
            const geometerDue=Boolean(beacons.length&&coreRefundLevel(s.configurationId,'geometer')&&board.navigation.captures%3===0);
            const proposals=result.evidence.proposals??[],geometer=proposals.filter(q=>q.sourceId==='geometer'),pendulum=proposals.filter(q=>q.sourceId==='pendulum');
            requireThat(pendulum.length===Number(pendulumDue)&&pendulum.every(q=>q.level===1&&q.amount===1&&q.eligible),'Invalid Pendulum proposal');
            requireThat(geometer.length===Number(geometerDue)&&geometer.every(q=>q.level===1&&q.amount===1&&q.eligible),'Invalid Geometer proposal');
            for(const q of proposals)requireThat(coreRefundLevel(s.configurationId,q.sourceId)===q.level||s.relics.some(x=>x.id===q.sourceId&&x.level===q.level),'Unowned refund source');
            const missionRule=encounterMission(s.encounter.contract),bossProgress=advanceBossProgress(s.encounter,p.command,actionEvents,p.actionId);
            const missionFusions=actionEvents.filter(e=>e.type==='fusion');
            if(missionRule?.id==='event_horizon')requireThat(missionFusions.every(e=>Array.isArray(e.cells)&&e.cells.length===e.size&&e.cells.every(c=>coord(c.r)&&coord(c.c))&&new Set(e.cells.map(c=>c.r+':'+c.c)).size===e.size),'Invalid Horizon fusion coordinates');
            if(missionRule?.id==='mutant')requireThat(missionFusions.every(e=>piece(e.resultValue)&&e.resultValue>=e.value),'Invalid Mutant fusion result');
            const markedWalls=quarryDestruction(s,p.command,board,actionEvents);
            const mission=s.encounter.contract.type==='quarry'?s.encounter.markedWalls+markedWalls===2:missionRule?!missionRule.atExtraction&&bossProgress.length===missionRule.target:routeMissionEvidence(s,p.command,actionEvents,board);
            encounter=settleEncounter(s.encounter,{...result.evidence,markedWalls,mission,bossProgress,expectedRevision:localRevision,actionId:p.actionId,kind:p.command.kind,
                hasLegalEntry:hasEntry(board,s.seed,s.encounter.contract.phase,s.relics),shieldAvailable:s.relics.some(x=>x.id==='entropic_shield')});
            records=encounter.records;events=result.events??[];motion=result.motion??[];
            offeredGold=result.evidence.eventGold??0;offeredFragments=result.evidence.eventFragments??0;offeredScore=result.evidence.score;
            creditedGold=encounter.creditedGold;creditedFragments=encounter.creditedFragments;encounter=encounter.encounter;
            board={...board,shieldUsed:encounter.shieldUsed};
            if(p.command.kind==='gadget')gadgets=consumeGadget(gadgets,{id:p.command.id,kind:'gadget'});
            else if(p.command.joker===true)gadgets=consumeGadget(gadgets,{id:'dark_matter',kind:'launch'});
            const jokerTriggered=result.evidence.jokerTriggered??false;
            const jokerReceipts=events.filter(e=>e.type==='joker_ready'&&e.values?.relic==='condensatore');
            requireThat(typeof jokerTriggered==='boolean'&&jokerReceipts.length===Number(jokerTriggered)&&(!jokerTriggered||p.command.kind==='launch'&&s.relics.some(r=>r.id==='condensatore')&&events.some(e=>e.type==='fusion'&&e.size>=4)&&gadgets.charges.dark_matter===0),'Invalid Joker recharge evidence');
            const bigFusions=result.evidence.bigFusions??0;
            const expectedBig=p.command.kind==='launch'&&s.gadgets.phaseTunerLevel===3?events.filter(e=>e.type==='fusion'&&e.value>=4).length:0;
            requireThat(count(bigFusions)&&bigFusions===expectedBig,'Invalid tuner recharge evidence');
            const trackerEligible=s.configurationId==='core_cartographer:tracker',trackerTriggered=Boolean(beacons.length&&trackerEligible&&board.navigation.captures%2===0);
            const recharged=rechargeGadgets(gadgets,{kind:p.command.kind,jokerTriggered,bigFusions,trackerEligible,trackerTriggered});
            const trackerReceipts=events.filter(e=>e.type==='tracker-ready');
            requireThat(trackerReceipts.length===recharged.credited.tracker&&trackerReceipts.every(e=>e.values.count===1&&e.values.core==='core_cartographer'),'Invalid Tracker recharge receipt');
            const tunerReceipts=events.filter(e=>e.type==='tuner-ready'&&e.values?.relic==='phase_tuner');
            requireThat(tunerReceipts.length===Number(recharged.credited.tuner>0)&&(!tunerReceipts.length||tunerReceipts[0].values.count===recharged.credited.tuner)&&recharged.credited.condensatore===Number(jokerTriggered),'Invalid recharge receipt');
            gadgets=recharged.ledger;
            if(p.command.kind==='launch')gadgets=realRotation(gadgets,board.angle-s.board.angle);
        }
        const acquisitions=p.command.kind==='buy'?replayMarket(s.seed,s.initialRelics,market,[...s.history,s.encounter],s.configurationId,s.research,s.encounter.contract.campaignId).acquisitions:[];
        const mastery=s.progressionMode==='random'?advanceReactorMastery(s.mastery,{kind:p.command.kind,overrun:Boolean(s.encounter.portal),events,acquisitions}):s.mastery;
        const masteryGravityMask=s.progressionMode==='random'?advanceGravityMask(s.masteryGravityMask,{kind:p.command.kind,overrun:Boolean(s.encounter.portal),events,angle:s.board.angle}):s.masteryGravityMask;
        const masteryCheckpoint=s.progressionMode==='random'&&p.command.kind==='extract'&&encounter.contract.phase===campaignForId(encounter.contract.campaignId).masteryCheckpoint?{
            ...(encounter.contract.campaignId?{phase:encounter.contract.phase}:{}),totals:structuredClone(mastery),gravityMask:masteryGravityMask,purchases:replayMarket(s.seed,s.initialRelics,market,[...history,encounter],s.configurationId,s.research,s.encounter.contract.campaignId).acquisitions.sort()
        }:s.masteryCheckpoint;
        const committed=write(storage,r.raw,{...s,revision:s.revision+1,encounter,board,gadgets,history,market,relics,mastery,masteryGravityMask,masteryCheckpoint,pending:null});
        if(!committed.ok)return committed;
        // Presentation output only. Never serialized, never a gameplay input.
        const finaleEvent=finalBossFeedback(s.encounter,encounter,p.command.kind,offeredScore);
        return {...committed,feedback:{revision:committed.snapshot.revision,kind:p.command.kind,...(finaleEvent?{finaleEvent}:{}),
            scoreDelta:p.command.kind==='enter'?encounter.score:encounter.score-s.encounter.score,
            refunds:records.reduce((n,r)=>n+r.accepted,0),refundRecords:structuredClone(records),offeredGold,creditedGold,offeredFragments,creditedFragments,
            jokerRecharge:p.command.kind==='launch'?gadgets.recharges.condensatore-s.gadgets.recharges.condensatore:0,
            laserRecharge:p.command.kind==='launch'?gadgets.recharges.tuner-s.gadgets.recharges.tuner+gadgets.recharges.tracker-s.gadgets.recharges.tracker:0,
            relicActivations:relicActivations(s.relics,events,records,p.command.kind),
            fusionCount:events.filter(e=>e.type==='fusion').length,
            waveCount:Math.max(0,...events.filter(e=>e.type==='fusion').map(e=>e.wave)),
            maxMerge:Math.max(0,...events.filter(e=>e.type==='fusion').map(e=>e.size)),
            rotation:events.find(e=>e.type==='rotation')?.delta??null,
            portalOpened:!s.encounter.portal&&Boolean(encounter.portal)||p.command.kind==='enter'&&Boolean(encounter.portal),
            portalBonusEarned:!s.encounter.portal?.bonusEarned&&Boolean(encounter.portal?.bonusEarned),
            extracted:p.command.kind==='extract',reward:p.command.kind==='extract'?encounter.reward.breakdown.gold:0,
            shield:!s.encounter.shieldUsed&&encounter.shieldUsed||p.command.kind==='shield',
            changedIds:events.filter(e=>e.type==='fusion').flatMap(e=>e.ids),
            launchId:events.find(e=>e.type==='launch')?.id??null,
            rareEffects:[...new Set(events.flatMap(e=>['blast','supernova','big_bang','stasis_start','stasis_end','sacrifice','paradox_boost'].includes(e.type)?[e.type]:e.type==='exchange'&&e.values?.relic==='wormhole'?['wormhole']:[]))],
            motion:structuredClone(motion),navigationEvents:events.filter(e=>e.type==='beacon'||e.type==='breach'||e.type==='thaw'||e.type==='freeze'&&e.values?.source==='parallax').map(e=>e.type),terrainContacts:events.filter(e=>['hotzone','mutation','corrode','erode','absorb','refract','repulse','emission','exchange','freeze'].includes(e.type)).map(e=>e.type),singularity:events.some(e=>e.type==='singularity')}};
    }catch(error){try{onResolutionError?.(String(error?.message??error));}catch{/* diagnostics cannot affect a transaction */}return fail('resolution-error');}
}
