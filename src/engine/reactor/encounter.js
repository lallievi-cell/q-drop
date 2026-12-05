import {VERSIONS,REACTOR_RULES,count,add,requireThat} from './rules.js';
import {createContract,extractionReward} from './contract.js';
import {campaignForId} from './campaignLayout.js';
import {createEnergy,settleEnergy,shieldEnergy,validEnergy} from './energyLedger.js';
import {validBossProgress} from './bossMissions.js';
import {isFinalBoss,validFinalBossState,settleFinalDamage} from './finalBoss.js';
import {openPortal,advancePortal,validPortal,portalActionAllowed,shouldAutoExtract} from './portal.js';

// This is the encounter domain, not the board simulator. Evidence is produced
// by the future deterministic resolver after ALL cascades, including rotation.
// Never call it with evidence supplied directly by a UI or a loaded save.
const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v!==null&&typeof v==='object'?
    '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
const equal=(a,b)=>canonical(a)===canonical(b);
export function createEncounter({phase=1,type='transit',anomalyId=null,carryIn=0,modifiers={},shieldUsed=false,wallet=0,campaignId}={}){
    requireThat(typeof shieldUsed==='boolean'&&count(wallet),'Invalid initial encounter');
    const contract=createContract({phase,type,anomalyId,carryIn,modifiers,campaignId});
    return {versions:VERSIONS,contract,energy:createEnergy(contract.energy.start),status:'playing',
        score:0,...(isFinalBoss(contract)?{finalBreaks:[]}:{}),wallet,portal:null,shieldUsed,revision:0,mission:false,bossProgress:[],markedWalls:0,eventFragments:0,
        openingResolved:false,reward:null,reason:null};
}
export function validEncounter(s){
    try{
        if(!s||!equal(s.versions,VERSIONS)||!validEnergy(s.energy)||!count(s.score)||!count(s.wallet)||!count(s.revision)||
            typeof s.shieldUsed!=='boolean'||typeof s.openingResolved!=='boolean'||typeof s.mission!=='boolean'||!validBossProgress(s)||!count(s.markedWalls)||s.markedWalls>2||
            !count(s.eventFragments)||s.eventFragments>1||!['playing','portal','extract','shield','shop','victory','gameover'].includes(s.status))return false;
        const c=s.contract;
        if(!equal(c,createContract({phase:c.phase,type:c.type,anomalyId:c.anomalyId,carryIn:c.energy.carryIn,modifiers:c.modifiers,campaignId:c.campaignId}))||
            s.energy.start!==c.energy.start||s.energy.shieldGranted>0&&!s.shieldUsed||!validFinalBossState(s))return false;
        const won=['portal','extract','shop','victory'].includes(s.status);
        if(won?!validPortal(s.portal,c.target,s.score):s.portal!==null)return false;
        if(s.portal&&s.portal.energyAtOpen>s.energy.start)return false;
        if(!won&&s.score>=c.target)return false;
        if(s.status==='playing'&&s.energy.current===0)return false;
        if(s.status==='shield'&&!s.shieldUsed)return false;
        if(s.status==='portal'&&(s.energy.current===0||s.portal.launchesUsed>=REACTOR_RULES.extraLaunches||s.portal.gadgetsUsed>=REACTOR_RULES.extraGadgets))return false;
        if(s.status==='gameover'?!['energy','grid','shield-failed'].includes(s.reason):s.reason!==null)return false;
        if(!s.openingResolved&&(s.revision!==0||s.score!==0||s.energy.spent!==0||s.status!=='playing'))return false;
        if(['shop','victory'].includes(s.status)){
            const r=s.reward;
            if(!r||!count(r.walletBefore)||!r.inputs)return false;
            const expected=extractionReward(c,{...r.inputs,energy:s.energy.current,portal:s.portal,mission:s.mission,markedWalls:s.markedWalls,wallet:r.walletBefore});
            if(!equal(r.breakdown,expected)||s.wallet!==add(r.walletBefore,expected.gold))return false;
            if((s.status==='victory')!==(c.phase===campaignForId(c.campaignId).length))return false;
        }else if(s.reward!==null)return false;
        return true;
    }catch{return false;}
}
const finish=s=>{requireThat(validEncounter(s),'Encounter invariant');return s;};
const checkRevision=(s,revision)=>requireThat(validEncounter(s)&&revision===s.revision,'Stale or invalid encounter');
export const nextActionId=s=>'p'+s.contract.phase+':a'+(s.revision+1);

// Status "shield" is a request for a separate, deterministic administrative
// board purge, not a second paid launch. Its consumed flag is already latched.
function evaluate(s,hasLegalEntry,shieldAvailable){
    if(s.portal)return {...s,status:shouldAutoExtract(s.portal,s.energy,hasLegalEntry)?'extract':'portal'};
    if(s.score>=s.contract.target){
        const portal=openPortal({target:s.contract.target,score:s.score,energy:s.energy,actionId:'p'+s.contract.phase+':a'+s.revision});
        return {...s,portal,status:shouldAutoExtract(portal,s.energy,hasLegalEntry)?'extract':'portal'};
    }
    if(s.energy.current>0&&hasLegalEntry)return {...s,status:'playing'};
    if(shieldAvailable&&!s.shieldUsed){
        const energy=shieldEnergy(s.energy);
        return {...s,energy,shieldUsed:true,status:hasLegalEntry&&energy.current>0?'playing':'shield'};
    }
    return {...s,status:'gameover',reason:hasLegalEntry?'energy':'grid'};
}

export function settleEncounter(s,{expectedRevision,actionId,kind,score,hasLegalEntry,proposals=[],eventGold=0,eventFragments=0,
    mission=false,bossProgress=s.bossProgress,markedWalls=0,shieldAvailable=false,waves=0}){
    checkRevision(s,expectedRevision);
    requireThat(actionId===nextActionId(s)&&['playing','portal'].includes(s.status)&&
        ['opening','launch','gadget'].includes(kind)&&count(score)&&score>=s.score&&typeof hasLegalEntry==='boolean'&&
        count(eventGold)&&count(eventFragments)&&typeof mission==='boolean'&&count(markedWalls)&&markedWalls<=2&&
        typeof shieldAvailable==='boolean'&&count(waves)&&waves<=REACTOR_RULES.cascadeLimit,'Invalid resolution evidence');
    requireThat(kind==='opening'?!s.openingResolved:s.openingResolved,'Opening must resolve exactly once');
    requireThat(!s.portal||portalActionAllowed(s.portal,kind),'Overrun limit');
    requireThat(kind!=='opening'||eventFragments===0,'Opening fragment farming');
    const {energy,records}=settleEnergy(s.energy,{actionId,kind,proposals});
    const damage=settleFinalDamage(s,kind,score);score=damage.score;
    let portal=s.portal,creditedGold=eventGold;
    if(portal){
        const extra=advancePortal(portal,{target:s.contract.target,previousScore:s.score,score,kind,eventGold});
        portal=extra.portal;creditedGold=extra.creditedGold;
    }
    const creditedFragments=s.portal?0:Math.min(eventFragments,1-s.eventFragments);
    const next={...s,revision:add(s.revision,1),openingResolved:true,...damage,energy,portal,
        wallet:add(s.wallet,creditedGold),eventFragments:s.eventFragments+creditedFragments,
        mission:s.mission||!s.portal&&kind!=='opening'&&mission,
        bossProgress:s.portal||kind==='opening'?s.bossProgress:[...bossProgress],
        markedWalls:s.portal||kind==='opening'?s.markedWalls:Math.min(2,s.markedWalls+markedWalls)};
    return {encounter:finish(evaluate(next,hasLegalEntry,shieldAvailable)),records,creditedGold,creditedFragments};
}
// Reserve is a preparation action, not a launch or a gadget. It advances
// the transaction revision only, including after the portal opens.
export function settleReserve(s,{expectedRevision}){
    checkRevision(s,expectedRevision);
    requireThat(s.openingResolved&&['playing','portal'].includes(s.status),'Reserve unavailable');
    return finish({...s,revision:add(s.revision,1)});
}
export function settleShield(s,{expectedRevision,hasLegalEntry,removed}){
    checkRevision(s,expectedRevision);
    requireThat(s.status==='shield'&&typeof hasLegalEntry==='boolean'&&count(removed)&&removed<=3,'Invalid shield completion');
    const next={...s,revision:add(s.revision,1)};
    return finish(hasLegalEntry&&s.energy.current>0?{...next,status:'playing'}:{...next,status:'gameover',reason:'shield-failed'});
}
export function extractEncounter(s,{expectedRevision,contractLevel=0,investor=false,baseGadgets=0,baseGadgetsConsumed=0,overrunLevel=0}){
    checkRevision(s,expectedRevision);
    requireThat(['portal','extract'].includes(s.status),'No extraction available');
    const inputs={contractLevel,investor,baseGadgets,baseGadgetsConsumed,overrunLevel};
    const mission=s.mission||s.contract.anomalyId==='photonic'&&s.energy.current>=2;
    const breakdown=extractionReward(s.contract,{...inputs,energy:s.energy.current,portal:s.portal,mission,markedWalls:s.markedWalls,wallet:s.wallet});
    return finish({...s,mission,revision:add(s.revision,1),status:s.contract.phase===campaignForId(s.contract.campaignId).length?'victory':'shop',
        reward:{walletBefore:s.wallet,inputs,breakdown},wallet:add(s.wallet,breakdown.gold)});
}

// Pure no-purchase handoff for M1 tests. The future shop/Atlas adapter must
// settle purchases and select an available canonical node before constructing
// this encounter; this helper does not implement that authority.
export function nextEncounter(s,{expectedRevision,type,anomalyId=null,modifiers=s.contract.modifiers}){
    checkRevision(s,expectedRevision);
    requireThat(s.status==='shop','Previous encounter not extracted');
    return createEncounter({phase:s.contract.phase+1,type,anomalyId,carryIn:s.reward.breakdown.carry,
        modifiers,shieldUsed:s.shieldUsed,wallet:s.wallet,campaignId:s.contract.campaignId});
}
