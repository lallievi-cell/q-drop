import {preparePhaseBoard} from '../phaseBoard';
import {getGravityDir} from '../grid';
import {shuffleArray} from '../prng';
import {applyGravityStep} from '../gravity';
import {createSeededRng} from '../prng';
import {requireThat} from './rules.js';
import {validDraft,validMaintenance} from './saveDraft.js';
import {resolveOpeningBoard} from './boardResolver.js';
import {cleanTerrainBlock} from './terrain.js';
import {phaseReset} from './phaseCounters.js';
import {reactorWallCount} from './coreLoadout.js';
import {atlasLimit,atlasQuarryPhase,atlasCampaignId,PROBABILITY_ATLAS,FULL_ATLAS} from './atlas.js';
import {campaignDifficultyPhase,echoCampaign,echoOpeningWallCount,P14_ASCENT_CAMPAIGN_ID} from './campaignLayout.js';
import {drawWallValue} from '../turnRules';
import {nextEncounter} from './encounter.js';
import {legalReactorLane} from './navigation.js';
import {quarryIds,quarrySurvivors} from './quarry.js';

// Expanded schedules restore the original reinforced wall onset at anchor 5.
// Keep old seeded-v1..v5 entry draws byte-compatible; Quarry marks stay weak.
export function entryWallValue({atlasMode,phase,campaignId,marked=false},rng){
    const difficulty=campaignDifficultyPhase(phase,campaignId);
    if(marked)return -1;
    const graded=campaignId?difficulty>=5:[PROBABILITY_ATLAS,FULL_ATLAS].includes(atlasMode)&&difficulty>=7;
    return graded?drawWallValue(difficulty,rng):-1;
}

// Campaign boundary planner: ordinary routes and original boss anomalies.
// Reuses canonical cleanup and physical gravity; maintenance never grants
// wall/fusion rewards. Opening cascades are real resolver events.
export function resolvePhaseTwoEntry(s,command,next){
    requireThat(validDraft(s)&&s.pending?.command.kind==='enter'&&s.encounter.contract.phase<atlasLimit(s.atlasMode)&&next.contract.phase===s.encounter.contract.phase+1&&next.contract.campaignId===s.encounter.contract.campaignId&&
        next.contract.type===command.type&&validMaintenance(s.board.blocks,command.type,command.maintenance),'Invalid phase entry');
    return planPhaseOpening(s,command,next);
}
// Echo uses the same canonical opening, but does not mutate or append to
// the previous campaign. Re-key carried blocks because stage action IDs
// restart at p1; coordinates, values and flags are preserved until cleanup.
export function resolveEchoOpening(source,next,gadgets){
    requireThat(validDraft(source)&&source.encounter.status==='victory'&&
        (source.encounter.contract.campaignId===P14_ASCENT_CAMPAIGN_ID||echoCampaign(source.encounter.contract.campaignId))&&
        echoCampaign(next.contract.campaignId)&&next.contract.phase===1&&next.contract.type==='transit','Invalid Echo source');
    const board={...source.board,blocks:source.board.blocks.map((b,i)=>({...b,id:'echo-carried-'+i})),supernovaPhase:gadgets.supernovaUsed?1:0};
    return planPhaseOpening({...source,board,gadgets}, {kind:'enter',type:'transit',maintenance:[]},next);
}
// Pure preview and real entry share exactly the same cleanup, RNG, wall
// placement and opening cascades. Preview does not expose positions or draws.
function planPhaseOpening(s,command,next){
    const rng=createSeededRng(s.board.rngState),dir=getGravityDir(s.board.angle),ids=new Set(command.maintenance);
    const maintained=s.board.blocks.flatMap(b=>{
        if(!ids.has(b.id))return [{...b}];
        if(b.val< -1)return [{...b,val:b.val+1}];
        return [];
    });
    let passes=0;
    const prepared=preparePhaseBoard(maintained,dir,rng,(blocks,gravity)=>{
        requireThat(++passes<=25,'Entry gravity safety limit');
        return applyGravityStep(blocks,gravity,{rng,gridHazards:[],activeRelics:[]}).moved;
    });
    const blocks=prepared.blocks.map(block=>{const cleaned=cleanTerrainBlock({...block,parallaxFrost:undefined});if(!s.relics.some(r=>r.id==='sniper'&&r.level===3))delete cleaned.isSniperPromoted;return cleaned;});
    const difficulty=campaignDifficultyPhase(next.contract.phase,next.contract.campaignId);
    const count=next.contract.anomalyId==='petrifying'?0:echoOpeningWallCount(next.contract.campaignId,reactorWallCount(s.configurationId,difficulty),blocks.length);
    const quarry=next.contract.type==='quarry',reset=phaseReset(s.relics,next.contract.anomalyId,s.configurationId,next.contract);
    const eligibleWalls=prepared.wallCells.filter(c=>(next.contract.anomalyId!=='event_horizon'||c.r!==2||c.c!==2)&&(!quarry||!reset.fields.some(f=>f.r===c.r&&f.c===c.c)));
    if(quarry)requireThat(prepared.hasOpenEntry&&eligibleWalls.length>=count+2,'Quarry geometry unavailable');
    if(count&&eligibleWalls.length){
        const cells=shuffleArray(eligibleWalls,rng).slice(0,count+(quarry?2:0));
        for(const [i,cell] of cells.entries())blocks.push({id:quarry&&i>=count?quarryIds(next.contract.phase)[i-count]:i===0?'reactor-p'+next.contract.phase+'-wall':'reactor-p'+next.contract.phase+'-wall-'+i,r:cell.r,c:cell.c,val:entryWallValue({atlasMode:s.atlasMode,phase:next.contract.phase,campaignId:next.contract.campaignId,marked:quarry&&i>=count},rng),isFrozen:false});
    }
    const board={...s.board,blocks,...reset,rngState:rng.getState(),streak:0,crusherWalls:s.relics.some(r=>r.id==='sbriciolatore')?s.board.crusherWalls:0,shieldUsed:next.shieldUsed};
    const result=resolveOpeningBoard({...s,encounter:next,board,pending:null});
    if(quarry)requireThat(quarrySurvivors(result.board).length===2&&[0,1,2,3,4].some(l=>legalReactorLane(result.board,s.seed,next.contract.phase,l,s.relics))&&result.evidence.score<next.contract.target,'Quarry opening unavailable');
    return result;
}
export function quarryFeasible(s){
    const phase=atlasQuarryPhase(s.atlasMode);
    if(s.encounter.contract.phase!==phase-1||s.encounter.status!=='shop'||atlasLimit(s.atlasMode)<phase||s.encounter.contract.campaignId!==atlasCampaignId(s.atlasMode))return false;
    try{
        const command={kind:'enter',type:'quarry',maintenance:[]};
        const next=nextEncounter(s.encounter,{expectedRevision:s.encounter.revision,type:'quarry'});
        planPhaseOpening(s,command,next);return true;
    }catch{return false;}
}
