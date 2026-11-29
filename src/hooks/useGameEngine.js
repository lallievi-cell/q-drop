import { useCallback, useRef, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import { GRID_SIZE, RELICS_DB, ANOMALIES_DB, ANOMALY_INTERVAL, RARE_RELICS_DB, HAZARDS_DB, GADGETS_DB, calculateStreakMultiplier, calculateCurrentMultipliers, calculateMaxRelicSlots } from '../utils/constants';

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Haptic vibration helper
const vibrate = (pattern) => {
    if (navigator.vibrate) navigator.vibrate(pattern);
};

export const useGameEngine = () => {
    const {
        blocks, setBlocks,
        phase, setPhase,
        score, setScore,
        targetScore, setTargetScore,
        movesLeft, setMovesLeft,
        gold, setGold,
        boardAngle, setBoardAngle,
        movesToGravityShift, setMovesToGravityShift,
        nextPiece, setNextPiece,
        activeRelics, setActiveRelics,
        setShopOffer,
        gameState, setGameState,
        isAnimating, setIsAnimating,
        isBigBangAnimating, setIsBigBangAnimating,
        setFloatingTexts,
        setScreenShake,
        setLastEarnedGold,
        reservedPiece, setReservedPiece,
        reservedPieceGlow, setReservedPieceGlow,
        gadgets, setGadgets,
        activeGadget, setActiveGadget,
        previousTurnState, setPreviousTurnState,
        // Anomaly system
        activeAnomaly, setActiveAnomaly,
        moveCounter, setMoveCounter,
        wormholeAvailable, setWormholeAvailable,
        entropicShieldUsed, setEntropicShieldUsed,
        pendingRareDraft, setPendingRareDraft,
        baseMoves, setBaseMoves,
        pendingAnomaly, setPendingAnomaly,
        // Singularity system
        singularityActive, setSingularityActive,
        phaseScoreMultiplier, setPhaseScoreMultiplier,
        sfx,
        // Dynamic Relics
        twinDropCounter, setTwinDropCounter,
        launchStreak, setLaunchStreak,
        maxBlockReached, setMaxBlockReached,
        // Meta Progression
        selectedCore, earnFragments, unlockedRelics, metaUpgrades,
        // Hazard System
        gridHazards, setGridHazards,
        gadgetCooldowns, setGadgetCooldowns,
        // Curated Pool
        runRelicPool, setRunRelicPool,
        discoveredRelics, setDiscoveredRelics,
        // Giroscopio
        isStatsModalOpen,
        setIsStatsModalOpen,
        persistentStats,
        updatePersistentStats,
        nextRotationDelta, setNextRotationDelta,
        forcedRotation, setForcedRotation,
        isChoosingRotation, setIsChoosingRotation,
        rerollCost, setRerollCost,
        hasExchangedThisTurn, setHasExchangedThisTurn,
        isNextPiecePromoted, setIsNextPiecePromoted,
        stasisMovesLeft, setStasisMovesLeft,
        totalWallsDestroyed, setTotalWallsDestroyed,
        sessionStats, setSessionStats
    } = useGame();

    const wormholeSelectionRef = useRef(null); // {id, r, c}
    const ALL_GADGETS = [...GADGETS_DB, ...RARE_RELICS_DB.filter(r => r.type === 'active')];
    // Track Overdrive relic
    const overdriveMovesLeftRef = useRef(0);
    const metronomoShieldActiveRef = useRef(true); // Lv3 Streak Shield
    const superconduttoreCapTurnsRef = useRef(0); // Lv3 Reward tracker
    const phaseTunerCounterRef = useRef(0); // Lv3 Recharge tracker

    // Guard to prevent multiple simultaneous drop sequences
    const processingRef = useRef(false);





    const addFloatingText = useCallback((c, r, text, isCombo = false, customColor = null) => {
        const id = Date.now() + Math.random();
        setFloatingTexts(prev => [...prev, { id, c, r, text, isCombo, color: customColor }]);
        setTimeout(() => setFloatingTexts(prev => prev.filter(t => t.id !== id)), 1000);
    }, [setFloatingTexts]);

    const triggerShake = useCallback(() => {
        setScreenShake(true);
        setTimeout(() => setScreenShake(false), 300);
    }, [setScreenShake]);
    const eclipseCounterRef = useRef(0);

    const getGravityDir = useCallback((angle) => {
        const normalized = ((angle % 360) + 360) % 360;
        if (normalized === 0) return 'down';
        if (normalized === 90) return 'right';
        if (normalized === 180) return 'up';
        if (normalized === 270) return 'left';
        return 'down';
    }, []);

    const getBaseMovesToShift = useCallback(() => {
        if (activeRelics.some(r => r.id === 'time_warp')) {
            const tw = activeRelics.find(r => r.id === 'time_warp');
            const lvl = tw?.level || 1;
            if (activeAnomaly?.id === 'kinetic') {
                return lvl === 3 ? 5 : 2; // L3 grants immunity to Kinetic Anomaly
            }
            if (lvl === 1) return 6;
            if (lvl >= 2) return 8;
        }
        if (activeAnomaly?.id === 'kinetic') return 2;
        if (selectedCore === 'core_chaotic') return 3;
        return 5;
    }, [activeRelics, activeAnomaly, selectedCore]);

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





    const buildGrid = useCallback((currentBlocks) => {
        let grid = Array(GRID_SIZE).fill(null).map(() => Array(GRID_SIZE).fill(null));
        currentBlocks.forEach(b => {
            if (!b.isDestroyed && b.r >= 0 && b.r < GRID_SIZE && b.c >= 0 && b.c < GRID_SIZE) {
                grid[b.r][b.c] = b;
            }
        });
        return grid;
    }, []);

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

        if (Math.random() < hzChance) {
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

                const target = adjacents.length > 0 ? adjacents[Math.floor(Math.random() * adjacents.length)] : empties[Math.floor(Math.random() * empties.length)];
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
        if (Math.random() < malusChance && malusPool.length > 0) {
            const type = malusPool[Math.floor(Math.random() * malusPool.length)];
            if (type === 'ice' || type === 'portal') {
                instantType = type;
            } else {
                const finalEmpties = getFreeCells();
                if (finalEmpties.length > 0) {
                    const target = finalEmpties[Math.floor(Math.random() * finalEmpties.length)];
                    allHazards.push({ id: `malus_${Date.now()}`, type, r: target.r, c: target.c });
                }
            }
        }

        setGridHazards(allHazards);
        return instantType;
    }, [phase, activeRelics, setGridHazards, buildGrid, gridHazards, sfx, addFloatingText]);



    const getNextPieceLocal = useCallback((currentMax = 1) => {
        const r = Math.random();

        // 🧪 Relic: Quantum Infuser
        const infuserRelic = activeRelics.find(rel => rel.id === 'quantum_infuser');
        if (infuserRelic) {
            const lvl = infuserRelic.level || 1;
            const superChance = 0.08; // 8% base chance for a special spawn
            if (r < superChance) {
                const subR = Math.random();
                if (lvl === 1) return 5;
                if (lvl === 2) return subR < 0.6 ? 5 : 6;
                // Level 3: 50% [5], 30% [6], 20% [7]
                if (lvl === 3) {
                    if (subR < 0.5) return 5;
                    if (subR < 0.8) return 6;
                    return 7;
                }
            }
        }

        if (currentMax >= 4) {
            if (r < 0.40) return 1; if (r < 0.75) return 2; if (r < 0.95) return 3; return 4;
        }
        if (currentMax >= 3) {
            if (r < 0.50) return 1; if (r < 0.85) return 2; return 3;
        }
        if (r < 0.70) return 1; return 2;
    }, [activeRelics]);

    useEffect(() => {
        if (nextRotationDelta === null && activeRelics.some(r => r.id === 'giroscopio')) {
            const deltas = [90, -90, 180];
            setNextRotationDelta(deltas[Math.floor(Math.random() * deltas.length)]);
        }
    }, [nextRotationDelta, setNextRotationDelta, activeRelics]);

    const generateWallValue = useCallback((currentPhase) => {
        if (currentPhase < 5) return -1; // Stone
        if (currentPhase < 7) return Math.random() < 0.4 ? -2 : -1; // 40% Metal (up from 30%)
        const rand = Math.random();
        if (rand < 0.3) return -3;       // 30% Obsidian (up from 20%)
        if (rand < 0.7) return -2;       // 40% Metal
        return -1;                       // 30% Stone
    }, []);

    const generateShopOffer = useCallback(() => {
        const available = RELICS_DB
            .filter(r => runRelicPool.includes(r.id)) // Filter by current run's curated pool
            .filter(r => {
                const owned = activeRelics.find(ar => ar.id === r.id);
                const currentLevel = owned ? (owned.level || 1) : 0;
                if (currentLevel >= 3) return false;

                const nextLevel = currentLevel + 1;
                const minPhase = r.minPhase || 1;
                const tier = r.tier || 1;
                
                // Staggering logic: 
                // Tier 1: L1 (minPhase), L2 (minPhase + 2), L3 (minPhase + 5)
                // Others: L1 (minPhase), L2 (minPhase + 3), L3 (minPhase + 6)
                let offset = (nextLevel - 1) * 3;
                if (tier === 1) {
                    offset = nextLevel === 2 ? 2 : (nextLevel === 3 ? 5 : 0);
                }
                
                const requiredPhase = minPhase + offset;
                
                return phase >= requiredPhase;
            })
            .filter(r => !r.isUnlockable || unlockedRelics.includes(r.id))
            .map(r => {
                const owned = activeRelics.find(ar => ar.id === r.id);
                const currentLevel = owned ? (owned.level || 1) : 0;
                const nextLevel = currentLevel + 1;

                let baseCost = r.cost;
                if (nextLevel === 2) baseCost = Math.ceil(r.cost * 1.5); // 50% increase for L2
                if (nextLevel === 3) baseCost = Math.ceil(r.cost * 2.2); // 120% increase for L3 (Mastery)

                const finalCost = selectedCore === 'core_greedy' ? Math.ceil(baseCost * 0.7) : baseCost;

                return {
                    ...r,
                    cost: finalCost,
                    isUpgrade: !!owned,
                    nextLevel: nextLevel
                };
            });
        const shuffled = available.sort(() => 0.5 - Math.random());
        setShopOffer(shuffled.slice(0, metaUpgrades?.shopSlots || 3));
    }, [activeRelics, setShopOffer, phase, selectedCore, unlockedRelics, metaUpgrades]);


    const applyGravity = useCallback((currentBlocks, dir) => {
        let grid = Array(GRID_SIZE).fill(null).map(() => Array(GRID_SIZE).fill(null));
        currentBlocks.forEach(b => {
            if (!b.isDestroyed && b.r >= 0 && b.r < GRID_SIZE && b.c >= 0 && b.c < GRID_SIZE) {
                grid[b.r][b.c] = b;
            }
        });

        let moved = false;
        const newFragments = [];

        const getIterationOrder = () => {
            const cells = [];
            if (dir === 'down') {
                for (let r = GRID_SIZE - 2; r >= 0; r--) for (let c = 0; c < GRID_SIZE; c++) cells.push({ r, c, dr: 1, dc: 0 });
            } else if (dir === 'up') {
                for (let r = 1; r < GRID_SIZE; r++) for (let c = 0; c < GRID_SIZE; c++) cells.push({ r, c, dr: -1, dc: 0 });
            } else if (dir === 'right') {
                for (let c = GRID_SIZE - 2; c >= 0; c--) for (let r = 0; r < GRID_SIZE; r++) cells.push({ r, c, dr: 0, dc: 1 });
            } else if (dir === 'left') {
                for (let c = 1; c < GRID_SIZE; c++) for (let r = 0; r < GRID_SIZE; r++) cells.push({ r, c, dr: 0, dc: -1 });
            }
            return cells;
        };

        const cells = getIterationOrder();

        cells.forEach(({ r, c, dr, dc }) => {
            const movingBlock = grid[r][c];
            if (movingBlock) {
                if (movingBlock.isFrozen) return;

                let currR = r;
                let currC = c;
                let fellIntoBlackhole = false;

                const ballastRelic = activeRelics.find(rel => rel.id === 'ballast');
                const bLvl = ballastRelic ? (ballastRelic.level || 1) : 0;
                const bThreshold = bLvl >= 2 ? 5 : 6;

                while (true) {
                    let nextR = currR + dr;
                    let nextC = currC + dc;

                    if (nextR < 0 || nextR >= GRID_SIZE || nextC < 0 || nextC >= GRID_SIZE) break;

                    const target = grid[nextR][nextC];
                    if (target) {
                        // ⚓ Relic: Ballast (Swap/Crush)
                        if (bLvl > 0 && !target.isFrozen && target.val > 0 && target.val <= 2 && movingBlock.val >= bThreshold) {
                            if (bLvl === 3 && target.val === 1) {
                                // ⚓ Crush
                                target.isDestroyed = true;
                                movingBlock.val = Math.min(10, movingBlock.val + 1);
                                addFloatingText(target.c, target.r, '⚓ SCHIACCIATO!', false, '#3b82f6');
                                grid[nextR][nextC] = null;
                                currR = nextR; currC = nextC;
                                moved = true;
                                continue;
                            } else {
                                // ⚓ Swap
                                target.r = currR; target.c = currC;
                                grid[currR][currC] = target;
                                addFloatingText(target.c, target.r, '⚓ ZAVORRA!', false, '#64748b');
                                currR = nextR; currC = nextC;
                                grid[currR][currC] = null; // Clear path for movingBlock
                                moved = true;
                                continue;
                            }
                        }
                        break;
                    }

                    const isBlackhole = gridHazards.some(h => h.type === 'blackhole' && h.r === nextR && h.c === nextC);
                    if (isBlackhole) {
                        const hasParadox = activeRelics.some(r => r.id === 'controlled_paradox');
                        if (hasParadox) {
                            if (movingBlock.val < 0) { // Wall or Hazard-type block
                                fellIntoBlackhole = true;
                                currR = nextR; currC = nextC;
                                break;
                            } else {
                                // Piece (val > 0) - Allowed to land/pass through under Controlled Paradox
                            }
                        } else {
                            fellIntoBlackhole = true;
                            currR = nextR; currC = nextC;
                            break;
                        }
                    }

                    // 🛡️ REPUlSOR Check (Deflection)
                    const isRepulsor = gridHazards.some(h => h.type === 'repulsor' && h.r === nextR && h.c === nextC);
                    if (isRepulsor) {
                        // Deflect lateral (if vertical gravity, try horiz; if horiz, try vert)
                        const lateralDirs = dr !== 0 ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]];
                        let deflected = false;
                        for (const [ldr, ldc] of lateralDirs) {
                            const lr = nextR + ldr;
                            const lc = nextC + ldc;
                            if (lr >= 0 && lr < GRID_SIZE && lc >= 0 && lc < GRID_SIZE && !grid[lr][lc]) {
                                currR = lr; currC = lc;
                                deflected = true;
                                break;
                            }
                        }
                        if (deflected) {
                            moved = true;
                            continue;
                        } else {
                            break; // Blocked, stop here
                        }
                    }

                    currR = nextR;
                    currC = nextC;
                }

                if (fellIntoBlackhole) {
                    movingBlock.isDestroyed = true;
                    movingBlock.isBlackholed = true;
                    if (grid[r][c] === movingBlock) grid[r][c] = null;
                    moved = true;
                } else if (currR !== r || currC !== c) {
                    if (grid[r][c] === movingBlock) grid[r][c] = null;
                    grid[currR][currC] = movingBlock;
                    movingBlock.r = currR;
                    movingBlock.c = currC;
                    movingBlock.isFalling = true; // Mark as falling for visual effects
                    moved = true;
                }

                // NEBULA CHECK (End of movement)
                if (grid[currR] && grid[currR][currC] && !grid[currR][currC].isDestroyed && grid[currR][currC].val > 0 && !grid[currR][currC].isMutated) {
                    if (gridHazards.some(h => h.type === 'nebula' && h.r === currR && h.c === currC)) {
                        const hasParadox = activeRelics.some(r => r.id === 'controlled_paradox');
                        if (hasParadox) {
                            if (grid[currR][currC].val < 10) {
                                grid[currR][currC].val += 1;
                                addFloatingText(currC, currR, '+1 🌌', false, '#a855f7');
                            }
                        } else {
                            grid[currR][currC].val = Math.random() < 0.5 ? 1 : 2;
                            addFloatingText(currC, currR, '🌌 MUTATO!', false, '#d946ef');
                        }
                        grid[currR][currC].isMutated = true; // Mark to prevent infinite mutations
                        moved = true;
                    }
                }

                // 🧪 CORROSIVE CHECK (End of movement)
                if (grid[currR] && grid[currR][currC] && !grid[currR][currC].isDestroyed && !grid[currR][currC].isCorroded) {
                    if (gridHazards.some(h => h.type === 'corrosive' && h.r === currR && h.c === currC)) {
                        const b = grid[currR][currC];
                        if (b.val > 0) {
                            b.val -= 1;
                            addFloatingText(currC, currR, '🧪 CORROSO!', false, '#4ade80');
                            if (b.val <= 0) b.isDestroyed = true;
                        } else if (b.val < 0) {
                            b.val += 1; // Damage wall (+1 towards 0)
                            addFloatingText(currC, currR, '🧪 DISCIOLTO!', false, '#4ade80');
                        }
                        b.isCorroded = true;
                        moved = true;
                    }
                }

                // 💎 PRISM CHECK (End of movement)
                if (grid[currR] && grid[currR][currC] && !grid[currR][currC].isDestroyed && grid[currR][currC].val >= 3 && !grid[currR][currC].isPrismed) {
                    if (gridHazards.some(h => h.type === 'prism' && h.r === currR && h.c === currC)) {
                        const b = grid[currR][currC];
                        // Find empty adjacent cell for fragment
                        const neighbors = [[-1,0],[1,0],[0,-1],[0,1]];
                        let fragmentCell = null;
                        for (const [fdr, fdc] of neighbors) {
                            const fr = currR + fdr; const fc = currC + fdc;
                            if (fr >= 0 && fr < GRID_SIZE && fc >= 0 && fc < GRID_SIZE && !grid[fr][fc]) {
                                fragmentCell = { r: fr, c: fc };
                                break;
                            }
                        }

                        if (fragmentCell) {
                            const oldVal = b.val;
                            b.val = oldVal - 1;
                            const fragment = {
                                id: 'frag_' + Date.now() + Math.random(),
                                val: oldVal - 1,
                                r: fragmentCell.r,
                                c: fragmentCell.c,
                                isNew: true
                            };
                            // We can't push to currentBlocks directly here easily but we can add to grid
                            grid[fragmentCell.r][fragmentCell.c] = fragment;
                            newFragments.push(fragment);
                            addFloatingText(currC, currR, '💎 RIFRAZIONE!', false, '#f472b6');
                            b.isPrismed = true;
                            moved = true;
                            // Note: We'll need a way to persist this new block back to currentBlocksArg
                        }
                    }
                }
            }
        });
        
        if (newFragments.length > 0) {
            currentBlocks.push(...newFragments);
            moved = true; // Signal that the board state has changed and needs re-settling
        }

        return moved;
    }, [gridHazards, activeRelics, addFloatingText]);

    const findFusions = useCallback((currentBlocks, dir) => {
        const grid = buildGrid(currentBlocks);
        const globalVisited = new Set();
        const fusions = [];
        const allowDiag = activeRelics.some(rel => rel.id === 'diagonal');
        const discountRelic = activeRelics.find(r => r.id === 'discount');
        const discountLvl = discountRelic ? (discountRelic.level || 1) : 0;
        const cmRelic = activeRelics.find(r => r.id === 'critical_mass');
        const cmLvl = cmRelic ? (cmRelic.level || 1) : 0;

        const mobiusRelic = activeRelics.find(r => r.id === 'mobius_strip');
        const mobLvl = mobiusRelic ? (mobiusRelic.level || 1) : 0;
        const assimilationRelic = activeRelics.find(r => r.id === 'assimilation');
        const assimilationLvl = assimilationRelic ? (assimilationRelic.level || 1) : 0;
        const wrapIdx = (n) => ((n % GRID_SIZE) + GRID_SIZE) % GRID_SIZE;

        currentBlocks.forEach(b => {
            if (b.isDestroyed || globalVisited.has(b.id) || b.val < 0) return;
            if (b.isFrozen) return;
            if (gridHazards.some(h => h.type === 'stasis' && h.r === b.r && h.c === b.c)) return;

            let group = [];
            let queue = [b];

            // Track visits carefully: local for this BFS, global only for successful fused groups
            let localVisited = new Set([b.id]);
            let groupTargetVal = b.val;
            let groupAlphaVal = b.val; // Track the highest value in the fusion (for assimilation)
            let isParadoxGroup = false;
            let isAssimilationGroup = false;

            let dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
            if (allowDiag) dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);

            while (queue.length > 0) {
                let curr = queue.shift();
                group.push(curr);

                dirs.forEach(([dr, dc]) => {
                    let nr = curr.r + dr; let nc = curr.c + dc;
                    let wrapped = false;

                    if (mobLvl >= 1 && dc !== 0 && (nc < 0 || nc >= GRID_SIZE)) {
                        nc = wrapIdx(nc); wrapped = true;
                    }
                    if (mobLvl >= 2 && dr !== 0 && (nr < 0 || nr >= GRID_SIZE)) {
                        nr = wrapIdx(nr); wrapped = true;
                    }

                    if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
                        let neighbor = grid[nr][nc];
                        if (neighbor && !localVisited.has(neighbor.id) && !globalVisited.has(neighbor.id) && !neighbor.isDestroyed && neighbor.val >= 0) {
                            if (neighbor.isFrozen) return;
                            if (gridHazards.some(h => h.type === 'stasis' && h.r === nr && h.c === nc)) return;

                            let canFuse = false;
                            
                            // Normal matching
                            if (neighbor.val === 0) {
                                canFuse = true;
                            } else if (groupTargetVal === 0) {
                                groupTargetVal = neighbor.val;
                                groupAlphaVal = neighbor.val;
                                canFuse = true;
                            } else if (neighbor.val === groupTargetVal) {
                                canFuse = true;
                            }
                            
                            // Assimilation matching (Predator logic)
                            if (!canFuse && assimilationLvl > 0 && neighbor.val > 0 && neighbor.val < 10 && groupAlphaVal < 10) {
                                const currentMax = Math.max(groupAlphaVal, neighbor.val);
                                const currentMin = Math.min(groupTargetVal === 0 ? neighbor.val : Math.min(...group.filter(g=>g.val>0).map(g=>g.val)), neighbor.val);
                                
                                // Predation rules: Alpha must be >= 6. Level gap max 1 (L1) or 2 (L2/L3).
                                if (currentMax >= 6) {
                                    const maxAllowedGap = assimilationLvl === 1 ? 1 : 2;
                                    if (currentMax - currentMin <= maxAllowedGap) {
                                        canFuse = true;
                                        isAssimilationGroup = true;
                                        groupAlphaVal = currentMax;
                                        // The target Val becomes the Alpha so we know what they fuse INTO
                                        groupTargetVal = currentMax;
                                    }
                                }
                            }

                            if (canFuse) {
                                localVisited.add(neighbor.id);
                                queue.push(neighbor);
                                if (wrapped) {
                                    isParadoxGroup = true;
                                    // 🌌 Synergy: Bonus for paradox fusions
                                    neighbor.isParadoxPart = true;
                                }
                            }
                        }
                    }
                });
            }

            let minRequired = (discountLvl > 0 && groupTargetVal <= discountLvl) ? 2 : 3;
            if (cmLvl > 0) minRequired += 1; // Critical Mass increases requirement by 1

            if (group.length >= minRequired) {
                // Success! Commit all blocks in this group to globalVisited so they aren't reused
                group.forEach(g => globalVisited.add(g.id));
                let maxDepthVal = -Infinity;
                if (dir === 'down') maxDepthVal = Math.max(...group.map(g => g.r));
                if (dir === 'up') maxDepthVal = Math.max(...group.map(g => -g.r));
                if (dir === 'right') maxDepthVal = Math.max(...group.map(g => g.c));
                if (dir === 'left') maxDepthVal = Math.max(...group.map(g => -g.c));

                let deepestBlocks = group.filter(g => {
                    if (dir === 'down') return g.r === maxDepthVal;
                    if (dir === 'up') return -g.r === maxDepthVal;
                    if (dir === 'right') return g.c === maxDepthVal;
                    if (dir === 'left') return -g.c === maxDepthVal;
                    return false;
                });

                let centerBlock = deepestBlocks[0];

                if (deepestBlocks.length > 1) {
                    const avgR = group.reduce((sum, g) => sum + g.r, 0) / group.length;
                    const avgC = group.reduce((sum, g) => sum + g.c, 0) / group.length;
                    let minDist = Infinity;
                    deepestBlocks.forEach(g => {
                        const dist = Math.pow(g.r - avgR, 2) + Math.pow(g.c - avgC, 2);
                        if (dist < minDist) { minDist = dist; centerBlock = g; }
                    });
                }

                // 🔥 HOTZONE Refinement: If any block in group is in a Hotzone, use that as center
                const hotzoneInGroup = group.find(g => gridHazards.some(h => h.type === 'hotzone' && h.r === g.r && h.c === g.c));
                if (hotzoneInGroup) {
                    centerBlock = hotzoneInGroup;
                }

                let isDiagonalGroup = false;
                for (let i = 0; i < group.length; i++) {
                    for (let j = i + 1; j < group.length; j++) {
                        const b1 = group[i], b2 = group[j];
                        if (Math.abs(b1.r - b2.r) === 1 && Math.abs(b1.c - b2.c) === 1) isDiagonalGroup = true;
                    }
                }

                const resolvedVal = groupTargetVal === 0 ? 1 : groupAlphaVal;
                
                // ⚠️ Paradox Visual Hint: If any part of the group was wrapped, add visual indicator
                if (isParadoxGroup) {
                    addFloatingText(centerBlock.c, centerBlock.r - 0.5, '🌌 PARADOSSO', true, '#e879f9');
                }

                fusions.push({ group, val: resolvedVal, center: centerBlock, isDiagonal: isDiagonalGroup, isParadox: isParadoxGroup, isAssimilation: isAssimilationGroup });
            }
        });
        return fusions;
    }, [activeRelics, buildGrid, gridHazards]);

    // 🔢 NEW: Helper to find sequential matches (1-2-3) restricted by Pool
    const findSequentialFusions = useCallback((currentBlocks) => {
        const sequencerRelic = activeRelics.find(r => r.id === 'sequencer');
        if (!sequencerRelic) return [];

        const cmRelic = activeRelics.find(r => r.id === 'critical_mass');
        const cmLvl = cmRelic ? (cmRelic.level || 1) : 0;

        const grid = buildGrid(currentBlocks);
        const seqLvl = sequencerRelic.level || 1;
        const maxValPool = seqLvl === 1 ? 3 : (seqLvl === 2 ? 4 : 5);
        
        let minSeqLen = 3;
        if (cmLvl > 0) minSeqLen = 4;

        const maxLenAllowed = Math.max(minSeqLen, seqLvl === 1 ? 3 : (seqLvl === 2 ? 4 : 5));
        const allowDiag = activeRelics.some(rel => rel.id === 'diagonal');
        const mobiusRelic = activeRelics.find(r => r.id === 'mobius_strip');
        const mobLvl = mobiusRelic ? (mobiusRelic.level || 1) : 0;
        const wrapIdx = (n) => ((n % GRID_SIZE) + GRID_SIZE) % GRID_SIZE;

        const foundSequences = [];
        const usedBlockIds = new Set();

        let directions = [{ dr: 0, dc: 1 }, { dr: 1, dc: 0 }];
        if (allowDiag) { directions.push({ dr: 1, dc: 1 }, { dr: 1, dc: -1 }); }

        for (let r = 0; r < GRID_SIZE; r++) {
            for (let c = 0; c < GRID_SIZE; c++) {
                directions.forEach(({ dr, dc }) => {
                    // Start looking from longest possible down to minSeqLen
                    for (let len = maxLenAllowed; len >= minSeqLen; len--) {
                        let potentialGroup = [];
                        let values = [];
                        let isParadox = false;

                        for (let i = 0; i < len; i++) {
                            let nr = r + i * dr, nc = c + i * dc;
                            let wrapped = false;

                            if (mobLvl >= 1 && dc !== 0 && (nc < 0 || nc >= GRID_SIZE)) {
                                nc = wrapIdx(nc); wrapped = true;
                            }
                            if (mobLvl >= 2 && dr !== 0 && (nr < 0 || nr >= GRID_SIZE)) {
                                nr = wrapIdx(nr); wrapped = true;
                            }

                            if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE) { potentialGroup = null; break; }
                            const b = grid[nr][nc];
                            // Must be in pool: 1..maxValPool (+ Jolly [0])
                            if (!b || b.val < 0 || b.val > maxValPool || b.isFrozen || b.isDestroyed || usedBlockIds.has(b.id)) { potentialGroup = null; break; }
                            potentialGroup.push(b);
                            values.push(b.val);
                            if (wrapped) isParadox = true;
                        }

                        if (!potentialGroup) continue;

                        const nonZeroVals = values.map((v, i) => ({ v, i })).filter(x => x.v > 0);
                        if (nonZeroVals.length === 0) continue;

                        const checkValid = (vals, isAsc) => {
                            const anchor = nonZeroVals[0];
                            const startVal = isAsc ? (anchor.v - anchor.i) : (anchor.v + anchor.i);
                            if (startVal <= 0) return null;
                            
                            for (let i = 0; i < vals.length; i++) {
                                const expected = isAsc ? (startVal + i) : (startVal - i);
                                if (expected <= 0 || expected > maxValPool) return null;
                                if (vals[i] !== 0 && vals[i] !== expected) return null;
                            }
                            return isAsc ? startVal + (vals.length - 1) : startVal;
                        };

                        const maxVal = checkValid(values, true) || checkValid(values, false);
                        if (maxVal) {
                            const isDiagonal = Math.abs(dr) === 1 && Math.abs(dc) === 1;
                            foundSequences.push({ 
                                group: potentialGroup, 
                                val: maxVal, 
                                center: potentialGroup[potentialGroup.length-1], 
                                isSequential: true, 
                                length: len, 
                                isParadox,
                                isDiagonal
                            });
                            potentialGroup.forEach(pb => usedBlockIds.add(pb.id));
                            break;
                        }
                    }
                });
            }
        }
        return foundSequences;
    }, [activeRelics, buildGrid]);

    const processFusionsAndGravity = useCallback(async (initialBlocks, startingCombo, dir, startingStreak = 0, isGravityFusion = false) => {
        let currentBlocks = [...initialBlocks];

        // --- 🏠 INITIAL SETTLING LOOP: Ensure all blocks fall before processing fusions ---
        let initialMoved = false;
        let settling = true;
        while (settling) {
            settling = applyGravity(currentBlocks, dir);
            if (settling) {
                initialMoved = true;
                setBlocks([...currentBlocks]);
                await delay(250); // Faster settling for better flow
                currentBlocks.forEach(b => { if (b.isFalling) b.isFalling = false; });
                setBlocks([...currentBlocks]);
            }
        }

        let combo = startingCombo + (selectedCore === 'core_chaotic' ? 1 : 0);
        let resolving = true;
        let goldEarnedInTurn = 0;
        let singularityTriggered = false;
        let maxFusionVal = 0;
        let fusionSteps = 0;
        let totalMoveScore = 0;
        let fusionOccurredInThisProcess = false;
        let localStreak = startingStreak;
        let promotedBonusClaimed = false;
        let totalMovesGained = 0; // 🛠️ Bug Fix: Game Over Tracker
        let safetyCap = 0; // Previene i loop infiniti

        while (resolving && safetyCap < 50) {
            safetyCap++;
            resolving = false;

            const pocketRelic = activeRelics.find(r => r.id === 'dimensional_pocket');

            const cmRelic = activeRelics.find(r => r.id === 'critical_mass');
            const cmLvl = cmRelic ? (cmRelic.level || 1) : 0;

            let standardFusions = findFusions(currentBlocks, dir);
            let sequentialFusions = findSequentialFusions(currentBlocks);
            let allFusions = [...standardFusions, ...sequentialFusions];

            // 🧱 Relic: Extreme Pressure - Calculate Multiplier
            const occupiedCells = currentBlocks.filter(b => !b.isDestroyed).length;
            
            // --- 📊 Unified Multiplier Logic (HUD Consistent) ---
            const { total: hudMult, baseMult } = calculateCurrentMultipliers(
                activeRelics, activeAnomaly, localStreak, phaseScoreMultiplier, movesLeft, gold, totalWallsDestroyed, occupiedCells
            );
            
            // 🪃 Relic: Effetto Fionda (Slingshot)
            const slingshotRelic = activeRelics.find(r => r.id === 'slingshot');
            let slingshotMult = 1;
            if (slingshotRelic && isGravityFusion) {
                slingshotMult = slingshotRelic.level >= 2 ? 5.0 : 3.0;
            }

            const getBasePoints = (f) => {
                let v = f.val;
                let base = v <= 3 ? v * 25 : (v === 4 ? 150 : (v === 5 ? 400 : (v === 6 ? 800 : (v === 7 ? 1500 : (v === 8 ? 3000 : (v === 9 ? 6000 : 15000))))));
                let score = base * f.group.length;
                if (f.isSequential) {
                    score *= 1.5;
                    if (f.length === 4) score *= 3;
                    if (f.length === 5) score *= 10;
                } else {
                    if (f.group.length === 4) score *= 1.5;
                    else if (f.group.length === 5) score *= 2;
                    else if (f.group.length >= 6) score *= 3;
                }
                
                if (f.isAssimilation) {
                    score *= 0.5; // Assimilation merges yield half base points
                }

                // 🧱 Relic: Extreme Pressure - Score multiplier (Now handled in baseMult)
                
                // 💎 Piece 10 Special Multiplier (Handled in actual score below)

                return score;
            };

            allFusions.sort((a, b) => getBasePoints(b) - getBasePoints(a));
            const finalFusions = [];
            const targetedBlockIds = new Set();

            allFusions.forEach(f => {
                if (!f.group.some(b => targetedBlockIds.has(b.id))) {
                    finalFusions.push(f);
                    f.group.forEach(b => targetedBlockIds.add(b.id));
                }
            });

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
                        const cell = emptyCells[Math.floor(Math.random() * emptyCells.length)];
                        currentBlocks.push({ id: Math.random().toString(), val: 3, r: cell.r, c: cell.c, isNew: true });
                        addFloatingText(cell.c, cell.r, '⚪ BUCO BIANCO!', true, '#ffffff');
                        sfx.playBling();
                    }
                }
                let stepScoreMultiplier = 0;
                let stepScore = 0;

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
                    // 🎒 Relic: Dimensional Pocket L3 - Immediate Fusion Gold Bonus
                    if (fusionSteps === 1 && pocketRelic?.level === 3) {
                        if (f.group.some(b => b.isFromPocket)) {
                            goldEarnedInTurn += 15;
                            addFloatingText(f.center.c, f.center.r, '+15 💰 TASCA!', true, '#fbbf24');
                        }
                    }

                    // 🪃 Relic: Slingshot - Visual & Bonus
                    if (slingshotMult > 1) {
                        addFloatingText(f.center.c, f.center.r - 0.4, `FIONDA! x${slingshotMult.toFixed(1)}`, true, '#a3e635');
                        if (slingshotRelic?.level === 3 && f.group.length >= 4) {
                            setMovesLeft(m => Math.min(baseMoves, m + 1));
                            totalMovesGained += 1;
                            addFloatingText(f.center.c, f.center.r + 0.3, '+1 MOSSA 🪃', true, '#fbbf24');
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
                            setMovesLeft(m => Math.min(baseMoves, m + movesToAdd));
                            totalMovesGained += movesToAdd;
                            addFloatingText(f.center.c, f.center.r + 0.2, `+${movesToAdd} MOSSE ⚙️`, true, '#f97316');
                            sfx.playPowerup();

                            if (cLvl === 3) {
                                // Destroy random wall
                                const allWalls = currentBlocks.filter(b => b.val < 0 && !b.isDestroyed);
                                if (allWalls.length > 0) {
                                    const targetWall = allWalls[Math.floor(Math.random() * allWalls.length)];
                                    targetWall.isDestroyed = true;
                                    setTotalWallsDestroyed(prev => prev + 1);
                                    addFloatingText(targetWall.c, targetWall.r, '⚙️ COMBUSTIONE!', false, '#ef4444');
                                    sfx.playCrash();
                                    triggerShake();
                                }
                            }
                        }
                    }

                    const goldBeforeFusion = goldEarnedInTurn;

                    let valueMult = 1;
                    if (f.val <= 3) valueMult = f.val * 25;
                    else if (f.val === 4) valueMult = 150;
                    else if (f.val === 5) valueMult = 400;
                    else if (f.val === 6) valueMult = 800;
                    else if (f.val === 7) valueMult = 1500;
                    else if (f.val === 8) valueMult = 3000;
                    else if (f.val === 9) valueMult = 6000;
                    else valueMult = 15000;


                    let mergeMult = 1;
                    if (f.isSequential) {
                        mergeMult = 1.5;
                        if (f.length === 4) mergeMult *= 3;
                        if (f.length === 5) mergeMult *= 10;
                        addFloatingText(f.center.c, f.center.r, `🔢 SCALA! x${f.length}`, true, '#818cf8');
                    } else if (f.isAssimilation) {
                        mergeMult = 0.5; // 50% penalty for impure merges
                        addFloatingText(f.center.c, f.center.r, '🦠 PREDATORE', true, '#059669');
                    } else {
                        if (f.group.length === 4) mergeMult = 1.5;
                        else if (f.group.length === 5) mergeMult = 2;
                        else if (f.group.length >= 6) {
                            mergeMult = 3;
                            earnFragments(1);
                            addFloatingText(f.center.c, f.center.r, '+1 💠 GOD-MERGE!', true, '#0ea5e9');

                            // 💥 Relic: Apocalypse God-Merge bonus (moved out of per-block loop)
                            const apoRelic = activeRelics.find(r => r.id === 'apocalypse');
                            if (apoRelic && (apoRelic.level || 1) >= 2) {
                                stepScore += 2500;
                                goldEarnedInTurn += 50;
                                addFloatingText(f.center.c, f.center.r - 1, '+2500 💥 +50 💰', true, '#fb7185');
                            }

                            // 💥 Relic: Apocalypse Global Destruction (Executing ONCE per God-Merge)
                            if (apoRelic) {
                                const apoLvl = apoRelic.level || 1;
                                currentBlocks.forEach(b => {
                                    if (!b.isDestroyed && (b.val === 1 || b.val === 2)) {
                                        b.isDestroyed = true;
                                        stepScore += 50;
                                        addFloatingText(b.c, b.r, '+50 💥', false, '#f43e5e');
                                    }
                                    if (apoLvl === 3 && b.isFrozen) {
                                        b.isFrozen = false; // Defrost everything
                                    }
                                });
                                if (apoLvl === 3) setGridHazards([]); // Clear anomalies

                                addFloatingText(f.center.c, f.center.r, 'APOCALISSE GLOBALE!', true, '#e11d48');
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
                            addFloatingText(f.center.c, f.center.r, 'PARADOSSO x3!', true, '#e879f9');
                            currentBlocks.forEach(b => {
                                if (b.val < 0 && !b.isDestroyed) {
                                    b.val += 1;
                                    if (b.val === 0) {
                                        b.isDestroyed = true;
                                        setTotalWallsDestroyed(prev => prev + 1);
                            earnFragments(1);
                                        addFloatingText(b.c, b.r, 'CRACK!', false, '#94a3b8');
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
                            addFloatingText(f.center.c, f.center.r, '+50% ECLISSI!', true, '#334155');
                        } else {
                            if (eclipseLvl === 3) {
                                mult *= 2;
                                goldEarnedInTurn += 5;
                                addFloatingText(f.center.c, f.center.r, '🌘 LUNARE!', true, '#334155');
                            }
                        }
                    }

                    const permafrostRelic = activeRelics.find(r => r.id === 'permafrost');
                    if (permafrostRelic) {
                        const permLvl = permafrostRelic.level || 1;
                        const frozenCount = f.group.filter(b => b.isFrozen).length;
                        if (frozenCount > 0) {
                            if (permLvl >= 2) {
                                mult *= 2;
                                addFloatingText(f.center.c, f.center.r, 'GELO DOPPIO!', true, '#67e8f9');
                            }
                            [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dr, dc]) => {
                                const nr = f.center.r + dr, nc = f.center.c + dc;
                                if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE && gridForWalls[nr][nc] && gridForWalls[nr][nc].val > 0) {
                                    gridForWalls[nr][nc].isFrozen = true;
                                }
                            });
                            if (permLvl === 3) {
                                // Gelo Perenne L3: Loop congelamento
                                // Congela un pezzo [1] casuale non congelato
                                const candidates = currentBlocks.filter(b => b.val === 1 && !b.isFrozen && !b.isDestroyed);
                                if (candidates.length > 0) {
                                    const target = candidates[Math.floor(Math.random() * candidates.length)];
                                    target.isFrozen = true;
                                    addFloatingText(target.c, target.r, '🧊 LOOP!', false, '#67e8f9');
                                }
                            }
                        }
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
                            addFloatingText(f.center.c, f.center.r, '🏗️ ANGOLO x3!', true, '#60a5fa');
                            if (archLvl === 3) archPromoted = true;
                        } else if (isEdge && archLvl >= 2) {
                            const edgeMult = archLvl === 3 ? 2 : 1.5;
                            mult *= edgeMult;
                            addFloatingText(f.center.c, f.center.r, `🏗️ BORDO x${edgeMult}!`, true, '#93c5fd');
                        }
                    }

                    // 🔥 CORE SCORE CALCULATION
                    // mult = baseMult (additive sum from relics) * situational multipliers
                    let points = Math.floor(baseChips * mult * combo);

                    // ⚡ Photonic Anomaly: Scaled multiplier (P3: x3, P6: x5, P9+: x8)
                    // (Overriding the conservative estimate in calculateCurrentMultipliers if active)
                    if (activeAnomaly?.id === 'photonic') {
                        const photonicMult = phase >= 9 ? 8 : (phase >= 6 ? 5 : 3);
                        points *= photonicMult;
                    }

                    // 🔥 HOTZONE CHECK (Stackable Multi-Hz)
                    let hotzoneCount = 0;
                    let hzGoldTotal = 0;
                    const thermalRelic = activeRelics.find(r => r.id === 'thermal_core');
                    const thermalLvl = thermalRelic?.level || 0;

                    f.group.forEach(b => {
                        const hz = gridHazards.find(h => h.type === 'hotzone' && h.r === b.r && h.c === b.c);
                        if (hz) {
                            hotzoneCount++;
                            let hzGold = 10;
                            // Thermal Core L2+ bonus on specific cell (2,2)
                            if (thermalLvl >= 2 && b.r === 2 && b.c === 2) {
                                hzGold = 20;
                                addFloatingText(b.c, b.r - 0.5, '☀️ CUORE TERMICO!', true, '#fb923c');
                            }
                            hzGoldTotal += hzGold;
                        }
                    });

                    if (hotzoneCount > 0) {
                        const totalHzMult = 1 + (4 * hotzoneCount); // 1hz=x5, 2hz=x9, 3hz=x13...
                        points *= totalHzMult;
                        goldEarnedInTurn += hzGoldTotal;
                        addFloatingText(f.center.c, f.center.r, `🔥 HOTZONE x${totalHzMult} +${hzGoldTotal}💰!`, true, '#ef4444');
                    }

                    // 🪃 Slingshot Multiplier (Handled in 'mult' above already)

                    // 📊 HUD MULTIPLICATIVE LAYERS (Streak, Singularity, Last Breath, etc.)
                    // We remove Photonic from the factor calculation here to use the engine's more accurate one above
                    let multiplicativeFactor = hudMult / baseMult;
                    if (activeAnomaly?.id === 'photonic') multiplicativeFactor /= 3.0; // Remove the 3x placeholder
                    
                    points = Math.floor(points * multiplicativeFactor);

                    // ⚡ Relic: Overdrive (Handled separately as it's a temporary buff)
                    const overdriveRelic = activeRelics.find(r => r.id === 'overdrive');
                    if (overdriveMovesLeftRef.current > 0 && overdriveRelic) {
                        points *= ((overdriveRelic.level || 1) === 3) ? 4 : 2;
                        addFloatingText(f.center.c, f.center.r, 'OVERDRIVE x2!', true, '#eab308');
                    }

                    // 🎯 Relic: Sniper L3 Triple Points for promoted blocks
                    const sniperRelic = activeRelics.find(r => r.id === 'sniper');
                    if (sniperRelic && sniperRelic.level === 3) {
                        if (f.group.some(b => b.isSniperPromoted)) {
                            points *= 3;
                            addFloatingText(f.center.c, f.center.r, '🎯 TRIPLE!', true, '#ef4444');
                        }
                    }

                    // Architect Relic logic handled above

                    // 📐 Relic: Diagonal (Asse Diagonale) L2 Gold x2 fix
                    if (f.isDiagonal && diagRelic && (diagRelic.level || 1) >= 2) {
                        const goldDelta = goldEarnedInTurn - goldBeforeFusion;
                        if (goldDelta > 0) {
                            goldEarnedInTurn += goldDelta;
                            addFloatingText(f.center.c, f.center.r + 0.5, `✨ ORO x2 (+${goldDelta})`, true, '#f59e0b');
                        }
                    }

                    stepScore += points;
                    addFloatingText(f.center.c, f.center.r, `+${points}`, combo > 1);

                    // 📳 Relic: Resonance
                    const resRelic = activeRelics.find(r => r.id === 'resonance');
                    if (resRelic && combo >= 3) {
                        const resLvl = resRelic.level || 1;
                        const defaultGold = resLvl >= 2 ? 25 : 10;
                        goldEarnedInTurn += defaultGold;
                        addFloatingText(f.center.c, f.center.r - 0.5, `+${defaultGold} 💰 RISONANZA!`, true, '#0ea5e9');

                        if (resLvl === 3 && hotzoneCount > 0) {
                            earnFragments(2);
                            addFloatingText(f.center.c, f.center.r + 1, '+2 💠', true, '#22d3ee');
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
                            if (Math.random() <= chance) {
                                const moveBonus = 1; // Hard cap a 1 mossa per fusione
                                setMovesLeft(m => Math.min(baseMoves, m + moveBonus));
                                totalMovesGained += moveBonus;
                                addFloatingText(bc.c, bc.r - 0.5, `+${moveBonus} MOSSA ♻️`, true, '#2dd4bf');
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
                            if (Math.random() < chance) rollSuccess = true;
                        }

                        if (rollSuccess) {
                            setGadgets(prev => {
                                if (prev.includes('dark_matter')) return prev;
                                return [...prev, 'dark_matter'];
                            });
                            addFloatingText(f.center.c, f.center.r, '🔋 JOKER CARICO!', true, '#06b6d4');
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
                                if (Math.random() < chance) {
                                    b.isDestroyed = false;
                                    // Phoenix L3: 8+ blocks return intact
                                    if (level === 3 && b.val >= 8) {
                                        // Keeping exact value
                                    } else {
                                        b.val = (level >= 2 && Math.random() < 0.5) ? 2 : 1;
                                    }
                                    b.isNew = true;
                                    b.isRelicSpawned = true; // Anti-infinite-loop flag
                                    addFloatingText(b.c, b.r, '🔥', false, '#f97316');
                                }
                            }
                        }

                        // ── SINGULARITY CHECK ──
                        if (b.id === f.center.id && singularityTriggered) {
                            singularityTriggered = true;

                            // +5000 bonus
                            stepScore += 5000;
                            addFloatingText(f.center.c, f.center.r, '+5000 ⚫', true, '#ffffff');

                            // Destroy 3x3 around singularity
                            for (let sdr = -1; sdr <= 1; sdr++) {
                                for (let sdc = -1; sdc <= 1; sdc++) {
                                    const wLoc = getWrapped(f.center.r + sdr, f.center.c + sdc);
                                    if (wLoc) {
                                        const sNeighbor = gridForWalls[wLoc.r][wLoc.c];
                                        if (sNeighbor && !sNeighbor.isDestroyed) {
                                            sNeighbor.isDestroyed = true;
                                        }
                                    }
                                }
                            }

                            // Destroy ALL walls on entire grid
                            currentBlocks.forEach(wb => { if (wb.val === -1 && !wb.isDestroyed) wb.isDestroyed = true; });

                            // Singularity block itself is consumed
                            f.center.isDestroyed = true;

                            // Increment permanent phase multiplier
                            setPhaseScoreMultiplier(prev => prev + 1);

                            // Trigger overlay
                            setSingularityActive(true);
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
                                        addFloatingText(nc, nr, '🎯 SIGILLATO', false, '#ef4444');
                                    }
                                }

                                if (neighbor && !neighbor.isDestroyed && neighbor.id !== f.center.id) {
                                    if (neighbor.val >= 1 && neighbor.val <= 4) {
                                        neighbor.val += 1;
                                        if (level === 3) neighbor.isSniperPromoted = true;
                                        addFloatingText(nc, nr, '+1 🎯', false, '#fb923c');
                                    } else if (neighbor.val === -1) {
                                        // Still destroy walls
                                        neighbor.isDestroyed = true;
                                        stepScore += (level >= 2 ? 150 : 80);
                                        addFloatingText(nc, nr, '+80 🎯', false, '#ef4444');
                                    }
                                }
                            }
                        });
                        sfx.playPowerup();
                        addFloatingText(f.center.c, f.center.r, 'PROMOZIONE!', true, '#fb923c');
                    }

                    // 🟢 Relic: Scavenger
                    const scavengerRelic = activeRelics.find(r => r.id === 'scavenger');
                    if (scavengerRelic) {
                        const level = scavengerRelic.level || 1;
                        const chance = level === 1 ? 0.20 : 0.40;
                        if (Math.random() < chance) {
                            const goldGain = level === 3 ? 15 : 5;
                            goldEarnedInTurn += goldGain;
                            addFloatingText(f.center.c, f.center.r, `+${goldGain} 💰`, false, '#fbbf24');
                            if (level === 3 && Math.random() < 0.10) earnFragments(1);
                        }
                    }

                    // 🔵 Relic: Mirror
                    const mirrorRelic = activeRelics.find(r => r.id === 'mirror');
                    if (mirrorRelic && f.group.length >= 4) {
                        const level = mirrorRelic.level || 1;
                        const numClones = level >= 2 ? 2 : 1;
                        const cloneVal = Math.min(10, level === 3 ? f.val + 2 : f.val + 1);

                        let emptyCells = [];
                        for (let r = 0; r < GRID_SIZE; r++) { for (let c = 0; c < GRID_SIZE; c++) { if (!grid[r][c] || grid[r][c].isDestroyed) emptyCells.push({ r, c }); } }

                        for (let i = 0; i < numClones && emptyCells.length > 0; i++) {
                            const index = Math.floor(Math.random() * emptyCells.length);
                            const cell = emptyCells[index];
                            emptyCells.splice(index, 1);
                            currentBlocks.push({ id: Math.random().toString(), val: cloneVal, r: cell.r, c: cell.c, isNew: true, isRelicSpawned: true });
                            grid[cell.r][cell.c] = { isDestroyed: false };
                            addFloatingText(cell.c, cell.r, '🪞', false, '#cbd5e1');
                        }
                    }


                    rocksToDestroy.forEach(rock => {
                        rock.val += 1;
                        const bulldozerRelic = activeRelics.find(r => r.id === 'bulldozer');
                        const bulldozerLvl = bulldozerRelic ? (bulldozerRelic.level || 1) : 0;

                        if (rock.val === 0) {
                            rock.isDestroyed = true;
                            sfx.playCrash();

                            const multiplierRelic = activeRelics.find(r => r.id === 'multiplier');
                            if ((multiplierRelic?.level || 1) === 3) stepScore += 500;
                            const swRelic = activeRelics.find(r => r.id === 'sbriciolatore');
                            if (swRelic?.level === 3) stepScore += 500;

                            addFloatingText(rock.c, rock.r, "CRASH!", false, '#94a3b8');
                            setTotalWallsDestroyed(prev => prev + 1);
                            earnFragments(1);
                            addFloatingText(rock.c, rock.r - 0.5, "+1 💠", false, '#22d3ee');

                            if (bulldozerLvl > 0) {
                                goldEarnedInTurn += 15;
                                addFloatingText(rock.c, rock.r - 1, '+15 💰', false, '#fbbf24');
                                if (bulldozerLvl === 3) {
                                    currentBlocks.push({ id: Math.random().toString(), val: Math.random() > 0.5 ? 2 : 1, r: rock.r, c: rock.c, isNew: true });
                                }
                            }
                        } else {
                            if (bulldozerLvl >= 2) {
                                goldEarnedInTurn += 5;
                                addFloatingText(rock.c, rock.r, '+5 💰', false, '#fbbf24');
                            }
                            addFloatingText(rock.c, rock.r + 0.5, "CRACK!", false, '#cbd5e1');
                            sfx.playCrash();
                        }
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
                                    const targetCell = grid[b.r + dr][b.c + dc];

                                    if (!targetCell || targetCell.isDestroyed) {
                                        grid[b.r][b.c] = null;
                                        b.r += dr;
                                        b.c += dc;
                                        grid[b.r][b.c] = b;
                                        addFloatingText(b.c, b.r, '🧲', false, '#3b82f6');

                                        // Level 3 safe detonation around pulled block
                                        if (magnetLvl === 3) {
                                            [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([ddr, ddc]) => {
                                                const nr = b.r + ddr, nc = b.c + ddc;
                                                if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE && grid[nr][nc]?.val < 0) {
                                                    rocksToDestroy.add(grid[nr][nc]);
                                                    addFloatingText(nc, nr, '💥', false, '#f43e5e');
                                                }
                                            });
                                        }
                                    }
                                }
                            }
                        });
                    }
                });

                if (cascadeAmpLvl === 3 && combo >= 5 && Math.random() < 0.6) {
                    let emptyCells = [];
                    for (let r = 0; r < GRID_SIZE; r++) { for (let c = 0; c < GRID_SIZE; c++) { if (!grid[r][c] || grid[r][c].isDestroyed) emptyCells.push({ r, c }); } }
                    if (emptyCells.length > 0) {
                        const cell = emptyCells[Math.floor(Math.random() * emptyCells.length)];
                        currentBlocks.push({ id: Math.random().toString(), val: 3, r: cell.r, c: cell.c, isNew: true, isRelicSpawned: true });
                        addFloatingText(cell.c, cell.r, '⚪', false, '#ffffff');
                    }
                }

                if (combo >= 3 && activeRelics.some(r => r.id === 'supernova')) {
                    // Ignore blocks just spawned by relics in the same loop to prevent infinite loops (Phoenix)
                    const onesOnGrid = currentBlocks.filter(b => b.val === 1 && !b.isDestroyed && !b.isRelicSpawned);
                    if (onesOnGrid.length > 0) {
                        onesOnGrid.forEach(b => {
                            b.isDestroyed = true;
                            stepScore += 30;
                            addFloatingText(b.c, b.r, '+30 💥', false, '#fb7185');
                        });
                        sfx.playCrash();
                        addFloatingText(2, 2, 'SUPERNOVA!', true, '#f43e5e');
                    }
                }

                if (stepScore > 100) triggerShake();

                // 🔵 Relic: Slingshot
                const slingshotRelic = activeRelics.find(r => r.id === 'slingshot');
                if (isGravityFusion && slingshotRelic) {
                    const level = slingshotRelic.level || 1;
                    const mult = level >= 2 ? 5 : 3;
                    stepScore *= mult;
                    addFloatingText(f.center.c, f.center.r, `EFFETTO FIONDA x${mult}!`, true, '#84cc16');
                    if (level === 3) {
                        setMovesLeft(m => Math.min(baseMoves, m + 1)); // Refund 1 base move
                        totalMovesGained += 1;
                        addFloatingText(f.center.c, f.center.r + 1, '+1 MOSSA 🌠', true, '#fbbf24');
                    }
                    sfx.playMerge(6);
                    triggerShake();
                }

                // Singularity: pause for dramatic overlay
                if (singularityTriggered) {
                    sfx.playCrash();
                    vibrate([100, 50, 100, 50, 200]);
                    triggerShake();
                    await delay(1800);
                }

                setBlocks([...currentBlocks]);
                setScore(s => s + stepScore);
                totalMoveScore += stepScore;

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
                        phaseTunerCounterRef.current += bigFusions;
                        if (phaseTunerCounterRef.current >= 3) {
                            setGadgets(prev => [...prev, 'disruptor']);
                            addFloatingText(2, 1, '+1 LASER 🛰️', true, '#3b82f6');
                            sfx.playPowerup();
                            phaseTunerCounterRef.current -= 3;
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

                // 🌌 NEBULA CHECK
                let nebulaTriggered = false;
                const hasParadox = activeRelics.some(r => r.id === 'controlled_paradox');
                currentBlocks.forEach(b => {
                    if (!b.isDestroyed && b.val >= 1 && (hasParadox ? b.val < 10 : b.val <= 6)) {
                        const hasNebula = gridHazards.some(hz => hz.type === 'nebula' && hz.r === b.r && hz.c === b.c);
                        if (hasNebula && !b.mutatedByNebula) {
                            if (hasParadox) {
                                b.val += 1;
                                addFloatingText(b.c, b.r, '🌌 PARADOSSO +1!', false, '#a855f7');
                            } else {
                                b.val = Math.random() < 0.5 ? 1 : 2;
                                addFloatingText(b.c, b.r, '🌌 MUTAZIONE!', false, '#a855f7');
                            }
                            b.mutatedByNebula = true;
                            nebulaTriggered = true;
                            sfx.playNebula();
                        }
                    }
                });
                if (nebulaTriggered) {
                    setBlocks([...currentBlocks]);
                    await delay(200);
                    // Critical: settle gravity after mutation just in case (though mutation doesn't move, 
                    // other effects in the loop might have left gaps)
                    resolving = true; 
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
                b.isBlackholeTriggered = true; // Mark to ensure text triggers only ONCE just in case
                sfx.playBlackhole();
                addFloatingText(b.c, b.r, '🕳️ RISUCCHIATO!', false, '#a855f7');
            }
            return !b.isDestroyed;
        });

        // CRITICAL FIX: Update React state to permanently remove the ghost blocks
        setBlocks([...currentBlocks]);

        return { blocks: currentBlocks, fusionOccurred: fusionOccurredInThisProcess, combo, fusionSteps, streak: localStreak, movesGained: totalMovesGained };
    }, [findFusions, gold, activeRelics, sfx, addFloatingText, triggerShake, setBlocks, setScore, setGold, applyGravity, buildGrid, gridHazards, activeAnomaly, phaseScoreMultiplier, earnFragments, setPhaseScoreMultiplier, setSingularityActive]);

    const handleSeismicShift = useCallback(async (currentBlocks, gravDir) => {
        const numericBlocks = currentBlocks.filter(b => !b.isDestroyed && b.val > 0 && !b.isFrozen);
        if (numericBlocks.length === 0) return currentBlocks;

        const target = numericBlocks[Math.floor(Math.random() * numericBlocks.length)];
        const grid = buildGrid(currentBlocks);
        
        // Find empty adjacent cells
        const neighbors = [
            { r: target.r, c: target.c - 1 },
            { r: target.r, c: target.c + 1 },
            { r: target.r - 1, c: target.c },
            { r: target.r + 1, c: target.c }
        ].filter(n => n.r >= 0 && n.r < GRID_SIZE && n.c >= 0 && n.c < GRID_SIZE && !grid[n.r][n.c]);

        if (neighbors.length > 0) {
            const nextCell = neighbors[Math.floor(Math.random() * neighbors.length)];
            
            sfx.playCrash();
            triggerShake();
            addFloatingText(target.c, target.r, '🌋 TERREMOTO!', false, '#ea580c');
            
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
    }, [buildGrid, sfx, triggerShake, addFloatingText, applyGravity, processFusionsAndGravity, setBlocks]);

    const handleMutantDecay = useCallback(async (currentBlocks, gravDir) => {
        const numericBlocks = currentBlocks.filter(b => !b.isDestroyed && b.val > 0);
        if (numericBlocks.length === 0) return currentBlocks;

        const maxVal = Math.max(...numericBlocks.map(b => b.val));
        const candidates = numericBlocks.filter(b => b.val === maxVal);
        const target = candidates[Math.floor(Math.random() * candidates.length)];

        sfx.playNebula();
        addFloatingText(target.c, target.r, '🦠 DECADIMENTO!', true, '#10b981');
        
        target.val -= 1;
        if (target.val === 0) {
            target.isDestroyed = true;
        }

        setBlocks([...currentBlocks]);
        await delay(400);

        const res = await processFusionsAndGravity(currentBlocks, 0, gravDir);
        return res.blocks;
    }, [sfx, addFloatingText, setBlocks, processFusionsAndGravity, delay]);

    const handleRitualSacrifice = useCallback(async (currentBlocks, gravDir) => {
        const numericBlocks = currentBlocks.filter(b => !b.isDestroyed && b.val > 0);
        if (numericBlocks.length === 0) return currentBlocks;

        const minVal = Math.min(...numericBlocks.map(b => b.val));
        const candidates = numericBlocks.filter(b => b.val === minVal);
        const target = candidates[Math.floor(Math.random() * candidates.length)];

        sfx.playMerge(3);
        addFloatingText(target.c, target.r, '🩸 SACRIFICIO!', true, '#e11d48');
        
        target.isDestroyed = true;
        
        // Boost neighbors
        [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dr, dc]) => {
            const nr = target.r + dr, nc = target.c + dc;
            const neighbor = currentBlocks.find(nb => !nb.isDestroyed && nb.r === nr && nb.c === nc);
            if (neighbor && neighbor.val >= 1 && neighbor.val <= 6) {
                neighbor.val += 1;
                addFloatingText(nc, nr, '+1 🩸', false, '#f43e5e');
            }
        });

        setBlocks([...currentBlocks]);
        await delay(400);

        const res = await processFusionsAndGravity(currentBlocks, 0, gravDir);
        return res.blocks;
    }, [sfx, addFloatingText, setBlocks, processFusionsAndGravity, delay]);

    const checkGameState = useCallback((finalBlocks, currentMovesLeft, currentAngle, currentTargetScore) => {
        setTimeout(() => {
            setScore(currentScore => {
                if (currentScore >= currentTargetScore) {
                    sfx.playWin();

                    const baseGold = phase === 1 ? 45 : (25 + (phase * 5));
                    const movesMultiplier = Math.min(2, Math.max(1, Math.ceil(phase / 2)));
                    const movesBonus = selectedCore === 'core_greedy' ? 0 : Math.floor(currentMovesLeft * movesMultiplier);

                    const goldenContractRelic = activeRelics.find(r => r.id === 'golden_contract');
                    const goldenContractLvl = goldenContractRelic ? (goldenContractRelic.level || 1) : 0;
                    let goldenContractBonus = 0;
                    if (goldenContractLvl === 1) goldenContractBonus = 20;
                    else if (goldenContractLvl === 2) goldenContractBonus = 40;
                    else if (goldenContractLvl === 3) {
                        goldenContractBonus = 75;
                        earnFragments(1);
                    }

                    const courageBonus = (gadgets.length === 0 && phase >= 3) ? 15 : 0;

                    // AAA Feature: Conversione Bancaria dei punti in eccesso (Rollover)
                    const excessPoints = Math.max(0, currentScore - currentTargetScore);
                    const rolloverBonus = Math.min(1000, Math.floor(excessPoints / 1000) * 5); // ⚠️ CAP: Max 1000 gold

                    // Capitalist L3: (Fragment conversion removed - now purely scoring-based)
                    const capRelic = activeRelics.find(r => r.id === 'capitalist');

                    const totalEarned = baseGold + movesBonus + goldenContractBonus + courageBonus + rolloverBonus;

                    setLastEarnedGold(totalEarned);
                    setGold(g => g + totalEarned);

                    // Reset Reroll Cost at the start of a new phase
                    setRerollCost(10);

                    if (phase === 3) earnFragments(10);
                    else if (phase > 3) earnFragments(5);

                    generateShopOffer();

                    // Pre-select anomaly for the NEXT phase (so shop preview matches)
                    const upcomingPhase = phase + 1;
                    if (upcomingPhase % ANOMALY_INTERVAL === 0) {
                        const pool = [...ANOMALIES_DB];
                        setPendingAnomaly(pool[Math.floor(Math.random() * pool.length)]);
                    } else {
                        setPendingAnomaly(null);
                    }

                    // Boss reward: rare relic draft
                    if (activeAnomaly) {
                        const ownedIds = activeRelics.map(r => r.id);
                        const available = RARE_RELICS_DB.filter(r => !ownedIds.includes(r.id));
                        if (available.length >= 2) {
                            const shuffled = [...available].sort(() => 0.5 - Math.random());
                            setPendingRareDraft({ choices: shuffled.slice(0, 2) });
                        } else if (available.length === 1) {
                            setPendingRareDraft({ choices: available });
                        }
                        // If no rares left, skip draft
                        setActiveAnomaly(null);
                    }

                    setGameState('shop');
                    
                    // 🏆 GLOBAL STATS: Update Best Phase
                    updatePersistentStats({ 
                        bestPhase: Math.max(persistentStats.bestPhase, phase) 
                    });
                } else if (currentMovesLeft <= 0) {
                    // Rare Relic: Entropic Shield — survive 1 game over per run
                    if (!entropicShieldUsed && activeRelics.some(r => r.id === 'entropic_shield')) {
                        setEntropicShieldUsed(true);
                        const halfMoves = Math.max(5, Math.floor(baseMoves / 2));
                        setMovesLeft(halfMoves);
                        addFloatingText(2, 2, '🛡️ SCUDO!', true, '#38bdf8');
                        triggerShake();
                    } else {
                        setGameState('gameover');
                        
                        // 🏆 GLOBAL STATS: Update Records on Game Over
                        updatePersistentStats({
                            bestScore: Math.max(persistentStats.bestScore, currentScore),
                            totalPoints: persistentStats.totalPoints + currentScore,
                            totalFusions: persistentStats.totalFusions + sessionStats.totalFusions,
                            totalWallsDestroyed: persistentStats.totalWallsDestroyed + totalWallsDestroyed,
                            maxCombo: Math.max(persistentStats.maxCombo, sessionStats.maxComboReached),
                            maxMerge: Math.max(persistentStats.maxMerge, maxBlockReached)
                        });
                    }
                } else {
                    const grid = buildGrid(finalBlocks);
                    const dir = getGravityDir(currentAngle);
                    let canShoot = false;
                    for (let i = 0; i < GRID_SIZE; i++) {
                        if (dir === 'down' && !grid[0][i]) canShoot = true;
                        if (dir === 'right' && !grid[i][0]) canShoot = true;
                        if (dir === 'up' && !grid[GRID_SIZE - 1][i]) canShoot = true;
                        if (dir === 'left' && !grid[i][GRID_SIZE - 1]) canShoot = true;
                    }
                    if (!canShoot) {
                        if (!entropicShieldUsed && activeRelics.some(r => r.id === 'entropic_shield')) {
                            setEntropicShieldUsed(true);
                            const halfMoves = Math.max(5, Math.floor(baseMoves / 2));
                            setMovesLeft(halfMoves);
                            // Clear lower level blocks to provide space
                            const cleared = finalBlocks.map(b => (b.val > 0 && b.val <= 3) ? { ...b, isDestroyed: true } : b);
                            setBlocks(cleared);
                            addFloatingText(2, 2, '🛡️ SCUDO: GRIGLIA LIBERATA!', true, '#38bdf8');
                            triggerShake();
                            // Trigger gravity and fusions on the remaining blocks
                            processFusionsAndGravity(cleared, 0, dir, launchStreak, true);
                        } else {
                            setGameState('gameover');
                        }
                    }
                }
                return currentScore;
            });
        }, 100);
    }, [sfx, activeRelics, setLastEarnedGold, setGold, generateShopOffer, setGameState, setScore, buildGrid, getGravityDir, phase, gadgets, activeAnomaly, setActiveAnomaly, setPendingRareDraft, entropicShieldUsed, setEntropicShieldUsed, baseMoves, setMovesLeft, addFloatingText, triggerShake, earnFragments, selectedCore, pendingAnomaly, setPendingAnomaly, processFusionsAndGravity, launchStreak, applyGravity]);

    const handleDrop = useCallback(async (btnIndex) => {
        if (processingRef.current || gameState !== 'playing' || movesLeft <= 0) return;
        let movesGainedInTurn = 0; // 🛠️ Bug Fix: Game Over Tracker

        let grid = buildGrid(blocks);
        const gravityDir = getGravityDir(boardAngle);

        // Check if blocked before starting
        let isBlocked = false;
        if (gravityDir === 'down') isBlocked = grid[0][btnIndex] !== null;
        else if (gravityDir === 'right') isBlocked = grid[GRID_SIZE - 1 - btnIndex][0] !== null;
        else if (gravityDir === 'up') isBlocked = grid[GRID_SIZE - 1][GRID_SIZE - 1 - btnIndex] !== null;
        else if (gravityDir === 'left') isBlocked = grid[btnIndex][GRID_SIZE - 1] !== null;

        if (isBlocked) return;


        processingRef.current = true;
        setIsAnimating(true);
        sfx.init();
        sfx.playClick();

        let startR, startC, dr, dc;
        if (gravityDir === 'down') { startR = -1; startC = btnIndex; dr = 1; dc = 0; }
        else if (gravityDir === 'right') { startR = GRID_SIZE - 1 - btnIndex; startC = -1; dr = 0; dc = 1; }
        else if (gravityDir === 'up') { startR = GRID_SIZE; startC = GRID_SIZE - 1 - btnIndex; dr = -1; dc = 0; }
        else if (gravityDir === 'left') { startR = btnIndex; startC = GRID_SIZE; dr = 0; dc = -1; }

        let r = startR + dr; let c = startC + dc;
        let finalR = startR, finalC = startC;

        let cellsTraveled = 0;
        while (r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE && !grid[r][c]) {
            finalR = r; finalC = c; r += dr; c += dc;
            cellsTraveled++;
        }

        const isSniperShot = cellsTraveled >= 4;
        
        let isBounceTriggered = false;
        const bounceRelic = activeRelics.find(r => r.id === 'gravity_bounce');
        if (bounceRelic && cellsTraveled >= 4) {
            const bounceLvl = bounceRelic.level || 1;
            const bounceChance = bounceLvl === 1 ? 0.3 : bounceLvl === 2 ? 0.6 : 1.0;
            if (Math.random() < bounceChance) {
                isBounceTriggered = true;
                if (bounceLvl === 3) {
                    setGold(g => g + 10);
                }
            }
        }

        const isDarkMatterActive = activeGadget === 'dark_matter';
        const piezaActual = isDarkMatterActive ? 0 : nextPiece;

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
        let isTwinDrop = false;
        const twinRelic = activeRelics.find(rel => rel.id === 'twin_drop');
        if (twinRelic) {
            const nextCount = twinDropCounter + 1;
            const threshold = (twinRelic.level || 1) >= 2 ? 3 : 5;
            if (nextCount >= threshold) {
                setTwinDropCounter(0);
                isTwinDrop = true;
            } else {
                setTwinDropCounter(nextCount);
            }
        }

        const twinLvl = twinRelic?.level || 1;
                            const valToSpawn = (isTwinDrop && twinLvl === 3 && piezaActual > 0) ? Math.min(10, piezaActual + 1) : piezaActual;
        const newBlock = { id: Math.random().toString(), val: valToSpawn, r: startR, c: startC, isNew: true, isSniperShot, isFromPocket: isNextPiecePromoted };
        let newBlocksArray = [newBlock];

        if (isTwinDrop) {
            // Find adjacent column to twin drop
            let twinC = startC;
            let twinR = startR;
            if (gravityDir === 'down' || gravityDir === 'up') {
                if (btnIndex < GRID_SIZE - 1 && grid[startR + dr][btnIndex + 1] === null) twinC = btnIndex + 1;
                else if (btnIndex > 0 && grid[startR + dr][btnIndex - 1] === null) twinC = btnIndex - 1;
            } else {
                if (btnIndex < GRID_SIZE - 1 && grid[btnIndex + 1][startC + dc] === null) twinR = btnIndex + 1;
                else if (btnIndex > 0 && grid[btnIndex - 1][startC + dc] === null) twinR = btnIndex - 1;
            }
            if (twinC !== startC || twinR !== startR) {
                newBlocksArray.push({ id: Math.random().toString(), val: valToSpawn, r: twinR, c: twinC, isNew: true, isSniperShot: false, isFromPocket: isNextPiecePromoted });
                addFloatingText(startC, startR, '👯 DOPPIO!', false, '#fb7185');
            }
        }

        let currentBlocks = [...blocks, ...newBlocksArray];
        setBlocks(currentBlocks);

        await delay(50);
        newBlocksArray.forEach(b => {
            let br = b.r + dr, bc = b.c + dc;
            let bFinalR = b.r, bFinalC = b.c;
            let fellIntoBlackhole = false;
            while (br >= 0 && br < GRID_SIZE && bc >= 0 && bc < GRID_SIZE && !grid[br][bc]) {
                const isBlackhole = gridHazards.some(h => h.type === 'blackhole' && h.r === br && h.c === bc);
                if (isBlackhole) {
                    const hasParadox = activeRelics.some(r => r.id === 'controlled_paradox');
                    if (hasParadox) {
                        if (b.val < 0) { // Wall or Hazard-type block
                            fellIntoBlackhole = true;
                            bFinalR = br; bFinalC = bc;
                            break;
                        } else {
                            // Piece (val > 0) - Allowed to land/pass through under Controlled Paradox
                        }
                    } else {
                        fellIntoBlackhole = true;
                        bFinalR = br; bFinalC = bc;
                        break;
                    }
                }

                bFinalR = br; bFinalC = bc;
                br = bFinalR + dr; bc = bFinalC + dc;
            }
            b.r = bFinalR; b.c = bFinalC; b.isNew = false; b.isFalling = true;

            if (fellIntoBlackhole) {
                const sniperRelic = activeRelics.find(r => r.id === 'sniper');
                if (sniperRelic && sniperRelic.level === 3 && b.isSniperShot) {
                    // Sniper L3: Neutralize hazard
                    setGridHazards(prev => prev.filter(h => !(h.r === b.r && h.c === b.c)));
                    addFloatingText(b.c, b.r, '🎯 NEUTRALIZZATO!', true, '#ef4444');
                    setMovesLeft(m => Math.min(baseMoves, m + 1));
                    b.isDestroyed = true;
                } else {
                    b.isDestroyed = true;
                    b.isBlackholed = true;
                }
            } else if (b.r >= 0 && b.r < GRID_SIZE && b.c >= 0 && b.c < GRID_SIZE) {
                // NEBULA CHECK (End of movement from drop)
                if (b.val > 0 && gridHazards.some(h => h.type === 'nebula' && h.r === b.r && h.c === b.c)) {
                    const hasParadox = activeRelics.some(r => r.id === 'controlled_paradox');
                    if (hasParadox) {
                        if (b.val < 10) {
                            b.val += 1;
                            addFloatingText(b.c, b.r, '🌌 +1', false, '#a855f7');
                        }
                    } else {
                        b.val = Math.random() < 0.5 ? 1 : 2;
                        addFloatingText(b.c, b.r, '🌌 MUTATO!', false, '#d946ef');
                    }
                }
                grid[b.r][b.c] = b; // update temp grid
            }
        });
        setBlocks([...currentBlocks]);

        await delay(200);
        newBlocksArray.forEach(b => b.isFalling = false);
        setBlocks([...currentBlocks]);
        sfx.playDrop();
        vibrate(15);

        // 🌑 Relic: Eclipse
        const eclipseRelic = activeRelics.find(r => r.id === 'eclipse');
        if (eclipseRelic) {
            eclipseCounterRef.current += 1;
            const threshold = (eclipseRelic.level || 1) >= 2 ? 7 : 10;
            if (eclipseCounterRef.current >= threshold) {
                eclipseCounterRef.current = 0;
                const eclLvl = eclipseRelic.level || 1;
                const viableBlocks = currentBlocks.filter(b => b.val > 0 && !b.isDestroyed);
                if (viableBlocks.length > 0) {
                    const minVal = Math.min(...viableBlocks.map(v => v.val));
                    const targets = viableBlocks.filter(v => v.val === minVal);
                    const target = targets[Math.floor(Math.random() * targets.length)];

                    if (eclLvl === 3) {
                        target.val = 3;
                        addFloatingText(target.c, target.r, '🌘 MUTAZIONE!', true, '#334155');
                    } else {
                        target.isDestroyed = true;
                        setScore(s => s + 500);
                        addFloatingText(target.c, target.r, '🌘 ECLISSI!', true, '#334155');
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
            let assimilationGold = 0;
            let assimilationFrags = 0;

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
                            addFloatingText(prey.c, prey.r, '🦠 DIGERITO!', false, '#10b981');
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

        const fRes = await processFusionsAndGravity(currentBlocks, 0, gravityDir, launchStreak);
        currentBlocks = fRes.blocks;
        movesGainedInTurn += (fRes.movesGained || 0);
        let turnFusionOccurred = fRes.fusionOccurred;
        let localStreak = fRes.streak;
        let currentCombo = fRes.combo;

        // Streak logic will be handled at the end of the turn (after potential rotation)

        let newMoves = stasisMovesLeft > 0 ? movesToGravityShift : movesToGravityShift - 1;
        if (stasisMovesLeft > 0) {
            setStasisMovesLeft(prev => prev - 1);
            addFloatingText(2, 0, `⏳ STASI (${stasisMovesLeft - 1})`, false, '#fbbf24');
        }
        let newAngle = boardAngle;
        let finalGravityDir = gravityDir;

        if (newMoves <= 0) {
            newMoves = getBaseMovesToShift();
            const deltas = [90, -90, 180];

            // 🎡 Relic: Giroscopio - Rotation choice logic
            const giroscopioRelic = activeRelics.find(r => r.id === 'giroscopio');
            let delta = nextRotationDelta !== null ? nextRotationDelta : deltas[Math.floor(Math.random() * deltas.length)];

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
                processingRef.current = false;
                setIsAnimating(false);
                return;
            }

            newAngle = boardAngle + delta;
            finalGravityDir = getGravityDir(newAngle);

            setBoardAngle(newAngle);

            // Pick next prediction
            const nextDelta = deltas[Math.floor(Math.random() * deltas.length)];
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

            // Activate Overdrive
            const overdriveRelic = activeRelics.find(r => r.id === 'overdrive');
            if (overdriveRelic) {
                const ovLvl = overdriveRelic.level || 1;
                overdriveMovesLeftRef.current = (ovLvl >= 2) ? 5 : 3;
            }

            // Old Quake logic removed

            // Decrease overdrive timer if active
            if (overdriveMovesLeftRef.current > 0) {
                overdriveMovesLeftRef.current -= 1;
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
                    const cell = empties[Math.floor(Math.random() * empties.length)];
                    const wallVal = generateWallValue(phase);
                    currentBlocks.push({ id: 'rock_rot_' + Date.now(), val: wallVal, r: cell.r, c: cell.c });
                    addFloatingText(cell.c, cell.r, wallVal === -3 ? '💎' : wallVal === -2 ? '⚙️' : '🪨', false, '#78716c');
                }
            }

            // Unfreeze blocks on rotation
            currentBlocks.forEach(b => {
                b.isFrozen = false;
            });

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
                        const newVal = Math.random() < 0.6 ? 1 : 2;
                        currentBlocks.push({ id: 'wh_spawn_' + Date.now() + Math.random(), val: newVal, r: nr, c: nc, isNew: true });
                        addFloatingText(nc, nr, '⚪ SPUTATO!', false, '#ffffff');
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
                    
                    const shuffled = [...numBlocks].sort(() => 0.5 - Math.random());
                    const targets = shuffled.slice(0, numToFreeze);
                    
                    targets.forEach(target => {
                        target.isFrozen = true;
                        addFloatingText(target.c, target.r, '🧊 GELO!', false, '#38bdf8');
                    });
                }
            } else if (instantHazardType === 'portal') {
                const numBlocks = currentBlocks.filter(b => !b.isDestroyed && b.val > 0);
                const entRelic = activeRelics.find(r => r.id === 'entanglement');
                const entLvl = entRelic?.level || 0;

                const pairsToSwap = entLvl === 3 ? 2 : 1;
                let shuffled = [...numBlocks].sort(() => 0.5 - Math.random());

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
                            addFloatingText(b1.c, b1.r, `🌀 RISONANZA +${fusionScore}`, true, '#e879f9');
                            addFloatingText(b2.c, b2.r, `🌀 RISONANZA +${fusionScore}`, true, '#e879f9');
                            sfx.playPowerup();
                        }

                        // Physical Swap
                        const tempR = b1.r; const tempC = b1.c;
                        b1.r = b2.r; b1.c = b2.c;
                        b2.r = tempR; b2.c = tempC;

                        b1.isTeleporting = true; b2.isTeleporting = true;
                        setTimeout(() => { b1.isTeleporting = false; b2.isTeleporting = false; }, 600);

                        sfx.playPortal();
                        addFloatingText(b1.c, b1.r, '🌀 SWAP!', false, '#a855f7');
                        addFloatingText(b2.c, b2.r, '🌀 SWAP!', false, '#3b82f6');
                    }
                }
            }

            if (instantHazardType) {
                setBlocks([...currentBlocks]);
                await delay(500); // Give player time to process the swap or freeze before checking fusions
            }

            const rotFRes = await processFusionsAndGravity(currentBlocks, currentCombo, finalGravityDir, localStreak);
            currentBlocks = rotFRes.blocks;
            movesGainedInTurn += (rotFRes.movesGained || 0);
            if (rotFRes.fusionOccurred) turnFusionOccurred = true;
            localStreak = rotFRes.streak;
            currentCombo = rotFRes.combo;
        }

        // ── FINAL STREAK LOGIC ──
        if (turnFusionOccurred) {
            setLaunchStreak(localStreak);
            addFloatingText(2, 0, `🔥 STREAK ${localStreak}!`, false, '#f97316');
            metronomoShieldActiveRef.current = true;
        } else {
            const metronomoRelic = activeRelics.find(r => r.id === 'metronomo');
            if (metronomoRelic?.level === 3 && metronomoShieldActiveRef.current && localStreak >= 1) {
                // Metronomo L3: Total protection (Mantiene lo streak intatto)
                addFloatingText(2, 0, `🛡️ SCUDO! STREAK ${localStreak}`, false, '#f59e0b');
                metronomoShieldActiveRef.current = false;
            } else if (localStreak > 1) {
                // Base: Decay (Dimezza lo streak)
                localStreak = Math.floor(localStreak / 2);
                setLaunchStreak(localStreak);
                addFloatingText(2, 0, `📉 DECAY! STREAK ${localStreak}`, false, '#94a3b8');
                superconduttoreCapTurnsRef.current = 0;
            } else {
                // Reset totale se lo streak è 1 o 0
                localStreak = 0;
                setLaunchStreak(0);
                superconduttoreCapTurnsRef.current = 0;
            }
        }

        // ⚡ Relic: Superconduttore - Lv3 CAP Tracker & Spawn
        const scRelic = activeRelics.find(r => r.id === 'superconduttore');
        if (scRelic?.level === 3) {
            const cappedStreakMult = calculateStreakMultiplier(localStreak, activeRelics);
            const scLvl = scRelic?.level || 1;
            const maxCap = scLvl >= 2 ? 8.0 : 5.0;

            if (cappedStreakMult >= maxCap) {
                superconduttoreCapTurnsRef.current += 1;
                if (superconduttoreCapTurnsRef.current >= 3) {
                    const emptyCells = [];
                    const grid = buildGrid(currentBlocks);
                    for (let r = 0; r < GRID_SIZE; r++) {
                        for (let c = 0; c < GRID_SIZE; c++) {
                            if (!grid[r][c]) emptyCells.push({ r, c });
                        }
                    }
                    if (emptyCells.length > 0) {
                        const target = emptyCells[Math.floor(Math.random() * emptyCells.length)];
                        const bonusBlock = { id: Math.random().toString(), val: 10, r: target.r, c: target.c, isNew: true };
                        currentBlocks.push(bonusBlock);
                        
                        addFloatingText(target.c, target.r, '🔌 SOVRACCARICO [10]!', false, '#eab308');
                        sfx.playPowerup();
                        superconduttoreCapTurnsRef.current = 0;
                        const scRes = await processFusionsAndGravity([...currentBlocks], 0, finalGravityDir, localStreak);
                        currentBlocks = scRes.blocks;
                        movesGainedInTurn += (scRes.movesGained || 0);
                    }
                } else {
                    addFloatingText(2, 1, `🔌 CAP ${superconduttoreCapTurnsRef.current}/3`, false, '#eab308');
                }
            } else {
                superconduttoreCapTurnsRef.current = 0;
            }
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
                targetCells.sort(() => 0.5 - Math.random());
                if (quakeLvl === 1) targetCells = [targetCells[0]]; // L1: Only one random [1]

                targetCells.forEach(b => {
                    if (quakeLvl === 3 && b.val < 0) {
                        b.val = 1;
                        addFloatingText(b.c, b.r, '🌋 TRASFORMATO!', false, '#ef4444');
                    } else {
                        b.isDestroyed = true;
                        setScore(s => s + 50); // Standard 50pt for destruction
                        addFloatingText(b.c, b.r, '🌋 SISMA!', false, '#ef4444');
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
        const newMoveCount = moveCounter + 1;
        setMoveCounter(newMoveCount);

        // 🌋 ANOMALY: SISMICA (Random block shift every 3 moves)
        if (activeAnomaly?.id === 'seismic' && newMoveCount % 3 === 0 && newMoveCount > 0) {
            currentBlocks = await handleSeismicShift(currentBlocks, finalGravityDir);
        }

        const isFreeMoveEcho = activeRelics.some(r => r.id === 'temporal_echo') && newMoveCount % 4 === 0;
        if (isFreeMoveEcho || isBounceTriggered) {
            addFloatingText(2, 0, isBounceTriggered ? '⚡ RIMBALZO!' : '⏰ GRATIS!', false, isBounceTriggered ? '#fbbf24' : '#2dd4bf');
            if (isBounceTriggered) {
                sfx.playBling();
                const bRelic = activeRelics.find(r => r.id === 'gravity_bounce');
                if (bRelic?.level === 3) {
                    addFloatingText(finalC, finalR, '+10 💰', true, '#fbbf24');
                }
            }
        } else {
            setMovesLeft(m => m - 1);
        }

        const effectiveMovesLeft = (isFreeMoveEcho || isBounceTriggered) ? movesLeft + movesGainedInTurn : (movesLeft - 1 + movesGainedInTurn);
        checkGameState(currentBlocks, effectiveMovesLeft, newAngle, targetScore);

        // 🎒 Relic: Tasca Dimensionale - Passive Growth
        const pocketRelicTurn = activeRelics.find(r => r.id === 'dimensional_pocket');
        if (pocketRelicTurn && reservedPiece !== null) {
            const pLvl = pocketRelicTurn.level || 1;
            const pCap = pLvl === 1 ? 6 : (pLvl === 2 ? 8 : 10);
            const pChance = pLvl === 1 ? 0.3 : (pLvl === 2 ? 0.6 : 1.0);

            if (reservedPiece < pCap && Math.random() < pChance) {
                setReservedPiece(prev => prev + 1);
                setReservedPieceGlow(true);
                addFloatingText(2, 2, '🎒 TASCA +1', false, '#818cf8');
                sfx.playBling();
            }
        }

        setIsAnimating(false);
        setHasExchangedThisTurn(false);
        setIsNextPiecePromoted(false);
        setSessionStats(prev => ({ ...prev, totalMovesMade: prev.totalMovesMade + 1 }));
        processingRef.current = false;
    }, [gameState, movesLeft, blocks, boardAngle, nextPiece, movesToGravityShift, sfx, setIsAnimating, setBlocks, setNextPiece, getNextPieceLocal, getGravityDir, buildGrid, getBaseMovesToShift, setBoardAngle, setMovesToGravityShift, setMovesLeft, triggerShake, activeRelics, addFloatingText, processFusionsAndGravity, applyGravity, checkGameState, targetScore, activeGadget, setGadgets, setActiveGadget, gold, activeAnomaly, moveCounter, setMoveCounter, spawnHazards, nextRotationDelta, setNextRotationDelta, forcedRotation, setIsChoosingRotation, setHasExchangedThisTurn, setIsNextPiecePromoted, handleSeismicShift, handleMutantDecay, handleRitualSacrifice, setSessionStats]);

    const setManualGravity = useCallback(async (dir) => {
        if (!isChoosingRotation || processingRef.current) return;

        processingRef.current = true;
        setIsAnimating(true);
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
        setMovesToGravityShift(getBaseMovesToShift());

        sfx.playRotate();
        triggerShake();
        vibrate([50, 30, 50]);

        // After rotation, stability needs to be checked
        await delay(500);
        
        const res = await processFusionsAndGravity(blocks, 0, dir);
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
                const target = numBlocks[Math.floor(Math.random() * numBlocks.length)];
                target.isFrozen = true;
                sfx.playIce();
                addFloatingText(target.c, target.r, '🧊 CONGELATO!', false, '#38bdf8');
            }
        } else if (instantHazardType === 'portal') {
            const numBlocks = finalBlocks.filter(b => !b.isDestroyed && b.val > 0);
            if (numBlocks.length >= 2) {
                const shuffled = [...numBlocks].sort(() => 0.5 - Math.random());
                const b1 = shuffled[0];
                const b2 = shuffled[1];
                const tempR = b1.r; const tempC = b1.c;
                b1.r = b2.r; b1.c = b2.c;
                b2.r = tempR; b2.c = tempC;
                b1.isTeleporting = true; b2.isTeleporting = true;
                setTimeout(() => { b1.isTeleporting = false; b2.isTeleporting = false; }, 600);
                sfx.playPortal();
                addFloatingText(b1.c, b1.r, '🌀 SWAP!', false, '#a855f7');
                addFloatingText(b2.c, b2.r, '🌀 SWAP!', false, '#3b82f6');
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
        const overdriveRelic = activeRelics.find(r => r.id === 'overdrive');
        if (overdriveRelic) {
            const ovLvl = overdriveRelic.level || 1;
            overdriveMovesLeftRef.current = (ovLvl >= 2) ? 5 : 3;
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
                const cell = empties[Math.floor(Math.random() * empties.length)];
                const wallVal = generateWallValue(phase);
                finalBlocks.push({ id: 'rock_man_rot_' + Date.now(), val: wallVal, r: cell.r, c: cell.c });
                addFloatingText(cell.c, cell.r, wallVal === -3 ? '💎' : wallVal === -2 ? '⚙️' : '🪨', false, '#78716c');
            }
        }

        // Unfreeze blocks on rotation
        finalBlocks.forEach(b => { b.isFrozen = false; });

        // ⚪ White Hole: Spawn piece before settling physics
        const whiteHoles = gridHazards.filter(h => h.type === 'whitehole');
        for (const wh of whiteHoles) {
            const whGrid = buildGrid(finalBlocks);
            const neighbors = [[-1,0],[1,0],[0,-1],[0,1]];
            for (const [drr, dcc] of neighbors) {
                const nr = wh.r + drr; const nc = wh.c + dcc;
                if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE && !whGrid[nr][nc]) {
                    const newVal = Math.random() < 0.6 ? 1 : 2;
                    finalBlocks.push({ id: 'wh_spawn_man_' + Date.now() + Math.random(), val: newVal, r: nr, c: nc, isNew: true });
                    addFloatingText(nc, nr, '⚪ SPUTATO!', false, '#ffffff');
                    break;
                }
            }
        }

        // --- 🧪 FINAL STABILITY CHECK: Always resolve physics at end of manual rotation! ---
        const postHazardRes = await processFusionsAndGravity(finalBlocks, 0, dir);
        movesGainedInTurn += (postHazardRes.movesGained || 0);
        finalBlocks = postHazardRes.blocks;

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
        
        let nextMovesLeft = movesLeft;
        if (isFreeMoveEcho) {
            addFloatingText(2, 0, '⏰ GRATIS!', false, '#2dd4bf');
        } else {
            setMovesLeft(m => m - 1);
            nextMovesLeft = movesLeft - 1;
        }

        // Pick next prediction
        const deltas = [90, -90, 180];
        setNextRotationDelta(deltas[Math.floor(Math.random() * deltas.length)]);

        // 3. Final Stability Check
        const effectiveMovesLeftFinal = nextMovesLeft + movesGainedInTurn;
        checkGameState(finalBlocks, effectiveMovesLeftFinal, nextAngle, targetScore);

        setIsAnimating(false);
        setHasExchangedThisTurn(false);
        setIsNextPiecePromoted(false);
        setSessionStats(prev => ({ ...prev, totalMovesMade: prev.totalMovesMade + 1 }));
        processingRef.current = false;
    }, [isChoosingRotation, boardAngle, blocks, moveCounter, movesLeft, targetScore, activeRelics, setBlocks, setBoardAngle, setMovesToGravityShift, setMoveCounter, setMovesLeft, getBaseMovesToShift, sfx, triggerShake, processFusionsAndGravity, setNextRotationDelta, checkGameState, setIsAnimating, setIsChoosingRotation, addFloatingText, setHasExchangedThisTurn, setIsNextPiecePromoted, handleSeismicShift, handleMutantDecay, setSessionStats]);


    const startRun = useCallback(() => {
        // Initialize Curated Relic Pool
        // Initialize Curated Relic Pool (Only include unlocked relics if they are marked as isUnlockable)
        const isAvailable = (r) => !r.isUnlockable || unlockedRelics.includes(r.id);
        const t1 = RELICS_DB.filter(r => r.tier === 1 && isAvailable(r)).sort(() => 0.5 - Math.random()).slice(0, 8).map(r => r.id);
        const t2 = RELICS_DB.filter(r => r.tier === 2 && isAvailable(r)).sort(() => 0.5 - Math.random()).slice(0, 6).map(r => r.id);
        const t3 = RELICS_DB.filter(r => r.tier === 3 && isAvailable(r)).sort(() => 0.5 - Math.random()).slice(0, 4).map(r => r.id);
        setRunRelicPool([...t1, ...t2, ...t3]);

        sfx.init();
        sfx.playClick();
        setBlocks([]);
        setScore(0);
        setPhase(1);
        setTargetScore(1000);
        setMovesLeft(25);
        setBaseMoves(25);
        setGold(0);

        if (selectedCore === 'core_heavy') {
            setActiveRelics([RELICS_DB.find(r => r.id === 'bulldozer')]);
        } else {
            setActiveRelics([]);
        }

        setNextPiece(1);
        setBoardAngle(0);
        setMovesToGravityShift(selectedCore === 'core_chaotic' ? 3 : 5);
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
        const ptRelic = activeRelics.find(r => r.id === 'phase_tuner');
        const ptLvl = ptRelic?.level || 0;
        const initialGadgets = ['disruptor', 'dark_matter'];
        if (ptLvl >= 1) initialGadgets.push('disruptor');
        if (ptLvl >= 2) initialGadgets.push('disruptor');
        setGadgets(initialGadgets);
        phaseTunerCounterRef.current = 0;
        setPendingAnomaly(null);
        setPhaseScoreMultiplier(1);
        setSingularityActive(false);
        setGridHazards([]);
        setReservedPiece(null);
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
        setPreviousTurnState(null);
        setForcedRotation(null);
        setNextRotationDelta(null);
        setIsChoosingRotation(false);
        setIsBigBangAnimating(false);
        setFloatingTexts([]);
        setScreenShake(false);
        setShopOffer([]);

        // --- 🕵️ HIDDEN REFS RESET (Relic/Logic Internals) ---
        processingRef.current = false;
        eclipseCounterRef.current = 0;
        overdriveMovesLeftRef.current = 0;
        superconduttoreCapTurnsRef.current = 0;
        metronomoShieldActiveRef.current = true;
        wormholeSelectionRef.current = null;
        phaseTunerCounterRef.current = 0;

        setIsAnimating(false);
    }, [sfx, setBlocks, setScore, setPhase, setTargetScore, setMovesLeft, setBaseMoves, setGold, setActiveRelics, setNextPiece, setBoardAngle, setMovesToGravityShift, setGameState, setIsAnimating, setActiveGadget, setActiveAnomaly, setMoveCounter, setWormholeAvailable, setEntropicShieldUsed, setPendingRareDraft, setGadgets, setPhaseScoreMultiplier, setSingularityActive, setGridHazards, setRunRelicPool, setStasisMovesLeft, unlockedRelics, selectedCore, setSessionStats, setTotalWallsDestroyed, setGadgetCooldowns, setRerollCost, setReservedPieceGlow, setHasExchangedThisTurn, setIsNextPiecePromoted, setTwinDropCounter, setLastEarnedGold, setPreviousTurnState, setForcedRotation, setNextRotationDelta, setIsChoosingRotation, setIsBigBangAnimating, setFloatingTexts, setScreenShake, setShopOffer]);

    const nextPhase = useCallback(async () => {
        sfx.playClick();
        const nextPhaseNum = phase + 1;
        setPhase(nextPhaseNum);
        setScore(0);

        let newTarget = 1000;
        if (nextPhaseNum === 2) newTarget = 2000;
        else if (nextPhaseNum === 3) newTarget = 3000;
        else if (nextPhaseNum === 4) newTarget = 4000;
        else if (nextPhaseNum === 5) newTarget = 10000;
        else if (nextPhaseNum === 6) newTarget = 20000;
        else if (nextPhaseNum === 7) newTarget = 40000;
        else if (nextPhaseNum === 8) newTarget = 85000;
        else if (nextPhaseNum === 9) newTarget = 135000;
        else if (nextPhaseNum === 10) newTarget = 200000;
        else if (nextPhaseNum > 10) newTarget = Math.floor(targetScore * 1.6 + 50000);

        setTargetScore(newTarget);
        // Singularity multiplier is now permanent across phases

        // Use pre-selected anomaly from shop, or pick one if somehow missing
        let anomaly = pendingAnomaly;
        if (nextPhaseNum % ANOMALY_INTERVAL === 0 && !anomaly) {
            const pool = [...ANOMALIES_DB];
            anomaly = pool[Math.floor(Math.random() * pool.length)];
        } else if (nextPhaseNum % ANOMALY_INTERVAL !== 0) {
            anomaly = null;
        }
        setActiveAnomaly(anomaly);
        setPendingAnomaly(null);
        setStasisMovesLeft(0);

        // --- 🔘 ANOMALY: ORIZZONTE DEGLI EVENTI (Permanent Central Black Hole) ---
        if (anomaly?.id === 'event_horizon') {
            setGridHazards([{ id: 'anomaly_bh', type: 'blackhole', r: 2, c: 2, isPermanent: true }]);
        } else {
            setGridHazards([]); // Clear hazards on new phase
        }
        setGadgetCooldowns(prev => {
            const curated = {};
            Object.keys(prev).forEach(key => {
                if (prev[key] >= 10000) curated[key] = prev[key]; // Preserve permanent "once per run" cooldowns
            });
            return curated;
        });
        const ptRelic = activeRelics.find(r => r.id === 'phase_tuner');
        const ptLvl = ptRelic?.level || 0;
        const phaseGadgets = ['disruptor', 'dark_matter'];
        if (ptLvl >= 1) phaseGadgets.push('disruptor');
        if (ptLvl >= 2) phaseGadgets.push('disruptor');
        setGadgets(phaseGadgets);

        // Save progress locally if starting phase 3+
        if (nextPhaseNum >= 3) {
            // saveGame(); // Placeholder for actual save logic
        }
        setMoveCounter(0);
        setTwinDropCounter(0);

        // Moves: Photonic scaling (P3: 10, P6: 15, P9+: 20)
        const phaseMoves = anomaly?.id === 'photonic'
            ? (nextPhaseNum >= 9 ? 20 : (nextPhaseNum >= 6 ? 15 : 10))
            : 20 + (nextPhaseNum * 2);
        setMovesLeft(phaseMoves);
        setBaseMoves(phaseMoves);

        // Rotation: Kinetic forces 2
        const shiftMoves = anomaly?.id === 'kinetic' ? 2 : getBaseMovesToShift();
        setMovesToGravityShift(shiftMoves);

        // Wormhole recharges every phase
        if (activeRelics.some(r => r.id === 'wormhole')) setWormholeAvailable(true);

        let newBlocks = [...blocks];
        newBlocks.forEach(b => {
            if (b.val === 1 && Math.random() > 0.3) b.isDestroyed = true;
            if (b.val === 2 && Math.random() > 0.6) b.isDestroyed = true;
            if (b.val === -1) b.isDestroyed = true;
        });
        newBlocks = newBlocks.filter(b => !b.isDestroyed);

        const currentGrav = getGravityDir(boardAngle);
        let settling = true;
        while (settling) settling = applyGravity(newBlocks, currentGrav);

        // Walls: Petrifying spawns 0 at start (they come during rotations instead)
        let rocksToSpawn = (nextPhaseNum >= 3 || selectedCore === 'core_heavy') ? Math.max(1, Math.floor(nextPhaseNum / 2)) : 0;
        if (anomaly?.id === 'petrifying') rocksToSpawn = 0;

        const grid = buildGrid(newBlocks);
        let emptyCells = [];
        for (let r = 0; r < GRID_SIZE; r++) {
            for (let c = 0; c < GRID_SIZE; c++) {
                if (!grid[r][c]) {
                    if (currentGrav === 'down' && r === 0) continue;
                    if (currentGrav === 'up' && r === GRID_SIZE - 1) continue;
                    if (currentGrav === 'right' && c === 0) continue;
                    if (currentGrav === 'left' && c === GRID_SIZE - 1) continue;
                    emptyCells.push({ r, c });
                }
            }
        }
        emptyCells = emptyCells.sort(() => 0.5 - Math.random());

        for (let i = 0; i < rocksToSpawn && i < emptyCells.length; i++) {
            const wallVal = generateWallValue(nextPhaseNum);
            newBlocks.push({ id: 'rock_' + Date.now() + i, val: wallVal, r: emptyCells[i].r, c: emptyCells[i].c, isNew: false });
        }

        settling = true;
        while (settling) settling = applyGravity(newBlocks, currentGrav);

        setBlocks(newBlocks);
        setGameState('playing');
        setActiveGadget(null);

        // Defer fusions and gravity settling until the grid is visible and transition finished
        await delay(600);
        await processFusionsAndGravity(newBlocks, 0, currentGrav);
    }, [sfx, phase, setPhase, setScore, targetScore, setTargetScore, setMovesLeft, setBaseMoves, getBaseMovesToShift, setMovesToGravityShift, blocks, boardAngle, getGravityDir, applyGravity, buildGrid, setBlocks, setGameState, setActiveGadget, processFusionsAndGravity, activeRelics, setActiveAnomaly, setMoveCounter, setWormholeAvailable, setTwinDropCounter, setGadgets, delay, setStasisMovesLeft, pendingAnomaly, selectedCore]);


    const useActiveArtifact = useCallback(async (id) => {
        if (gadgetCooldowns[id] > 0) return;
        const artifact = ALL_GADGETS.find(a => a.id === id);
        if (!artifact) return;

        if (id === 'supernova') {
            const currentBlocks = blocks.map(b => {
                if (b.val > 0 && b.val < 10 && !b.isDestroyed) {
                    addFloatingText(b.c, b.r, `+1`, false, '#fb7185');
                    return { ...b, val: b.val + 1 };
                }
                return b;
            });
            setBlocks(currentBlocks);
            sfx.playMerge(1);
            setGadgetCooldowns(prev => ({ ...prev, [id]: 999999 })); // Permanent cooldown (Once per run)
            
            await delay(500);
            const res = await processFusionsAndGravity(currentBlocks, 0, currentGrav);
            const movesGained = res.movesGained || 0;
            checkGameState(res.blocks, movesLeft + movesGained, boardAngle, targetScore);
        }

        if (id === 'big_bang') {
            setIsBigBangAnimating(true);
            sfx.playRotate();
            triggerShake();

            // 1. Shuffle robusto (Fisher-Yates)
            const currentAlive = blocks.filter(b => !b.isDestroyed);
            const positions = currentAlive.map(b => ({ r: b.r, c: b.c }));

            for (let i = positions.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [positions[i], positions[j]] = [positions[j], positions[i]];
            }

            const shuffled = currentAlive.map((b, i) => ({
                ...b,
                r: positions[i].r,
                c: positions[i].c,
                isFalling: true
            }));

            setBlocks(shuffled);

            // 2. Attendi animazione
            await delay(1000);
            setIsBigBangAnimating(false);

            // 3. Processa fuzioni e gravità sul nuovo stato
            const currentGrav = getGravityDir(boardAngle);
            const bbFRes = await processFusionsAndGravity(shuffled, 0, currentGrav);
            const movesGained = bbFRes.movesGained || 0;
            checkGameState(bbFRes.blocks, movesLeft + movesGained, boardAngle, targetScore);

            setGadgetCooldowns(prev => ({ ...prev, [id]: 999 })); // Phase-locked
        }

        if (id === 'unstable_core' || id === 'wormhole' || id === 'disruptor') {
            setActiveGadget(id); // Set to targeting mode
            addFloatingText(2, 2, 'SELEZIONA BERSAGLIO', false, '#ffffff');
        }

        if (id === 'time_stasis') {
            setStasisMovesLeft(5);
            sfx.playBling();
            addFloatingText(2, 2, '⌛ STASI TEMPORALE!', true, '#fbbf24');
            setGadgetCooldowns(prev => ({ ...prev, [id]: 999 })); // Phase-locked
        }


    }, [gadgetCooldowns, ALL_GADGETS, setBlocks, sfx, addFloatingText, triggerShake, getGravityDir, boardAngle, processFusionsAndGravity, blocks, setActiveGadget, setGadgetCooldowns, setIsBigBangAnimating, checkGameState, movesLeft, targetScore, setStasisMovesLeft]);





    // Claim a rare relic from boss draft
    const claimRareRelic = useCallback((relic) => {
        sfx.playClick();
        setActiveRelics(prev => [...prev, relic]);
        setPendingRareDraft(null);
        if (relic.id === 'wormhole') setWormholeAvailable(true);
    }, [sfx, setActiveRelics, setPendingRareDraft, setWormholeAvailable]);

    const buyGadget = useCallback((id, cost) => {
        // Obsolete: Gadgets are now base tools
        return;
    }, []);

    // Wormhole: place block in any empty cell
    const useWormholeDrop = useCallback(async (r, c) => {
        if (!wormholeAvailable || processingRef.current || gameState !== 'playing') return;
        let movesGainedInTurn = 0; // 🛠️ Bug Fix: Game Over Tracker
        const grid = buildGrid(blocks);
        if (grid[r][c]) return;

        processingRef.current = true;
        setIsAnimating(true);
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

        const newBlock = { id: Math.random().toString(), val: piezaActual, r, c, isNew: true, isFromPocket: isNextPiecePromoted };
        let currentBlocks = [...blocks, newBlock];
        setBlocks(currentBlocks);
        setWormholeAvailable(false);
        addFloatingText(c, r, '🕳️ WORMHOLE!', false, '#a78bfa');

        await delay(200);
        newBlock.isNew = false;
        sfx.playDrop();
        vibrate(15);

        const gravityDir = getGravityDir(boardAngle);

        // --- PRE-FUSION AUTO-DIGEST PASS (Legge dell'Assimilazione L3) ---
        const assiRelicW = activeRelics.find(r => r.id === 'assimilation');
        if (assiRelicW && assiRelicW.level === 3) {
            let digestGrid = buildGrid(currentBlocks);
            let digestedBlocks = false;
            let assimilationGold = 0;
            let assimilationFrags = 0;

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
                            addFloatingText(prey.c, prey.r, '🦠 DIGERITO!', false, '#10b981');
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

        const fRes = await processFusionsAndGravity(currentBlocks, 0, gravityDir, launchStreak);
        currentBlocks = fRes.blocks;
        movesGainedInTurn += (fRes.movesGained || 0);

        let localStreak = fRes.streak;
        if (fRes.fusionOccurred) {
            setLaunchStreak(localStreak);
            addFloatingText(c, r - 1, `🔥 STREAK ${localStreak}!`, false, '#f97316');
            metronomoShieldActiveRef.current = true;
        } else {
            const metronomoRelic = activeRelics.find(r => r.id === 'metronomo');
            if (metronomoRelic?.level === 3 && metronomoShieldActiveRef.current && localStreak >= 1) {
                // Metronomo L3: Total protection
                addFloatingText(c, r - 1, `🛡️ SCUDO! STREAK ${localStreak}`, false, '#f59e0b');
                metronomoShieldActiveRef.current = false;
            } else if (localStreak > 1) {
                // Base: Decay (Dimezza lo streak)
                localStreak = Math.floor(localStreak / 2);
                setLaunchStreak(localStreak);
                addFloatingText(c, r - 1, `📉 DECAY! STREAK ${localStreak}`, false, '#94a3b8');
                superconduttoreCapTurnsRef.current = 0;
            } else {
                localStreak = 0;
                setLaunchStreak(0);
                superconduttoreCapTurnsRef.current = 0;
            }
        }

        // ⚡ Relic: Superconduttore - Lv3 CAP Tracker & Spawn (for useWormhole)
        const scRelic = activeRelics.find(r => r.id === 'superconduttore');
        if (scRelic?.level === 3) {
            const cappedStreakMult = calculateStreakMultiplier(localStreak, activeRelics);
            const scLvl = scRelic?.level || 1;
            const maxCap = scLvl >= 2 ? 8.0 : 5.0;

            if (cappedStreakMult >= maxCap) {
                superconduttoreCapTurnsRef.current += 1;
                if (superconduttoreCapTurnsRef.current >= 3) {
                    const emptyCells = [];
                    const grid = buildGrid(currentBlocks);
                    for (let rG = 0; rG < GRID_SIZE; rG++) {
                        for (let cG = 0; cG < GRID_SIZE; cG++) {
                            if (!grid[rG][cG]) emptyCells.push({ r: rG, c: cG });
                        }
                    }
                    if (emptyCells.length > 0) {
                        const target = emptyCells[Math.floor(Math.random() * emptyCells.length)];
                        const bonusBlock = { id: Math.random().toString(), val: 10, r: target.r, c: target.c, isNew: true };
                        currentBlocks.push(bonusBlock);
                        
                        addFloatingText(target.c, target.r, '🔌 SOVRACCARICO [10]!', false, '#eab308');
                        sfx.playPowerup();
                        superconduttoreCapTurnsRef.current = 0;
                        const scRes = await processFusionsAndGravity([...currentBlocks], 0, gravityDir, localStreak);
                        currentBlocks = scRes.blocks;
                        movesGainedInTurn += (scRes.movesGained || 0);
                    }
                } else {
                    addFloatingText(2, 1, `🔌 CAP ${superconduttoreCapTurnsRef.current}/3`, false, '#eab308');
                }
            } else {
                superconduttoreCapTurnsRef.current = 0;
            }
        }

        const newMoveCount = moveCounter + 1;
        setMoveCounter(newMoveCount);
        const isFreeMoveEcho = activeRelics.some(rel => rel.id === 'temporal_echo') && newMoveCount % 4 === 0;
        if (isFreeMoveEcho) {
            addFloatingText(2, 0, '⏰ GRATIS!', false, '#2dd4bf');
        } else {
            setMovesLeft(m => m - 1);
        }

        const effectiveMovesLeft = isFreeMoveEcho ? movesLeft + movesGainedInTurn : movesLeft - 1 + movesGainedInTurn;
        checkGameState(currentBlocks, effectiveMovesLeft, boardAngle, targetScore);

        // 🎒 Relic: Tasca Dimensionale - Passive Growth (Wormhole)
        const pocketRelicW = activeRelics.find(r => r.id === 'dimensional_pocket');
        if (pocketRelicW && reservedPiece !== null) {
            const pLvl = pocketRelicW.level || 1;
            const pCap = pLvl === 1 ? 6 : (pLvl === 2 ? 8 : 10);
            const pChance = pLvl === 1 ? 0.3 : (pLvl === 2 ? 0.6 : 1.0);

            if (reservedPiece < pCap && Math.random() < pChance) {
                setReservedPiece(prev => prev + 1);
                setReservedPieceGlow(true);
                addFloatingText(2, 2, '🎒 TASCA +1', false, '#818cf8');
                sfx.playBling();
            }
        }

        setIsAnimating(false);
        setIsNextPiecePromoted(false);
        setSessionStats(prev => ({ ...prev, totalMovesMade: prev.totalMovesMade + 1 }));
        processingRef.current = false;
    }, [wormholeAvailable, gameState, blocks, boardAngle, nextPiece, sfx, setIsAnimating, setBlocks, setNextPiece, getNextPieceLocal, getGravityDir, buildGrid, setMovesLeft, processFusionsAndGravity, checkGameState, targetScore, activeGadget, setGadgets, setActiveGadget, setWormholeAvailable, addFloatingText, moveCounter, setMoveCounter, activeRelics, movesLeft, nextPhase]);

    const useDarkMatter = useCallback(() => {
        if (!gadgets.includes('dark_matter')) return;
        sfx.playClick();
        setActiveGadget(activeGadget === 'dark_matter' ? null : 'dark_matter');
    }, [gadgets, sfx, activeGadget, setActiveGadget]);

    const activateDisruptor = useCallback(() => {
        if (!gadgets.includes('disruptor')) return;
        sfx.playClick();
        setActiveGadget(activeGadget === 'disruptor' ? null : 'disruptor');
    }, [gadgets, sfx, activeGadget, setActiveGadget]);

    const useDisruptorOnTarget = useCallback(async (r, c) => {
        if (activeGadget !== 'disruptor') return;
        processingRef.current = true;
        setIsAnimating(true);
        sfx.playCrash();
        vibrate(50);
        triggerShake();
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
        await delay(200);
        let currentBlocks = blocks.filter(b => !b.isDestroyed);
        const currentGrav = getGravityDir(boardAngle);
        const moved = applyGravity(currentBlocks, currentGrav);
        if (moved) {
            setBlocks([...currentBlocks]);
            await delay(350);
        }
        const res = await processFusionsAndGravity(currentBlocks, 0, currentGrav);
        const movesGained = res.movesGained || 0;
        processingRef.current = false;
        setIsAnimating(false);
        checkGameState(currentBlocks, movesLeft + movesGained, boardAngle, targetScore);
    }, [activeGadget, sfx, triggerShake, blocks, setBlocks, setGadgets, setActiveGadget, delay, getGravityDir, boardAngle, applyGravity, processFusionsAndGravity, movesLeft, targetScore, checkGameState]);

    const useUnstableCoreOnTarget = useCallback(async (r, c) => {
        if (activeGadget !== 'unstable_core') return;
        processingRef.current = true;
        setIsAnimating(true);
        sfx.playCrash();
        triggerShake();
        setBlocks(prev => {
            const newBlocks = [...prev];
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    const nr = r + dr, nc = c + dc;
                    const target = newBlocks.find(b => b.r === nr && b.c === nc && !b.isDestroyed);
                    if (target) {
                        if (target.val < 0) {
                            target.val += 1;
                            if (target.val === 0) target.isDestroyed = true;
                        } else if (target.val >= 1 && target.val <= 4) {
                            target.isDestroyed = true;
                        }
                    }
                }
            }
            return newBlocks;
        });
        setGadgetCooldowns(prev => ({ ...prev, unstable_core: 2 }));
        setActiveGadget(null);
        await delay(400);
        let currentBlocks = blocks.filter(b => !b.isDestroyed);
        const currentGrav = getGravityDir(boardAngle);
        await applyGravity(currentBlocks, currentGrav);
        setBlocks([...currentBlocks]);
        const res = await processFusionsAndGravity(currentBlocks, 0, currentGrav);
        processingRef.current = false;
        setIsAnimating(false);
        const movesGained = res.movesGained || 0;
        checkGameState(res.blocks, movesLeft + movesGained, boardAngle, targetScore);
    }, [activeGadget, sfx, triggerShake, blocks, setBlocks, setGadgetCooldowns, setActiveGadget, delay, getGravityDir, boardAngle, applyGravity, processFusionsAndGravity, movesLeft, targetScore, checkGameState]);

    const useWormholeOnTarget = useCallback(async (r, c) => {
        if (activeGadget !== 'wormhole') return;
        const target = blocks.find(b => b.r === r && b.c === c && !b.isDestroyed);
        if (!target) return;
        if (!wormholeSelectionRef.current) {
            wormholeSelectionRef.current = target;
            addFloatingText(c, r, 'SELEZIONATO', false, '#a855f7');
            sfx.playClick();
            return;
        }
        const source = wormholeSelectionRef.current;
        if (source.id === target.id) {
            wormholeSelectionRef.current = null;
            addFloatingText(c, r, 'ANNULLATO', false, '#94a3b8');
            return;
        }
        processingRef.current = true;
        setIsAnimating(true);
        sfx.playPortal();
        const tempR = source.r; const tempC = source.c;
        source.r = target.r; source.c = target.c;
        target.r = tempR; target.c = tempC;
        source.isTeleporting = true; target.isTeleporting = true;
        setBlocks([...blocks]);
        setTimeout(() => {
            source.isTeleporting = false; target.isTeleporting = false;
            setBlocks([...blocks]);
        }, 600);
        setGadgetCooldowns(prev => ({ ...prev, wormhole: 999 }));
        setActiveGadget(null);
        wormholeSelectionRef.current = null;
        await delay(600);
        let currentBlocks = blocks.filter(b => !b.isDestroyed);
        const currentGrav = getGravityDir(boardAngle);
        const res = await processFusionsAndGravity(currentBlocks, 0, currentGrav);
        processingRef.current = false;
        setIsAnimating(false);
        const movesGained = res.movesGained || 0;
        checkGameState(res.blocks, movesLeft + movesGained, boardAngle, targetScore);
    }, [activeGadget, blocks, addFloatingText, sfx, setBlocks, setGadgetCooldowns, setActiveGadget, delay, getGravityDir, boardAngle, processFusionsAndGravity, movesLeft, targetScore, checkGameState]);

    const buyRelic = useCallback((relic) => {
        if (gold >= relic.cost) {
            const maxSlots = calculateMaxRelicSlots(metaUpgrades, activeRelics);
            const canBuy = activeRelics.filter(r => !r.rarity).length < maxSlots || activeRelics.some(r => r.id === relic.id);
            if (!canBuy) return;
            sfx.playClick();
            setGold(g => g - relic.cost);
            setShopOffer(offer => offer.filter(r => r.id !== relic.id));
            setActiveRelics(prev => {
                const owned = prev.find(r => r.id === relic.id);
                if (owned) return prev.map(r => r.id === relic.id ? { ...r, level: (r.level || 1) + 1 } : r);

                // Track Discovery
                setDiscoveredRelics(discovered => {
                    if (discovered.includes(relic.id)) return discovered;
                    return [...discovered, relic.id];
                });

                return [...prev, { ...relic, level: 1 }];
            });
        }
    }, [gold, activeRelics, sfx, setGold, setShopOffer, setActiveRelics, setDiscoveredRelics, maxBlockReached]);

    const sellRelic = useCallback((relic) => {
        if (activeRelics.some(r => r.id === relic.id)) {
            const sellPrice = Math.floor((relic.cost || 100) / 2);
            setGold(g => g + sellPrice);
            sfx.playBuy();
            setActiveRelics(prev => prev.filter(r => r.id !== relic.id));
        }
    }, [activeRelics, setGold, sfx, setActiveRelics]);

    const rerollShop = useCallback(() => {
        if (gold >= rerollCost) {
            sfx.playClick();
            setGold(g => g - rerollCost);
            setRerollCost(prev => prev * 2); // Escalation!
            generateShopOffer();
        }
    }, [gold, rerollCost, setRerollCost, sfx, setGold, generateShopOffer]);

    const isButtonBlocked = useCallback((index) => {
        const grid = buildGrid(blocks);
        const dir = getGravityDir(boardAngle);
        if (dir === 'down') return grid[0][index] !== null;
        if (dir === 'right') return grid[GRID_SIZE - 1 - index][0] !== null;
        if (dir === 'up') return grid[GRID_SIZE - 1][GRID_SIZE - 1 - index] !== null;
        if (dir === 'left') return grid[index][GRID_SIZE - 1] !== null;
        return false;
    }, [buildGrid, blocks, getGravityDir, boardAngle]);

    return {
        startRun,
        nextPhase,
        handleDrop,
        useWormholeDrop,
        useDarkMatter,
        activateDisruptor,
        useDisruptorOnTarget,
        useUnstableCoreOnTarget,
        useWormholeOnTarget,
        buyRelic,
        sellRelic,
        buyGadget: () => { },
        rerollShop,
        isButtonBlocked,

        triggerShake,
        applyGravity,
        delay,
        useActiveArtifact,
        ALL_GADGETS,
        claimRareRelic,
        exchangeReservedPiece: () => {
            if (isAnimating || gameState !== 'playing') return;
            // Entropic anomaly: disable reserve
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
                setHasExchangedThisTurn(true);
                setIsNextPiecePromoted(reservedPieceGlow || pocketLvl === 3); // Only promote if it actually leveled up or was L3(always shiny)
                setReservedPieceGlow(false);
            }
        },
        setManualGravity
    };
};
