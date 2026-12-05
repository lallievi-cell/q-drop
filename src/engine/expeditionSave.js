// V4 codec, deliberately isolated until the provider and autosave are journal-aware.
import { legacyRunLoadout,normalizeRunLoadout } from './coreConfigurations';
import { normalizeMasteryRun } from './mastery';
import { normalizeCorePhaseState } from './coreEffects';
import { normalizeExpeditionRoute } from './routeProgress';

export const EXPEDITION_SAVE_VERSION=4;
const count=n=>Number.isSafeInteger(n)&&n>=0;
const uint32=n=>count(n)&&n<=0xffffffff;
const validRunId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(id)&&!['__proto__','constructor','prototype'].includes(id);
export const CLASSIC_ROUTE=Object.freeze({version:0,mode:'classic'});
export const MAX_STATS_KEYS=Object.freeze(['bestPhase','bestScore','maxCombo','maxMerge']);
export const ADD_STATS_KEYS=Object.freeze(['totalPoints','totalFusions','totalWallsDestroyed','totalRuns']);
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function statPatch(value,keys){
    if(!plain(value)||Object.keys(value).some(k=>!keys.includes(k)||!count(value[k])))return null;
    return Object.fromEntries(keys.filter(k=>Object.hasOwn(value,k)).map(k=>[k,value[k]]));
}
export function normalizePhaseReceipt(raw){
    if(!plain(raw)||!validRunId(raw.runId)||!count(raw.sequence)||raw.sequence===0||!count(raw.fragments))return null;
    const statsMax=statPatch(raw.statsMax,MAX_STATS_KEYS),statsAdd=statPatch(raw.statsAdd,ADD_STATS_KEYS);
    if(!statsMax||!statsAdd)return null;
    return {runId:raw.runId,sequence:raw.sequence,fragments:raw.fragments,statsMax,statsAdd};
}
export function normalizePhaseJournal(raw,runId){
    if(!plain(raw)||raw.version!==1||!count(raw.sequence)||!validRunId(runId))return null;
    const receipt=raw.receipt===null?null:normalizePhaseReceipt(raw.receipt);
    if(raw.receipt!==null&&(!receipt||receipt.runId!==runId||receipt.sequence!==raw.sequence))return null;
    return {version:1,sequence:raw.sequence,receipt};
}
export const emptyPhaseJournal=()=>({version:1,sequence:0,receipt:null});

function validBoard(blocks){
    if(!Array.isArray(blocks)||blocks.length>256)return false;
    const ids=new Set(),cells=new Set();
    for(const b of blocks){
        if(!plain(b)||typeof b.id!=='string'||!b.id||!Number.isSafeInteger(b.val)||b.val>10||
            !Number.isInteger(b.r)||!Number.isInteger(b.c)||b.r<0||b.r>=5||b.c<0||b.c>=5)return false;
        if(b.isDestroyed)continue;
        const cell=b.r+':'+b.c;
        if(ids.has(b.id)||cells.has(cell))return false;
        ids.add(b.id);cells.add(cell);
    }
    return true;
}
// Legacy formats retain the existing permissive board semantics; upgrading the
// envelope must never restart, reroll or replace their selected configuration.
export function decodeExpeditionSave(raw){
    if(!plain(raw)||!['playing','shop','gameover'].includes(raw.gameState))return {ok:false,error:'invalid'};
    const version=raw.version;
    if(![undefined,1,2,3,4].includes(version))return {ok:false,error:'version'};
    const loadout=version===3||version===4?normalizeRunLoadout(raw.runLoadout):legacyRunLoadout(raw.selectedCore||raw.masteryRun?.coreId||'core_standard',raw.isDailyRun);
    if(!loadout)return {ok:false,error:'loadout'};
    const masteryRun=normalizeMasteryRun(raw.masteryRun);
    const base={...raw,version:4,selectedCore:loadout.coreId,runLoadout:loadout,
        corePhaseState:normalizeCorePhaseState(raw.corePhaseState),masteryRun};
    if(version!==4)return {ok:true,snapshot:{...base,runRoute:CLASSIC_ROUTE,phaseJournal:null}};
    if(raw.runRoute?.mode==='classic'&&raw.runRoute.version===0&&raw.phaseJournal===null){
        return {ok:true,snapshot:{...base,runRoute:CLASSIC_ROUTE,phaseJournal:null}};
    }
    if(!['random','manual'].includes(loadout.mode)||typeof raw.runSeed!=='string'||!validRunId(raw.runRoute?.runId)||
       !uint32(raw.rngState)||!validBoard(raw.blocks)||!count(raw.phase)||raw.phase<1||
       !count(raw.score)||!count(raw.gold)||!count(raw.movesLeft)||!count(raw.baseMoves)||raw.movesLeft>raw.baseMoves||
       !Array.isArray(raw.activeRelics)||!Array.isArray(raw.shopOffer)||!Number.isSafeInteger(raw.boardAngle)||raw.boardAngle%90!==0){
        return {ok:false,error:'expedition-state'};
    }
    if(!masteryRun||masteryRun.runId!==raw.runRoute.runId||masteryRun.coreId!==loadout.coreId||
       masteryRun.eligible!==(loadout.mode==='random'))return {ok:false,error:'expedition-identity'};
    const route=normalizeExpeditionRoute(raw.runRoute,{seed:raw.runSeed,runId:masteryRun.runId});
    const journal=normalizePhaseJournal(raw.phaseJournal,masteryRun.runId);
    if(!route||!journal||route.activeNode.p!==raw.phase||route.activeNode.spec.target!==raw.targetScore||
       route.activeNode.spec.moves!==raw.baseMoves||route.status!==(raw.gameState==='gameover'?'playing':raw.gameState)||
       (route.pendingIntent&&(journal.receipt||raw.gameState!=='shop'||raw.pendingRareDraft?.choices?.length))||
       (raw.gameState==='gameover'&&!masteryRun.completed&&masteryRun.eligible)){
        return {ok:false,error:'route-journal'};
    }
    if(route.pendingIntent&&route.pendingIntent.rngState!==raw.rngState)return {ok:false,error:'stale-intent'};
    if(raw.gameState==='shop'&&(raw.score<raw.targetScore||raw.activeAnomaly))return {ok:false,error:'uncleared-shop'};
    if(raw.gameState==='playing'&&((raw.activeAnomaly?.id??null)!==route.activeNode.anomalyId))return {ok:false,error:'anomaly'};
    if(route.bossOffer&&(!raw.pendingAnomaly||!raw.alternateAnomaly||
        !route.bossOffer.ids.includes(raw.pendingAnomaly.id)||!route.bossOffer.ids.includes(raw.alternateAnomaly.id)||
        raw.pendingAnomaly.id===raw.alternateAnomaly.id))return {ok:false,error:'boss-offer'};
    return {ok:true,snapshot:{...base,runRoute:route,phaseJournal:journal}};
}
