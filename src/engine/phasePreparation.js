import { GRID_SIZE } from '../utils/constants';
import { getGravityDir,isEntryBlocked } from './grid';
import { applyGravityStep } from './gravity';
import { getPhaseWallCount,preparePhaseBoard } from './phaseBoard';
import { createSeededRng,shuffleArray } from './prng';
import { drawWallValue } from './turnRules';
import { computePhaseSpec } from './routeRules';
import { resolveCoreRules } from './coreRules';

function requireThat(condition,message){if(!condition)throw new RangeError(message);}
function stableJSON(value){
    if(Array.isArray(value))return '['+value.map(stableJSON).join(',')+']';
    if(value&&typeof value==='object')return '{'+Object.keys(value).sort().filter(k=>value[k]!==undefined).map(k=>JSON.stringify(k)+':'+stableJSON(value[k])).join(',')+'}';
    return JSON.stringify(value);
}
function assertLiveBoard(blocks){
    const cells=new Set(),ids=new Set();
    requireThat(Array.isArray(blocks)&&blocks.length<=256,'Invalid phase board');
    for(const b of blocks){
        requireThat(b&&typeof b==='object'&&typeof b.id==='string'&&b.id.length>0&&Number.isSafeInteger(b.val),'Invalid block');
        requireThat(Number.isInteger(b.r)&&Number.isInteger(b.c)&&b.r>=0&&b.r<GRID_SIZE&&b.c>=0&&b.c<GRID_SIZE,'Invalid cell');
        if(b.isDestroyed)continue;
        const key=b.r+':'+b.c;
        requireThat(!cells.has(key)&&!ids.has(b.id),'Duplicate live block');
        cells.add(key);ids.add(b.id);
    }
}
export function phasePreparationFingerprint({blocks,boardAngle,rngState,activeRelics,coreId,configurationId,spec}){
    return stableJSON({blocks,boardAngle,rngState,activeRelics:activeRelics.map(r=>({id:r.id,level:r.level??1})),coreId,configurationId,spec});
}

// Pure planner for the existing preparation algorithm. It returns staged gravity
// events and actual removed walls for the future journal; it never grants rewards,
// emits audio, consumes the caller's RNG or executes the opening fusion cascade.
export function planPhasePreparation(input){
    const {blocks,boardAngle,rngState,activeRelics,coreId,configurationId,spec}=input;
    const expected=computePhaseSpec({p:spec?.p,type:spec?.type,anomalyId:spec?.anomalyId});
    requireThat(stableJSON(expected)===stableJSON(spec)&&spec.p>=2,'Invalid phase spec');
    requireThat(Number.isSafeInteger(rngState)&&rngState>=0&&rngState<=0xffffffff,'Invalid RNG state');
    requireThat(Number.isSafeInteger(boardAngle)&&boardAngle%90===0,'Invalid board angle');
    requireThat(Array.isArray(activeRelics)&&activeRelics.every(r=>typeof r?.id==='string'),'Invalid relic list');
    assertLiveBoard(blocks);
    const rules=resolveCoreRules(coreId,configurationId);
    const rng=createSeededRng(rngState),dir=getGravityDir(boardAngle);
    const hazards=spec.anomalyId==='event_horizon'?[{id:'anomaly_bh',type:'blackhole',r:2,c:2,isPermanent:true}]:[];
    const events=[],removedWalls=[];
    let passes=0;
    const settle=(pieces,direction)=>{
        requireThat(++passes<=256,'Phase preparation did not settle');
        const walls=pieces.filter(b=>b.val<0&&!b.isDestroyed);
        const result=applyGravityStep(pieces,direction,{gridHazards:hazards,activeRelics,rng});
        events.push(...result.events);
        removedWalls.push(...walls.filter(b=>b.isDestroyed||b.val>=0).map(b=>({...b})));
        assertLiveBoard(pieces);
        return result.moved;
    };
    const source=structuredClone(blocks);
    const {blocks:prepared,wallCells,hasOpenEntry}=preparePhaseBoard(source,dir,rng,settle);
    const normalWalls=getPhaseWallCount(spec.p,coreId,spec.anomalyId?{id:spec.anomalyId}:null,rules);
    const fingerprint=phasePreparationFingerprint(input);
    // The existing ordinary phase algorithm permits fewer walls if space is
    // limited. Quarry must never silently award gold for a partial extra spawn.
    if(spec.extraWalls&&(!hasOpenEntry||wallCells.length<normalWalls+spec.extraWalls)){
        return {ok:false,reason:'quarry-space',fingerprint};
    }
    const cells=shuffleArray(wallCells,rng).slice(0,normalWalls+spec.extraWalls);
    const used=new Set(prepared.map(b=>b.id));
    const spawned=[];
    cells.forEach(({r,c},i)=>{
        let id='exp-p'+spec.p+'-wall-'+i;
        while(used.has(id))id+='x';
        used.add(id);
        const wall={id,val:i<normalWalls?drawWallValue(spec.p,rng):-1,r,c,isNew:false};
        spawned.push({...wall});
        prepared.push(wall);
    });
    let moving=true;
    while(moving)moving=settle(prepared,dir);
    const open=Array.from({length:GRID_SIZE},(_,lane)=>lane).some(lane=>!isEntryBlocked(prepared,boardAngle,lane));
    if(spec.extraWalls&&!open)return {ok:false,reason:'quarry-space',fingerprint};
    return {ok:true,blocks:prepared,hazards,events,removedWalls,spawned,normalWalls,
        extraWallsSpawned:Math.max(0,spawned.length-normalWalls),hasOpenEntry:open,
        fingerprint,rngState:rng.getState()};
}
