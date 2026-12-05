import { jumpTiming,browserJumpEnvironment } from '../engine/jumpPresentation';
import { resolveSharedRun } from '../engine/runShare';
import { resolveExpeditionShare } from '../engine/expeditionShare';
import { expeditionReward,computePhaseSpec } from '../engine/routeRules';
import { planPhasePreparation } from '../engine/phasePreparation';
import { availableNodes } from '../engine/atlasGraph';
import { createRunLoadout } from '../engine/coreConfigurations';
import { resolveCoreRules,applyConfigurationScore,rotationInterval,comboOffset,phaseInterest,cappedResale } from '../engine/coreRules';
import { emptyCorePhaseState,initialConfigurationWalls,beaconRefund,wallRemovalReward,rotationCompletion,trackConfigurationEvent } from '../engine/coreEffects';
import { getPhotonicRules } from '../engine/anomalies';
import { useCallback, useMemo, useRef, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import { GRID_SIZE, RELICS_DB, ANOMALIES_DB, ANOMALY_INTERVAL, RARE_RELICS_DB, GADGETS_DB, calculateCurrentMultipliers, calculateMaxRelicSlots } from '../utils/constants';
import { getGravityDir as computeGravityDir, buildGrid as createGridMatrix, isEntryBlocked, getDropVector, traceDrop, absorbingHoles } from '../engine/grid';
import { getLanePlan, initialNavigation, precisionRules, resolveSignalLanding, encounterAlternative } from '../engine/navigation';
import { getPhaseWallCount, preparePhaseBoard, QUARRY } from '../engine/phaseBoard';
import { getBlockBaseValuePoints, calculateNextTargetScore, calculatePhaseReward, getInitialPhaseGadgets } from '../engine/scoring';
import { findFusions as findPureFusions, findSequentialFusions as findPureSequentialFusions } from '../engine/fusions';
import { applyGravityStep, mutateInNebula } from '../engine/gravity';
import { getDailySeed, generateRandomSeed, shuffleArray } from '../engine/prng';
import { drawNextPiece, drawWallValue, selectNonOverlappingFusions, resolveStreak, advanceSuperconductor, calculateLaunchMoves } from '../engine/turnRules';
import { buildCuratedRelicPool, generateShopOfferList, pickPhaseAnomaly, buildRareDraftChoices, getOverdriveActivationMoves, getSupernovaTargets, getLaunchPiece } from '../engine/relics';

const ALL_GADGETS = [...GADGETS_DB, ...RARE_RELICS_DB.filter(r => r.type === 'active')];
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Haptic vibration helper
const vibrate = (pattern) => {
    if (navigator.vibrate) navigator.vibrate(pattern);
};

export const useGameEngine = () => {
    const {
        blocks, setBlocks,
        phase, setPhase,
        setScore, readScore, quarryRoute, setQuarryRoute,
        targetScore, setTargetScore,
        movesLeft, setMovesLeft:writeMovesLeft,
        gold, setGold,readGold,
        boardAngle, setBoardAngle,
        movesToGravityShift, setMovesToGravityShift,
        nextPiece, setNextPiece,
        activeRelics, setActiveRelics,
        shopOffer, setShopOffer,
        gameState, setGameState,
        setGameOverReason,
        isAnimating, setIsAnimating,setExpeditionJump,
        setIsBigBangAnimating,
        emitBoardEvent, clearBoardEvents,
        setScreenShake,
        setLastEarnedGold,
        reservedPiece, setReservedPiece,
        reservedPieceGlow, setReservedPieceGlow,
        gadgets, setGadgets,
        activeGadget, setActiveGadget,
        // Anomaly system
        activeAnomaly, setActiveAnomaly,
        moveCounter, setMoveCounter,
        wormholeAvailable, setWormholeAvailable,
        entropicShieldUsed, setEntropicShieldUsed,
        pendingRareDraft, setPendingRareDraft,
        baseMoves, setBaseMoves,
        pendingAnomaly, setPendingAnomaly,
        // Singularity system
        setSingularityActive,
        phaseScoreMultiplier, setPhaseScoreMultiplier,
        sfx,
        // Dynamic Relics
        twinDropCounter, setTwinDropCounter,
        launchStreak, setLaunchStreak,
        maxBlockReached, setMaxBlockReached,
        hasExchangedThisTurn, setHasExchangedThisTurn,
        isNextPiecePromoted, setIsNextPiecePromoted,
        // Meta Progression
        selectedCore, menuCore,unlockedCores,coreMastery,equippedConfigurations,runLoadout,setRunLoadout,readCorePhaseState,writeCorePhaseState, earnFragments, setRunFragmentsEarned, unlockedRelics, metaUpgrades,
        // Hazard System
        gridHazards, setGridHazards,
        gadgetCooldowns, setGadgetCooldowns,
        // Curated Pool
        runRelicPool, setRunRelicPool, legacyResearch, setLegacyResearch,
        setDiscoveredRelics,
        // Giroscopio
        persistentStats,
        updatePersistentStats,
        nextRotationDelta, setNextRotationDelta,
        forcedRotation, setForcedRotation,
        isChoosingRotation, setIsChoosingRotation,
        rerollCost, setRerollCost,
        stasisMovesLeft, setStasisMovesLeft,
        overdriveMovesLeft, setOverdriveMovesLeft,
        totalWallsDestroyed, setTotalWallsDestroyed,
        sessionStats, setSessionStats,
        gameSettings,
        beginMasteryRun, recordMastery, hasSeenTutorial, isTutorialActive,
        isDailyRun,
        setIsDailyRun,
        initRunRng, copyRunRng, runSeed, navigation, setNavigation, setAlternateAnomaly,
        nextRand, readRunCounter, writeRunCounter, resetRunCounters,
        expeditionBridge, // Optional; enabled only in the isolated test build or harness.
        turnEffectObserver, // Optional diagnostic observer; not installed by the production provider.
        reactorActionPilot // Internal hook-harness only; no production provider installs this.
    } = useGame();

    const observeTurnEffect=useCallback((effect)=>{turnEffectObserver?.(effect);reactorActionPilot?.observe(effect);},[turnEffectObserver,reactorActionPilot]);
    // Legacy writes stay unchanged in both live modes. In the isolated pilot
    // only the authoritative settled boundary may publish the energy value.
    const setMovesLeft=useCallback(update=>{if(!reactorActionPilot)writeMovesLeft(update);},[reactorActionPilot,writeMovesLeft]);
    const beginPilotAction=useCallback((kind,gadgetId=null)=>!reactorActionPilot||reactorActionPilot.begin({
        kind,gadgetId,phase,target:targetScore,score:readScore(),wallet:readGold(),moves:movesLeft,baseMoves,
        coreId:selectedCore,anomalyId:activeAnomaly?.id??null,relics:activeRelics,
    }),[reactorActionPilot,phase,targetScore,readScore,readGold,movesLeft,baseMoves,selectedCore,activeAnomaly,activeRelics]);
    const publishPilotBoundary=useCallback((encounter)=>{
        writeMovesLeft(encounter.energy.current);
        setGold(encounter.wallet);
        setGameState(encounter.status==='shop'?'shop':encounter.status==='victory'||encounter.status==='gameover'?'gameover':'playing');
        if(encounter.status==='gameover')setGameOverReason(encounter.reason==='energy'?'moves':'grid');
    },[writeMovesLeft,setGold,setGameState,setGameOverReason]);
    const extractReactorPilot=useCallback(()=>{
        if(!reactorActionPilot||processingRef.current)return false;
        const s=reactorActionPilot.extract();publishPilotBoundary(s);return true;
    // processingRef is stable for the lifetime of the hook.
    },[reactorActionPilot,publishPilotBoundary]);
    const configurationId = gameState==='menu'?undefined:runLoadout?.configurationId;
    const coreRules = useMemo(()=>resolveCoreRules(selectedCore,configurationId),[selectedCore,configurationId]);
    const precisionRule = useMemo(()=>precisionRules(selectedCore,activeRelics,configurationId),[selectedCore,activeRelics,configurationId]);
    const lanePlan = useMemo(() => getLanePlan({ blocks, boardAngle, activeRelics, selectedCore, activeAnomaly,
        gridHazards, phase, moveCounter, runSeed, navigation }),
    [blocks, boardAngle, activeRelics, selectedCore, activeAnomaly, gridHazards, phase, moveCounter, runSeed, navigation]);

    const wormholeSelectionRef = useRef(null); // {id, r, c}
    const paceDelay = useCallback((ms) => delay(gameSettings?.turboMode ? Math.max(40, Math.round(ms * 0.45)) : ms), [gameSettings?.turboMode]);
    // Track Overdrive relic
    const overdriveMovesLeftRef = useRef(0);

    useEffect(() => {
        overdriveMovesLeftRef.current = overdriveMovesLeft;
    }, [overdriveMovesLeft]);

    // Guard to prevent multiple simultaneous drop sequences
    const processingRef = useRef(false);
    const rewardedPhaseRef = useRef(null);
    const phasePreparationRef = useRef(false);
    const pendingBeaconRef = useRef(null);
    const consumedOfferRef=useRef(new Set());
    const shopTransactionRef=useRef(false);
    useEffect(()=>{shopTransactionRef.current=false;},[shopOffer,activeRelics,gold,gameState]);
    const triggerShake = useCallback(() => {
        setScreenShake(true);
        setTimeout(() => setScreenShake(false), 300);
    }, [setScreenShake]);

    const getGravityDir = useCallback((angle) => computeGravityDir(angle), []);

    const getBaseMovesToShift = useCallback((anomaly = activeAnomaly) =>
        rotationInterval(coreRules,activeRelics,anomaly,readCorePhaseState().intervalIndex).moves, [coreRules,activeRelics, activeAnomaly,readCorePhaseState]);

    // --- ☀️ HAZARD SYNC: Ensures permanent hazards are always present ---
    useEffect(() => {
        if (gameState !== 'playing') return;
        
        const thermalRelic = activeRelics.find(r => r.id === 'thermal_core');
        const thermalLvl = thermalRelic?.level || 0;
        
        if (thermalLvl > 0) {
            setGridHazards(prev => {
                const hasThermal = prev.some(h => h.id.startsWith('thermal_'));
                if (hasThermal) {
                    // Check if level changed (e.g. upgraded to L3)
                    const hasCorners = prev.some(h => h.id === 'thermal_c1');
                    if (thermalLvl === 3 && !hasCorners) {
                        // Upgrade needed: fall through to re-add
                    } else if (thermalLvl < 3 && hasCorners) {
                        // Downgrade? (unlikely but safe to handle)
                    } else {
                        return prev; // Already correct
                    }
                }
                
                // Build permanent list
                const thermalHazards = [
                    { id: 'thermal_center', type: 'hotzone', r: 2, c: 2, isPermanent: true }
                ];
                if (thermalLvl === 3) {
                    thermalHazards.push(
                        { id: 'thermal_c1', type: 'hotzone', r: 0, c: 0, isPermanent: true },
                        { id: 'thermal_c2', type: 'hotzone', r: 0, c: 4, isPermanent: true },
                        { id: 'thermal_c3', type: 'hotzone', r: 4, c: 0, isPermanent: true },
                        { id: 'thermal_c4', type: 'hotzone', r: 4, c: 4, isPermanent: true }
                    );
                }
                
                // Add them to existing ones, avoiding duplicates of thermal IDs
                const otherHazards = prev.filter(h => !h.id.startsWith('thermal_'));
                return [...otherHazards, ...thermalHazards];
            });
        } else {
            setGridHazards(prev => {
                if (prev.some(h => h.id.startsWith('thermal_'))) {
                    return prev.filter(h => !h.id.startsWith('thermal_'));
                }
                return prev;
            });
        }
    }, [gameState, activeRelics, setGridHazards]);





    const buildGrid = useCallback((currentBlocks) => createGridMatrix(currentBlocks), []);

    const spawnHazards = useCallback((currentBlocksArg) => {
        // --- ☀️ PREPARE HAZARD ARRAY ---
        const thermalRelic = activeRelics.find(r => r.id === 'thermal_core');
        const thermalLvl = thermalRelic?.level || 0;
        const allHazards = [];

        // --- 🔘 ANOMALY: ORIZZONTE DEGLI EVENTI ---
        const anomalyBH = gridHazards.find(h => h.id === 'anomaly_bh');
        if (anomalyBH) allHazards.push(anomalyBH);
        
        if (thermalLvl > 0) {
            allHazards.push({ id: 'thermal_center', type: 'hotzone', r: 2, c: 2, isPermanent: true });
            if (thermalLvl === 3) {
                allHazards.push(
                    { id: 'thermal_c1', type: 'hotzone', r: 0, c: 0, isPermanent: true },
                    { id: 'thermal_c2', type: 'hotzone', r: 0, c: 4, isPermanent: true },
                    { id: 'thermal_c3', type: 'hotzone', r: 4, c: 0, isPermanent: true },
                    { id: 'thermal_c4', type: 'hotzone', r: 4, c: 4, isPermanent: true }
                );
            }
        }

        if (phase < 2) {
            setGridHazards(allHazards);
            return;
        }

        const gridData = buildGrid(currentBlocksArg);
        const getFreeCells = () => {
            let cells = [];
            for (let r = 0; r < GRID_SIZE; r++) {
                for (let c = 0; c < GRID_SIZE; c++) {
                    const isOccupiedByHazard = allHazards.some(h => h.r === r && h.c === c);
                    if (!gridData[r][c] && !isOccupiedByHazard) cells.push({ r, c });
                }
            }
            return cells;
        };

        // --- 🟢 FLOW A: HOTZONES (Positive) ---
        let hzChance = 0.60;
        if (phase >= 6) hzChance = 0.80;
        if (phase >= 10) hzChance = 0.95;

        if (nextRand() < hzChance) {
            let numToSpawn = 1;
            if (phase >= 9) numToSpawn = 4;
            else if (phase >= 6) numToSpawn = 3;
            else if (phase >= 3) numToSpawn = 2;

            for (let i = 0; i < numToSpawn; i++) {
                const empties = getFreeCells();
                if (empties.length === 0) break;

                // Priority: Near existing blocks for easier combos
                const adjacents = empties.filter(e => {
                    return [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dr, dc]) => {
                        const nr = e.r + dr, nc = e.c + dc;
                        return nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE && gridData[nr][nc] && gridData[nr][nc].val !== 0;
                    });
                });

                const target = adjacents.length > 0 ? adjacents[Math.floor(nextRand() * adjacents.length)] : empties[Math.floor(nextRand() * empties.length)];
                allHazards.push({ id: `hz_${Date.now()}_${i}`, type: 'hotzone', r: target.r, c: target.c });
            }
        }

        // --- 🔴 FLOW B: MALUSES (Negative) ---
        let malusChance = 0;
        let malusPool = [];
        if (phase >= 4 && phase <= 5) {
            malusChance = 0.40;
            malusPool = ['ice', 'corrosive', 'stasis'];
        } else if (phase >= 6 && phase <= 9) {
            malusChance = 0.60;
            malusPool = ['ice', 'ice', 'nebula', 'blackhole', 'portal', 'corrosive', 'stasis'];
        } else if (phase >= 10) {
            malusChance = 0.80;
            malusPool = ['ice', 'nebula', 'blackhole', 'portal', 'corrosive', 'stasis', 'whitehole', 'prism', 'repulsor'];
        }

        let instantType = null;
        if (nextRand() < malusChance && malusPool.length > 0) {
            const type = malusPool[Math.floor(nextRand() * malusPool.length)];
            if (type === 'ice' || type === 'portal') {
                instantType = type;
            } else {
                const finalEmpties = getFreeCells();
                if (finalEmpties.length > 0) {
                    const target = finalEmpties[Math.floor(nextRand() * finalEmpties.length)];
                    allHazards.push({ id: `malus_${Date.now()}`, type, r: target.r, c: target.c });
                }
            }
        }

        setGridHazards(allHazards);
        return instantType;
    }, [phase, activeRelics, setGridHazards, buildGrid, gridHazards, nextRand]);



    const getNextPieceLocal = useCallback((currentMax = 1) =>
        drawNextPiece(currentMax, activeRelics, nextRand), [activeRelics, nextRand]);

    useEffect(() => {
        if(gameState==='playing'&&coreRules.rotationDelta!==null){
            if(nextRotationDelta!==coreRules.rotationDelta) setNextRotationDelta(coreRules.rotationDelta);
            return;
        }
        if (nextRotationDelta === null && activeRelics.some(r => r.id === 'giroscopio')) {
            const deltas = [90, -90, 180];
            setNextRotationDelta(deltas[Math.floor(nextRand() * deltas.length)]);
        }
    }, [nextRotationDelta, setNextRotationDelta, activeRelics, nextRand,coreRules,gameState]);

    const generateWallValue = useCallback(currentPhase =>
        drawWallValue(currentPhase, nextRand), [nextRand]);

    const generateShopOffer = useCallback(() => {
        const offer = generateShopOfferList(
            {
                relicsDb: RELICS_DB,
                runRelicPool,
                activeRelics,
                unlockedRelics: [...unlockedRelics, ...legacyResearch],
                phase,
                selectedCore,configurationId,
            },
            metaUpgrades?.shopSlots || 3,
            nextRand
        );
        consumedOfferRef.current=new Set();
        setShopOffer(offer);
    }, [configurationId,activeRelics, setShopOffer, phase, selectedCore, unlockedRelics, legacyResearch, metaUpgrades, runRelicPool, nextRand]);


    const rewardConfigurationWall=useCallback(wall=>{
        if(!coreRules.wallGold||phasePreparationRef.current||!wall) return;
        const state=readCorePhaseState();
        const result=wallRemovalReward(state,coreRules,{id:String(wall.id),removed:true,fromAction:true});
        if(result.state!==state) writeCorePhaseState(result.gold?trackConfigurationEvent(result.state):result.state);
        if(result.gold){
            setGold(value=>value+result.gold);
            setSessionStats(stats=>({...stats,totalGoldEarned:stats.totalGoldEarned+result.gold}));
            emitBoardEvent(wall.c,wall.r,'gold',{count:result.gold});
        }
    },[coreRules,readCorePhaseState,writeCorePhaseState,setGold,setSessionStats,emitBoardEvent]);

    const applyGravity = useCallback((currentBlocks, dir, hazards = gridHazards) => {
        const wallsBefore = currentBlocks.filter(b => b.val < 0 && !b.isDestroyed);
        const { moved, events } = applyGravityStep(currentBlocks, dir, {
            gridHazards: hazards,
            activeRelics,
            rng: nextRand,
        });
        const removedWalls = wallsBefore.filter(b => b.isDestroyed || b.val >= 0);
        if (removedWalls.length) recordMastery({ type: 'wall', count: removedWalls.length });
        removedWalls.forEach(rewardConfigurationWall);
        events.forEach(({ c, r, key, values }) => {
            emitBoardEvent(c, r, key, values);
        });
        if (events.some(event => event.key === 'mutation' || event.key === 'paradox_boost')) sfx.playNebula();
        return moved;
    }, [gridHazards, activeRelics, emitBoardEvent, nextRand, sfx, recordMastery,rewardConfigurationWall]);

    const findFusions = useCallback((currentBlocks, dir, precision) => (
        findPureFusions(currentBlocks, dir, activeRelics, gridHazards, precision)
    ), [activeRelics, gridHazards]);

    // 🔢 NEW: Helper to find sequential matches (1-2-3) restricted by Pool
    const findSequentialFusions = useCallback((currentBlocks) => (
        findPureSequentialFusions(currentBlocks, activeRelics, gridHazards)
    ), [activeRelics, gridHazards]);

    const strikeWall = useCallback((rock, currentBlocks) => {
        let points = 0, wallGold = 0;
        if (rock.isDestroyed || rock.val >= 0) return { points, wallGold };
        rock.val += 1;
        const bulldozerRelic = activeRelics.find(r => r.id === 'bulldozer');
        const bulldozerLvl = bulldozerRelic ? (bulldozerRelic.level || 1) : 0;

        if (rock.val === 0) {
            rock.isDestroyed = true;
            sfx.playCrash();

            const multiplierRelic = activeRelics.find(r => r.id === 'multiplier');
            if ((multiplierRelic?.level || 1) === 3) points += 500;
            const swRelic = activeRelics.find(r => r.id === 'sbriciolatore');
            if (swRelic?.level === 3) points += 500;

            const bonuses = [multiplierRelic, swRelic].filter(relic => relic?.level === 3);
            emitBoardEvent(rock.c, rock.r, 'shatter', { relics: bonuses.map(relic => relic.id) });
            setTotalWallsDestroyed(prev => prev + 1);
            recordMastery({ type: 'wall', count: 1 });
            rewardConfigurationWall(rock);
            earnFragments(1);
            emitBoardEvent(rock.c, rock.r, 'fragment');

            if (bulldozerLvl > 0) {
                wallGold += 15;
                emitBoardEvent(rock.c, rock.r, 'gold', { count: 15, relic: 'bulldozer' });
                if (bulldozerLvl === 3) {
                    currentBlocks.push({ id: nextRand().toString(), val: nextRand() > 0.5 ? 2 : 1, r: rock.r, c: rock.c, isNew: true });
                }
            }
        } else {
            if (bulldozerLvl >= 2) {
                wallGold += 5;
                emitBoardEvent(rock.c, rock.r, 'gold', { count: 5, relic: 'bulldozer' });
            }
            emitBoardEvent(rock.c, rock.r, 'fracture');
            sfx.playWallCrack();
        }
        return { points, wallGold };
    }, [activeRelics, sfx, emitBoardEvent, setTotalWallsDestroyed, earnFragments, nextRand, recordMastery,rewardConfigurationWall]);

    const processFusionsAndGravity = useCallback(async (initialBlocks, startingCombo, dir, startingStreak = 0, source = 'board', recalledId = null,rotationOrigin=source==='rotation') => {
        let currentBlocks = [...initialBlocks];
        const precision = recalledId && moveCounter - navigation.lastPrecision >= precisionRule.cooldown
            ? { id: recalledId, limit: precisionRule.limit } : null;
        const counterweight = recalledId && activeRelics.find(item => item.id === 'counterweight');
        const permafrost = activeRelics.find(relic => relic.id === 'permafrost');
        const slingshotRelic = source === 'rotation' && activeRelics.find(relic => relic.id === 'slingshot');
        const slingshotMult = slingshotRelic ? (slingshotRelic.level >= 2 ? 5 : 3) : 1;

        // --- 🏠 INITIAL SETTLING LOOP: Ensure all blocks fall before processing fusions ---
        let settling = true;
        while (settling) {
            settling = applyGravity(currentBlocks, dir);
            if (settling) {
                setBlocks([...currentBlocks]);
                await paceDelay(250); // Faster settling for better flow
                currentBlocks.forEach(b => { if (b.isFalling) b.isFalling = false; });
                setBlocks([...currentBlocks]);
            }
        }

        let combo = startingCombo + comboOffset(coreRules,rotationOrigin);
        let resolving = true;
        let goldEarnedInTurn = 0;
        let singularityTriggered = false;
        let maxFusionVal = 0;
        let fusionSteps = 0;
        let totalMoveScore = 0;
        let fusionOccurredInThisProcess = false;
        let localStreak = startingStreak;
        let totalMovesGained = 0; // 🛠️ Bug Fix: Game Over Tracker
        let slingshotRefund = 0;
        let safetyCap = 0; // Previene i loop infiniti

        while (resolving && safetyCap < 50) {
            safetyCap++;
            resolving = false;

            const pocketRelic = activeRelics.find(r => r.id === 'dimensional_pocket');

            const cmRelic = activeRelics.find(r => r.id === 'critical_mass');
            const cmLvl = cmRelic ? (cmRelic.level || 1) : 0;

            const standardFusions = findFusions(currentBlocks, dir, fusionSteps === 0 ? precision : null);
            const sequentialFusions = findSequentialFusions(currentBlocks);

            // 🧱 Relic: Extreme Pressure - Calculate Multiplier
            const occupiedCells = currentBlocks.filter(b => !b.isDestroyed).length;
            
            // --- 📊 Unified Multiplier Logic (HUD Consistent) ---
            const { total: hudMult, baseMult } = calculateCurrentMultipliers(
                activeRelics, activeAnomaly, localStreak, phaseScoreMultiplier, movesLeft, gold, totalWallsDestroyed, occupiedCells, phase
            );
            
            const { fusions: finalFusions, targetedBlockIds } = selectNonOverlappingFusions([...standardFusions, ...sequentialFusions]);
            const thawedBlocks = new Set();
            finalFusions.forEach(f => f.group.forEach(b => {
                if (b.isFrozen) {
                    thawedBlocks.add(b);
                    b.isFrozen = false;
                }
            }));

            if (finalFusions.length > 0) {
                resolving = true;
                fusionOccurredInThisProcess = true;
                fusionSteps += 1;
                localStreak += 1; // Real-time streak growth!
                const cascadeAmpRelic = activeRelics.find(r => r.id === 'cascade_amp');
                const cascadeAmpLvl = cascadeAmpRelic ? (cascadeAmpRelic.level || 1) : 0;
                const comboStep = cascadeAmpLvl >= 2 ? 3 : cascadeAmpLvl === 1 ? 2 : 1;
                combo += comboStep;

                // ✨ Relic: Cascade Amp L3 - White Hole at combo 5
                if (cascadeAmpLvl === 3 && combo === 5) {
                    let grid = buildGrid(currentBlocks); // Define grid here for this scope
                    let emptyCells = [];
                    for (let r = 0; r < GRID_SIZE; r++) { for (let c = 0; c < GRID_SIZE; c++) { if (!grid[r][c] || grid[r][c].isDestroyed) emptyCells.push({ r, c }); } }
                    if (emptyCells.length > 0) {
                        const cell = emptyCells[Math.floor(nextRand() * emptyCells.length)];
                        currentBlocks.push({ id: nextRand().toString(), val: 3, r: cell.r, c: cell.c, isNew: true });
                        emitBoardEvent(cell.c, cell.r, 'emission', { relic: 'cascade_amp' });
                        sfx.playBling();
                    }
                }
                let stepScore = 0;
                let singularityOrigin = null;

                sfx.playMerge(combo);
                vibrate(30);

                let magnetBoosted = false;

                // Current grid for rock destruction and abilities check
                let gridForWalls = buildGrid(currentBlocks);
                let grid = gridForWalls; // Alias to prevent ReferenceErrors

                const mobRelic = activeRelics.find(r => r.id === 'mobius_strip');
                const mobLevel = mobRelic ? (mobRelic.level || 1) : 0;
                const getWrapped = (r, c) => {
                    let nr = r, nc = c;
                    if (mobLevel >= 1 && (nc < 0 || nc >= GRID_SIZE)) nc = ((nc % GRID_SIZE) + GRID_SIZE) % GRID_SIZE;
                    if (mobLevel >= 2 && (nr < 0 || nr >= GRID_SIZE)) nr = ((nr % GRID_SIZE) + GRID_SIZE) % GRID_SIZE;
                    if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) return { r: nr, c: nc };
                    return null;
                };


                finalFusions.forEach(f => {
                    if (f.isParadox) {
                        emitBoardEvent(f.center.c, f.center.r, 'paradox');
                    }
                    // 🎒 Relic: Dimensional Pocket L3 - Immediate Fusion Gold Bonus
                    if (fusionSteps === 1 && pocketRelic?.level === 3) {
                        if (f.group.some(b => b.isFromPocket)) {
                            goldEarnedInTurn += 15;
                            emitBoardEvent(f.center.c, f.center.r, 'pocket_gold');
                        }
                    }

                    // 🪃 Relic: Slingshot - Visual & Bonus
                    if (slingshotMult > 1) {
                        emitBoardEvent(f.center.c, f.center.r, 'slingshot', { factor: slingshotMult });
                        if (slingshotRelic?.level === 3 && f.group.length >= 4) {
                            observeTurnEffect({type:'refund',sourceId:'slingshot',level:3,amount:1,eligible:true});
                            slingshotRefund += 1;
                            emitBoardEvent(f.center.c, f.center.r, 'move', { relic: 'slingshot' });
                            sfx.playPowerup();
                        }
                    }

                    // ⚙️ Relic: Motore a Combustione (Combustion Engine)
                    const combustionRelic = activeRelics.find(r => r.id === 'combustion_engine');
                    if (combustionRelic) {
                        const cLvl = combustionRelic.level || 1;
                        let shouldTrigger = false;
                        if (cLvl === 1 && f.val === 1) shouldTrigger = true;
                        if (cLvl >= 2 && (f.val === 1 || f.val === 2)) shouldTrigger = true;

                        if (shouldTrigger) {
                            const movesToAdd = cLvl === 3 ? 2 : 1;
                            observeTurnEffect({type:'refund',sourceId:'combustion_engine',level:cLvl,amount:movesToAdd,eligible:f.group.length>=3,groupSize:f.group.length,value:f.val});
                            setMovesLeft(m => Math.min(baseMoves, m + movesToAdd));
                            totalMovesGained += movesToAdd;
                            emitBoardEvent(f.center.c, f.center.r, 'moves', { count: movesToAdd, relic: 'combustion_engine' });
                            sfx.playPowerup();

                            if (cLvl === 3) {
                                // Destroy random wall
                                const allWalls = currentBlocks.filter(b => b.val < 0 && !b.isDestroyed);
                                if (allWalls.length > 0) {
                                    const targetWall = allWalls[Math.floor(nextRand() * allWalls.length)];
                                    targetWall.isDestroyed = true;
                                    setTotalWallsDestroyed(prev => prev + 1);
                                    recordMastery({ type: 'wall', count: 1 });
                                    rewardConfigurationWall(targetWall);
                                    emitBoardEvent(targetWall.c, targetWall.r, 'combustion');
                                    sfx.playCrash();
                                    triggerShake();
                                }
                            }
                        }
                    }

                    const goldBeforeFusion = goldEarnedInTurn;

                    const valueMult = getBlockBaseValuePoints(f.val);


                    let mergeMult = 1;
                    if (f.isSequential) {
                        mergeMult = 1.5;
                        if (f.length === 4) mergeMult *= 3;
                        if (f.length === 5) mergeMult *= 10;
                        emitBoardEvent(f.center.c, f.center.r, 'straight', { count: f.length });
                    } else if (f.isAssimilation) {
                        mergeMult = 0.5; // 50% penalty for impure merges
                        emitBoardEvent(f.center.c, f.center.r, 'assimilation');
                    } else {
                        if (f.group.length === 4) mergeMult = 1.5;
                        else if (f.group.length === 5) mergeMult = 2;
                        else if (f.group.length >= 6) {
                            mergeMult = 3;
                            earnFragments(1);
                            emitBoardEvent(f.center.c, f.center.r, 'large_merge');

                            // 💥 Relic: Apocalypse God-Merge bonus (moved out of per-block loop)
                            const apoRelic = activeRelics.find(r => r.id === 'apocalypse');
                            if (apoRelic && (apoRelic.level || 1) >= 2) {
                                stepScore += 2500;
                                goldEarnedInTurn += 50;
                                emitBoardEvent(f.center.c, f.center.r, 'apocalypse_bonus');
                            }

                            // 💥 Relic: Apocalypse Global Destruction (Executing ONCE per God-Merge)
                            if (apoRelic) {
                                const apoLvl = apoRelic.level || 1;
                                currentBlocks.forEach(b => {
                                    if (!b.isDestroyed && (b.val === 1 || b.val === 2)) {
                                        b.isDestroyed = true;
                                        stepScore += 50;
                                        emitBoardEvent(b.c, b.r, 'points', { count: 50 });
                                    }
                                    if (apoLvl === 3 && b.isFrozen) {
                                        b.isFrozen = false; // Defrost everything
                                    }
                                });
                                if (apoLvl === 3) setGridHazards([]); // Clear anomalies

                                emitBoardEvent(f.center.c, f.center.r, 'apocalypse');
                                sfx.playCrash();
                                triggerShake();
                            }
                        }
                    }

                    // 👉 Relic: Nastro di Möbius L3 (Paradox Fusion)
                    if (f.isParadox) {
                        const mobRelic = activeRelics.find(r => r.id === 'mobius_strip');
                        if (mobRelic && (mobRelic.level || 1) === 3) {
                            mergeMult *= 3;
                            emitBoardEvent(f.center.c, f.center.r, 'paradox_triple');
                            currentBlocks.forEach(b => {
                                if (b.val < 0 && !b.isDestroyed) {
                                    b.val += 1;
                                    if (b.val === 0) {
                                        b.isDestroyed = true;
                                        setTotalWallsDestroyed(prev => prev + 1);
                                        recordMastery({ type: 'wall', count: 1 });
                                        rewardConfigurationWall(b);
                            earnFragments(1);
                                        emitBoardEvent(b.c, b.r, 'shatter');
                                    }
                                }
                            });
                            triggerShake();
                            sfx.playCrash();
                        }
                    }

                    if (f.val > maxFusionVal) maxFusionVal = f.val;

                    const baseChips = valueMult * f.group.length;

                    let mult = baseMult * mergeMult;
                    
                    if (slingshotMult > 1) mult *= slingshotMult;

                    const diagRelic = activeRelics.find(r => r.id === 'diagonal');
                    if (f.isDiagonal && diagRelic) {
                        const diagLvl = diagRelic.level || 1;
                        if (diagLvl >= 2) {
                            mult *= 2;
                            // Diagonal L2: Gold x2 instead of flat +2
                            // goldEarnedInTurn += 2; // Old flat logic
                        }
                        if (diagLvl === 3) magnetBoosted = true; // Increases magnet range dramatically
                    }

                    const eclipseRelic = activeRelics.find(r => r.id === 'eclipse');
                    if (eclipseRelic) {
                        const eclipseLvl = eclipseRelic.level || 1;
                        if (!activeAnomaly) {
                            mult *= 1.5;
                            emitBoardEvent(f.center.c, f.center.r, 'eclipse_bonus');
                        } else {
                            if (eclipseLvl === 3) {
                                mult *= 2;
                                goldEarnedInTurn += 5;
                                emitBoardEvent(f.center.c, f.center.r, 'lunar');
                            }
                        }
                    }

                    if (permafrost?.level >= 2 && f.group.some(block => thawedBlocks.has(block))) {
                        mult *= 2;
                        emitBoardEvent(f.center.c, f.center.r, 'double_frost');
                    }

                    // 🏗️ Relic: Architect (Moved here to accumulate into mult)
                    const architectRelic = activeRelics.find(r => r.id === 'architect');
                    const archLvl = architectRelic?.level || 1;
                    let archPromoted = false;
                    if (architectRelic) {
                        const isCorner = (f.center.r === 0 || f.center.r === GRID_SIZE - 1) && (f.center.c === 0 || f.center.c === GRID_SIZE - 1);
                        const isEdge = f.center.r === 0 || f.center.r === GRID_SIZE - 1 || f.center.c === 0 || f.center.c === GRID_SIZE - 1;

                        if (isCorner) {
                            mult *= 3;
                            emitBoardEvent(f.center.c, f.center.r, 'corner');
                            if (archLvl === 3) archPromoted = true;
                        } else if (isEdge && archLvl >= 2) {
                            const edgeMult = archLvl === 3 ? 2 : 1.5;
                            mult *= edgeMult;
                            emitBoardEvent(f.center.c, f.center.r, 'edge', { factor: edgeMult });
                        }
                    }

                    // 🔥 CORE SCORE CALCULATION
                    // mult = baseMult (additive sum from relics) * situational multipliers
                    let points = Math.floor(baseChips * mult * combo);

                    // 🔥 HOTZONE CHECK (Stackable Multi-Hz)
                    const heatedCells = [];
                    let heatedByRelic = false;
                    let hzGoldTotal = 0;
                    const thermalRelic = activeRelics.find(r => r.id === 'thermal_core');
                    const thermalLvl = thermalRelic?.level || 0;

                    f.group.forEach(b => {
                        const hz = gridHazards.find(h => h.type === 'hotzone' && h.r === b.r && h.c === b.c);
                        if (hz) {
                            heatedCells.push({ r: b.r, c: b.c });
                            if (hz.isPermanent && thermalRelic) heatedByRelic = true;
                            let hzGold = 10;
                            // Thermal Core L2+ bonus on specific cell (2,2)
                            if (thermalLvl >= 2 && b.r === 2 && b.c === 2) {
                                hzGold = 20;
                                emitBoardEvent(b.c, b.r, 'thermal_core');
                            }
                            hzGoldTotal += hzGold;
                        }
                    });

                    const hotzoneCount = heatedCells.length;
                    if (hotzoneCount > 0) {
                        const totalHzMult = 1 + (4 * hotzoneCount); // 1hz=x5, 2hz=x9, 3hz=x13...
                        points *= totalHzMult;
                        goldEarnedInTurn += hzGoldTotal;
                        emitBoardEvent(f.center.c, f.center.r, 'hotzone', {
                            factor: totalHzMult, gold: hzGoldTotal, cells: heatedCells, relic: heatedByRelic ? 'thermal_core' : undefined,
                        });
                    }

                    // 🪃 Slingshot Multiplier (Handled in 'mult' above already)

                    // 📊 HUD MULTIPLICATIVE LAYERS (Streak, Singularity, Last Breath, etc.)
                    const multiplicativeFactor = hudMult / baseMult;
                    points = Math.floor(points * multiplicativeFactor);

                    // ⚡ Relic: Overdrive (Handled separately as it's a temporary buff)
                    const overdriveRelic = activeRelics.find(r => r.id === 'overdrive');
                    if (overdriveMovesLeftRef.current > 0 && overdriveRelic) {
                        points *= ((overdriveRelic.level || 1) === 3) ? 4 : 2;
                        emitBoardEvent(f.center.c, f.center.r, 'overdrive');
                    }

                    // 🎯 Relic: Sniper L3 Triple Points for promoted blocks
                    const sniperRelic = activeRelics.find(r => r.id === 'sniper');
                    if (sniperRelic && sniperRelic.level === 3) {
                        if (f.group.some(b => b.isSniperPromoted)) {
                            points *= 3;
                            emitBoardEvent(f.center.c, f.center.r, 'triple');
                        }
                    }

                    // Architect Relic logic handled above

                    // 📐 Relic: Diagonal (Asse Diagonale) L2 Gold x2 fix
                    if (f.isDiagonal && diagRelic && (diagRelic.level || 1) >= 2) {
                        const goldDelta = goldEarnedInTurn - goldBeforeFusion;
                        if (goldDelta > 0) {
                            goldEarnedInTurn += goldDelta;
                            emitBoardEvent(f.center.c, f.center.r, 'gold_double', { count: goldDelta });
                        }
                    }

                    const adjusted=applyConfigurationScore(points,coreRules,f,fusionSteps,rotationOrigin);
                    if(adjusted!==points)writeCorePhaseState(state=>trackConfigurationEvent(state,adjusted-points));
                    stepScore += adjusted;

                    // 📳 Relic: Resonance
                    const resRelic = activeRelics.find(r => r.id === 'resonance');
                    if (resRelic && combo >= 3) {
                        const resLvl = resRelic.level || 1;
                        const defaultGold = resLvl >= 2 ? 25 : 10;
                        goldEarnedInTurn += defaultGold;
                        emitBoardEvent(f.center.c, f.center.r, 'resonance_gold', { count: defaultGold });

                        if (resLvl === 3 && hotzoneCount > 0) {
                            earnFragments(2);
                            emitBoardEvent(f.center.c, f.center.r, 'fragments', { count: 2 });
                        }
                    }

                    // ♻️ Relic: Recycler - Border Fusion Bonus (NERFED - RNG)
                    const recyclerRelic = activeRelics.find(r => r.id === 'recycler');
                    if (recyclerRelic) {
                        const bc = f.center;
                        const isBorder = bc.r === 0 || bc.r === GRID_SIZE - 1 || bc.c === 0 || bc.c === GRID_SIZE - 1;
                        if (isBorder) {
                            const recyclerLvl = recyclerRelic.level || 1;
                            
                            // Definiamo le probabilità in base al livello
                            let chance = 0.25; // L1: 25%
                            if (recyclerLvl === 2) chance = 0.50; // L2: 50%
                            if (recyclerLvl === 3) chance = 1.00; // L3: 100%

                            // Se il "tiro di dado" ha successo, diamo 1 singola mossa
                            if (nextRand() <= chance) {
                                const moveBonus = 1; // Hard cap a 1 mossa per fusione
                                observeTurnEffect({type:'refund',sourceId:'recycler',level:recyclerLvl,amount:1,eligible:true});
                                setMovesLeft(m => Math.min(baseMoves, m + moveBonus));
                                totalMovesGained += moveBonus;
                                emitBoardEvent(bc.c, bc.r, 'moves', { count: moveBonus, relic: 'recycler' });
                                sfx.playPowerup();
                            }

                            // Al Livello 3 distrugge sempre gli hazard adiacenti, a prescindere dalla probabilità
                            if (recyclerLvl === 3) {
                                setGridHazards(prev => prev.filter(h => {
                                    const isNear = Math.abs(h.r - bc.r) <= 1 && Math.abs(h.c - bc.c) <= 1;
                                    return !(isNear && (h.type === 'blackhole' || h.type === 'nebula'));
                                }));
                            }
                        }
                    }

                    // 🔋 Relic: Condensatore
                    const condensatoreRelic = activeRelics.find(r => r.id === 'condensatore');
                    if (condensatoreRelic) {
                        const lvl = condensatoreRelic.level || 1;
                        const isMega = f.group.length >= 4;
                        const isGod = f.group.length >= 6;
                        let rollSuccess = false;

                        if (isGod && lvl === 3) rollSuccess = true;
                        else if (isMega) {
                            const chance = lvl === 1 ? 0.15 : 0.30;
                            if (nextRand() < chance) rollSuccess = true;
                        }

                        if (rollSuccess) {
                            setGadgets(prev => {
                                if (prev.includes('dark_matter')) return prev;
                                return [...prev, 'dark_matter'];
                            });
                            emitBoardEvent(f.center.c, f.center.r, 'joker_ready');
                            sfx.playPowerup();
                        }
                    }

                    // 💥 Relic: Apocalypse global destruction was moved to the mergeMult calculation above
                    // to prevent it triggering multiple times per God-Merge.

                    const rocksToDestroy = new Set();
                    let sniperTriggered = false;

                    f.group.forEach(b => {
                        if (b.id === f.center.id) {
                            // Strictly cap at 10. Singularity triggers if we merge three 10s (f.val=10).
                            let promo = 1;
                            if (cmLvl === 3) promo = 2;
                            if (archPromoted) promo = 3; // Architect L3: +2 extra promotion (1+2=3 total)
                            b.val = Math.min(10, f.val + promo);
                            if (f.isPrecision) {
                                setNavigation(prev => ({ ...prev, lastPrecision: moveCounter }));
                                emitBoardEvent(b.c, b.r, 'precision', { relic: activeRelics.some(r => r.id === 'precision_chuck') ? 'precision_chuck' : undefined });
                            }
                            if (counterweight && fusionSteps === 1 && f.group.some(piece => piece.id === recalledId)) {
                                const value = Math.min(2 + (counterweight.level || 1), b.val);
                                setReservedPiece(current => Math.max(current ?? 0, value));
                                emitBoardEvent(b.c, b.r, 'upgrade', { relic: 'counterweight' });
                            }
                            if (f.val >= 10) singularityTriggered = true;

                            b.isMerging = true;
                            if (b.isSniperShot) sniperTriggered = true;
                        }
                        else {
                            b.isDestroyed = true;
                            // 🟣 Relic: Phoenix
                            const phoenixRelic = activeRelics.find(r => r.id === 'phoenix');
                            if (phoenixRelic) {
                                const level = phoenixRelic.level || 1;
                                const chance = level === 1 ? 0.3 : level === 2 ? 0.6 : 1.0;
                                if (nextRand() < chance && !currentBlocks.some(other => other !== b && !other.isDestroyed && other.r === b.r && other.c === b.c)) {
                                    b.isDestroyed = false;
                                    // Phoenix L3: 8+ blocks return intact
                                    if (level === 3 && b.val >= 8) {
                                        // Keeping exact value
                                    } else {
                                        b.val = (level >= 2 && nextRand() < 0.5) ? 2 : 1;
                                    }
                                    b.isNew = true;
                                    b.isRelicSpawned = true; // Anti-infinite-loop flag
                                    emitBoardEvent(b.c, b.r, 'rebirth');
                                }
                            }
                            if (b.isDestroyed) {
                                b.mergeTarget = { r: f.center.r, c: f.center.c };
                            }
                        }

                        // ── SINGULARITY CHECK ──
                        if (b.id === f.center.id && singularityTriggered) {
                            singularityOrigin = { r: f.center.r, c: f.center.c };

                            // +5000 bonus
                            stepScore += 5000;
                            emitBoardEvent(f.center.c, f.center.r, 'points', { count: 5000 });

                            // Destroy 3x3 around singularity
                            for (let sdr = -1; sdr <= 1; sdr++) {
                                for (let sdc = -1; sdc <= 1; sdc++) {
                                    const wLoc = getWrapped(f.center.r + sdr, f.center.c + sdc);
                                    if (wLoc) {
                                        const sNeighbor = gridForWalls[wLoc.r][wLoc.c];
                                        if (sNeighbor && !sNeighbor.isDestroyed) {
                                            if (sNeighbor.val < 0) { recordMastery({ type: 'wall', count: 1 }); rewardConfigurationWall(sNeighbor); }
                                            sNeighbor.isDestroyed = true;
                                        }
                                    }
                                }
                            }

                            // Destroy ALL walls on entire grid
                            currentBlocks.forEach(wb => { if (wb.val === -1 && !wb.isDestroyed) { wb.isDestroyed = true; recordMastery({ type: 'wall', count: 1 }); rewardConfigurationWall(wb); } });

                            // Singularity block itself is consumed
                            f.center.isDestroyed = true;

                            // Increment permanent phase multiplier
                            setPhaseScoreMultiplier(prev => prev + 1);
                        }

                        [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dr, dc]) => {
                            const wLoc = getWrapped(b.r + dr, b.c + dc);
                            if (wLoc) {
                                const neighbor = gridForWalls[wLoc.r][wLoc.c];
                                if (neighbor && neighbor.val < 0 && !neighbor.isDestroyed) rocksToDestroy.add(neighbor);
                            }
                        });
                    });

                    // 🎯 Relic: Sniper (Promotion Sniper Redesign)
                    if (sniperTriggered && sniperRelic) {
                        const level = sniperRelic.level || 1;
                        const radius = level >= 2 ? 1 : 0; // 0 = just adjacent, 1 = 3x3

                        const affectedCells = [];
                        if (radius === 0) {
                            [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dr, dc]) => affectedCells.push([dr, dc]));
                        } else {
                            for (let dr = -1; dr <= 1; dr++) {
                                for (let dc = -1; dc <= 1; dc++) {
                                    if (dr === 0 && dc === 0) continue;
                                    affectedCells.push([dr, dc]);
                                }
                            }
                        }

                        affectedCells.forEach(([dr, dc]) => {
                            const wLoc = getWrapped(f.center.r + dr, f.center.c + dc);
                            if (wLoc) {
                                const {r: nr, c: nc} = wLoc;
                                const neighbor = grid[nr][nc];
                                // Handle Hazards at L3
                                if (level === 3) {
                                    const hazard = gridHazards.find(h => h.r === nr && h.c === nc);
                                    if (hazard) {
                                        setGridHazards(prev => prev.filter(h => h !== hazard));
                                        emitBoardEvent(nc, nr, 'sealed');
                                    }
                                }

                                if (neighbor && !neighbor.isDestroyed && neighbor.id !== f.center.id) {
                                    if (neighbor.val >= 1 && neighbor.val <= 4) {
                                        neighbor.val += 1;
                                        if (level === 3) neighbor.isSniperPromoted = true;
                                        emitBoardEvent(nc, nr, 'upgrade', { relic: 'sniper' });
                                    } else if (neighbor.val === -1) {
                                        // Still destroy walls
                                        neighbor.isDestroyed = true;
                                        recordMastery({ type: 'wall', count: 1 });
                                        rewardConfigurationWall(neighbor);
                                        const wallPoints = level >= 2 ? 150 : 80;
                                        stepScore += wallPoints;
                                        emitBoardEvent(nc, nr, 'points', { count: wallPoints });
                                    }
                                }
                            }
                        });
                        sfx.playPowerup();
                        emitBoardEvent(f.center.c, f.center.r, 'promotion');
                    }

                    // 🟢 Relic: Scavenger
                    const scavengerRelic = activeRelics.find(r => r.id === 'scavenger');
                    if (scavengerRelic) {
                        const level = scavengerRelic.level || 1;
                        const chance = level === 1 ? 0.20 : 0.40;
                        if (nextRand() < chance) {
                            const goldGain = level === 3 ? 15 : 5;
                            goldEarnedInTurn += goldGain;
                            emitBoardEvent(f.center.c, f.center.r, 'gold', { count: goldGain, relic: 'scavenger' });
                            if (level === 3 && nextRand() < 0.10) earnFragments(1);
                        }
                    }

                    // 🔵 Relic: Mirror
                    const mirrorRelic = activeRelics.find(r => r.id === 'mirror');
                    if (mirrorRelic && f.group.length >= 4) {
                        const level = mirrorRelic.level || 1;
                        const numClones = level >= 2 ? 2 : 1;
                        const cloneVal = Math.min(10, level === 3 ? f.val + 2 : f.val + 1);

                        const liveGrid = buildGrid(currentBlocks);
                        let emptyCells = [];
                        for (let r = 0; r < GRID_SIZE; r++) { for (let c = 0; c < GRID_SIZE; c++) { if (!liveGrid[r][c]) emptyCells.push({ r, c }); } }

                        for (let i = 0; i < numClones && emptyCells.length > 0; i++) {
                            const index = Math.floor(nextRand() * emptyCells.length);
                            const cell = emptyCells[index];
                            emptyCells.splice(index, 1);
                            currentBlocks.push({ id: nextRand().toString(), val: cloneVal, r: cell.r, c: cell.c, isNew: true, isRelicSpawned: true });
                            grid[cell.r][cell.c] = { isDestroyed: false };
                            emitBoardEvent(cell.c, cell.r, 'duplicate', { from: { r: f.center.r, c: f.center.c } });
                        }
                    }


                    rocksToDestroy.forEach(rock => {
                        const reward = strikeWall(rock, currentBlocks);
                        stepScore += reward.points;
                        goldEarnedInTurn += reward.wallGold;
                    });

                    // 🧲 Relic: Magnet
                    const magnetRelic = activeRelics.find(r => r.id === 'magnet');
                    if (magnetRelic) {
                        const magnetLvl = magnetRelic.level || 1;
                        let maxDist = magnetLvl >= 2 ? 3 : 2;
                        if (magnetBoosted) maxDist += 2; // Synergy with Diagonal L3

                        currentBlocks.forEach(b => {
                            if (!b.isDestroyed && b.val > 0) { // Only pull regular blocks
                                const rDist = b.r - f.center.r;
                                const cDist = b.c - f.center.c;

                                if ((Math.abs(rDist) <= maxDist && Math.abs(rDist) > 1 && cDist === 0) || (rDist === 0 && Math.abs(cDist) <= maxDist && Math.abs(cDist) > 1)) {
                                    const dr = -Math.sign(rDist);
                                    const dc = -Math.sign(cDist);
                                    const occupied = currentBlocks.some(other => !other.isDestroyed && other.r === b.r + dr && other.c === b.c + dc);

                                    if (!occupied) {
                                        const from = { r: b.r, c: b.c };
                                        grid[b.r][b.c] = null;
                                        b.r += dr;
                                        b.c += dc;
                                        grid[b.r][b.c] = b;
                                        emitBoardEvent(b.c, b.r, 'attract', { from });

                                        // Level 3 safe detonation around pulled block
                                        if (magnetLvl === 3) {
                                            [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([ddr, ddc]) => {
                                                const nr = b.r + ddr, nc = b.c + ddc;
                                                if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE && grid[nr][nc]?.val < 0) {
                                                    rocksToDestroy.add(grid[nr][nc]);
                                                    emitBoardEvent(nc, nr, 'impact');
                                                }
                                            });
                                        }
                                    }
                                }
                            }
                        });
                    }
                });

                if (cascadeAmpLvl === 3 && combo >= 5 && nextRand() < 0.6) {
                    const liveGrid = buildGrid(currentBlocks);
                    let emptyCells = [];
                    for (let r = 0; r < GRID_SIZE; r++) { for (let c = 0; c < GRID_SIZE; c++) { if (!liveGrid[r][c]) emptyCells.push({ r, c }); } }
                    if (emptyCells.length > 0) {
                        const cell = emptyCells[Math.floor(nextRand() * emptyCells.length)];
                        currentBlocks.push({ id: nextRand().toString(), val: 3, r: cell.r, c: cell.c, isNew: true, isRelicSpawned: true });
                        emitBoardEvent(cell.c, cell.r, 'emission', { relic: 'cascade_amp' });
                    }
                }

                const onesOnGrid = getSupernovaTargets(currentBlocks, combo, activeRelics);
                if (onesOnGrid.length > 0) {
                    onesOnGrid.forEach(b => {
                        b.isDestroyed = true;
                        stepScore += 30;
                        emitBoardEvent(b.c, b.r, 'points', { count: 30 });
                    });
                    sfx.playCrash();
                    emitBoardEvent(2, 2, 'supernova');
                }

                if (permafrost?.level === 3 && thawedBlocks.size) {
                    const candidates = currentBlocks.filter(b => b.val > 0 && !b.isFrozen && !b.isDestroyed && !targetedBlockIds.has(b.id));
                    const count = Math.min(thawedBlocks.size, candidates.length);
                    for (let i = 0; i < count; i++) {
                        const [target] = candidates.splice(Math.floor(nextRand() * candidates.length), 1);
                        target.isFrozen = true;
                        emitBoardEvent(target.c, target.r, 'freeze', { relic: 'permafrost' });
                    }
                }

                // Each contact shares the settled score, including wall, relic and area bonuses.
                for (const f of finalFusions) {
                    emitBoardEvent(f.center.c, f.center.r, 'fusion', {
                        stepPoints: stepScore, combo, count: f.group.length, value: f.val,
                        relic: cascadeAmpLvl ? 'cascade_amp' : undefined,
                    });
                }
                if (stepScore > 100) triggerShake();

                // Singularity: pause for dramatic overlay
                if (singularityTriggered) {
                    if (singularityOrigin) setSingularityActive({ ...singularityOrigin, points: stepScore });
                    sfx.playSingularity();
                    vibrate([100, 50, 100, 50, 200]);
                    triggerShake();
                    await delay(1800);
                    setSingularityActive(false);
                }

                setBlocks([...currentBlocks]);
                setScore(s => s + stepScore);
                totalMoveScore += stepScore;

                recordMastery({ type: 'fusion', groups: finalFusions.length, precision: finalFusions.filter(f => f.isPrecision).length, direction: dir });
                // 📊 Update Session Stats (Intermediate updates for counters)
                setSessionStats(prev => {
                    const newFusions = { ...prev.fusionsByLevel };
                    finalFusions.forEach(f => {
                        newFusions[f.val] = (newFusions[f.val] || 0) + 1;
                        if (f.val > maxFusionVal) maxFusionVal = f.val;
                    });

                    return {
                        ...prev,
                        totalFusions: prev.totalFusions + finalFusions.length,
                        fusionsByLevel: newFusions,
                        maxComboReached: Math.max(prev.maxComboReached, combo),
                        maxStreakReached: Math.max(prev.maxStreakReached, localStreak)
                    };
                });

                // 📡 Relic: Phase Tuner Lv3 - Laser Recharge
                const ptRelic = activeRelics.find(r => r.id === 'phase_tuner');
                if (ptRelic?.level === 3) {
                    const bigFusions = finalFusions.filter(f => f.val >= 4).length;
                    if (bigFusions > 0) {
                        writeRunCounter('phaseTunerCounter', previous => previous + bigFusions);
                        if (readRunCounter('phaseTunerCounter') >= 3) {
                            setGadgets(prev => [...prev, 'disruptor']);
                            emitBoardEvent(2, 1, 'laser_ready');
                            sfx.playPowerup();
                            writeRunCounter('phaseTunerCounter', previous => previous - 3);
                        }
                    }
                }

                await delay(350);

                // 📊 Update blocks destroyed
                const destroyedCount = currentBlocks.filter(b => b.isDestroyed).length;
                if (destroyedCount > 0) {
                    setSessionStats(prev => ({ ...prev, totalBlocksDestroyed: prev.totalBlocksDestroyed + destroyedCount }));
                }

                currentBlocks = currentBlocks.filter(b => !b.isDestroyed);

                currentBlocks.forEach(b => {
                    b.isMerging = false;
                    b.isRelicSpawned = false; // Reset anti-loop flag for next frame
                });

                // 🏠 BOARD SETTLING: Ensure all blocks fall into gaps created by fusions or hazard effects
                let movedAny = false;
                let postSettling = true;
                while (postSettling) {
                    postSettling = applyGravity(currentBlocks, dir);
                    if (postSettling) {
                        movedAny = true;
                        setBlocks([...currentBlocks]);
                        await delay(250);
                        currentBlocks.forEach(b => { if (b.isFalling) b.isFalling = false; });
                        setBlocks([...currentBlocks]);
                    }
                }
                if (movedAny) {
                    resolving = true; // Board changed, check for new fusions!
                }

            }
        }

        if (maxFusionVal + 1 > maxBlockReached) setMaxBlockReached(maxFusionVal + 1);
        if (goldEarnedInTurn > 0) {
            setGold(g => g + goldEarnedInTurn);
            setSessionStats(prev => ({
                ...prev,
                totalGoldEarned: prev.totalGoldEarned + goldEarnedInTurn
            }));
        }


        // 📊 Final Session Stats Update for this move
        setSessionStats(prev => ({
            ...prev,
            maxSingleMoveScore: Math.max(prev.maxSingleMoveScore, totalMoveScore)
        }));

        // Visual cleanup for Blackholed blocks
        currentBlocks = currentBlocks.filter(b => {
            if (b.isBlackholed && !b.isBlackholeTriggered) {
                b.isBlackholeTriggered = true;
                sfx.playBlackhole();
            }
            return !b.isDestroyed;
        });

        // CRITICAL FIX: Update React state to permanently remove the ghost blocks
        setBlocks([...currentBlocks]);

        return { blocks: currentBlocks, fusionOccurred: fusionOccurredInThisProcess, combo, fusionSteps, streak: localStreak, movesGained: totalMovesGained, slingshotRefund };
    }, [writeCorePhaseState,rewardConfigurationWall,coreRules,precisionRule,readRunCounter, writeRunCounter, moveCounter, navigation.lastPrecision, setNavigation, strikeWall, setReservedPiece, findFusions, findSequentialFusions, gold, activeRelics, sfx, emitBoardEvent, triggerShake, setBlocks, setScore, setGold, applyGravity, buildGrid, gridHazards, activeAnomaly, phaseScoreMultiplier, earnFragments, setPhaseScoreMultiplier, setSingularityActive, baseMoves, maxBlockReached, movesLeft, paceDelay, phase, selectedCore, setGadgets, setGridHazards, setMaxBlockReached, setMovesLeft, setSessionStats, setTotalWallsDestroyed, totalWallsDestroyed, nextRand, recordMastery,observeTurnEffect]);

    const handleSeismicShift = useCallback(async (currentBlocks, gravDir) => {
        const numericBlocks = currentBlocks.filter(b => !b.isDestroyed && b.val > 0 && !b.isFrozen);
        if (numericBlocks.length === 0) return currentBlocks;

        const target = numericBlocks[Math.floor(nextRand() * numericBlocks.length)];
        const grid = buildGrid(currentBlocks);
        
        // Find empty adjacent cells
        const neighbors = [
            { r: target.r, c: target.c - 1 },
            { r: target.r, c: target.c + 1 },
            { r: target.r - 1, c: target.c },
            { r: target.r + 1, c: target.c }
        ].filter(n => n.r >= 0 && n.r < GRID_SIZE && n.c >= 0 && n.c < GRID_SIZE && !grid[n.r][n.c]);

        if (neighbors.length > 0) {
            const nextCell = neighbors[Math.floor(nextRand() * neighbors.length)];
            
            sfx.playCrash();
            triggerShake();
            emitBoardEvent(target.c, target.r, 'quake');
            
            target.r = nextCell.r;
            target.c = nextCell.c;
            
            setBlocks([...currentBlocks]);
            await delay(400);

            // Settle board
            let settling = true;
            while (settling) settling = applyGravity(currentBlocks, gravDir);
            
            const res = await processFusionsAndGravity(currentBlocks, 0, gravDir);
            return res.blocks;
        }
        return currentBlocks;
    }, [buildGrid, sfx, triggerShake, emitBoardEvent, applyGravity, processFusionsAndGravity, setBlocks, nextRand]);

    const handleMutantDecay = useCallback(async (currentBlocks, gravDir) => {
        const numericBlocks = currentBlocks.filter(b => !b.isDestroyed && b.val > 0);
        if (numericBlocks.length === 0) return currentBlocks;

        const maxVal = Math.max(...numericBlocks.map(b => b.val));
        const candidates = numericBlocks.filter(b => b.val === maxVal);
        const target = candidates[Math.floor(nextRand() * candidates.length)];

        sfx.playNebula();
        emitBoardEvent(target.c, target.r, 'decay');
        
        target.val -= 1;
        if (target.val === 0) {
            target.isDestroyed = true;
        }

        setBlocks([...currentBlocks]);
        await delay(400);

        const res = await processFusionsAndGravity(currentBlocks, 0, gravDir);
        return res.blocks;
    }, [sfx, emitBoardEvent, setBlocks, processFusionsAndGravity, nextRand]);

    const handleRitualSacrifice = useCallback(async (currentBlocks, gravDir) => {
        const numericBlocks = currentBlocks.filter(b => !b.isDestroyed && b.val > 0);
        if (numericBlocks.length === 0) return currentBlocks;

        const minVal = Math.min(...numericBlocks.map(b => b.val));
        const candidates = numericBlocks.filter(b => b.val === minVal);
        const target = candidates[Math.floor(nextRand() * candidates.length)];

        sfx.playMerge(3);
        emitBoardEvent(target.c, target.r, 'sacrifice');
        
        target.isDestroyed = true;
        
        // Boost neighbors
        [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dr, dc]) => {
            const nr = target.r + dr, nc = target.c + dc;
            const neighbor = currentBlocks.find(nb => !nb.isDestroyed && nb.r === nr && nb.c === nc);
            if (neighbor && neighbor.val >= 1 && neighbor.val <= 6) {
                neighbor.val += 1;
                emitBoardEvent(nc, nr, 'upgrade', { relic: 'ritual_sacrifice' });
            }
        });

        setBlocks([...currentBlocks]);
        await delay(400);

        const res = await processFusionsAndGravity(currentBlocks, 0, gravDir);
        return res.blocks;
    }, [sfx, emitBoardEvent, setBlocks, processFusionsAndGravity, nextRand]);

    const checkGameState = useCallback(async (finalBlocks, currentMovesLeft, currentAngle, currentTargetScore) => {
        if (rewardedPhaseRef.current === phase) return;
        let currentScore = readScore();
        const hasLane = board => Array.from({length:GRID_SIZE},(_,lane)=>lane).some(lane=>!isEntryBlocked(board,currentAngle,lane));
        let blocked = !hasLane(finalBlocks);
        observeTurnEffect({type:'boundary',phase,score:currentScore,target:currentTargetScore,legacyRemaining:currentMovesLeft,hasGeometricEntry:!blocked});
        if(reactorActionPilot){
            let settled=reactorActionPilot.finish({score:currentScore,wallet:readGold(),hasLegalEntry:!blocked});
            if(settled.status==='extract')settled=reactorActionPilot.extract();
            publishPilotBoundary(settled);
            return;
        }
        // Score wins before either terminal condition. A shield must restore a playable
        // board as well as a positive move budget when both failure conditions occur.
        if(currentScore < currentTargetScore && (currentMovesLeft<=0||blocked)
            && !entropicShieldUsed && activeRelics.some(r=>r.id==='entropic_shield')){
            observeTurnEffect({type:'legacy-shield',phase});
            setEntropicShieldUsed(true);
            const halfMoves=Math.max(5,Math.floor(baseMoves/2));
            currentMovesLeft=halfMoves;
            setMovesLeft(halfMoves);
            if(blocked){
                const cleared=finalBlocks.map(b=>b.val>0&&b.val<=3?{...b,isDestroyed:true}:b);
                setBlocks(cleared);
                emitBoardEvent(2,2,'shield_clear');
                triggerShake();
                const recovery=await processFusionsAndGravity(cleared,0,getGravityDir(currentAngle),launchStreak);
                finalBlocks=recovery.blocks;
                currentMovesLeft=Math.min(baseMoves,halfMoves+recovery.movesGained);
                currentScore=readScore();
                blocked=!hasLane(finalBlocks);
            }else{
                emitBoardEvent(2,2,'shield');
                triggerShake();
            }
        }
        if (currentScore >= currentTargetScore) {
            rewardedPhaseRef.current = phase;
            recordMastery({ type: 'phase', phase, score: currentScore });
            sfx.playWin();

            const route=expeditionBridge?.readRoute();
            const routeSpec=route?.mode==='expedition'?route.activeNode.spec:null;
            const { totalEarned:ordinaryEarned, fragmentsEarned } = calculatePhaseReward({
                phase, quarryRoute:routeSpec?false:quarryRoute,
                currentScore,
                currentTargetScore,
                movesLeft: currentMovesLeft,
                selectedCore,
                activeRelics,
                gadgetsCount: gadgets.length,
            });

            let interest=0;
            if(coreRules.interestPercent){
                const state=readCorePhaseState();
                if(!state.interestRewarded){interest=phaseInterest(readGold(),coreRules);writeCorePhaseState(interest?trackConfigurationEvent({...state,interestRewarded:true,interestAmount:interest}):{...state,interestRewarded:true,interestAmount:interest});}
            }
            const totalEarned=routeSpec?expeditionReward({ordinaryGold:ordinaryEarned,interest,spec:routeSpec}).totalGold:ordinaryEarned+interest;
            if (fragmentsEarned > 0) earnFragments(fragmentsEarned);

            setLastEarnedGold(totalEarned);
            setGold(g => g + totalEarned);

            // Reset Reroll Cost at the start of a new phase
            setRerollCost(10);

            generateShopOffer();

            // Pre-select anomaly for the NEXT phase (so shop preview matches)
            const upcomingPhase = phase + 1;
            if (upcomingPhase % ANOMALY_INTERVAL === 0) {
                const ordinary = pickPhaseAnomaly(ANOMALIES_DB.filter(boss => !boss.challenger), nextRand);
                setPendingAnomaly(ordinary);
                const alternative=encounterAlternative(ANOMALIES_DB, upcomingPhase, ordinary);
                setAlternateAnomaly(alternative);
                if(routeSpec)expeditionBridge.clearPhase(phase,[ordinary.id,alternative.id]);
            } else {
                setAlternateAnomaly(null);
                setPendingAnomaly(null);
                if(routeSpec)expeditionBridge.clearPhase(phase,null);
            }

            // Boss reward: rare relic draft
            if (activeAnomaly) {
                const draft = buildRareDraftChoices(RARE_RELICS_DB, activeRelics, nextRand, activeAnomaly.id);
                if (draft) {
                    setPendingRareDraft({ ...draft, anomalyId: activeAnomaly.id });
                }
                setActiveAnomaly(null);
            }

            setGameState('shop');

            // 🏆 GLOBAL STATS: Update Best Phase (+ Daily Best)
            const todayDailySeed = getDailySeed();
            const prevDailyBest = persistentStats.dailyLastDate === todayDailySeed ? (persistentStats.dailyBestScore || 0) : 0;
            updatePersistentStats({
                bestPhase: Math.max(persistentStats.bestPhase, phase),
                ...(isDailyRun ? {
                    dailyBestScore: Math.max(prevDailyBest, currentScore),
                    dailyLastDate: todayDailySeed
                } : {})
            });
        } else if (currentMovesLeft<=0||blocked) {
            // An exhausted shield cannot leave the player on a sealed board. If its
            // low-block purge did not open a lane, end the run instead of soft-locking.
            setGameOverReason(currentMovesLeft<=0?'moves':'grid');
            setGameState('gameover');
            const todayDailySeed=getDailySeed();
            const prevDailyBest=persistentStats.dailyLastDate===todayDailySeed?(persistentStats.dailyBestScore||0):0;
            updatePersistentStats({
                bestScore:Math.max(persistentStats.bestScore,currentScore),
                ...(isDailyRun?{dailyBestScore:Math.max(prevDailyBest,currentScore),dailyLastDate:todayDailySeed}:{}),
                totalPoints:persistentStats.totalPoints+currentScore,
                totalFusions:persistentStats.totalFusions+sessionStats.totalFusions,
                totalWallsDestroyed:persistentStats.totalWallsDestroyed+totalWallsDestroyed,
                maxCombo:Math.max(persistentStats.maxCombo,sessionStats.maxComboReached),
                maxMerge:Math.max(persistentStats.maxMerge,maxBlockReached)
            });
        }
    }, [expeditionBridge,coreRules,readCorePhaseState,writeCorePhaseState,readGold,setAlternateAnomaly, sfx, activeRelics, setLastEarnedGold, setGold, generateShopOffer, setGameState, readScore, quarryRoute, getGravityDir, phase, gadgets, activeAnomaly, setActiveAnomaly, setPendingRareDraft, entropicShieldUsed, setEntropicShieldUsed, baseMoves, setMovesLeft, emitBoardEvent, triggerShake, earnFragments, selectedCore, setPendingAnomaly, processFusionsAndGravity, launchStreak, maxBlockReached, persistentStats.bestPhase, persistentStats.bestScore, persistentStats.maxCombo, persistentStats.maxMerge, persistentStats.totalFusions, persistentStats.totalPoints, persistentStats.totalWallsDestroyed, sessionStats.maxComboReached, sessionStats.totalFusions, setBlocks, setGameOverReason, setRerollCost, totalWallsDestroyed, updatePersistentStats, isDailyRun, nextRand, persistentStats.dailyBestScore, persistentStats.dailyLastDate, recordMastery,observeTurnEffect,reactorActionPilot,publishPilotBoundary]);

    const finishLaunchMoves = useCallback((free, otherGains, slingshotRefund) => {
        // Other relics credit moves during resolution. Slingshot refunds the launch that caused the rotation.
        const afterLaunch = remaining => calculateLaunchMoves({ remaining, baseMoves, free, slingshotRefund });
        setMovesLeft(afterLaunch);
        return afterLaunch(movesLeft + otherGains);
    }, [baseMoves, movesLeft, setMovesLeft]);

    const applyBeaconRefund=useCallback((signal,free,slingshotRefund,movesAfter)=>{
        if(coreRules.beaconMode!=='refund'||!signal) return movesAfter;
        const state=readCorePhaseState();
        const result=beaconRefund(state,coreRules,{captured:signal.captured,captures:signal.navigation.captures,
            spentMoves:free||slingshotRefund>0?0:1,movesAfter,baseMoves});
        if(signal.captured&&signal.navigation.captures>0&&signal.navigation.captures%coreRules.beaconRefundEvery===0){
            observeTurnEffect({type:'refund',sourceId:'geometer',level:1,amount:1,eligible:true,legacyGranted:result.refund});
        }
        if(result.refund){
            writeCorePhaseState(trackConfigurationEvent(result.state));
            setMovesLeft(value=>Math.min(baseMoves,value+1));
            emitBoardEvent(2,0,'moves',{count:1});
        }
        return Math.min(baseMoves,movesAfter+result.refund);
    },[coreRules,readCorePhaseState,writeCorePhaseState,baseMoves,setMovesLeft,emitBoardEvent,observeTurnEffect]);

    const applyRotationCompletion=useCallback((rotation,free,slingshotRefund,movesAfter)=>{
        if(!coreRules.alternatingInterval||!rotation) return movesAfter;
        const state=readCorePhaseState();
        const result=rotationCompletion(state,coreRules,{...rotation,spentMoves:free||slingshotRefund>0?0:1,movesAfter,baseMoves});
        if(rotation.delta%360!==0&&!rotation.interval.overridden&&coreRules.rotationRefund&&rotation.interval.short&&rotation.productive){
            observeTurnEffect({type:'refund',sourceId:'pendulum',level:1,amount:1,eligible:true,legacyGranted:result.refund});
        }
        writeCorePhaseState(result.refund?trackConfigurationEvent(result.state):result.state);
        setMovesToGravityShift(rotationInterval(coreRules,activeRelics,activeAnomaly,result.state.intervalIndex).moves);
        if(result.refund){setMovesLeft(value=>Math.min(baseMoves,value+1));emitBoardEvent(2,0,'moves',{count:1});}
        return Math.min(baseMoves,movesAfter+result.refund);
    },[coreRules,readCorePhaseState,writeCorePhaseState,baseMoves,activeRelics,activeAnomaly,setMovesToGravityShift,setMovesLeft,emitBoardEvent,observeTurnEffect]);

    const handleDrop = useCallback(async (btnIndex) => {
        if (processingRef.current || gameState !== 'playing' || movesLeft <= 0 || lanePlan.gate === btnIndex) return;
        let movesGainedInTurn = 0; // 🛠️ Bug Fix: Game Over Tracker
        let slingshotRefund = 0;

        const grid = buildGrid(blocks);
        const vector = getDropVector(boardAngle, btnIndex);
        const path = traceDrop(grid, vector);
        if (!path) return;
        if(reactorActionPilot&&(isChoosingRotation||activeGadget||!beginPilotAction('launch')))return;
        const { dir: gravityDir, startR, startC, dr, dc } = vector;
        const { r: finalR, c: finalC, cellsTraveled } = path;

        processingRef.current = true;
        setIsAnimating(true);
        try {
        sfx.init();
        sfx.playClick();

        const isSniperShot = cellsTraveled >= 4;
        
        let isBounceTriggered = false;
        const bounceRelic = activeRelics.find(r => r.id === 'gravity_bounce');
        if (bounceRelic && cellsTraveled >= 4) {
            const bounceLvl = bounceRelic.level || 1;
            const bounceChance = bounceLvl === 1 ? 0.3 : bounceLvl === 2 ? 0.6 : 1.0;
            if (nextRand() < bounceChance) {
                isBounceTriggered = true;
                observeTurnEffect({type:'refund',sourceId:'gravity_bounce',level:bounceLvl,amount:1,eligible:true});
                if (bounceLvl === 3) {
                    setGold(g => g + 10);
                }
            }
        }

        const isDarkMatterActive = activeGadget === 'dark_matter';
        const launch = getLaunchPiece(activeRelics, twinDropCounter, nextPiece, activeGadget);

        const currentMax = Math.max(1, ...blocks.map(b => b.val === -1 ? 1 : b.val));
        setNextPiece(getNextPieceLocal(currentMax));

        // Consume Dark Matter if active
        if (isDarkMatterActive) {
            setGadgets(g => {
                const index = g.indexOf('dark_matter');
                const newGadgets = [...g];
                if (index > -1) newGadgets.splice(index, 1);
                return newGadgets;
            });
            setActiveGadget(null);
        }

        // 👯 Relic: Twin Drop
        const { ready: isTwinDrop, value: valToSpawn } = launch;
        if (launch.threshold) setTwinDropCounter(isTwinDrop ? 0 : twinDropCounter + 1);
        const newBlock = { id: nextRand().toString(), val: valToSpawn, r: startR, c: startC, isNew: true, isSniperShot, isFromPocket: isNextPiecePromoted };
        let newBlocksArray = [newBlock];

        if (isTwinDrop) {
            // Find adjacent column to twin drop
            const adjacent = [btnIndex + 1, btnIndex - 1].find(lane => lane >= 0 && lane < GRID_SIZE
                && lane !== lanePlan.gate && !isEntryBlocked(blocks, boardAngle, lane));
            if (adjacent !== undefined) {
                const { startR: twinR, startC: twinC } = getDropVector(boardAngle, adjacent);
                newBlocksArray.push({ id: nextRand().toString(), val: valToSpawn, r: twinR, c: twinC, isNew: true, isSniperShot: false, isFromPocket: isNextPiecePromoted });
            }
        }

        let currentBlocks = [...blocks, ...newBlocksArray];
        setBlocks(currentBlocks);

        await delay(50);
        const holes = absorbingHoles(gridHazards, activeRelics, valToSpawn);
        const twinLanes = [];
        newBlocksArray.forEach(b => {
            const contact = traceDrop(grid, { startR: b.r, startC: b.c, dr, dc }, holes);
            if (newBlocksArray.length === 2 && contact) {
                twinLanes.push({ from: { r: b.r + dr, c: b.c + dc }, to: { r: contact.r, c: contact.c } });
            }
            b.r = contact?.r ?? b.r;
            b.c = contact?.c ?? b.c;
            b.isNew = false;
            b.isFalling = true;

            if (contact?.absorbed) {
                const sniperRelic = activeRelics.find(r => r.id === 'sniper');
                if (sniperRelic && sniperRelic.level === 3 && b.isSniperShot) {
                    // Sniper L3: Neutralize hazard
                    setGridHazards(prev => prev.filter(h => !(h.r === b.r && h.c === b.c)));
                    emitBoardEvent(b.c, b.r, 'neutralize');
                    observeTurnEffect({type:'legacy-only-refund',sourceId:'sniper',level:3,amount:1});
                    setMovesLeft(m => Math.min(baseMoves, m + 1));
                    b.isDestroyed = true;
                } else {
                    b.isDestroyed = true;
                    emitBoardEvent(b.c, b.r, 'absorb', { value: b.val });
                    b.isBlackholed = true;
                }
            } else if (b.r >= 0 && b.r < GRID_SIZE && b.c >= 0 && b.c < GRID_SIZE) {
                // NEBULA CHECK (End of movement from drop)
                if (b.val > 0 && gridHazards.some(h => h.type === 'nebula' && h.r === b.r && h.c === b.c)) {
                    const hasParadox = activeRelics.some(r => r.id === 'controlled_paradox');
                    const mutation = mutateInNebula(b, hasParadox, nextRand);
                    if (mutation) {
                        emitBoardEvent(b.c, b.r, mutation.key, mutation.values);
                        sfx.playNebula();
                    }
                }
                grid[b.r][b.c] = b; // update temp grid
            }
        });
        const stop = grid[newBlock.r + dr]?.[newBlock.c + dc];
        const signal = resolveSignalLanding({ piece: newBlock, lane: btnIndex, plan: lanePlan, navigation,
            blocks: currentBlocks, stop, activeRelics, selectedCore, activeAnomaly, moveCounter,coreRules,corePhaseState:readCorePhaseState() });
        if(signal.impactState) writeCorePhaseState(trackConfigurationEvent(signal.impactState));
        if(signal.configurationPromoted)writeCorePhaseState(state=>trackConfigurationEvent(state));
        if (signal.navigation !== navigation) setNavigation(signal.navigation);
        let contactGold = signal.gold;
        if (signal.wallHit) {
            const reward = strikeWall(stop, currentBlocks);
            contactGold += reward.wallGold;
            if (reward.points) setScore(value => value + reward.points);
            emitBoardEvent(stop.c, stop.r, 'breach', { relic: coreRules.impact && !activeRelics.some(r=>r.id==='breach_bit')?undefined:'breach_bit' });
        }
        if (contactGold) {
            setGold(value => value + contactGold);
            setSessionStats(stats => ({ ...stats, totalGoldEarned: stats.totalGoldEarned + contactGold }));
        }
        if (signal.refill) setGadgets(items => items.includes('disruptor') ? items : [...items, 'disruptor']);
        if (signal.recall !== null) {
            setReservedPiece(signal.recall);
            setReservedPieceGlow(false);
        }
        if (signal.captured) {
            recordMastery({ type: 'beacon' });
            const sources = [signal.gold && 'survey_tracker', signal.promoted && 'survey_coil', signal.recall !== null && 'parallax_recall'].filter(Boolean);
            emitBoardEvent(newBlock.c, newBlock.r, 'beacon', { relics: sources });
        }
        if (signal.frozen) emitBoardEvent(newBlock.c, newBlock.r, 'freeze');
        if (twinLanes.length === 2) {
            const landing = twinLanes[0].to;
            emitBoardEvent(landing.c, landing.r, 'twin', { lanes: twinLanes });
        }
        setBlocks([...currentBlocks]);

        await delay(200);
        newBlocksArray.forEach(b => b.isFalling = false);
        setBlocks([...currentBlocks]);
        sfx.playDrop();
        vibrate(15);

        // 🌑 Relic: Eclipse
        const eclipseRelic = activeRelics.find(r => r.id === 'eclipse');
        if (eclipseRelic) {
            writeRunCounter('eclipseCounter', previous => previous + 1);
            const threshold = (eclipseRelic.level || 1) >= 2 ? 7 : 10;
            if (readRunCounter('eclipseCounter') >= threshold) {
                writeRunCounter('eclipseCounter', 0);
                const eclLvl = eclipseRelic.level || 1;
                const viableBlocks = currentBlocks.filter(b => b.val > 0 && !b.isDestroyed);
                if (viableBlocks.length > 0) {
                    const minVal = Math.min(...viableBlocks.map(v => v.val));
                    const targets = viableBlocks.filter(v => v.val === minVal);
                    const target = targets[Math.floor(nextRand() * targets.length)];

                    if (eclLvl === 3) {
                        target.val = 3;
                        emitBoardEvent(target.c, target.r, 'mutation', { relic: 'eclipse' });
                    } else {
                        target.isDestroyed = true;
                        setScore(s => s + 500);
                        emitBoardEvent(target.c, target.r, 'eclipse');
                    }
                    sfx.playWhoosh();
                }
            }
        }

        // --- PRE-FUSION AUTO-DIGEST PASS (Legge dell'Assimilazione L3) ---
        // Moved from dead resolveGravity function
        const assiRelic = activeRelics.find(r => r.id === 'assimilation');
        if (assiRelic && assiRelic.level === 3) {
            let digestGrid = buildGrid(currentBlocks);
            let digestedBlocks = false;

            currentBlocks.forEach(predator => {
                if (!predator.isDestroyed && predator.val >= 8) {
                    let targetR = predator.r, targetC = predator.c;
                    if (gravityDir === 'down') targetR++;
                    else if (gravityDir === 'up') targetR--;
                    else if (gravityDir === 'right') targetC++;
                    else if (gravityDir === 'left') targetC--;

                    if (targetR >= 0 && targetR < GRID_SIZE && targetC >= 0 && targetC < GRID_SIZE) {
                        const prey = digestGrid[targetR][targetC];
                        if (prey && !prey.isDestroyed && (prey.val === 1 || prey.val === 2)) {
                            prey.isDestroyed = true;
                            digestedBlocks = true;
                            emitBoardEvent(prey.c, prey.r, 'assimilation');
                        }
                    }
                }
            });

            if (digestedBlocks) {
                sfx.playCrash();
                // Settling gravity again if something was digested
                let settleMoved = true;
                while (settleMoved) {
                    settleMoved = false;
                    let sGrid = buildGrid(currentBlocks);
                    for (let r = 0; r < GRID_SIZE; r++) {
                        for (let c = 0; c < GRID_SIZE; c++) {
                            let b = sGrid[r][c];
                            if (b && !b.isDestroyed && b.val !== -1 && !b.isFrozen) {
                                let newPos = { r: b.r, c: b.c };
                                if (gravityDir === 'down' && b.r < GRID_SIZE - 1 && !sGrid[b.r + 1][b.c]) newPos.r++;
                                else if (gravityDir === 'up' && b.r > 0 && !sGrid[b.r - 1][b.c]) newPos.r--;
                                else if (gravityDir === 'right' && b.c < GRID_SIZE - 1 && !sGrid[b.r][b.c + 1]) newPos.c++;
                                else if (gravityDir === 'left' && b.c > 0 && !sGrid[b.r][b.c - 1]) newPos.c--;
                                if (newPos.r !== b.r || newPos.c !== b.c) {
                                    sGrid[b.r][b.c] = null;
                                    b.r = newPos.r; b.c = newPos.c;
                                    sGrid[b.r][b.c] = b;
                                    settleMoved = true;
                                }
                            }
                        }
                    }
                    if (settleMoved) {
                        setBlocks([...currentBlocks]);
                        await delay(80);
                    }
                }
            }
        }

        const recalledId = hasExchangedThisTurn && !isDarkMatterActive && !newBlock.isDestroyed ? newBlock.id : null;
        const fRes = await processFusionsAndGravity(currentBlocks, 0, gravityDir, launchStreak, 'launch', recalledId);
        currentBlocks = fRes.blocks;
        movesGainedInTurn += (fRes.movesGained || 0);
        let turnFusionOccurred = fRes.fusionOccurred;
        let localStreak = fRes.streak;
        let currentCombo = fRes.combo;

        // Streak logic will be handled at the end of the turn (after potential rotation)

        let newMoves = stasisMovesLeft > 0 ? movesToGravityShift : movesToGravityShift - 1;
        if (stasisMovesLeft > 0) {
            setStasisMovesLeft(prev => prev - 1);
            emitBoardEvent(2, 0, 'stasis', { count: stasisMovesLeft - 1 });
        }
        let newAngle = boardAngle;
        let finalGravityDir = gravityDir;
        let rotatedThisTurn = false;
        let completedRotation=null;

        if (newMoves <= 0) {
            const interval=rotationInterval(coreRules,activeRelics,activeAnomaly,readCorePhaseState().intervalIndex);
            newMoves = interval.moves;
            const deltas = [90, -90, 180];

            // 🎡 Relic: Giroscopio - Rotation choice logic
            const giroscopioRelic = activeRelics.find(r => r.id === 'giroscopio');
            let delta = coreRules.rotationDelta ?? (nextRotationDelta !== null ? nextRotationDelta : deltas[Math.floor(nextRand() * deltas.length)]);

            if (giroscopioRelic?.level === 2 && forcedRotation) {
                delta = (forcedRotation === 'cw') ? 90 : -90;
            }

            if (giroscopioRelic?.level === 3) {
                setIsChoosingRotation(true);
                // Pause the thread until selection is made? 
                // Or just do nothing and let the user click a button that continues this.
                // However, 'drop' is triggered by piece placement. 
                // Let's use a "wait" approach or just let the manual selection trigger the actual rotation.
                // For simplicity, let's make the rotation PAUSE the gravity shift until the user picks.
                // This means 'newAngle' shouldn't be set yet.
                // But 'newMoves' is already 0.

                // I will return early here and the UI will trigger a separate 'setManualGravity' call.
                setMovesToGravityShift(0); // Ensure it stays at 0
                if(coreRules.beaconMode==='refund') pendingBeaconRef.current={signal,bounce:isBounceTriggered};
                return;
            }

            newAngle = boardAngle + delta;
            finalGravityDir = getGravityDir(newAngle);

            setBoardAngle(newAngle);

            // Pick next prediction
            const nextDelta = coreRules.rotationDelta ?? deltas[Math.floor(nextRand() * deltas.length)];
            setNextRotationDelta(nextDelta);

            sfx.playRotate();
            triggerShake();
            vibrate([50, 30, 50]);

            // Reduction of rotation-based cooldowns
            setGadgetCooldowns(prev => {
                const newCDs = { ...prev };
                Object.keys(newCDs).forEach(k => {
                    if (k === 'unstable_core' && newCDs[k] > 0 && newCDs[k] < 900) {
                        newCDs[k] -= 1;
                    }
                });
                return newCDs;
            });

            rotatedThisTurn = true;
            // Activate Overdrive
            const ovMoves = getOverdriveActivationMoves(activeRelics);
            if (ovMoves > 0) {
                overdriveMovesLeftRef.current = ovMoves;
                setOverdriveMovesLeft(ovMoves);
            }

            const hasSlingshotTurn = finalGravityDir !== gravityDir && activeRelics.some(relic => relic.id === 'slingshot');
            let productiveRotation = false;
            const settleTurn = async (source) => {
                const result = await processFusionsAndGravity(currentBlocks, currentCombo, finalGravityDir, localStreak, source,null,delta%360!==0);
                currentBlocks = result.blocks;
                movesGainedInTurn += result.movesGained;
                slingshotRefund += result.slingshotRefund;
                if (result.fusionOccurred) { turnFusionOccurred = true; productiveRotation = true; }
                localStreak = result.streak;
                if (result.fusionOccurred || !hasSlingshotTurn) currentCombo = result.combo;
            };
            if (hasSlingshotTurn) {
                // Score the board the player prepared before portals, spawned cubes or boss actions can change it.
                currentBlocks.forEach(block => { block.isFrozen = false; });
                await settleTurn('rotation');
            }

            // ── ANOMALIES APPLY ──
            // 🦠 ANOMALY: MUTANTE (Downgrade highest block on rotation)
            // Execute this BEFORE settlement to catch the highest block pre-gravity if needed, 
            // or AFTER to ensure we don't interfere with the rotation animation.
            // Let's do it after the rotation settles slightly.
            if (activeAnomaly?.id === 'mutant') {
                currentBlocks = await handleMutantDecay(currentBlocks, finalGravityDir);
            }

            // 🩸 Relic: Sacrificio Rituale
            if (activeRelics.some(r => r.id === 'ritual_sacrifice')) {
                currentBlocks = await handleRitualSacrifice(currentBlocks, finalGravityDir);
            }

            // Anomaly: spawn 1 random wall on rotation
            if (activeAnomaly?.id === 'petrifying') {
                const rotGrid = buildGrid(currentBlocks);
                let empties = [];
                for (let rr = 0; rr < GRID_SIZE; rr++) {
                    for (let cc = 0; cc < GRID_SIZE; cc++) {
                        if (!rotGrid[rr][cc]) empties.push({ r: rr, c: cc });
                    }
                }
                if (empties.length > 0) {
                    const cell = empties[Math.floor(nextRand() * empties.length)];
                    const wallVal = generateWallValue(phase);
                    currentBlocks.push({ id: 'rock_rot_' + Date.now(), val: wallVal, r: cell.r, c: cell.c });
                    emitBoardEvent(cell.c, cell.r, 'wall_form');
                }
            }

            // Unfreeze blocks on rotation
            if (!hasSlingshotTurn) currentBlocks.forEach(block => { block.isFrozen = false; });

            await delay(500); // Board rotation animation
            currentBlocks = currentBlocks.filter(b => !b.isDestroyed);

            // ⚪ White Hole: Spawn piece before clear
            const whiteHoles = gridHazards.filter(h => h.type === 'whitehole');
            for (const wh of whiteHoles) {
                const whGrid = buildGrid(currentBlocks);
                const neighbors = [[-1,0],[1,0],[0,-1],[0,1]];
                for (const [drr, dcc] of neighbors) {
                    const nr = wh.r + drr; const nc = wh.c + dcc;
                    if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE && !whGrid[nr][nc]) {
                        const newVal = nextRand() < 0.6 ? 1 : 2;
                        currentBlocks.push({ id: 'wh_spawn_' + Date.now() + nextRand(), val: newVal, r: nr, c: nc, isNew: true });
                        emitBoardEvent(nc, nr, 'emission', { from: { r: wh.r, c: wh.c } });
                        break; 
                    }
                }
            }

            // ⚠️ FIX: Clear hazards BEFORE gravity application to prevent old black holes from consuming blocks
            setGridHazards([]); 

            const moved = applyGravity(currentBlocks, finalGravityDir);
            if (moved) {
                setBlocks([...currentBlocks]);
                await delay(350); // Gravity fall animation
                currentBlocks.forEach(b => { if (b.isFalling) b.isFalling = false; });
                setBlocks([...currentBlocks]);
            }

            // ⚠️ SPAWN GRID HAZARDS ON ROTATION (Now after gravity settle)
            const instantHazardType = spawnHazards(currentBlocks);

            // Execute instant hazards NOW that the board is stable
            if (instantHazardType === 'ice') {
                const numBlocks = currentBlocks.filter(b => !b.isDestroyed && b.val > 0 && !b.isFrozen);
                if (numBlocks.length > 0) {
                    let numToFreeze = 1;
                    if (phase >= 10) numToFreeze = 3;
                    else if (phase >= 6) numToFreeze = 2;
                    
                    const shuffled = shuffleArray(numBlocks, nextRand);
                    const targets = shuffled.slice(0, numToFreeze);
                    
                    targets.forEach(target => {
                        target.isFrozen = true;
                        emitBoardEvent(target.c, target.r, 'freeze');
                    });
                }
            } else if (instantHazardType === 'portal') {
                const numBlocks = currentBlocks.filter(b => !b.isDestroyed && b.val > 0);
                const entRelic = activeRelics.find(r => r.id === 'entanglement');
                const entLvl = entRelic?.level || 0;

                const pairsToSwap = entLvl === 3 ? 2 : 1;
                let shuffled = shuffleArray(numBlocks, nextRand);

                for (let i = 0; i < pairsToSwap; i++) {
                    if (shuffled.length >= 2) {
                        const b1 = shuffled.shift();
                        const b2 = shuffled.shift();

                        const oldV1 = b1.val;
                        const oldV2 = b2.val;

                        // Entanglement Lv 1+: Promotion (Capped at 10)
                        if (entLvl >= 1) {
                            b1.val = Math.min(10, b1.val + 1);
                            b2.val = Math.min(10, b2.val + 1);
                        }

                        // Entanglement Lv 2+: Forced Fusion check (using original values)
                        if (entLvl >= 2 && oldV1 === oldV2) {
                            const fusionScore = oldV1 * 20; // x2 point formula roughly
                            setScore(s => s + fusionScore);
                            emitBoardEvent(b1.c, b1.r, 'resonance', { count: fusionScore });
                            sfx.playPowerup();
                        }

                        // Physical Swap
                        const tempR = b1.r; const tempC = b1.c;
                        b1.r = b2.r; b1.c = b2.c;
                        b2.r = tempR; b2.c = tempC;

                        b1.isTeleporting = true; b2.isTeleporting = true;
                        setTimeout(() => { b1.isTeleporting = false; b2.isTeleporting = false; }, 600);

                        sfx.playPortal();
                        emitBoardEvent(b1.c, b1.r, 'exchange', { toC: b2.c, toR: b2.r, relic: entLvl ? 'entanglement' : undefined });
                    }
                }
            }

            if (instantHazardType) {
                setBlocks([...currentBlocks]);
                await delay(500); // Give player time to process the swap or freeze before checking fusions
            }

            await settleTurn('board');
            recordMastery({ type: 'rotation', delta, productive: productiveRotation });
            completedRotation={delta,productive:productiveRotation,interval};
        }

        // ── FINAL STREAK LOGIC ──
        const streakResult = resolveStreak({
            streak: localStreak, fusionOccurred: turnFusionOccurred, activeRelics,
            shieldActive: readRunCounter('metronomoShieldActive'),
            capTurns: readRunCounter('superconduttoreCapTurns'),
        });
        localStreak = streakResult.streak;
        if (streakResult.event !== 'streak_shield') setLaunchStreak(localStreak);
        if (streakResult.event) emitBoardEvent(2, 0, streakResult.event, { count: localStreak });
        writeRunCounter('metronomoShieldActive', streakResult.shieldActive);
        writeRunCounter('superconduttoreCapTurns', streakResult.capTurns);

        // Superconductor advances only at its cap; a full board defers the reward.
        const charge = advanceSuperconductor({
            streak: localStreak, activeRelics, capTurns: readRunCounter('superconduttoreCapTurns'),
        });
        writeRunCounter('superconduttoreCapTurns', charge.capTurns);
        if (charge.ready) {
            const emptyCells = [];
            const grid = buildGrid(currentBlocks);
            for (let row = 0; row < GRID_SIZE; row++) {
                for (let col = 0; col < GRID_SIZE; col++) {
                    if (!grid[row][col]) emptyCells.push({ r: row, c: col });
                }
            }
            if (emptyCells.length > 0) {
                const target = emptyCells[Math.floor(nextRand() * emptyCells.length)];
                const bonusBlock = { id: nextRand().toString(), val: 10, r: target.r, c: target.c, isNew: true };
                currentBlocks.push(bonusBlock);
                emitBoardEvent(target.c, target.r, 'overcharge');
                sfx.playPowerup();
                writeRunCounter('superconduttoreCapTurns', 0);
                const scRes = await processFusionsAndGravity([...currentBlocks], 0, finalGravityDir, localStreak);
                currentBlocks = scRes.blocks;
                movesGainedInTurn += (scRes.movesGained || 0);
            }
        } else if (charge.charging) {
            emitBoardEvent(2, 1, 'capacitor', { count: charge.capTurns });
        }

        // 🌋 Relic: Quake
        const quakeRelic = activeRelics.find(r => r.id === 'quake');
        if (quakeRelic) {
            const quakeLvl = quakeRelic.level || 1;
            let targetCells = [];
            currentBlocks.forEach(b => {
                let isBottom = false;
                if (finalGravityDir === 'down' && b.r === GRID_SIZE - 1) isBottom = true;
                if (finalGravityDir === 'up' && b.r === 0) isBottom = true;
                if (finalGravityDir === 'right' && b.c === GRID_SIZE - 1) isBottom = true;
                if (finalGravityDir === 'left' && b.c === 0) isBottom = true;

                if (isBottom && !b.isDestroyed) {
                    if ((quakeLvl === 1 || quakeLvl === 2) && b.val === 1) targetCells.push(b);
                    if (quakeLvl === 3 && b.val < 0) targetCells.push(b);
                }
            });

            if (targetCells.length > 0) {
                targetCells = shuffleArray(targetCells, nextRand);
                if (quakeLvl === 1) targetCells = [targetCells[0]]; // L1: Only one random [1]

                targetCells.forEach(b => {
                    if (quakeLvl === 3 && b.val < 0) {
                        recordMastery({ type: 'wall', count: 1 });
                        rewardConfigurationWall(b);
                        b.val = 1;
                        emitBoardEvent(b.c, b.r, 'transform');
                    } else {
                        b.isDestroyed = true;
                        setScore(s => s + 50); // Standard 50pt for destruction
                        emitBoardEvent(b.c, b.r, 'quake', { relic: 'quake' });
                    }
                });
                sfx.playCrash();
                triggerShake();
                
                const qRes = await processFusionsAndGravity([...currentBlocks], currentCombo, finalGravityDir, localStreak);
                currentBlocks = qRes.blocks;
                movesGainedInTurn += (qRes.movesGained || 0);
            }
        }

        setMovesToGravityShift(newMoves);

        // Rare Relic: Temporal Echo — every 4th move is free
        if (!rotatedThisTurn && overdriveMovesLeftRef.current > 0) {
            overdriveMovesLeftRef.current = Math.max(0, overdriveMovesLeftRef.current - 1);
            setOverdriveMovesLeft(overdriveMovesLeftRef.current);
        }

        const newMoveCount = moveCounter + 1;
        setMoveCounter(newMoveCount);

        // 🌋 ANOMALY: SISMICA (Random block shift every 3 moves)
        if (activeAnomaly?.id === 'seismic' && newMoveCount % 3 === 0 && newMoveCount > 0) {
            currentBlocks = await handleSeismicShift(currentBlocks, finalGravityDir);
        }

        const isFreeMoveEcho = activeRelics.some(r => r.id === 'temporal_echo') && newMoveCount % 4 === 0;
        if (isFreeMoveEcho || isBounceTriggered) {
            emitBoardEvent(2, 0, isBounceTriggered ? 'rebound' : 'free_move');
            if (isBounceTriggered) {
                sfx.playBling();
                const bRelic = activeRelics.find(r => r.id === 'gravity_bounce');
                if (bRelic?.level === 3) {
                    emitBoardEvent(finalC, finalR, 'gold', { count: 10 });
                }
            }
        }

        if(isFreeMoveEcho)observeTurnEffect({type:'refund',sourceId:'temporal_echo',level:1,amount:1,eligible:true});
        const freeLaunch=isFreeMoveEcho||isBounceTriggered;
        const afterBeacon=applyBeaconRefund(signal,freeLaunch,slingshotRefund,finishLaunchMoves(freeLaunch,movesGainedInTurn,slingshotRefund));
        const effectiveMovesLeft=applyRotationCompletion(completedRotation,freeLaunch,slingshotRefund,afterBeacon);

        // 🎒 Relic: Tasca Dimensionale - Passive Growth
        const pocketRelicTurn = activeRelics.find(r => r.id === 'dimensional_pocket');
        if (pocketRelicTurn && reservedPiece !== null) {
            const pLvl = pocketRelicTurn.level || 1;
            const pCap = pLvl === 1 ? 6 : (pLvl === 2 ? 8 : 10);
            const pChance = pLvl === 1 ? 0.3 : (pLvl === 2 ? 0.6 : 1.0);

            if (reservedPiece < pCap && nextRand() < pChance) {
                setReservedPiece(prev => prev === null || prev >= pCap ? prev : prev + 1);
                setReservedPieceGlow(true);
                emitBoardEvent(2, 2, 'pocket_charge');
                sfx.playBling();
            }
        }

        await checkGameState(currentBlocks, effectiveMovesLeft, newAngle, targetScore);
        setHasExchangedThisTurn(false);
        setIsNextPiecePromoted(false);
        setSessionStats(prev => ({ ...prev, totalMovesMade: prev.totalMovesMade + 1 }));
        } catch(error) {
            reactorActionPilot?.abortIncomplete();
            throw error;
        } finally {
            processingRef.current = false;
            setIsAnimating(false);
        }
    }, [coreRules,readCorePhaseState,writeCorePhaseState,applyBeaconRefund,applyRotationCompletion,rewardConfigurationWall,readRunCounter, writeRunCounter, lanePlan, navigation, setNavigation, selectedCore, hasExchangedThisTurn, strikeWall, gameState, movesLeft, blocks, boardAngle, nextPiece, movesToGravityShift, finishLaunchMoves, sfx, setIsAnimating, setBlocks, setNextPiece, getNextPieceLocal, getGravityDir, buildGrid, getBaseMovesToShift, setBoardAngle, setMovesToGravityShift, setMovesLeft, triggerShake, activeRelics, emitBoardEvent, processFusionsAndGravity, applyGravity, checkGameState, targetScore, activeGadget, setGadgets, setActiveGadget, activeAnomaly, moveCounter, setMoveCounter, spawnHazards, nextRotationDelta, setNextRotationDelta, forcedRotation, setIsChoosingRotation, setHasExchangedThisTurn, setIsNextPiecePromoted, handleSeismicShift, handleMutantDecay, handleRitualSacrifice, setSessionStats, baseMoves, generateWallValue, gridHazards, isNextPiecePromoted, launchStreak, phase, reservedPiece, setGadgetCooldowns, setGold, setGridHazards, setLaunchStreak, setReservedPiece, setReservedPieceGlow, setScore, setStasisMovesLeft, setTwinDropCounter, stasisMovesLeft, twinDropCounter, setOverdriveMovesLeft, nextRand, recordMastery,observeTurnEffect,reactorActionPilot,isChoosingRotation,beginPilotAction]);

    const setManualGravity = useCallback(async (dir) => {
        if (!isChoosingRotation || processingRef.current) return;
        if(reactorActionPilot&&(!reactorActionPilot.isPending()||reactorActionPilot.isBlocked()||!['down','right','up','left'].includes(dir)))return;

        processingRef.current = true;
        setIsAnimating(true);
        try {
        setIsChoosingRotation(false);
        let movesGainedInTurn = 0;

        // 1. Relative Rotation: Find the nearest target angle to avoid snap-back spins
        const standardAngles = { down: 0, right: 90, up: 180, left: 270 };
        const targetNorm = standardAngles[dir];
        const currentNorm = ((boardAngle % 360) + 360) % 360;
        
        let delta = targetNorm - currentNorm;
        if (delta > 180) delta -= 360;
        else if (delta <= -180) delta += 360;

        const nextAngle = boardAngle + delta;
        setBoardAngle(nextAngle);
        const interval=rotationInterval(coreRules,activeRelics,activeAnomaly,readCorePhaseState().intervalIndex);
        setMovesToGravityShift(interval.moves);

        sfx.playRotate();
        triggerShake();
        vibrate([50, 30, 50]);

        // After rotation, stability needs to be checked
        await delay(500);

        blocks.forEach(block => { block.isFrozen = false; });
        const res = await processFusionsAndGravity(blocks, 0, dir, 0, delta === 0 ? 'board' : 'rotation');
        movesGainedInTurn += res.movesGained;
        let finalBlocks = res.blocks;
        
        // ⚠️ FIX: Spawn new hazards after manual rotation settles
        const instantHazardType = spawnHazards(finalBlocks);
        
        // 🩸 Relic: Sacrificio Rituale (Manual)
        if (activeRelics.some(r => r.id === 'ritual_sacrifice')) {
            finalBlocks = await handleRitualSacrifice(finalBlocks, dir);
        }

        setBlocks([...finalBlocks]);

        // Process instant hazards if any (ice/portal)
        if (instantHazardType === 'ice') {
            const numBlocks = finalBlocks.filter(b => !b.isDestroyed && b.val > 0 && !b.isFrozen);
            if (numBlocks.length > 0) {
                const target = numBlocks[Math.floor(nextRand() * numBlocks.length)];
                target.isFrozen = true;
                sfx.playIce();
                emitBoardEvent(target.c, target.r, 'freeze');
            }
        } else if (instantHazardType === 'portal') {
            const numBlocks = finalBlocks.filter(b => !b.isDestroyed && b.val > 0);
            if (numBlocks.length >= 2) {
                const shuffled = shuffleArray(numBlocks, nextRand);
                const b1 = shuffled[0];
                const b2 = shuffled[1];
                const tempR = b1.r; const tempC = b1.c;
                b1.r = b2.r; b1.c = b2.c;
                b2.r = tempR; b2.c = tempC;
                b1.isTeleporting = true; b2.isTeleporting = true;
                setTimeout(() => { b1.isTeleporting = false; b2.isTeleporting = false; }, 600);
                sfx.playPortal();
                emitBoardEvent(b1.c, b1.r, 'exchange', { toC: b2.c, toR: b2.r });
            }
        }
        
        if (instantHazardType) {
            setBlocks([...finalBlocks]);
            await delay(500);
        }

        // --- 🔄 SYNC: EFFECTS TRIGGERED BY ROTATION ---
        // Reduction of rotation-based cooldowns
        setGadgetCooldowns(prev => {
            const newCDs = { ...prev };
            Object.keys(newCDs).forEach(k => {
                if (k === 'unstable_core' && newCDs[k] > 0 && newCDs[k] < 900) {
                    newCDs[k] -= 1;
                }
            });
            return newCDs;
        });

        // Activate Overdrive
        const ovMovesManual = getOverdriveActivationMoves(activeRelics);
        if (ovMovesManual > 0) {
            overdriveMovesLeftRef.current = ovMovesManual;
            setOverdriveMovesLeft(ovMovesManual);
        }

        // Petrifying Anomaly: spawn 1 wall on rotation
        if (activeAnomaly?.id === 'petrifying') {
            const rotGrid = buildGrid(finalBlocks);
            let empties = [];
            for (let rr = 0; rr < GRID_SIZE; rr++) {
                for (let cc = 0; cc < GRID_SIZE; cc++) {
                    if (!rotGrid[rr][cc]) empties.push({ r: rr, c: cc });
                }
            }
            if (empties.length > 0) {
                const cell = empties[Math.floor(nextRand() * empties.length)];
                const wallVal = generateWallValue(phase);
                finalBlocks.push({ id: 'rock_man_rot_' + Date.now(), val: wallVal, r: cell.r, c: cell.c });
                emitBoardEvent(cell.c, cell.r, 'wall_form');
            }
        }

        // ⚪ White Hole: Spawn piece before settling physics
        const whiteHoles = gridHazards.filter(h => h.type === 'whitehole');
        for (const wh of whiteHoles) {
            const whGrid = buildGrid(finalBlocks);
            const neighbors = [[-1,0],[1,0],[0,-1],[0,1]];
            for (const [drr, dcc] of neighbors) {
                const nr = wh.r + drr; const nc = wh.c + dcc;
                if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE && !whGrid[nr][nc]) {
                    const newVal = nextRand() < 0.6 ? 1 : 2;
                    finalBlocks.push({ id: 'wh_spawn_man_' + Date.now() + nextRand(), val: newVal, r: nr, c: nc, isNew: true });
                    emitBoardEvent(nc, nr, 'emission', { from: { r: wh.r, c: wh.c } });
                    break;
                }
            }
        }

        // --- 🧪 FINAL STABILITY CHECK: Always resolve physics at end of manual rotation! ---
        const postHazardRes = await processFusionsAndGravity(finalBlocks, 0, dir,0,'board',null,delta%360!==0);
        movesGainedInTurn += (postHazardRes.movesGained || 0);
        finalBlocks = postHazardRes.blocks;
        recordMastery({ type: 'rotation', delta, productive: res.fusionOccurred || postHazardRes.fusionOccurred });

        // 🦠 ANOMALY: MUTANTE (Manual rotation trigger)
        if (activeAnomaly?.id === 'mutant') {
            finalBlocks = await handleMutantDecay(finalBlocks, dir);
        }

        // 2. Turn Completion: Consuming moves and handling Temporal Echo (which was skipped due to early return in drop)
        const newMoveCount = moveCounter + 1;
        setMoveCounter(newMoveCount);

        // 🌋 ANOMALY: SISMICA (Random block shift every 3 moves)
        if (activeAnomaly?.id === 'seismic' && newMoveCount % 3 === 0 && newMoveCount > 0) {
            finalBlocks = await handleSeismicShift(finalBlocks, dir);
        }

        const isFreeMoveEcho = activeRelics.some(r => r.id === 'temporal_echo') && newMoveCount % 4 === 0;
        
        if (isFreeMoveEcho) emitBoardEvent(2, 0, 'free_move');

        // Pick next prediction
        const deltas = [90, -90, 180];
        setNextRotationDelta(coreRules.rotationDelta ?? deltas[Math.floor(nextRand() * deltas.length)]);

        // 3. Final Stability Check
        const pendingBeacon=pendingBeaconRef.current;
        pendingBeaconRef.current=null;
        if(isFreeMoveEcho)observeTurnEffect({type:'refund',sourceId:'temporal_echo',level:1,amount:1,eligible:true});
        const free=isFreeMoveEcho||Boolean(pendingBeacon?.bounce);
        const afterBeacon=applyBeaconRefund(pendingBeacon?.signal,free,res.slingshotRefund,finishLaunchMoves(free,movesGainedInTurn,res.slingshotRefund));
        const effectiveMovesLeftFinal=applyRotationCompletion({delta,productive:res.fusionOccurred||postHazardRes.fusionOccurred,interval},free,res.slingshotRefund,afterBeacon);
        await checkGameState(finalBlocks, effectiveMovesLeftFinal, nextAngle, targetScore);

        setHasExchangedThisTurn(false);
        setIsNextPiecePromoted(false);
        setSessionStats(prev => ({ ...prev, totalMovesMade: prev.totalMovesMade + 1 }));
        } catch(error) {
            reactorActionPilot?.abortIncomplete();
            throw error;
        } finally {
            processingRef.current = false;
            setIsAnimating(false);
        }
    }, [applyBeaconRefund,applyRotationCompletion,coreRules,readCorePhaseState,activeAnomaly,isChoosingRotation, boardAngle, blocks, moveCounter, finishLaunchMoves, targetScore, activeRelics, setBlocks, setBoardAngle, setMovesToGravityShift, setMoveCounter, sfx, triggerShake, processFusionsAndGravity, setNextRotationDelta, checkGameState, setIsAnimating, setIsChoosingRotation, emitBoardEvent, setHasExchangedThisTurn, setIsNextPiecePromoted, handleSeismicShift, handleMutantDecay, setSessionStats, activeAnomaly?.id, buildGrid, generateWallValue, gridHazards, handleRitualSacrifice, phase, setGadgetCooldowns, spawnHazards, setOverdriveMovesLeft, nextRand, recordMastery,observeTurnEffect,reactorActionPilot]);


    const startRun = useCallback((options = {}) => {
        if(reactorActionPilot)return;
        const dailyMode = Boolean(options?.isDaily);
        const manualMode = typeof options?.seed==='string' && Boolean(options.seed.trim());
        const mode = !hasSeenTutorial||isTutorialActive?'tutorial':dailyMode?'daily':manualMode?'manual':'random';
        const profile={unlockedCores,coreMastery};
        const retry=gameState==='gameover'&&options?.seed;
        const preferredCore=retry?selectedCore:(menuCore||selectedCore);
        const preferences=retry?{...equippedConfigurations,[preferredCore]:runLoadout?.configurationId}:equippedConfigurations;
        const shared=manualMode&&!dailyMode?(expeditionBridge?.enabled?resolveExpeditionShare(options.seed,profile,preferredCore,preferences):resolveSharedRun(options.seed,profile,preferredCore,preferences)):null;
        if(shared&&!shared.ok)return false;
        const startingCore=shared?.coreId||preferredCore;
        // An explicitly shared alternative must never silently become the base configuration.
        if(shared?.configurationId&&mode==='tutorial'&&shared.configurationId!==createRunLoadout({coreId:startingCore,mode:'tutorial',profile})?.configurationId)return false;
        const loadout=createRunLoadout({coreId:startingCore,requested:shared?.configurationId||preferences?.[startingCore],mode,profile});
        if(!loadout) return false;
        const expeditionRequested=['random','manual'].includes(mode)&&(expeditionBridge?.enabled?shared?.routeMode!=='classic':options.expedition===true);
        if(expeditionBridge?.canStart&&!expeditionBridge.canStart({enabled:expeditionRequested,discardExisting:options.discardExisting===true}))return false;
        const initialRules = resolveCoreRules(startingCore,loadout.configurationId);
        setRunLoadout(loadout);
        writeCorePhaseState(emptyCorePhaseState());
        pendingBeaconRef.current=null;
        consumedOfferRef.current=new Set();
        const seed = dailyMode
            ? getDailySeed()
            : (shared?.seed || generateRandomSeed());
        initRunRng(seed);
        setIsDailyRun(dailyMode);

        // Initialize Curated Relic Pool
        setLegacyResearch([]);
        setRunRelicPool(buildCuratedRelicPool(RELICS_DB, unlockedRelics, nextRand, startingCore));

        sfx.init();
        sfx.playClick();
        setBlocks(initialConfigurationWalls(initialRules));
        setScore(0);
        setPhase(1);
        setQuarryRoute(false);
        setNavigation(initialNavigation(initialRules.precisionCooldown));
        setAlternateAnomaly(null);
        rewardedPhaseRef.current = null;
        setTargetScore(1000);
        setMovesLeft(25);
        setBaseMoves(25);
        setGold(0);

        beginMasteryRun(startingCore, hasSeenTutorial && !isTutorialActive && !dailyMode && !(typeof options?.seed === 'string' && options.seed.trim()));
        if(expeditionBridge)expeditionBridge.beginRun({seed,enabled:expeditionRequested});
        setGameOverReason('moves');
        setRunFragmentsEarned(0);

        const startingRelics = initialRules.starterBulldozer
            ? [RELICS_DB.find(r => r.id === 'bulldozer')]
            : [];
        setActiveRelics(startingRelics);

        setNextPiece(1);
        setBoardAngle(0);
        setMovesToGravityShift(initialRules.rotationInterval);
        setGameState('playing');
        
        // 🏆 GLOBAL STATS: Increment Total Runs
        updatePersistentStats({ totalRuns: persistentStats.totalRuns + 1 });

        setActiveGadget(null);
        setActiveAnomaly(null);
        setMoveCounter(0);
        setLaunchStreak(0);
        setMaxBlockReached(1);
        setWormholeAvailable(false);
        setEntropicShieldUsed(false);
        setPendingRareDraft(null);
        setGadgets(getInitialPhaseGadgets(startingRelics, startingCore));
        setPendingAnomaly(null);
        setPhaseScoreMultiplier(1);
        setSingularityActive(false);
        setGridHazards([]);
        setReservedPiece(startingCore === 'core_caliber' ? 2 : null);
        setReservedPieceGlow(false);
        setStasisMovesLeft(0);
        
        // --- 📊 SESSION STATS RESET ---
        setSessionStats({
            maxSingleMoveScore: 0,
            totalBlocksDestroyed: 0,
            totalFusions: 0,
            fusionsByLevel: {},
            totalGoldEarned: 0,
            maxComboReached: 0,
            totalMovesMade: 0,
            maxStreakReached: 0
        });

        // --- ⚙️ GLOBAL RUN STATE RESET ---
        setTotalWallsDestroyed(0);
        setGadgetCooldowns({});
        setRerollCost(10);
        setHasExchangedThisTurn(false);
        setIsNextPiecePromoted(false);
        setTwinDropCounter(0);
        setLastEarnedGold(0);
        setForcedRotation(null);
        setNextRotationDelta(initialRules.rotationDelta);
        setIsChoosingRotation(false);
        setIsBigBangAnimating(false);
        clearBoardEvents();
        setScreenShake(false);
        setShopOffer([]);

        // --- 🕵️ HIDDEN REFS RESET (Relic/Logic Internals) ---
        processingRef.current = false;
        resetRunCounters();
        overdriveMovesLeftRef.current = 0;
        setOverdriveMovesLeft(0);
        wormholeSelectionRef.current = null;

        setIsAnimating(false);
        return true;
    }, [expeditionBridge,gameState,menuCore,runLoadout,equippedConfigurations,unlockedCores,coreMastery,setRunLoadout,writeCorePhaseState,resetRunCounters, setAlternateAnomaly, setNavigation, sfx, setBlocks, setScore, setPhase, setQuarryRoute, setTargetScore, setMovesLeft, setBaseMoves, setGold, setActiveRelics, setNextPiece, setBoardAngle, setMovesToGravityShift, setGameState, setIsAnimating, setActiveGadget, setActiveAnomaly, setMoveCounter, setWormholeAvailable, setEntropicShieldUsed, setPendingRareDraft, setGadgets, setPhaseScoreMultiplier, setSingularityActive, setGridHazards, setRunRelicPool, setLegacyResearch, setStasisMovesLeft, unlockedRelics, selectedCore, setSessionStats, setTotalWallsDestroyed, setGadgetCooldowns, setRerollCost, setReservedPieceGlow, setHasExchangedThisTurn, setIsNextPiecePromoted, setTwinDropCounter, setLastEarnedGold, setForcedRotation, setNextRotationDelta, setIsChoosingRotation, setIsBigBangAnimating, clearBoardEvents, setScreenShake, setShopOffer, beginMasteryRun, hasSeenTutorial, isTutorialActive, setGameOverReason, setRunFragmentsEarned, persistentStats.totalRuns, updatePersistentStats, setLaunchStreak, setMaxBlockReached, setPendingAnomaly, setReservedPiece, initRunRng, setIsDailyRun, setOverdriveMovesLeft, nextRand,reactorActionPilot]);

    const canEnterQuarry = useCallback(() => {
        if (phase + 1 !== QUARRY.phase) return false;
        const rng = copyRunRng();
        if(expeditionBridge?.readRoute()?.mode==='expedition'){
            try{return planPhasePreparation({blocks,boardAngle,rngState:rng.getState(),activeRelics,coreId:selectedCore,
                configurationId,spec:computePhaseSpec({p:QUARRY.phase,type:'quarry'})}).ok;}catch{return false;}
        }
        const gravity = (pieces, dir) => applyGravityStep(pieces, dir, { activeRelics, rng }).moved;
        const board = preparePhaseBoard(blocks, getGravityDir(boardAngle), rng, gravity);
        return board.hasOpenEntry && board.wallCells.length >= getPhaseWallCount(QUARRY.phase, selectedCore,null,coreRules) + QUARRY.extraWalls;
    }, [phase, copyRunRng, activeRelics, blocks, boardAngle, getGravityDir, selectedCore,coreRules,configurationId,expeditionBridge]);

    const previewRoute=useCallback(nodeId=>{
        const route=expeditionBridge?.readRoute();
        if(route?.status!=='shop'||route.pendingIntent||gameState!=='shop'||pendingRareDraft?.choices?.length)return {ok:false};
        try{
            const node=availableNodes({seed:route.seed,phase,currentId:route.activeNode.id,quarryFeasible:true}).find(n=>n.id===nodeId&&n.available);
            if(!node)return {ok:false};
            const anomalyId=node.type==='boss'?route.bossOffer?.ids[node.slot]:null;
            const spec=computePhaseSpec({p:node.p,type:node.type,anomalyId});
            const plan=planPhasePreparation({blocks,boardAngle,rngState:copyRunRng().getState(),activeRelics,coreId:selectedCore,configurationId,spec});
            return {ok:plan.ok,fingerprint:plan.fingerprint,spec};
        }catch{return {ok:false};}
    },[expeditionBridge,gameState,pendingRareDraft,phase,blocks,boardAngle,copyRunRng,activeRelics,selectedCore,configurationId]);

    // Initial cascades resolve after the render that installs the new phase's rules.
    const phaseResolvers = useRef(null);
    useEffect(() => {
        phaseResolvers.current = { phase,processFusionsAndGravity, checkGameState };
    }, [phase,processFusionsAndGravity, checkGameState]);

    const nextPhase = useCallback(async (nodeId,preview=null) => {
        if(reactorActionPilot)return;
        if (gameState !== 'shop' || pendingRareDraft?.choices?.length || processingRef.current || isAnimating || expeditionBridge?.isBlocked?.()) return;
        const route=expeditionBridge?.readRoute();
        const expedition=route?.mode==='expedition';
        if(expedition&&preview?.expectedRevision!==undefined&&preview.expectedRevision!==route.revision)return false;
        const entry=expedition?expeditionBridge.stageEntry({nodeId,expectedRevision:route.revision,expectedFingerprint:preview?.expectedFingerprint??null}):null;
        if(expedition&&!entry?.ok)return false;
        const spec=entry?.spec;
        const presentation=expedition&&expeditionBridge.enabled?jumpTiming(gameSettings,browserJumpEnvironment(route.pendingIntent)):null;
        processingRef.current = true;
        phasePreparationRef.current=true;
        setIsAnimating(true);
        try {
            const nextPhaseNum = phase + 1;
            if(presentation){
                if(presentation.animated)setExpeditionJump?.({id:entry.snapshot.runRoute.pendingIntent.txId,phase:nextPhaseNum,type:spec.type,
                    anomalyId:spec.anomalyId,duration:presentation.duration,animated:true});
                if(presentation.audio)sfx.playAtlasJump?.(spec.type,presentation.duration);
            }else sfx.playClick();
            const takingQuarry = expedition?spec.type==='quarry':nextPhaseNum === QUARRY.phase && quarryRoute && canEnterQuarry();
            if(expedition)expeditionBridge.adoptEntry(entry);
            setQuarryRoute(takingQuarry);
            setNavigation(initialNavigation(coreRules.precisionCooldown));
            writeCorePhaseState(emptyCorePhaseState());
            pendingBeaconRef.current=null;
            setHasExchangedThisTurn(false);
            setAlternateAnomaly(null);
            setPhase(nextPhaseNum);
            setScore(0);

            const newTarget = expedition?spec.target:calculateNextTargetScore(nextPhaseNum, targetScore);

            setTargetScore(newTarget);
            // Singularity multiplier is now permanent across phases

            // Use pre-selected anomaly from shop, or pick one if somehow missing
            let anomaly = expedition?(ANOMALIES_DB.find(a=>a.id===spec.anomalyId)||null):pendingAnomaly;
            if (!expedition&&nextPhaseNum % ANOMALY_INTERVAL === 0 && !anomaly) {
                anomaly = pickPhaseAnomaly(ANOMALIES_DB.filter(boss => !boss.challenger), nextRand);
            } else if (nextPhaseNum % ANOMALY_INTERVAL !== 0) {
                anomaly = null;
            }
            setActiveAnomaly(anomaly);
            setPendingAnomaly(null);
            setStasisMovesLeft(0);
            overdriveMovesLeftRef.current = 0;
            setOverdriveMovesLeft(0);

            // --- 🔘 ANOMALY: ORIZZONTE DEGLI EVENTI (Permanent Central Black Hole) ---
            const nextHazards = anomaly?.id === 'event_horizon'
                ? [{ id: 'anomaly_bh', type: 'blackhole', r: 2, c: 2, isPermanent: true }]
                : [];
            setGridHazards(nextHazards);
            setGadgetCooldowns(prev => {
                const curated = {};
                Object.keys(prev).forEach(key => {
                    if (prev[key] >= 10000) curated[key] = prev[key]; // Preserve permanent "once per run" cooldowns
                });
                return curated;
            });
            setGadgets(getInitialPhaseGadgets(activeRelics, selectedCore));

            setMoveCounter(0);
            setTwinDropCounter(0);

            // Moves: Photonic scaling (P3: 10, P6: 15, P9+: 20)
            const phaseMoves = expedition?spec.moves:anomaly?.id === 'photonic'
                ? getPhotonicRules(nextPhaseNum).moves
                : 20 + (nextPhaseNum * 2);
            setMovesLeft(phaseMoves);
            setBaseMoves(phaseMoves);

            // Rotation: Kinetic forces 2
            const shiftMoves = getBaseMovesToShift(anomaly);
            setMovesToGravityShift(shiftMoves);

            // Wormhole recharges every phase
            if (activeRelics.some(r => r.id === 'wormhole')) setWormholeAvailable(true);

            const currentGrav = getGravityDir(boardAngle);
            let newBlocks;
            if(expedition){
                const plan=entry.plan;
                newBlocks=plan.blocks;
                initRunRng(runSeed,plan.rngState);
                if(plan.removedWalls.length)recordMastery({type:'wall',count:plan.removedWalls.length});
                plan.events.forEach(({c,r,key,values})=>emitBoardEvent(c,r,key,values));
                if(plan.events.some(event=>event.key==='mutation'||event.key==='paradox_boost'))sfx.playNebula();
            }else{
                const phaseGravity = (pieces, dir) => applyGravity(pieces, dir, nextHazards);
                const prepared = preparePhaseBoard(blocks, currentGrav, nextRand, phaseGravity);
                const {wallCells}=prepared;
                newBlocks=prepared.blocks;
                const normalWalls = getPhaseWallCount(nextPhaseNum, selectedCore, anomaly,coreRules);
                const rocksToSpawn = normalWalls + (takingQuarry ? QUARRY.extraWalls : 0);
                const shuffledCells = shuffleArray(wallCells, nextRand);

                shuffledCells.slice(0, rocksToSpawn).forEach(({ r, c }, i) => {
                    const val = i < normalWalls ? generateWallValue(nextPhaseNum) : -1;
                    newBlocks.push({ id: 'rock_' + Date.now() + i, val, r, c, isNew: false });
                });
                let settling = true;
                while (settling) settling = phaseGravity(newBlocks, currentGrav);

            }

            setBlocks(newBlocks);
            setGameState('playing');
            setActiveGadget(null);

            // Defer fusions and gravity settling until the grid is visible and transition finished
            await delay(presentation?.duration??600);
            // Fast/reduced-motion transitions still wait for the real React
            // render installing the new rules. Never resolve with old closures.
            if(presentation){
                for(let attempt=0;phaseResolvers.current?.phase!==nextPhaseNum&&attempt<30;attempt++)await delay(20);
                if(phaseResolvers.current?.phase!==nextPhaseNum)throw new Error('Phase render not installed');
                setExpeditionJump?.(null);
            }
            const { processFusionsAndGravity: resolve, checkGameState: check } = phaseResolvers.current;
            const result = await resolve(newBlocks, 0, currentGrav);
            // Opening cascades start at the phase's move cap.
            await check(result.blocks, phaseMoves, boardAngle, newTarget);
        } catch(error) {
            if(expedition&&expeditionBridge.abort)expeditionBridge.abort('transition-error');
            else throw error;
        } finally {
            phasePreparationRef.current=false;
            if(presentation)setExpeditionJump?.(null);
            processingRef.current = false;
            setIsAnimating(false);
        }
    }, [expeditionBridge,gameSettings,setExpeditionJump,initRunRng,runSeed,recordMastery,emitBoardEvent,coreRules,writeCorePhaseState,setHasExchangedThisTurn, setAlternateAnomaly, setNavigation, gameState, pendingRareDraft, isAnimating, setIsAnimating, quarryRoute, setQuarryRoute, canEnterQuarry, sfx, phase, setPhase, setScore, targetScore, setTargetScore, setMovesLeft, setBaseMoves, getBaseMovesToShift, setMovesToGravityShift, blocks, boardAngle, getGravityDir, applyGravity, setBlocks, setGameState, setActiveGadget, activeRelics, setActiveAnomaly, setMoveCounter, setWormholeAvailable, setTwinDropCounter, setGadgets, setStasisMovesLeft, pendingAnomaly, selectedCore, generateWallValue, setGadgetCooldowns, setGridHazards, setPendingAnomaly, setOverdriveMovesLeft, nextRand,reactorActionPilot]);


    const triggerActiveArtifact = useCallback(async (id) => {
        if(reactorActionPilot)return;
        if (processingRef.current || gadgetCooldowns[id] > 0) return;
        const artifact = ALL_GADGETS.find(a => a.id === id);
        if (!artifact) return;

        if (id === 'supernova' || id === 'big_bang') {
            processingRef.current = true;
            setIsAnimating(true);
            const shuffle = id === 'big_bang';
            try {
                let updated;
                if (shuffle) {
                    setIsBigBangAnimating(true);
                    sfx.playRotate();
                    triggerShake();
                    const alive = blocks.filter(block => !block.isDestroyed);
                    const positions = shuffleArray(alive, nextRand);
                    updated = alive.map((block, index) => ({
                        ...block, r: positions[index].r, c: positions[index].c, isFalling: true,
                    }));
                    emitBoardEvent(2, 2, 'big_bang');
                } else {
                    updated = blocks.map(block => {
                        if (block.isDestroyed || block.val < 1 || block.val >= 10) return block;
                        emitBoardEvent(block.c, block.r, 'upgrade', { relic: id });
                        return { ...block, val: block.val + 1 };
                    });
                    sfx.playMerge(1);
                }
                setBlocks(updated);
                setGadgetCooldowns(previous => ({ ...previous, [id]: shuffle ? 999 : 999999 }));
                if (shuffle) {
                    await delay(1000);
                    setIsBigBangAnimating(false);
                } else {
                    await paceDelay(500);
                }
                const result = await processFusionsAndGravity(updated, 0, getGravityDir(boardAngle));
                await checkGameState(result.blocks, movesLeft + (result.movesGained || 0), boardAngle, targetScore);
            } finally {
                processingRef.current = false;
                setIsAnimating(false);
            }
            return;
        }

        if (id === 'unstable_core' || id === 'wormhole' || id === 'disruptor') {
            if (id === 'wormhole') wormholeSelectionRef.current = null;
            setActiveGadget(previous => previous === id ? null : id);
        }

        if (id === 'time_stasis') {
            setStasisMovesLeft(5);
            sfx.playBling();
            emitBoardEvent(2, 2, 'stasis_start');
            setGadgetCooldowns(prev => ({ ...prev, [id]: 999 })); // Phase-locked
        }


    }, [gadgetCooldowns, setBlocks, sfx, emitBoardEvent, triggerShake, getGravityDir, boardAngle, processFusionsAndGravity, blocks, setActiveGadget, setGadgetCooldowns, setIsBigBangAnimating, checkGameState, movesLeft, targetScore, setStasisMovesLeft, paceDelay, nextRand, setIsAnimating,reactorActionPilot]);

    // Claim a rare relic from boss draft
    const claimRareRelic = useCallback((relic) => {
        if(reactorActionPilot)return;
        sfx.playClick();
        setActiveRelics(prev => prev.some(item => item.id === relic.id) ? prev : [...prev, relic]);
        setDiscoveredRelics(prev => prev.includes(relic.id) ? prev : [...prev, relic.id]);
        setPendingRareDraft(null);
        if (relic.id === 'wormhole') setWormholeAvailable(true);
    }, [sfx, setActiveRelics, setDiscoveredRelics, setPendingRareDraft, setWormholeAvailable,reactorActionPilot]);

    // Wormhole: place block in any empty cell
    const triggerWormholeDrop = useCallback(async (r, c) => {
        if(reactorActionPilot)return;
        if (!wormholeAvailable || processingRef.current || gameState !== 'playing') return;
        let movesGainedInTurn = 0; // 🛠️ Bug Fix: Game Over Tracker
        const grid = buildGrid(blocks);
        if (grid[r][c]) return;

        processingRef.current = true;
        setIsAnimating(true);
        try {
        sfx.init();
        sfx.playClick();

        const isDarkMatterActive = activeGadget === 'dark_matter';
        const piezaActual = isDarkMatterActive ? 0 : nextPiece;

        const currentMax = Math.max(1, ...blocks.map(b => b.val === -1 ? 1 : b.val));
        setNextPiece(getNextPieceLocal(currentMax));

        if (isDarkMatterActive) {
            setGadgets(g => { const i = g.indexOf('dark_matter'); const ng = [...g]; if (i > -1) ng.splice(i, 1); return ng; });
            setActiveGadget(null);
        }

        const newBlock = { id: nextRand().toString(), val: piezaActual, r, c, isNew: true, isFromPocket: isNextPiecePromoted };
        let currentBlocks = [...blocks, newBlock];
        setBlocks(currentBlocks);
        setWormholeAvailable(false);
        emitBoardEvent(c, r, 'wormhole');

        await paceDelay(200);
        newBlock.isNew = false;
        sfx.playDrop();
        vibrate(15);

        const gravityDir = getGravityDir(boardAngle);

        // --- PRE-FUSION AUTO-DIGEST PASS (Legge dell'Assimilazione L3) ---
        const assiRelicW = activeRelics.find(r => r.id === 'assimilation');
        if (assiRelicW && assiRelicW.level === 3) {
            let digestGrid = buildGrid(currentBlocks);
            let digestedBlocks = false;

            currentBlocks.forEach(predator => {
                if (!predator.isDestroyed && predator.val >= 8) {
                    let targetR = predator.r, targetC = predator.c;
                    if (gravityDir === 'down') targetR++;
                    else if (gravityDir === 'up') targetR--;
                    else if (gravityDir === 'right') targetC++;
                    else if (gravityDir === 'left') targetC--;

                    if (targetR >= 0 && targetR < GRID_SIZE && targetC >= 0 && targetC < GRID_SIZE) {
                        const prey = digestGrid[targetR][targetC];
                        if (prey && !prey.isDestroyed && (prey.val === 1 || prey.val === 2)) {
                            prey.isDestroyed = true;
                            digestedBlocks = true;
                            emitBoardEvent(prey.c, prey.r, 'assimilation');
                        }
                    }
                }
            });

            if (digestedBlocks) {
                sfx.playCrash();
                let settleMoved = true;
                while (settleMoved) {
                    settleMoved = false;
                    let sGrid = buildGrid(currentBlocks);
                    for (let rG = 0; rG < GRID_SIZE; rG++) {
                        for (let cG = 0; cG < GRID_SIZE; cG++) {
                            let b = sGrid[rG][cG];
                            if (b && !b.isDestroyed && b.val !== -1 && !b.isFrozen) {
                                let nPos = { r: b.r, c: b.c };
                                if (gravityDir === 'down' && b.r < GRID_SIZE - 1 && !sGrid[b.r + 1][b.c]) nPos.r++;
                                else if (gravityDir === 'up' && b.r > 0 && !sGrid[b.r - 1][b.c]) nPos.r--;
                                else if (gravityDir === 'right' && b.c < GRID_SIZE - 1 && !sGrid[b.r][b.c + 1]) nPos.c++;
                                else if (gravityDir === 'left' && b.c > 0 && !sGrid[b.r][b.c - 1]) nPos.c--;
                                if (nPos.r !== b.r || nPos.c !== b.c) {
                                    sGrid[b.r][b.c] = null;
                                    b.r = nPos.r; b.c = nPos.c;
                                    sGrid[b.r][b.c] = b;
                                    settleMoved = true;
                                }
                            }
                        }
                    }
                    if (settleMoved) {
                        setBlocks([...currentBlocks]);
                        await delay(80);
                    }
                }
            }
        }

        const recalledId = hasExchangedThisTurn && !isDarkMatterActive && !newBlock.isDestroyed ? newBlock.id : null;
        const fRes = await processFusionsAndGravity(currentBlocks, 0, gravityDir, launchStreak, 'launch', recalledId);
        currentBlocks = fRes.blocks;
        movesGainedInTurn += (fRes.movesGained || 0);

        let localStreak = fRes.streak;
        const streakResult = resolveStreak({
            streak: localStreak, fusionOccurred: fRes.fusionOccurred, activeRelics,
            shieldActive: readRunCounter('metronomoShieldActive'),
            capTurns: readRunCounter('superconduttoreCapTurns'),
        });
        localStreak = streakResult.streak;
        if (streakResult.event !== 'streak_shield') setLaunchStreak(localStreak);
        if (streakResult.event) emitBoardEvent(c, r, streakResult.event, { count: localStreak });
        writeRunCounter('metronomoShieldActive', streakResult.shieldActive);
        writeRunCounter('superconduttoreCapTurns', streakResult.capTurns);

        // Superconductor advances only at its cap; a full board defers the reward.
        const charge = advanceSuperconductor({
            streak: localStreak, activeRelics, capTurns: readRunCounter('superconduttoreCapTurns'),
        });
        writeRunCounter('superconduttoreCapTurns', charge.capTurns);
        if (charge.ready) {
            const emptyCells = [];
            const grid = buildGrid(currentBlocks);
            for (let row = 0; row < GRID_SIZE; row++) {
                for (let col = 0; col < GRID_SIZE; col++) {
                    if (!grid[row][col]) emptyCells.push({ r: row, c: col });
                }
            }
            if (emptyCells.length > 0) {
                const target = emptyCells[Math.floor(nextRand() * emptyCells.length)];
                const bonusBlock = { id: nextRand().toString(), val: 10, r: target.r, c: target.c, isNew: true };
                currentBlocks.push(bonusBlock);
                emitBoardEvent(target.c, target.r, 'overcharge');
                sfx.playPowerup();
                writeRunCounter('superconduttoreCapTurns', 0);
                const scRes = await processFusionsAndGravity([...currentBlocks], 0, gravityDir, localStreak);
                currentBlocks = scRes.blocks;
                movesGainedInTurn += (scRes.movesGained || 0);
            }
        } else if (charge.charging) {
            emitBoardEvent(2, 1, 'capacitor', { count: charge.capTurns });
        }

        const newMoveCount = moveCounter + 1;
        setMoveCounter(newMoveCount);
        const isFreeMoveEcho = activeRelics.some(rel => rel.id === 'temporal_echo') && newMoveCount % 4 === 0;
        if (isFreeMoveEcho) {
            emitBoardEvent(2, 0, 'free_move');
        } else {
            setMovesLeft(m => m - 1);
        }

        if(isFreeMoveEcho)observeTurnEffect({type:'refund',sourceId:'temporal_echo',level:1,amount:1,eligible:true});
        const effectiveMovesLeft = isFreeMoveEcho ? movesLeft + movesGainedInTurn : movesLeft - 1 + movesGainedInTurn;

        // 🎒 Relic: Tasca Dimensionale - Passive Growth (Wormhole)
        const pocketRelicW = activeRelics.find(r => r.id === 'dimensional_pocket');
        if (pocketRelicW && reservedPiece !== null) {
            const pLvl = pocketRelicW.level || 1;
            const pCap = pLvl === 1 ? 6 : (pLvl === 2 ? 8 : 10);
            const pChance = pLvl === 1 ? 0.3 : (pLvl === 2 ? 0.6 : 1.0);

            if (reservedPiece < pCap && nextRand() < pChance) {
                setReservedPiece(prev => prev === null || prev >= pCap ? prev : prev + 1);
                setReservedPieceGlow(true);
                emitBoardEvent(2, 2, 'pocket_charge');
                sfx.playBling();
            }
        }

        await checkGameState(currentBlocks, effectiveMovesLeft, boardAngle, targetScore);
        setIsNextPiecePromoted(false);
        setSessionStats(prev => ({ ...prev, totalMovesMade: prev.totalMovesMade + 1 }));
        } finally {
            processingRef.current = false;
            setIsAnimating(false);
        }
    }, [readRunCounter, writeRunCounter, hasExchangedThisTurn, wormholeAvailable, gameState, blocks, boardAngle, nextPiece, sfx, setIsAnimating, setBlocks, setNextPiece, getNextPieceLocal, getGravityDir, buildGrid, setMovesLeft, processFusionsAndGravity, checkGameState, targetScore, activeGadget, setGadgets, setActiveGadget, setWormholeAvailable, emitBoardEvent, moveCounter, setMoveCounter, activeRelics, movesLeft, paceDelay, isNextPiecePromoted, launchStreak, reservedPiece, setIsNextPiecePromoted, setLaunchStreak, setReservedPiece, setReservedPieceGlow, setSessionStats, nextRand,observeTurnEffect,reactorActionPilot]);

    const armDarkMatter = useCallback(() => {
        if(reactorActionPilot)return;
        if (!gadgets.includes('dark_matter')) return;
        sfx.playClick();
        setActiveGadget(activeGadget === 'dark_matter' ? null : 'dark_matter');
    }, [gadgets, sfx, activeGadget, setActiveGadget,reactorActionPilot]);

    const activateDisruptor = useCallback(() => {
        if (!gadgets.includes('disruptor')) return;
        sfx.playClick();
        setActiveGadget(activeGadget === 'disruptor' ? null : 'disruptor');
    }, [gadgets, sfx, activeGadget, setActiveGadget]);

    const triggerDisruptorOnTarget = useCallback(async (r, c) => {
        if (activeGadget !== 'disruptor' || processingRef.current) return;
        if(reactorActionPilot&&(!gadgets.includes('disruptor')||!blocks.some(b=>!b.isDestroyed&&b.r===r&&b.c===c)||!beginPilotAction('gadget','disruptor')))return;
        emitBoardEvent(c, r, 'laser');
        processingRef.current = true;
        setIsAnimating(true);
        try {
        sfx.playCrash();
        vibrate(50);
        triggerShake();
        const wall=blocks.find(b=>b.r===r&&b.c===c&&!b.isDestroyed&&b.val<0);
        if(wall){recordMastery({type:'wall',count:1});rewardConfigurationWall(wall);}
        setBlocks(prev => {
            const nb = [...prev];
            const target = nb.find(b => b.r === r && b.c === c && !b.isDestroyed);
            if (target) target.isDestroyed = true;
            return nb;
        });
        setGadgets(g => {
            const idx = g.indexOf('disruptor');
            const ng = [...g];
            if (idx > -1) ng.splice(idx, 1);
            return ng;
        });
        setActiveGadget(null);
        await paceDelay(200);
        let currentBlocks = blocks.filter(b => !b.isDestroyed);
        const currentGrav = getGravityDir(boardAngle);
        const moved = applyGravity(currentBlocks, currentGrav);
        if (moved) {
            setBlocks([...currentBlocks]);
            await paceDelay(350);
        }
        const res = await processFusionsAndGravity(currentBlocks, 0, currentGrav);
        const movesGained = res.movesGained || 0;
        await checkGameState(res.blocks, movesLeft + movesGained, boardAngle, targetScore);
        } catch(error) {
            reactorActionPilot?.abortIncomplete();
            throw error;
        } finally {
            processingRef.current = false;
            setIsAnimating(false);
        }
    }, [emitBoardEvent, activeGadget, sfx, triggerShake, blocks, setBlocks, setGadgets, setActiveGadget, paceDelay, getGravityDir, boardAngle, applyGravity, processFusionsAndGravity, movesLeft, targetScore, checkGameState, setIsAnimating, recordMastery,rewardConfigurationWall,reactorActionPilot,gadgets,beginPilotAction]);

    const triggerUnstableCoreOnTarget = useCallback(async (r, c) => {
        if(reactorActionPilot)return;
        if (activeGadget !== 'unstable_core' || processingRef.current) return;
        emitBoardEvent(c, r, 'blast');
        processingRef.current = true;
        setIsAnimating(true);
        try {
        sfx.playCrash();
        triggerShake();
        const walls=blocks.filter(block=>!block.isDestroyed&&block.val===-1&&Math.abs(block.r-r)<=1&&Math.abs(block.c-c)<=1);
        recordMastery({type:'wall',count:walls.length});
        walls.forEach(rewardConfigurationWall);
        const hit = blocks.map(block => {
            if (block.isDestroyed || Math.abs(block.r - r) > 1 || Math.abs(block.c - c) > 1) return block;
            if (block.val < 0) return { ...block, val: block.val + 1, isDestroyed: block.val === -1 };
            if (block.val >= 1 && block.val <= 4) return { ...block, isDestroyed: true };
            return block;
        });
        setBlocks(hit);
        setGadgetCooldowns(prev => ({ ...prev, unstable_core: 2 }));
        setActiveGadget(null);
        await paceDelay(400);
        const currentBlocks = hit.filter(block => !block.isDestroyed);
        const currentGrav = getGravityDir(boardAngle);
        await applyGravity(currentBlocks, currentGrav);
        setBlocks([...currentBlocks]);
        const res = await processFusionsAndGravity(currentBlocks, 0, currentGrav);
        const movesGained = res.movesGained || 0;
        await checkGameState(res.blocks, movesLeft + movesGained, boardAngle, targetScore);
        } finally {
            processingRef.current = false;
            setIsAnimating(false);
        }
    }, [emitBoardEvent, activeGadget, sfx, triggerShake, blocks, setBlocks, setGadgetCooldowns, setActiveGadget, paceDelay, getGravityDir, boardAngle, applyGravity, processFusionsAndGravity, movesLeft, targetScore, checkGameState, setIsAnimating, recordMastery,rewardConfigurationWall,reactorActionPilot]);

    const triggerWormholeOnTarget = useCallback(async (r, c) => {
        if(reactorActionPilot)return;
        if (activeGadget !== 'wormhole' || processingRef.current) return;
        const target = blocks.find(b => b.r === r && b.c === c && !b.isDestroyed);
        if (!target) return;
        if (!wormholeSelectionRef.current) {
            wormholeSelectionRef.current = target;
            emitBoardEvent(c, r, 'select_second');
            sfx.playClick();
            return;
        }
        const source = wormholeSelectionRef.current;
        if (source.id === target.id) {
            wormholeSelectionRef.current = null;
            emitBoardEvent(c, r, 'cancel');
            return;
        }
        processingRef.current = true;
        setIsAnimating(true);
        try {
        sfx.playPortal();
        emitBoardEvent(source.c, source.r, 'exchange', { toC: target.c, toR: target.r, relic: 'wormhole' });
        const swapped = blocks.map(block => {
            if (block.id === source.id) return { ...block, r: target.r, c: target.c, isTeleporting: true };
            if (block.id === target.id) return { ...block, r: source.r, c: source.c, isTeleporting: true };
            return block;
        });
        setBlocks(swapped);
        setGadgetCooldowns(prev => ({ ...prev, wormhole: 999 }));
        setActiveGadget(null);
        wormholeSelectionRef.current = null;
        await paceDelay(600);
        const currentBlocks = swapped.filter(block => !block.isDestroyed)
            .map(block => block.isTeleporting ? { ...block, isTeleporting: false } : block);
        setBlocks(currentBlocks);
        const currentGrav = getGravityDir(boardAngle);
        const res = await processFusionsAndGravity(currentBlocks, 0, currentGrav);
        const movesGained = res.movesGained || 0;
        await checkGameState(res.blocks, movesLeft + movesGained, boardAngle, targetScore);
        } finally {
            processingRef.current = false;
            setIsAnimating(false);
        }
    }, [activeGadget, blocks, emitBoardEvent, sfx, setBlocks, setGadgetCooldowns, setActiveGadget, paceDelay, getGravityDir, boardAngle, processFusionsAndGravity, movesLeft, targetScore, checkGameState, setIsAnimating,reactorActionPilot]);

    const buyRelic = useCallback((relic) => {
        if(reactorActionPilot)return;
        if (!relic||coreRules.resaleCap&&shopTransactionRef.current) return;
        const offered=shopOffer.find(offer=>offer.id===relic.id&&offer.cost===relic.cost);
        if (gameState === 'shop' && offered && (coreRules.resaleCap?readGold():gold) >= offered.cost && (!coreRules.resaleCap||!consumedOfferRef.current.has(offered.id))) {
            relic=offered;
            const owned = activeRelics.find(item => item.id === relic.id);
            const acquiredLevel = owned ? (owned.level || 1) + 1 : 1;
            if (acquiredLevel > 3||coreRules.resaleCap&&offered.nextLevel!==acquiredLevel) return;
            const maxSlots = calculateMaxRelicSlots(metaUpgrades, activeRelics);
            const canBuy = activeRelics.filter(r => !r.rarity).length < maxSlots || activeRelics.some(r => r.id === relic.id);
            if (!canBuy) return;
            if(coreRules.resaleCap){consumedOfferRef.current.add(relic.id);shopTransactionRef.current=true;}
            sfx.playClick();
            setGold(g => g - relic.cost);
            recordMastery({ type: 'purchase', id: relic.id, level: acquiredLevel, cost: relic.cost });
            setShopOffer(offer => offer.filter(r => r.id !== relic.id));
            setActiveRelics(prev => {
                const owned = prev.find(r => r.id === relic.id);
                if (owned) return prev.map(r => r.id === relic.id ? { ...r, level: (r.level || 1) + 1,...(coreRules.resaleCap?{paidPrice:relic.cost}:{}) } : r);

                // Track Discovery
                setDiscoveredRelics(discovered => {
                    if (discovered.includes(relic.id)) return discovered;
                    return [...discovered, relic.id];
                });

                return [...prev, { ...relic, level: 1,...(coreRules.resaleCap?{paidPrice:relic.cost}:{}) }];
            });
        }
    }, [gold, activeRelics, metaUpgrades, sfx, setGold, setShopOffer, setActiveRelics, setDiscoveredRelics, gameState, shopOffer, recordMastery,coreRules,readGold,reactorActionPilot]);

    const sellRelic = useCallback((relic) => {
        if(reactorActionPilot)return;
        const owned=activeRelics.find(r=>r.id===relic.id);
        if (owned && (!coreRules.resaleCap||gameState==='shop'&&!shopTransactionRef.current)) {
            if(coreRules.resaleCap)shopTransactionRef.current=true;
            const sellPrice = cappedResale(Math.floor(((coreRules.resaleCap?owned:relic).cost || 100) / 2),owned.paidPrice,coreRules);
            setGold(g => g + sellPrice);
            sfx.playBuy();
            setActiveRelics(prev => prev.filter(r => r.id !== relic.id));
        }
    }, [activeRelics, setGold, sfx, setActiveRelics,coreRules,gameState,reactorActionPilot]);

    const rerollShop = useCallback(() => {
        if(reactorActionPilot)return;
        if ((coreRules.resaleCap?readGold():gold) >= rerollCost&&(!coreRules.resaleCap||gameState==='shop'&&!shopTransactionRef.current)) {
            if(coreRules.resaleCap)shopTransactionRef.current=true;
            sfx.playClick();
            setGold(g => g - rerollCost);
            setRerollCost(prev => prev * 2); // Escalation!
            generateShopOffer();
        }
    }, [gold, rerollCost, setRerollCost, sfx, setGold, generateShopOffer,coreRules,readGold,gameState,reactorActionPilot]);

    const isButtonBlocked = useCallback((index) => (
        lanePlan.gate === index || isEntryBlocked(blocks, boardAngle, index)
    ), [blocks, boardAngle, lanePlan.gate]);

    const exchangeReservedPiece = useCallback(() => {
        if(reactorActionPilot)return;
        if (isAnimating || processingRef.current || isChoosingRotation || gameState !== 'playing') return;
        if (activeAnomaly?.id === 'entropic') return;

        sfx.playClick();

        const pocketRelic = activeRelics.find(r => r.id === 'dimensional_pocket');
        const pocketLvl = pocketRelic?.level || 0;

        const pieceToReserve = nextPiece;
        const pieceFromReserve = reservedPiece;

        if (pieceFromReserve === null) {
            setReservedPiece(pieceToReserve);
            const maxVal = Math.max(1, ...blocks.map(b => b.val === -1 ? 1 : b.val));
            setNextPiece(getNextPieceLocal(maxVal));
        } else {
            setReservedPiece(pieceToReserve);
            setNextPiece(pieceFromReserve);
            setHasExchangedThisTurn(previous => !previous);
            setIsNextPiecePromoted(reservedPieceGlow || pocketLvl === 3);
            setReservedPieceGlow(false);
        }
    }, [
        isAnimating, isChoosingRotation, gameState, activeAnomaly?.id, sfx, activeRelics, nextPiece, reservedPiece,
        blocks, getNextPieceLocal, setReservedPiece, setNextPiece, setHasExchangedThisTurn,
        setIsNextPiecePromoted, reservedPieceGlow, setReservedPieceGlow, reactorActionPilot
    ]);

    return {
        startRun,
        extractReactorPilot,
        lanePlan,
        nextPhase,
        canEnterQuarry,previewRoute,
        handleDrop,
        triggerWormholeDrop,
        armDarkMatter,
        activateDisruptor,
        triggerDisruptorOnTarget,
        triggerUnstableCoreOnTarget,
        triggerWormholeOnTarget,
        buyRelic,
        sellRelic,
        rerollShop,
        isButtonBlocked,
        getBaseMovesToShift,

        triggerShake,
        applyGravity,
        delay,
        triggerActiveArtifact,
        ALL_GADGETS,
        claimRareRelic,
        exchangeReservedPiece,
        setManualGravity
    };
};
