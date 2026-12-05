// Deterministic Reactor board resolver, restricted M1 slice. It shares the
// existing grid, gravity, fusion detection, scoring curve and seeded RNG
// primitives. It is NOT a complete extraction of the legacy hook: unsupported
// cores, anomalies, relics, gadgets and rotations must fail closed.
import {buildGrid,getGravityDir} from '../grid';
import {admittedRareActives,hasControlledParadox,blastTargets,supernovaTargets,ritualTarget,ritualNeighbors,swapWormhole,shuffleOccupied} from './rareRelics.js';
import {applyGravityStep,mutateInNebula} from '../gravity';
import {phoenixCap,phoenixValue,phoenixEligible,apocalypseDue,apocalypseTargets} from './destructionRelics.js';
import {rotationInterval,rotationDescriptor,advancesPendulum,manualRotationDelta,eclipseDue,eclipseTarget,rotationOptions} from './temporalRelics.js';
import {mirrorCount,spawnMirrors,attractBlocks,inheritMirrorLineage,sniperCells,sealSniperField,quakeTargets} from './physicalRelics.js';
import {planSpecialLaunch,precisionCandidate} from './specialLaunch.js';
import {reactorLanePlan,primarySignal} from './navigation.js';
import {reactorFusions,scoreFusion,fusionWalls,singularityArea,diagonalBonus,assimilationPrey} from './fusionRules.js';
import {resolveStreak,drawWallValue} from '../turnRules';
import {reserveAvailable,petrifyingCells,seismicShift,mutantDecay} from './anomalyLoadout.js';
import {reactorNextPiece} from './utilityRelics.js';
import {calculateStreakMultiplier} from '../../utils/constants';
import {createSeededRng} from '../prng';
import {condensatoreRoll,comboIncrement,metronomeEnd,cascadeEmission,freeSpawnCell,wallBonus,overdriveDuration,overdriveFactor,superconductorCharge} from './cascadeRelics.js';
import {scavengerRoll,bulldozerReward,pressureBonus,capitalistBonus,lastBreathFactor,resonanceReward,wallDestructionPolicy} from './economyRelics.js';
import {REACTOR_RULES,add,requireThat} from './rules.js';
import {campaignPhase,campaignDifficultyPhase,echoCampaign} from './campaignLayout.js';
import {atlasCampaignId} from './atlas.js';
import {createEncounter,settleEncounter,nextActionId} from './encounter.js';
import {createGadgetLedger,rechargeGadgets} from './gadgets.js';
import {createDraft,validDraft} from './saveDraft.js';
import {preparationFor} from './preparation.js';
import {comboOffset} from '../coreRules';
import {STANDARD_CONFIGURATION,reactorCoreRules,coreRefundLevel,reactorStarterRelics,reactorContractModifiers} from './coreLoadout.js';
import {signatureEncounter,planSignaturePulse} from './signatureEncounters.js';
import {finalStagePulse} from './finalBoss.js';
import {appendMotionFrame} from './motionCapture.js';
import {cleanTerrainBlock,emitWhiteHoles,resolveInstantTerrain,planTerrain,campaignTerrainSchedule,terrainSeed,permanentFields,thermalReward} from './terrain.js';

const rotations=[90,-90,180];
const clean=blocks=>blocks.filter(b=>!b.isDestroyed).map(cleanTerrainBlock);
const signature=blocks=>JSON.stringify(clean(blocks).sort((a,b)=>a.r-b.r||a.c-b.c));
const level=(s,id)=>s.relics.find(r=>r.id===id)?.level??0;
const physicalSettle=(blocks,dir,rng,fields,events,onPass,activeRelics=[])=>{
    const seen=new Set(),paradox=hasControlledParadox(activeRelics);
    for(let i=0;i<25;i++){
        const key=signature(blocks);
        requireThat(!seen.has(key),'Repeated gravity state');seen.add(key);
        const before=clean(blocks),start=events.length,routes=[];
        const step=applyGravityStep(blocks,dir,{activeRelics,gridHazards:fields,rng,recordMotion:route=>routes.push(route),inheritPrismGuard:true});
        const wallLosses=[];
        for(const e of step.events){
            events.push({type:e.key,r:e.r,c:e.c,values:e.values??{}});
            if(e.wallId&&(e.key==='absorb'||e.key==='erode'&&e.values.after===0)){
                const original=before.find(b=>b.id===e.wallId&&b.val<0);
                if(original)wallLosses.push({wall:{...original,r:e.r,c:e.c},source:e.key==='absorb'?'blackhole':'corrosive'});
            }
        }
        // A newly refracted cube can be born directly in an absorbing hole.
        // Resolve that contact once before another pass or a durable snapshot.
        let absorbed=false;
        for(const cube of blocks){
            if(!cube.isDestroyed&&(!paradox||cube.val<0)&&fields.some(f=>f.type==='blackhole'&&f.r===cube.r&&f.c===cube.c)){
                cube.isDestroyed=true;absorbed=true;events.push({type:'absorb',r:cube.r,c:cube.c,values:{value:cube.val}});
                if(cube.val<0)wallLosses.push({wall:{...cube},source:'blackhole'});
            }
        }
        if(step.moved||absorbed||events.length>start)onPass({before,after:clean(blocks),effects:events.slice(start),routes,wallLosses});
        if(!step.moved&&!absorbed)return clean(blocks);
    }
    throw new Error('Gravity safety limit');
};

export function createInitialReactorDraft({runId,seed,relics=[],configurationId=STANDARD_CONFIGURATION,research=null,progressionMode='practice',preparation='none',atlasMode='open'}){
    const protocol=preparationFor(preparation);requireThat(protocol&&(research||preparation==='none'),'Invalid preparation');
    let encounter=createEncounter({campaignId:atlasCampaignId(atlasMode),wallet:protocol.gold,modifiers:{...reactorContractModifiers(configurationId),...(protocol.energy?{initialBoost:protocol.energy}:{})}});
    encounter=settleEncounter(encounter,{expectedRevision:0,actionId:nextActionId(encounter),kind:'opening',score:0,hasLegalEntry:true}).encounter;
    const rng=createSeededRng(seed),core=reactorCoreRules(configurationId);
    relics=reactorStarterRelics(configurationId,relics);
    const blocks=core.initialWalls.map(([r,c],i)=>({id:'configuration-wall-'+i,r,c,val:-1,isFrozen:false}));
    return createDraft({runId,seed,encounter,relics,configurationId,research,progressionMode,preparation,atlasMode,gadgets:createGadgetLedger({coreId:core.coreId,controlLevel:protocol.control??0,rareOwned:admittedRareActives(relics),phaseTunerLevel:relics.find(r=>r.id==='phase_tuner')?.level??0,condensatoreLevel:relics.find(r=>r.id==='condensatore')?.level??0}),
        board:{blocks,navigationMode:core.coreId==='core_cartographer'?'beacon':null,angle:0,rngState:rng.getState(),nextPiece:1,reservedPiece:core.initialReserve,launchCount:0,rotationRemaining:rotationInterval(relics,encounter.contract.anomalyId,configurationId),
            nextRotationDelta:core.rotationDelta,streak:0,maxBlock:1,runMultiplier:1,shieldUsed:false,bounceGoldEvents:0,combustionWalls:0,productiveRotations:0,reserveRecalled:false,reservePromoted:false,nextPromoted:false,pocketGoldEvents:0}});
}

export function resolveReserve(s){
    requireThat(validDraft(s)&&s.pending?.command.kind==='reserve'&&reserveAvailable(s.encounter.contract.anomalyId),'Invalid reserve intent');
    const board=structuredClone(s.board);
    const previous=board.reservedPiece;
    board.reservedPiece=board.nextPiece;
    if(previous===null){
        const rng=createSeededRng(board.rngState);
        board.nextPiece=reactorNextPiece(Math.max(1,...board.blocks.map(x=>x.val)),s.relics,rng);
        board.rngState=rng.getState();board.nextPromoted=false;
    }else{
        board.nextPiece=previous;board.reserveRecalled=!board.reserveRecalled;
        board.nextPromoted=board.reservePromoted||level(s,'dimensional_pocket')===3;
    }
    board.reservePromoted=false;
    return board;
}

export function resolveReactorBoard(s,command){
    requireThat(validDraft(s)&&s.pending&&JSON.stringify(command)===JSON.stringify(s.pending.command)&&
        ['launch','gadget','opening'].includes(command.kind),'Unsupported board command');
    return resolveBoard(s,command,s.pending.actionId);
}

// Called only by the pure phase-entry planner with a canonical new encounter.
export function resolveOpeningBoard(s){
    requireThat(!s.encounter.openingResolved,'Opening already resolved');
    return resolveBoard(s,{kind:'opening'},nextActionId(s.encounter));
}
function resolveBoard(s,command,actionId){
    const launching=command.kind==='launch',manual=launching&&rotationOptions(s).length>0;
    if(manual&&command.rotation===null)return {needsRotation:true};
    const b=structuredClone(s.board),rng=createSeededRng(b.rngState),core=reactorCoreRules(s.configurationId);
    const proposals=[],events=[],motion=[];
    // Bounded presentation-only history. Capture actual resolved positions,
    // never simulate a second game or draw RNG for visual effects.
    const capture=()=>({angle:b.angle,blocks:clean(b.blocks),fields:b.fields.map(f=>({...f}))});
    const frame=(kind,before,extra={})=>{
        if(!launching&&command.kind!=='gadget')return;
        const after=capture();
        if(JSON.stringify(before)===JSON.stringify(after)&&!extra.effects?.length)return;
        appendMotionFrame(motion,{kind,before,after,...extra});
    };
    const settlePhysical=dir=>{
        b.blocks=physicalSettle(b.blocks,dir,rng,b.fields,events,pass=>{
            const start=events.length;
            for(const loss of pass.wallLosses)accountWall(loss.wall,loss.source);
            frame('settle',{angle:b.angle,blocks:pass.before,fields:b.fields},{effects:[...pass.effects,...events.slice(start)],routes:pass.routes});
        },s.relics.filter(r=>['ballast','controlled_paradox'].includes(r.id)));
        if(level(s,'ballast')||level(s,'controlled_paradox'))b.maxBlock=Math.max(b.maxBlock,...b.blocks.map(x=>x.val));
    };
    let score=s.encounter.score,eventGold=0,eventFragments=0,waves=0,combo=0,fused=false,combustionHit=false,launchId=null;
    let trackerTriggered=false,precision=null,refreezeUsed=false,pressureProposed=false,jokerTriggered=false,resonancePaid=false,resonanceFragment=false;
    const capital=capitalistBonus(level(s,'capitalist'),s.encounter.wallet);
    const breath=lastBreathFactor(level(s,'last_breath'),s.encounter.energy.current,{launching,overrun:Boolean(s.encounter.portal)});
    const condenser=level(s,'condensatore'),metronome=level(s,'metronomo'),amplifier=level(s,'cascade_amp');
    const superconductor=level(s,'superconduttore'),crusher=level(s,'sbriciolatore'),overdrive=level(s,'overdrive');
    const activeStreak=s.relics.filter(r=>['metronomo','superconduttore'].includes(r.id));
    const driveFactor=overdriveFactor(overdrive,b.overdriveTurns,launching);
    let rotated=false,crusherAwards=0,mirrorTriggered=false,mirrorIndex=0;
    const cloneIds=new Set(),magnet=level(s,'magnet'),mirror=level(s,'mirror'),sniper=level(s,'sniper');
    let sniperQualified=false,sniperUsed=false;
    const entangledPairs=[];
    const phoenix=level(s,'phoenix'),apocalypse=level(s,'apocalypse'),revivalAttempted=new Set();
    const originalIds=new Set(b.blocks.map(x=>x.id));
    let apocalypseUsed=false;
    const canRechargeJoker=launching&&condenser>0&&(s.gadgets.charges.dark_matter-Number(command.joker===true)===0)&&s.gadgets.recharges.condensatore<[0,1,2,2][condenser];
    const thermal=level(s,'thermal_core'),permanent=permanentFields(thermal,s.encounter.contract.anomalyId);
    const recalled=launching&&!command.joker&&b.reserveRecalled,promoted=launching&&!command.joker&&b.nextPromoted;
    const propose=(sourceId,amount,eligible=true)=>{
        proposals.push({sourceId,actionId,eventId:'e'+String(proposals.length).padStart(4,'0'),amount,eligible,level:coreRefundLevel(s.configurationId,sourceId)||level(s,sourceId)});
    };
    const emit=(type,values)=>events.push({type,...values});
    const addGold=(source,n)=>{if(n){eventGold=add(eventGold,n);emit('gold-offer',{source,amount:n});}};
    const offerFragment=source=>{if(command.kind!=='opening'&&!s.encounter.portal){eventFragments=add(eventFragments,1);emit('fragment-offer',{source,amount:1});}};
    let catalystWallAwards=0,wallSpawnIndex=0;
    const destroyedWalls=new Set();
    const rewardWall=(wall,source,destroyed)=>{
        const reward=bulldozerReward(level(s,'bulldozer'),b.bulldozerGold,destroyed,source,{opening:command.kind==='opening'});
        if(reward.gold){b.bulldozerGold+=reward.gold;addGold('bulldozer',reward.gold);emit('relic-gold',{r:wall.r,c:wall.c,values:{count:reward.gold,relic:'bulldozer'}});}
        if(reward.spawn){
            // ID is stable, independent of RNG and never copied from the wall.
            let id;do{id=actionId+'-bulldozer-'+wallSpawnIndex++;}while(b.blocks.some(x=>x.id===id));
            const value=rng()>.5?2:1;
            b.blocks.push({id,r:wall.r,c:wall.c,val:value,isFrozen:false});
            emit('wall-spawn',{id,r:wall.r,c:wall.c,values:{value,relic:'bulldozer'}});
        }
    };
    const accountWall=(wall,source)=>{
        if(destroyedWalls.has(wall.id))return;
        destroyedWalls.add(wall.id);
        emit('wall-destroyed',{id:wall.id,source,r:wall.r,c:wall.c});
        const policy=wallDestructionPolicy(source,{kind:command.kind,overrun:Boolean(s.encounter.portal)});
        const heavy=reactorCoreRules(s.configurationId);
        if(heavy.wallGold&&wallDestructionPolicy(source,{kind:command.kind}).crusher){
            const gold=Math.min(heavy.wallGold,heavy.wallGoldCap-b.coreWallGold);
            if(gold){b.coreWallGold+=gold;addGold('heavy_recycler',gold);emit('relic-gold',{r:wall.r,c:wall.c,values:{count:gold,core:heavy.configurationId}});}
        }
        if(level(s,'multiplier')===3&&policy.catalyst&&catalystWallAwards<2){score=add(score,500);catalystWallAwards++;emit('catalyst-wall',{id:wall.id,r:wall.r,c:wall.c,values:{relic:'multiplier',points:500}});}
        if(crusher&&policy.crusher){
            b.crusherWalls=Math.min(30,b.crusherWalls+1);
            if(crusher===3&&crusherAwards<2){score=add(score,500);crusherAwards++;emit('crusher-bonus',{r:wall.r,c:wall.c,values:{points:500,relic:'sbriciolatore'}});}
        }
        if(policy.fragment)offerFragment('wall');
        rewardWall(wall,source,true);
    };
    const removeWall=(wall,source)=>{
        if(wall.isDestroyed||wall.val>=0)return;
        wall.isDestroyed=true;
        accountWall(wall,source);
    };
    const strikeWall=(wall,source)=>{
        if(!wall||wall.isDestroyed||wall.val>=0)return;
        if(wall.val===-1)removeWall(wall,source);
        else{wall.val++;emit('wall-damaged',{id:wall.id,value:wall.val,r:wall.r,c:wall.c});rewardWall(wall,source,false);}
    };
    const resolveWaves=(dir,rotation)=>{
        // Original core offset is applied once per resolution pass, not per wave.
        combo+=comboOffset(core,rotation);
        settlePhysical(dir);
        const seen=new Set();
        for(;;){
            const key=signature(b.blocks);
            requireThat(!seen.has(key),'Repeated cascade state');seen.add(key);
            const occupied=b.blocks.filter(x=>!x.isDestroyed).length,pressure=level(s,'extreme_pressure'),pressureExtra=pressureBonus(pressure,occupied);
            const multiplier=calculateStreakMultiplier(b.streak,activeStreak)*b.runMultiplier*(1+.5*level(s,'multiplier')+pressureExtra+capital+wallBonus(crusher,b.crusherWalls))*breath*driveFactor*(s.encounter.contract.anomalyId==='photonic'?campaignPhase(s.encounter.contract.phase,s.encounter.contract.campaignId).photonicMultiplier:1);
            const slingshot=rotation?level(s,'slingshot'):0;
            const scoring={combo:combo+comboIncrement(amplifier),multiplier,rotationFactor:slingshot>=2?5:slingshot?3:1,entangledPairs,configurationId:s.configurationId,wave:waves+1,rotation};
            const {fusions,targetedBlockIds}=reactorFusions(b.blocks,dir,s.relics,b.fields,!rotation&&launching&&waves===0?precision:null,scoring);
            if(!fusions.length)return;
            requireThat(waves<REACTOR_RULES.cascadeLimit,'Cascade safety limit');waves++;combo+=comboIncrement(amplifier);fused=true;
            if(!metronome&&!superconductor)b.streak++;
            const grid=buildGrid(b.blocks),beforeWave=capture(),merges=[],effectStart=events.length;
            let refreezeRequested=false;
            const origins=[];
            let sniperOrigin=null;
            const casualties=[];
            for(const f of fusions){
                // Simultaneous candidates are selected on the same board.
                // A singularity can remove a later candidate: do not score
                // already destroyed pieces a second time.
                if(f.group.some(x=>x.isDestroyed))continue;
                const n=f.group.length,val=f.val,center=f.center;
                const cloneGroup=inheritMirrorLineage(cloneIds,f.group,center);
                const {points,rules,heat,configurationPercent}=scoreFusion(f,s.relics,b.fields,scoring);
                if(amplifier)rules.sources.push('cascade_amp');
                if(crusher&&b.crusherWalls)rules.sources.push('sbriciolatore');
                if(superconductor&&calculateStreakMultiplier(b.streak,activeStreak)>3)rules.sources.push('superconduttore');
                if(driveFactor>1){rules.sources.push('overdrive');emit('overdrive',{r:center.r,c:center.c,values:{relic:'overdrive',factor:driveFactor}});}
                if(capital)rules.sources.push('capitalist');
                if(breath>1)rules.sources.push('last_breath');
                if(rules.sources.includes('entanglement'))emit('resonance',{r:center.r,c:center.c,values:{relic:'entanglement',factor:2,count:points}});
                if(rules.sniperTriple)emit('triple',{r:center.r,c:center.c,values:{relic:'sniper'}});
                if(rules.position)emit(rules.position,{r:center.r,c:center.c,values:{relic:'architect',factor:rules.archFactor}});
                if(metronome&&b.streak>0)rules.sources.push('metronomo');
                if(canRechargeJoker&&!jokerTriggered&&condensatoreRoll(condenser,n,rng)){
                    jokerTriggered=true;emit('joker_ready',{r:center.r,c:center.c,values:{relic:'condensatore'}});
                }
                for(const cube of rules.thawed){cube.isFrozen=false;delete cube.parallaxFrost;}
                if(rules.thawed.length&&level(s,'permafrost')>=2)emit('double_frost',{r:center.r,c:center.c,values:{relic:'permafrost',count:rules.thawed.length}});
                if(rules.refreeze)refreezeRequested=true;
                const paidHeat=thermalReward(heat,thermal,b.thermalGold,{opening:command.kind==='opening'});
                if(heat.cells.length){
                    b.thermalGold+=paidHeat.relicGold;addGold('thermal_core',paidHeat.relicGold);addGold('terrain',paidHeat.gold-paidHeat.relicGold);
                    emit('hotzone',{r:center.r,c:center.c,...heat,gold:paidHeat.gold,...(paidHeat.heatedByRelic?{relic:'thermal_core'}:{})});
                    if(paidHeat.heatedByRelic)rules.sources.push('thermal_core');
                }
                if(pressureExtra){rules.sources.push('extreme_pressure');emit('pressure',{r:center.r,c:center.c,values:{relic:'extreme_pressure',count:occupied,factor:pressureExtra}});}
                if(launching&&pressure===3&&occupied>=23&&!pressureProposed){propose('extreme_pressure',1);pressureProposed=true;}
                const resonance=resonanceReward(level(s,'resonance'),waves,b.resonanceGold,{opening:command.kind==='opening',overrun:Boolean(s.encounter.portal),paid:resonancePaid,heated:heat.cells.length>0,fragmentPaid:resonanceFragment});
                if(resonance.gold){b.resonanceGold+=resonance.gold;addGold('resonance',resonance.gold);resonancePaid=true;emit('resonance_gold',{r:center.r,c:center.c,values:{count:resonance.gold,relic:'resonance'}});}
                if(resonance.fragment){offerFragment('resonance');resonanceFragment=true;emit('resonance-fragment',{r:center.r,c:center.c,values:{count:1,relic:'resonance'}});}
                if(rules.diagonalGold&&command.kind!=='opening'){
                    const bonus=diagonalBonus(paidHeat.gold,b.diagonalGold);
                    if(bonus){b.diagonalGold+=bonus;addGold('diagonal',bonus);emit('gold_double',{r:center.r,c:center.c,values:{count:bonus,relic:'diagonal'}});}
                }
                if(f.isSequential)emit('straight',{r:center.r,c:center.c,values:{count:f.length,relic:'sequencer'}});
                if(f.isAssimilation)emit('assimilation',{r:center.r,c:center.c,values:{relic:'assimilation'}});
                if(rules.paradox)emit('paradox',{r:center.r,c:center.c,values:{relic:'mobius_strip'}});
                if(rules.paradoxTriple)emit('paradox_triple',{r:center.r,c:center.c,values:{relic:'mobius_strip'}});
                score=add(score,points);
                emit('fusion',{wave:waves,ids:f.group.map(x=>x.id),value:val,size:n,points,rotation,...(s.encounter.contract.anomalyId==='event_horizon'?{cells:f.group.map(x=>({r:x.r,c:x.c}))}:{}),...(s.encounter.contract.anomalyId==='mutant'?{resultValue:Math.min(10,val+rules.promotion)}:{}),...(f.isPrecision?{precision:true}:{}),...(configurationPercent!==100?{configurationId:s.configurationId,configurationPercent}:{}),...(rules.sources.length?{relics:rules.sources}:{})});
                merges.push({ids:f.group.map(x=>x.id),centerId:center.id,r:center.r,c:center.c,value:val,points,...(rules.sources.length?{relics:rules.sources}:{})});
                if(n>=6&&!f.isAssimilation&&!f.isSequential)offerFragment('large-fusion');
                const loot=scavengerRoll(level(s,'scavenger'),b.scavengerGold,rng,{opening:command.kind==='opening',overrun:Boolean(s.encounter.portal)});
                if(loot.gold){b.scavengerGold+=loot.gold;addGold('scavenger',loot.gold);emit('relic-gold',{r:center.r,c:center.c,values:{count:loot.gold,relic:'scavenger'}});}
                if(loot.fragment)offerFragment('scavenger');
                if(slingshot===3&&n>=4)propose('slingshot',1);
                const recycler=level(s,'recycler');
                if(recycler&&(center.r===0||center.r===4||center.c===0||center.c===4)&&rng()<[0,.25,.5,1][recycler])propose('recycler',1);
                const combustion=level(s,'combustion_engine');
                if(combustion&&n>=3&&(val===1||combustion>=2&&val===2)){
                    propose('combustion_engine',combustion===3?2:1);
                    if(combustion===3&&launching&&!combustionHit&&b.combustionWalls<2){
                        const walls=b.blocks.filter(x=>x.val<0&&!x.isDestroyed);
                        if(walls.length){removeWall(walls[Math.floor(rng()*walls.length)],'combustion_engine');b.combustionWalls++;combustionHit=true;}
                    }
                }
                const mobius=level(s,'mobius_strip');
                const walls=fusionWalls(f.group,b.blocks,grid,mobius,rules.paradoxTriple);
                for(const block of f.group){
                    delete block.isSniperPromoted;
                    if(block!==center){
                        block.isDestroyed=true;
                        if(phoenix&&command.kind!=='opening'&&phoenixEligible(block,originalIds,revivalAttempted,cloneIds))casualties.push(block);
                    }
                }
                // A refraction cannot renew itself by choosing the other
                // child as fusion center. Preserve the guard through lineage.
                if(f.group.some(block=>block.isPrismed))center.isPrismed=true;
                center.val=Math.min(10,val+rules.promotion);b.maxBlock=Math.max(b.maxBlock,center.val);
                // The paid launch may already have incremented the board clock before a
                 // delayed first fusion (e.g. Mutant decay after rotation). Precision
                 // always belongs to the original zero-based launch index.
                 if(f.isPrecision){b.navigation.lastPrecision=s.board.launchCount;emit('precision',{r:center.r,c:center.c,values:{value:val,...(level(s,'precision_chuck')?{relic:'precision_chuck'}:{core:'core_caliber'})},id:center.id});}
                const immediate=launching&&!rotation&&waves===1&&f.group.some(x=>x.id===launchId);
                const counterweight=level(s,'counterweight');
                if(immediate&&recalled&&counterweight&&reserveAvailable(s.encounter.contract.anomalyId)){
                    const copied=Math.min(2+counterweight,center.val);
                    b.reservedPiece=Math.max(b.reservedPiece??0,copied);
                    emit('reserve-copy',{value:b.reservedPiece});
                }
                if(immediate&&promoted&&level(s,'dimensional_pocket')===3&&b.pocketGoldEvents<2){
                    b.pocketGoldEvents++;addGold('dimensional_pocket',15);emit('pocket-gold',{amount:15});
                }
                if(val>=10){
                    score=add(score,5000);
                    for(const block of singularityArea(b.blocks,center,mobius)){
                        if(block.val<0)removeWall(block,'singularity');
                        else block.isDestroyed=true;
                    }
                    if(!s.encounter.portal)b.runMultiplier=Math.min(6,b.runMultiplier+1);
                    emit('singularity',{id:center.id,r:center.r,c:center.c});
                }
                for(const wall of walls){
                    strikeWall(wall,'fusion');
                }
                if(launching&&sniperQualified&&!sniperUsed&&center.id===launchId&&!center.isDestroyed){sniperOrigin=center;sniperUsed=true;}
                if(!center.isDestroyed&&!cloneGroup)origins.push({center,value:val,size:n,boosted:level(s,'diagonal')===3&&f.isDiagonal});
            }
            // Commit the original simultaneous wave before restoring any
            // casualties. Revivals cannot be scored twice in that wave.
            // Singularity area and administrative purge never offer rebirth.
            for(const casualty of casualties){
                if(b.phoenixRespawns>=phoenixCap(phoenix))break;
                if(!phoenixEligible(casualty,originalIds,revivalAttempted,cloneIds))continue;
                revivalAttempted.add(casualty.id);
                if(b.blocks.some(x=>!x.isDestroyed&&x.r===casualty.r&&x.c===casualty.c)||b.fields.some(f=>f.type==='blackhole'&&f.r===casualty.r&&f.c===casualty.c))continue;
                const value=phoenixValue(phoenix,casualty.val,rng);
                if(value===null)continue;
                casualty.val=value;casualty.isDestroyed=false;casualty.isFrozen=false;delete casualty.parallaxFrost;
                b.phoenixRespawns++;b.maxBlock=Math.max(b.maxBlock,value);
                emit('rebirth',{id:casualty.id,r:casualty.r,c:casualty.c,values:{relic:'phoenix',value}});
            }
            // V2 cap: at most one new frozen cube per action, across all
            // waves and rotation. No RNG draw if there is no eligible target.
            if(refreezeRequested&&!refreezeUsed&&command.kind!=='opening'){
                const candidates=b.blocks.filter(x=>x.val>0&&!x.isFrozen&&!x.isDestroyed&&!targetedBlockIds.has(x.id));
                if(candidates.length){
                    const target=candidates[Math.floor(rng()*candidates.length)];target.isFrozen=true;refreezeUsed=true;
                    emit('freeze',{r:target.r,c:target.c,values:{relic:'permafrost',value:target.val},id:target.id});
                }
            }
            if(launching&&amplifier===3&&waves===5){
                const cell=cascadeEmission(b.blocks,b.fields,waves,amplifier,rng);
                if(cell){
                    let id=actionId+'-cascade';while(b.blocks.some(x=>x.id===id))id+='-x';
                    b.blocks.push({id,...cell,val:3,isFrozen:false});b.maxBlock=Math.max(3,b.maxBlock);
                    emit('cascade-emission',{id,...cell,values:{value:3,relic:'cascade_amp'}});
                }
            }
            frame('fusion',beforeWave,{merges,wave:waves,combo,effects:events.slice(effectStart)});
            b.blocks=b.blocks.filter(x=>!x.isDestroyed);
            // Resolve physical relics after the simultaneous groups are committed.
            // Never mutate a later selected group's geometry or pull a new clone.
            if(sniperOrigin&&!sniperOrigin.isDestroyed){
                const beforePromotion=capture(),start=events.length;
                // The wave's fusion decisions have already committed. A
                // promotion cannot rewrite an unprocessed candidate.
                for(const cell of sniperCells(sniperOrigin,sniper,level(s,'mobius_strip'))){
                    if(sniper===3&&sealSniperField(b.fields,cell,permanent))emit('sealed',{...cell,values:{relic:'sniper'}});
                    const target=b.blocks.find(x=>x.r===cell.r&&x.c===cell.c);
                    if(!target)continue;
                    if(target.val>=1&&target.val<=4){
                        target.val++;if(sniper===3)target.isSniperPromoted=true;
                        b.maxBlock=Math.max(b.maxBlock,target.val);emit('sniper-upgrade',{id:target.id,...cell,values:{relic:'sniper',value:target.val}});
                    }else if(target.val===-1){
                        removeWall(target,'sniper');const points=sniper>=2?150:80;score=add(score,points);emit('sniper-points',{...cell,values:{relic:'sniper',count:points}});
                    }
                }
                b.blocks=b.blocks.filter(x=>!x.isDestroyed);
                frame('settle',beforePromotion,{effects:events.slice(start)});
            }
            if(command.kind!=='opening'&&(magnet||mirror)){
                const beforeTransfer=capture(),start=events.length;
                const excluded=new Set([...targetedBlockIds,...cloneIds]);
                for(const origin of origins){
                    if(!b.blocks.includes(origin.center)||origin.center.isDestroyed)continue;
                    if(magnet){
                        const pulled=attractBlocks(b.blocks,b.fields,origin.center,magnet,origin.boosted,excluded);
                        events.push(...pulled.events);
                        for(const e of pulled.events)excluded.add(e.id);
                        for(const wall of pulled.walls){
                            strikeWall(wall,'magnet');emit('impact',{r:wall.r,c:wall.c,values:{relic:'magnet'}});
                        }
                    }
                    const count=launching?mirrorCount(mirror,origin.size,b.mirrorClones,mirrorTriggered,false):0;
                    if(count){
                        const spawned=spawnMirrors(b.blocks,b.fields,origin.center,origin.value,mirror,count,rng,()=>{
                            let id;do{id=actionId+'-mirror-'+mirrorIndex++;}while(b.blocks.some(x=>x.id===id));return id;
                        });
                        if(spawned.length){mirrorTriggered=true;b.mirrorClones+=spawned.length;}
                        for(const event of spawned){cloneIds.add(event.id);excluded.add(event.id);b.maxBlock=Math.max(b.maxBlock,event.values.value);}
                        events.push(...spawned);
                    }
                }
                b.blocks=b.blocks.filter(x=>!x.isDestroyed);
                frame('settle',beforeTransfer,{effects:events.slice(start)});
            }
            if(apocalypseDue(apocalypse,combo,apocalypseUsed,b.apocalypseEvents,launching)){
                const beforeDevastation=capture(),start=events.length;
                const targets=apocalypseTargets(b.blocks,b.fields,apocalypse,permanent);
                if(targets.remove.length||targets.thaw.length||targets.seal.length){
                    apocalypseUsed=true;b.apocalypseEvents++;
                    for(const target of targets.remove){target.isDestroyed=true;score=add(score,50);emit('apocalypse-remove',{id:target.id,r:target.r,c:target.c,values:{relic:'apocalypse',count:50}});}
                    for(const target of targets.thaw){if(!target.isDestroyed){target.isFrozen=false;delete target.parallaxFrost;emit('thaw',{id:target.id,r:target.r,c:target.c,values:{relic:'apocalypse'}});}}
                    if(targets.seal.length)b.fields=b.fields.filter(f=>!targets.seal.includes(f));
                    if(apocalypse>=2){score=add(score,2500);emit('apocalypse_bonus',{r:2,c:2,values:{relic:'apocalypse',count:2500}});}
                    emit('apocalypse',{r:2,c:2,values:{relic:'apocalypse',count:targets.remove.length}});
                    b.blocks=b.blocks.filter(x=>!x.isDestroyed);
                    frame('settle',beforeDevastation,{effects:events.slice(start)});
                }
            }
            settlePhysical(dir);
        }
    };
    if(launching){
        const lanePlan=reactorLanePlan(b,s.seed,s.encounter.contract.phase,s.relics);
        requireThat(lanePlan.gate!==command.lane,'Gated entry');
        const launch=planSpecialLaunch(s,command.lane,command.joker===true);
        requireThat(launch&&launch.shots.every(x=>x.path),'Blocked entry');
        const {value}=launch,path=launch.shots[0].path;
        sniperQualified=sniper>0&&!command.joker&&path.cellsTraveled>=4;
        b.twinDropCounter=launch.threshold?(launch.ready?0:b.twinDropCounter+1):0;
        const bounce=level(s,'gravity_bounce');
        if(bounce&&path.cellsTraveled>=4&&rng()<[0,.3,.6,1][bounce]){
            propose('gravity_bounce',1);
            if(bounce===3&&b.bounceGoldEvents<2){b.bounceGoldEvents++;addGold('gravity_bounce',10);}
        }
        const currentMax=Math.max(1,...b.blocks.map(x=>x.val));
        b.nextPiece=reactorNextPiece(currentMax,s.relics,rng);
        const id='reactor-'+actionId.replaceAll(':','-')+'-launch';launchId=id;
        requireThat(!b.blocks.some(x=>x.id===id),'Duplicate launch ID');
        const beforeLaunch=capture(),launchStart=events.length,launchLanes=[];
        for(const [index,shot] of launch.shots.entries()){
            const shotId=index?id+'-twin':id;
            requireThat(!b.blocks.some(x=>x.id===shotId),'Duplicate shot ID');
            b.blocks.push({id:shotId,r:shot.path.r,c:shot.path.c,val:value,isFrozen:false});
            originalIds.add(shotId);
            launchLanes.push({id:shotId,lane:shot.lane});
            emit('launch',{id:shotId,lane:shot.lane,value,r:shot.path.r,c:shot.path.c});
        }
        if(launch.shots.length===2)emit('twin',{r:path.r,c:path.c,values:{lanes:launch.shots.map(q=>({from:q.from,to:{r:q.path.r,c:q.path.c}}))}});
        frame('launch',beforeLaunch,{id,lane:command.lane,launchLanes,effects:events.slice(launchStart)});
        b.maxBlock=Math.max(b.maxBlock,value);
        const beforeContacts=capture(),contactStart=events.length;
        for(const [index,shot] of launch.shots.entries()){
            const shotId=launchLanes[index].id,piece=b.blocks.find(x=>x.id===shotId);
            if(shot.path.absorbed){
                b.blocks=b.blocks.filter(x=>x.id!==shotId);
                if(index===0&&sniper===3&&sniperQualified&&!sniperUsed&&sealSniperField(b.fields,shot.path,permanent)){
                    sniperUsed=true;emit('neutralize',{r:shot.path.r,c:shot.path.c,values:{relic:'sniper'}});
                }else emit('absorb',{r:shot.path.r,c:shot.path.c,values:{value}});
                continue;
            }
            if((launch.shots.length===2||lanePlan.beacon!==null||level(s,'breach_bit')||hasControlledParadox(s.relics))&&b.fields.some(f=>f.type==='nebula'&&f.r===piece.r&&f.c===piece.c)){
                const mutation=mutateInNebula(piece,hasControlledParadox(s.relics),rng);
                if(mutation)emit(mutation.key,{r:mutation.r,c:mutation.c,values:mutation.values});
            }
            if(index===0){
                const stop=b.blocks.find(x=>x.id===shot.stopId);
                const signal=primarySignal(b,piece,command.lane,lanePlan,s.relics,stop,s.configurationId,reserveAvailable(s.encounter.contract.anomalyId));
                trackerTriggered=signal.trackerTriggered;
                if(signal.captured&&coreRefundLevel(s.configurationId,'geometer')&&b.navigation.captures%3===0)propose('geometer',1);
                addGold('survey_tracker',signal.gold);events.push(...signal.events);
                if(signal.wallHit){strikeWall(stop,'breach_bit');emit('breach',{r:stop.r,c:stop.c,values:level(s,'breach_bit')?{relic:'breach_bit'}:{core:'core_heavy:titan'},id:stop.id});}
                b.maxBlock=Math.max(b.maxBlock,piece.val);
            }
        }
        if(b.blocks.some(x=>x.id===id))precision=precisionCandidate(s,id,command.joker===true);
        frame('settle',beforeContacts,{effects:events.slice(contactStart)});
        if(level(s,'assimilation')===3){
            const beforeDigest=capture(),start=events.length;
            for(const prey of assimilationPrey(b.blocks,getGravityDir(b.angle))){
                prey.isDestroyed=true;emit('assimilation',{r:prey.r,c:prey.c,id:prey.id,values:{relic:'assimilation',value:prey.val,crushed:true}});
            }
            b.blocks=b.blocks.filter(x=>!x.isDestroyed);
            frame('settle',beforeDigest,{effects:events.slice(start)});
        }
        resolveWaves(getGravityDir(b.angle),false);
        b.launchCount++;
        if(b.stasisLaunches>0){
            b.stasisLaunches--;
            if(!b.stasisLaunches){const before=capture(),start=events.length;emit('stasis_end',{r:2,c:2,values:{relic:'time_stasis'}});frame('settle',before,{effects:events.slice(start)});}
        }else b.rotationRemaining--;
        if(b.rotationRemaining===0){
            const descriptor=rotationDescriptor(s.relics,s.encounter.contract.anomalyId,s.configurationId,b.intervalIndex);
            const advance=advancesPendulum(s.configurationId,descriptor,manual);
            let delta;
            if(manual){
                delta=manualRotationDelta(b.angle,command.rotation);
            }else delta=core.rotationDelta??b.nextRotationDelta??rotations[Math.floor(rng()*3)];
            if(s.encounter.contract.type==='drift')b.driftUsed=true;
            const beforeRotation=capture();
            rotated=delta%360!==0;
            if(advance)b.intervalIndex++;
            b.angle+=delta;b.rotationRemaining=rotationInterval(s.relics,s.encounter.contract.anomalyId,s.configurationId,b.intervalIndex);b.nextRotationDelta=core.rotationDelta??rotations[Math.floor(rng()*3)];
            if(delta%360!==0)b.blocks=b.blocks.map(x=>{const thawed={...x,isFrozen:false};delete thawed.parallaxFrost;return thawed;});
            emit('rotation',{delta,angle:b.angle});frame('rotation',beforeRotation,{delta});
            const beforeRotationWaves=waves;
            if(rotated&&s.encounter.contract.anomalyId==='petrifying'){
                const cells=petrifyingCells(b.blocks,b.fields,getGravityDir(b.angle));
                if(cells.length){
                    const beforeWall=capture(),start=events.length,cell=cells[Math.floor(rng()*cells.length)],val=drawWallValue(campaignDifficultyPhase(s.encounter.contract.phase,s.encounter.contract.campaignId),rng);
                    const id=actionId+'-petrifying-wall';
                    requireThat(!b.blocks.some(x=>x.id===id),'Duplicate anomaly wall');
                    b.blocks.push({id,...cell,val,isFrozen:false});
                    emit('wall-form',{id,...cell,values:{value:val,source:'petrifying'}});
                    frame('settle',beforeWall,{effects:events.slice(start)});
                }
            }
            // Old transient fields expire at rotation, matching the legacy
            // lifecycle. White holes emit just before that expiry. The
            // experimental instant hazard is consumed once, not a floor pad.
            if(delta%360!==0&&(s.encounter.contract.phase>=2||echoCampaign(s.encounter.contract.campaignId)||b.fields.length||b.rotationHazard!==null)){
                const beforeEmission=capture(),start=events.length;
                events.push(...emitWhiteHoles(b.blocks,b.fields,rng,actionId));
                frame('settle',beforeEmission,{effects:events.slice(start)});
                const beforeExpiry=capture();b.fields=permanent.map(f=>({...f}));frame('terrain',beforeExpiry);
                settlePhysical(getGravityDir(b.angle));
                const beforeTerrain=capture(),phase=s.encounter.contract.phase,row=campaignPhase(phase,s.encounter.contract.campaignId);
                const difficulty=campaignDifficultyPhase(phase,s.encounter.contract.campaignId);
                const terrainRng=createSeededRng(terrainSeed(s.seed,row.anchor,b.launchCount));
                const signatureChamber=finalStagePulse(s.encounter)??signatureEncounter(s.encounter.contract.type,phase,s.encounter.contract.campaignId);
                const planned=signatureChamber?planSignaturePulse(signatureChamber,b.blocks,b.angle,permanent):planTerrain(b.blocks,difficulty,terrainRng,permanent,campaignTerrainSchedule(phase,s.encounter.contract.campaignId));
                b.fields=planned.fields;
                if(b.fields.length)emit('terrain-generated',{phase,fields:structuredClone(b.fields)});
                frame('terrain',beforeTerrain);
                const beforeInstant=capture(),instantStart=events.length;
                // Explicit fixture intent uses the existing board RNG; normal
                // terrain generation uses its own stream, including instant effects.
                const exchanges=resolveInstantTerrain(b.blocks,b.rotationHazard??planned.instant,difficulty,b.rotationHazard===null?terrainRng:rng,level(s,'entanglement'));
                events.push(...exchanges);
                for(const e of exchanges)if(e.equalPair)entangledPairs.push(e.ids);
                if(level(s,'entanglement'))b.maxBlock=Math.max(b.maxBlock,...b.blocks.map(x=>x.val));
                b.rotationHazard=null;
                frame('settle',beforeInstant,{effects:events.slice(instantStart)});
            }
            resolveWaves(getGravityDir(b.angle),delta%360!==0);
            if(rotated&&level(s,'quake')){
                const beforeQuake=capture(),start=events.length,quake=level(s,'quake');
                const targets=quakeTargets(b.blocks,getGravityDir(b.angle),quake,rng);
                for(const target of targets){
                    if(quake===3){
                        removeWall(target,'quake');
                        // Convert the actual wall in place; no additional wall
                        // fragment or direct Bulldozer reward is issued.
                        const replacement={id:target.id,r:target.r,c:target.c,val:1,isFrozen:false};
                        b.blocks=b.blocks.map(x=>x===target?replacement:x);
                        emit('transform',{id:replacement.id,r:replacement.r,c:replacement.c,values:{relic:'quake',value:1}});
                    }else{
                        target.isDestroyed=true;score=add(score,50);
                        emit('quake',{id:target.id,r:target.r,c:target.c,values:{relic:'quake',points:50}});
                    }
                }
                if(targets.length){b.blocks=b.blocks.filter(x=>!x.isDestroyed);frame('settle',beforeQuake,{effects:events.slice(start)});resolveWaves(getGravityDir(b.angle),true);}
            }
            if(rotated&&s.encounter.contract.anomalyId==='mutant'){
                const beforeDecay=capture(),start=events.length,decay=mutantDecay(b.blocks,rng);
                if(decay){events.push(decay);b.blocks=b.blocks.filter(x=>!x.isDestroyed);frame('settle',beforeDecay,{effects:events.slice(start)});resolveWaves(getGravityDir(b.angle),false);}
            }
            if(rotated&&level(s,'ritual_sacrifice')){
                const target=ritualTarget(b.blocks,rng);
                if(target){
                    const beforeRitual=capture(),start=events.length,neighbors=ritualNeighbors(b.blocks,target);
                    target.isDestroyed=true;emit('sacrifice',{id:target.id,r:target.r,c:target.c,values:{relic:'ritual_sacrifice',value:target.val}});
                    for(const neighbor of neighbors){
                        neighbor.val++;b.maxBlock=Math.max(b.maxBlock,neighbor.val);
                        emit('rare-upgrade',{id:neighbor.id,r:neighbor.r,c:neighbor.c,values:{relic:'ritual_sacrifice',value:neighbor.val}});
                    }
                    b.blocks=b.blocks.filter(x=>!x.isDestroyed);
                    frame('settle',beforeRitual,{effects:events.slice(start)});
                    resolveWaves(getGravityDir(b.angle),true);
                }
            }
            if(advance&&descriptor.short&&rotated&&waves>beforeRotationWaves)propose('pendulum',1);
            if(!s.encounter.portal&&delta%360!==0&&waves>beforeRotationWaves)b.productiveRotations=Math.min(2,b.productiveRotations+1);
        }
        // The historical encounter ledger is authoritative. Hold, free
        // gadgets and replay cannot advance or duplicate this trigger.
        const eclipse=level(s,'eclipse'),totalLaunches=s.history.reduce((sum,e)=>sum+e.energy.spent,b.launchCount);
        if(eclipseDue(eclipse,totalLaunches)){
            const target=eclipseTarget(b.blocks,eclipse,rng);
            if(target){
                const before=capture(),start=events.length,old=target.val;
                if(eclipse===3){target.val=3;b.maxBlock=Math.max(b.maxBlock,3);emit('eclipse-upgrade',{id:target.id,r:target.r,c:target.c,values:{relic:'eclipse',before:old,after:3}});}
                else{target.isDestroyed=true;score=add(score,500);emit('eclipse',{id:target.id,r:target.r,c:target.c,values:{relic:'eclipse',value:old,points:500}});}
                b.blocks=b.blocks.filter(x=>!x.isDestroyed);
                frame('settle',before,{effects:events.slice(start)});
                resolveWaves(getGravityDir(b.angle),false);
            }
        }
        if(s.encounter.contract.anomalyId==='seismic'&&b.launchCount%3===0){
            const beforeShift=capture(),start=events.length,shift=seismicShift(b.blocks,rng);
            if(shift){events.push(shift);frame('settle',beforeShift,{effects:events.slice(start)});resolveWaves(getGravityDir(b.angle),false);}
        }
        if(level(s,'temporal_echo')&&b.launchCount%4===0)propose('temporal_echo',1);
        const pocket=level(s,'dimensional_pocket'),cap=[0,6,8,10][pocket];
        if(pocket&&reserveAvailable(s.encounter.contract.anomalyId)&&b.reservedPiece!==null&&b.reservedPiece<cap&&rng()<[0,.3,.6,1][pocket]){
            b.reservedPiece++;b.reservePromoted=true;emit('reserve-growth',{value:b.reservedPiece});
        }
        b.reserveRecalled=false;b.nextPromoted=false;
        if(metronome||superconductor){
            const series=metronomeEnd(b.streak,fused,metronome,b.metronomeUsed);
            b.streak=series.streak;b.metronomeUsed=series.used;
            if(series.shield){
                const cube=b.blocks.find(x=>x.id===launchId)??b.blocks[0];
                const before=capture(),start=events.length;
                emit('streak_shield',{...(cube?{r:cube.r,c:cube.c}:{}),values:{relic:'metronomo'}});
                frame('settle',before,{effects:events.slice(start)});
            }
        }else b.streak=resolveStreak({streak:b.streak,fusionOccurred:fused,activeRelics:[],shieldActive:false,capTurns:0}).streak;
        b.overdriveTurns=rotated?overdriveDuration(overdrive):Math.max(0,b.overdriveTurns-1);
        // Charge only once from the completed paid action, never from the
        // spawned cube's own cascades. A full board defers a ready charge.
        b.superconductorTurns=superconductorCharge(superconductor,fused,calculateStreakMultiplier(b.streak,activeStreak),b.superconductorTurns,b.superconductorUsed,Boolean(s.encounter.portal));
        if(b.superconductorTurns===3){
            const cell=freeSpawnCell(b.blocks,b.fields,rng);
            if(cell){
                const before=capture(),start=events.length;
                let id=actionId+'-superconductor';while(b.blocks.some(x=>x.id===id))id+='-x';
                b.superconductorUsed=true;b.superconductorTurns=0;b.maxBlock=10;
                b.blocks.push({id,...cell,val:10,isFrozen:false});
                emit('overcharge',{id,...cell,values:{relic:'superconduttore',value:10}});
                frame('settle',before,{effects:events.slice(start)});
                resolveWaves(getGravityDir(b.angle),false);
            }
        }
    }else if(command.kind==='gadget'){
        const beforeLaser=capture(),effectStart=events.length;
        if(command.id==='time_stasis'){
            requireThat(!b.stasisLaunches,'Stasis already active');
            b.stasisLaunches=5;emit('stasis_start',{r:2,c:2,values:{relic:'time_stasis',count:5}});
        }else if(command.id==='wormhole'){
            const event=swapWormhole(b.blocks,b.fields,command.first,command.second);
            requireThat(event,'Invalid Wormhole pair');events.push(event);
        }else if(command.id==='big_bang'){
            requireThat(b.blocks.length>=2,'Empty shuffle');
            const ids=shuffleOccupied(b.blocks,b.fields,rng);
            emit('big_bang',{r:2,c:2,ids,values:{relic:'big_bang'}});
        }else if(command.id==='supernova'){
            const targets=supernovaTargets(b.blocks);
            requireThat(!s.gadgets.supernovaUsed&&targets.length>0,'Evolution unavailable');
            b.supernovaPhase=s.encounter.contract.phase;
            emit('supernova',{r:2,c:2,values:{relic:'supernova',count:targets.length}});
            for(const target of targets){
                target.val++;b.maxBlock=Math.max(b.maxBlock,target.val);
                emit('rare-upgrade',{id:target.id,r:target.r,c:target.c,values:{relic:'supernova',value:target.val}});
            }
        }else if(command.id==='unstable_core'){
            const targets=blastTargets(b.blocks,command.r,command.c);
            requireThat(targets.length>0,'Empty blast');
            emit('blast',{r:command.r,c:command.c,values:{relic:'unstable_core',count:targets.length}});
            for(const target of targets){
                if(target.val===-1)removeWall(target,'unstable_core');
                else if(target.val<0){target.val++;emit('wall-damaged',{id:target.id,r:target.r,c:target.c,value:target.val});}
                else target.isDestroyed=true;
            }
        }else{
            const target=b.blocks.find(x=>x.r===command.r&&x.c===command.c);
            requireThat(command.id==='disruptor'&&target,'Unsupported gadget');
            if(target.val<0)removeWall(target,'laser');
            else target.isDestroyed=true;
            emit('laser',{id:target.id,r:target.r,c:target.c});
        }
        b.blocks=b.blocks.filter(x=>!x.isDestroyed);frame(['disruptor','unstable_core'].includes(command.id)?'laser':'settle',beforeLaser,{effects:events.slice(effectStart)});
        if(command.id!=='time_stasis')resolveWaves(getGravityDir(b.angle),false);
    }else{
        resolveWaves(getGravityDir(b.angle),false);
        eventFragments=0;
    }
    // Count real high-value groups, not group size or amplified combo.
    const bigFusions=launching&&level(s,'phase_tuner')===3?events.filter(e=>e.type==='fusion'&&e.value>=4).length:0;
    if(bigFusions||trackerTriggered){
        const credits=rechargeGadgets(s.gadgets,{kind:'launch',bigFusions,trackerTriggered,trackerEligible:s.configurationId==='core_cartographer:tracker'}).credited;
        if(credits.tuner||credits.tracker){const before=capture(),start=events.length;
            if(credits.tuner)emit('tuner-ready',{r:2,c:2,values:{count:credits.tuner,relic:'phase_tuner'}});
            if(credits.tracker)emit('tracker-ready',{r:2,c:2,values:{count:credits.tracker,core:'core_cartographer'}});
            frame('settle',before,{effects:events.slice(start)});
        }
    }
    b.rngState=rng.getState();b.blocks=clean(b.blocks);
    return {board:b,evidence:{score,eventGold,eventFragments,waves,proposals,jokerTriggered,bigFusions,mission:launching&&(s.encounter.contract.type==='overload'&&events.some(e=>e.type==='fusion'&&e.size>=4)||s.encounter.contract.type==='drift'&&b.productiveRotations>=2||s.encounter.contract.anomalyId==='kinetic'&&b.productiveRotations>=2)},events,motion};
}
