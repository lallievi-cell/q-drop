import {preparePhaseBoard} from '../phaseBoard';
import {getGravityDir} from '../grid';
import {shuffleArray} from '../prng';
import {applyGravityStep} from '../gravity';
import {createSeededRng} from '../prng';
import {requireThat} from './rules.js';
import {validDraft,validMaintenance} from './saveDraft.js';
import {resolveOpeningBoard} from './boardResolver.js';
import {cleanTerrainBlock,permanentThermal} from './terrain.js';
import {newNavigation} from './navigation.js';
import {rotationInterval} from './temporalRelics.js';

// Restricted P2/P3 planner: three ordinary routes and two boss anomalies.
// Reuses canonical cleanup and physical gravity; maintenance never grants
// wall/fusion rewards. Opening cascades are real resolver events.
export function resolvePhaseTwoEntry(s,command,next){
    requireThat(validDraft(s)&&s.pending?.command.kind==='enter'&&[1,2].includes(s.encounter.contract.phase)&&next.contract.phase===s.encounter.contract.phase+1&&
        next.contract.type===command.type&&validMaintenance(s.board.blocks,command.type,command.maintenance),'Invalid phase entry');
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
    const blocks=prepared.blocks.map(block=>cleanTerrainBlock({...block,parallaxFrost:undefined}));
    if(next.contract.phase===3&&prepared.wallCells.length){
        const cell=shuffleArray(prepared.wallCells,rng)[0];
        blocks.push({id:'reactor-p3-wall',r:cell.r,c:cell.c,val:-1,isFrozen:false});
    }
    const board={...s.board,blocks,fields:permanentThermal(s.relics.find(r=>r.id==='thermal_core')?.level??0),rotationHazard:null,navigationMode:null,navigation:newNavigation(),surveyGold:0,diagonalGold:0,scavengerGold:0,bulldozerGold:0,thermalGold:0,resonanceGold:0,mirrorClones:0,phoenixRespawns:0,stasisLaunches:0,apocalypseEvents:0,overdriveTurns:0,superconductorTurns:0,superconductorUsed:false,metronomeUsed:false,twinDropCounter:0,rngState:rng.getState(),launchCount:0,rotationRemaining:rotationInterval(s.relics,next.contract.anomalyId),streak:0,
        bounceGoldEvents:0,combustionWalls:0,productiveRotations:0,reserveRecalled:false,nextPromoted:false,pocketGoldEvents:0,shieldUsed:next.shieldUsed};
    return resolveOpeningBoard({...s,encounter:next,board,pending:null});
}
