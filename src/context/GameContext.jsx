import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef, useLayoutEffect } from 'react';
import { useBoardEvents } from '../hooks/useBoardEvents';
import {
    loadMetaSave,
    saveMetaSave,
    loadStatsSave,
    saveStatsSave,
    loadSettingsSave,
    saveSettingsSave,
    loadActiveRun,
    saveActiveRun,
    clearActiveRun,
    normalizeRunCounters, readActiveRunStatus, DEFAULT_META, DEFAULT_STATS,
} from '../utils/storage';
import { createExpeditionRuntime } from '../engine/expeditionRuntime';
import { createSeededRng, hashSeed, nextSeededState } from '../engine/prng';
import { INITIAL_NAVIGATION, restoreNavigation, precisionRules } from '../engine/navigation';
import { purchaseResearch, restoreRunResearch } from '../engine/research';
import { QUARRY } from '../engine/phaseBoard';
import { reconcileConfigurationProgress, normalizeConfigurationProgress } from '../engine/configurationProgress';
import { createMasteryRun, recordMasteryEvent, reconcileMastery, normalizeMastery, claimMasteryReward, masteryLevel } from '../engine/mastery';
import { canEquipConfiguration, normalizeEquippedConfigurations } from '../engine/coreConfigurations';
import { emptyCorePhaseState } from '../engine/coreEffects';
import { claimDiscovery as claimDiscoveryReward, normalizeClaimedDiscoveries } from '../engine/discoveries';

const GameContext = createContext();
const applyUpdate = (update, value) => typeof update === 'function' ? update(value) : update;

export const useGame = () => useContext(GameContext);

const createEmptySessionStats = () => ({
    maxSingleMoveScore: 0,
    totalBlocksDestroyed: 0,
    totalFusions: 0,
    fusionsByLevel: {},
    totalGoldEarned: 0,
    maxComboReached: 0,
    totalMovesMade: 0,
    maxStreakReached: 0,
});

export const GameProvider = ({ children, sfx, expeditionEnabled=false }) => {
    const initialMeta = useMemo(() => loadMetaSave(), []);
    const initialStats = useMemo(() => loadStatsSave(), []);
    const initialSettings = useMemo(() => loadSettingsSave(), []);

    const [blocks, setBlocks] = useState([]);
    const [phase, setPhase] = useState(1);
    const [score, setScoreState] = useState(0);
    const scoreRef = useRef(0);
    const setScore = useCallback(update => {
        const next = typeof update === 'function' ? update(scoreRef.current) : update;
        scoreRef.current = next;
        setScoreState(next);
    }, []);
    const readScore = useCallback(() => scoreRef.current, []);
    const [navigation, setNavigation] = useState(INITIAL_NAVIGATION);
    const [alternateAnomaly, setAlternateAnomaly] = useState(null);
    const [quarryRoute, setQuarryRoute] = useState(false);
    const [targetScore, setTargetScore] = useState(1000);
    const [movesLeft, setMovesLeft] = useState(25);
    const [gold,setGoldState]=useState(0);
    const goldRef=useRef(0);
    const setGold=useCallback(update=>{const next=applyUpdate(update,goldRef.current);goldRef.current=next;setGoldState(next);},[]);
    const readGold=useCallback(()=>goldRef.current,[]);
    const [boardAngle, setBoardAngle] = useState(0);
    const [movesToGravityShift, setMovesToGravityShift] = useState(5);
    const [nextPiece, setNextPiece] = useState(1);
    const [activeRelics, setActiveRelics] = useState([]);
    const [shopOffer, setShopOffer] = useState([]);
    const [runRelicPool, setRunRelicPool] = useState([]);
    const [legacyResearch, setLegacyResearch] = useState([]);
    const [seenDiscoveries, setSeenDiscoveries] = useState(() => initialMeta.seenDiscoveries || []);
    const [isAlmanacOpen, setIsAlmanacOpen] = useState(false);
    const [isStatsModalOpen, setIsStatsModalOpen] = useState(false);
    const [gameState, setGameState] = useState('menu');
    const [gameOverReason, setGameOverReason] = useState('moves'); // 'moves' | 'grid'
    const [isAnimating, setIsAnimating] = useState(false);
    // Presentation only; durable route intent is persisted independently.
    const [expeditionJump,setExpeditionJump]=useState(null);
    const [isBigBangAnimating, setIsBigBangAnimating] = useState(false);
    const { boardEvents, emitBoardEvent, clearBoardEvents } = useBoardEvents();
    const [screenShake, setScreenShake] = useState(false);
    const [lastEarnedGold, setLastEarnedGold] = useState(0);
    const [reservedPiece, setReservedPiece] = useState(null);
    const [rerollCost, setRerollCost] = useState(10);

    // Seeded Run / Daily Challenge states
    const [runSeed, setRunSeed] = useState('QDROP');
    const [isDailyRun, setIsDailyRun] = useState(false);
    const rngStateRef = useRef(hashSeed('QDROP'));
    // These counters affect gameplay, so they belong to the saved run, not the UI.
    const runCountersRef = useRef(normalizeRunCounters());
    const readRunCounter = useCallback(key => runCountersRef.current[key], []);
    const writeRunCounter = useCallback((key, update) => {
        runCountersRef.current[key] = applyUpdate(update, runCountersRef.current[key]);
    }, []);
    const resetRunCounters = useCallback(() => {
        runCountersRef.current = normalizeRunCounters();
    }, []);
    const copyRunRng = useCallback(() => createSeededRng(rngStateRef.current), []);

    const initRunRng = useCallback((seedStr, explicitState = null) => {
        const cleanSeed = String(seedStr || 'QDROP');
        setRunSeed(cleanSeed);
        rngStateRef.current = explicitState !== null ? (explicitState >>> 0) : hashSeed(cleanSeed);
    }, []);

    const nextRand = useCallback(() => {
        const { value, nextState } = nextSeededState(rngStateRef.current);
        rngStateRef.current = nextState;
        return value;
    }, []);

    // Gadget states
    const [gadgets, setGadgets] = useState(['disruptor', 'dark_matter']);
    const [activeGadget, setActiveGadget] = useState(null);
    const [gadgetCooldowns, setGadgetCooldowns] = useState({});

    // Anomaly states
    const [activeAnomaly, setActiveAnomaly] = useState(null);
    const [moveCounter, setMoveCounter] = useState(0);
    const [wormholeAvailable, setWormholeAvailable] = useState(false);
    const [entropicShieldUsed, setEntropicShieldUsed] = useState(false);
    const [pendingRareDraft, setPendingRareDraft] = useState(null);
    const [baseMoves, setBaseMoves] = useState(25);
    const [pendingAnomaly, setPendingAnomaly] = useState(null);

    // Singularity states
    const [singularityActive, setSingularityActive] = useState(false);
    const [phaseScoreMultiplier, setPhaseScoreMultiplier] = useState(1);

    // Dynamic Relics Trackers
    const [twinDropCounter, setTwinDropCounter] = useState(0);
    const [launchStreak, setLaunchStreak] = useState(0);
    const [maxBlockReached, setMaxBlockReached] = useState(1);
    const [hasExchangedThisTurn, setHasExchangedThisTurn] = useState(false);
    const [isNextPiecePromoted, setIsNextPiecePromoted] = useState(false);
    const [forcedRotation, setForcedRotation] = useState(null);
    const [isChoosingRotation, setIsChoosingRotation] = useState(false);
    const [nextRotationDelta, setNextRotationDelta] = useState(null);
    const [stasisMovesLeft, setStasisMovesLeft] = useState(0);
    const [overdriveMovesLeft, setOverdriveMovesLeft] = useState(0);
    const [totalWallsDestroyed, setTotalWallsDestroyed] = useState(0);
    const [reservedPieceGlow, setReservedPieceGlow] = useState(false);

    // Tutorial States
    const [hasSeenTutorial, setHasSeenTutorial] = useState(() => initialMeta.hasSeenTutorial);
    const [isTutorialActive, setIsTutorialActive] = useState(false);

    // Session & Run Fragment Tracking
    const [runFragmentsEarned, setRunFragmentsEarned] = useState(0);
    const [sessionStats, setSessionStats] = useState(createEmptySessionStats);

    // Dynamic Grid Hazards
    const [gridHazards, setGridHazards] = useState([]);

    // Meta-Progression States
    const [researchWallet, setResearchWallet] = useState(() => ({
        quantumFragments: initialMeta.quantumFragments,
        unlockedRelics: initialMeta.unlockedRelics,
        discoveredRelics: initialMeta.discoveredRelics,
        claimedDiscoveries: initialMeta.claimedDiscoveries,
        coreMastery: initialMeta.coreMastery,
        configurationProgress:initialMeta.configurationProgress,
    }));
    const { quantumFragments, unlockedRelics, discoveredRelics, claimedDiscoveries, coreMastery, configurationProgress } = researchWallet;
    const masteryRunRef = useRef(null);
    const [masteryRun, setMasteryRun] = useState(null);
    const beginMasteryRun = useCallback((coreId, eligible) => {
        const id = globalThis.crypto?.randomUUID?.() || ('run-' + Date.now() + '-' + Math.random().toString(36).slice(2));
        masteryRunRef.current = createMasteryRun(coreId, id, eligible, masteryLevel(coreMastery, coreId));
        setMasteryRun(masteryRunRef.current);
    }, [coreMastery]);
    const recordMastery = useCallback(event => {
        if (!isTutorialActive) masteryRunRef.current = recordMasteryEvent(masteryRunRef.current, event);
    }, [isTutorialActive]);
    const commitMastery = useCallback((snapshot,loadout) => {
        if (!snapshot?.eligible) return;
        setMasteryRun(snapshot);
        setResearchWallet(wallet => {
            const next = reconcileMastery(wallet.coreMastery, snapshot);
            const progress=reconcileConfigurationProgress(wallet.configurationProgress,loadout,snapshot);
            return next===wallet.coreMastery&&progress===wallet.configurationProgress?wallet:{...wallet,coreMastery:next,configurationProgress:progress};
        });
    }, []);
    const claimMastery = useCallback((id, tier) => setResearchWallet(wallet => claimMasteryReward(wallet, id, tier)), []);
    const setCoreMastery = useCallback(value => {
        masteryRunRef.current = null;
        setMasteryRun(null);
        clearActiveRun();
        setIsTutorialActive(false);
        setGameState('menu');
        setResearchWallet(wallet => ({ ...wallet, coreMastery: normalizeMastery(value) }));
    }, []);
    const setConfigurationProgress=useCallback(value=>setResearchWallet(wallet=>({...wallet,configurationProgress:normalizeConfigurationProgress(value)})),[]);
    const [unlockedCores, setUnlockedCores] = useState(() => initialMeta.unlockedCores);
    const [selectedCore, setSelectedCore] = useState(() => initialMeta.selectedCore);
    const [equippedConfigurations, setEquippedConfigurations] = useState(initialMeta.equippedConfigurations);
    const [runLoadout, setRunLoadout] = useState(null);
    const corePhaseRef = useRef(emptyCorePhaseState());
    const readCorePhaseState = useCallback(() => corePhaseRef.current, []);
    const writeCorePhaseState = useCallback(update => { corePhaseRef.current = applyUpdate(update,corePhaseRef.current); }, []);
    const equipConfiguration = useCallback(id => {
        if (gameState !== 'menu' || !canEquipConfiguration({unlockedCores,coreMastery},id)) return false;
        const coreId = id.split(':')[0];
        setEquippedConfigurations(previous => ({...previous,[coreId]:id}));
        return true;
    },[gameState,unlockedCores,coreMastery]);
    const [metaUpgrades, setMetaUpgrades] = useState(() => initialMeta.metaUpgrades);

    // Global Settings
    const [gameSettings, setGameSettings] = useState(() => initialSettings);

    // Global Persistent Records
    const [persistentStats, setPersistentStats] = useState(() => initialStats);
    const [expeditionError,setExpeditionError]=useState(null);
    const expeditionRuntime=useMemo(()=>createExpeditionRuntime({
        storage:{
            getItem:key=>globalThis.localStorage.getItem(key),
            setItem:(key,value)=>globalThis.localStorage.setItem(key,value),
            removeItem:key=>globalThis.localStorage.removeItem(key),
        },
        metaDefaults:DEFAULT_META,statsDefaults:DEFAULT_STATS,
        onError:setExpeditionError,
        onProfile:(meta,stats)=>{
            setResearchWallet(wallet=>({...wallet,quantumFragments:meta.quantumFragments,
                coreMastery:normalizeMastery(meta.coreMastery),configurationProgress:normalizeConfigurationProgress(meta.configurationProgress),
                discoveredRelics:meta.discoveredRelics||[]}));
            setPersistentStats(stats);
        },
    }),[]);
    const expeditionBridge=useMemo(()=>expeditionEnabled?{
        enabled:true,
        readRoute:expeditionRuntime.readRoute,
        canStart:expeditionRuntime.canStart,
        isBlocked:expeditionRuntime.isBlocked,
        beginRun:({seed,enabled})=>expeditionRuntime.beginRun({seed,enabled,runId:masteryRunRef.current?.runId}),
        clearPhase:expeditionRuntime.clearPhase,
        stageEntry:expeditionRuntime.stageEntry,
        adoptEntry:expeditionRuntime.adoptEntry,
        abort:expeditionRuntime.abort,
    }:undefined,[expeditionEnabled,expeditionRuntime]);
    useEffect(()=>{
        if(!expeditionEnabled)return;
        const listener=event=>{if(event.key==='qdrop_active_run'||event.key===null)expeditionRuntime.checkExternalChange();};
        window.addEventListener('storage',listener);
        return ()=>window.removeEventListener('storage',listener);
    },[expeditionEnabled,expeditionRuntime]);

    const setQuantumFragments = useCallback(update => setResearchWallet(wallet => ({
        ...wallet, quantumFragments: applyUpdate(update, wallet.quantumFragments),
    })), []);
    const setDiscoveredRelics = useCallback(update => setResearchWallet(wallet => ({
        ...wallet, discoveredRelics: applyUpdate(update, wallet.discoveredRelics),
    })), []);
    const setUnlockedRelics = useCallback(update => setResearchWallet(wallet => {
        const unlocked = applyUpdate(update, wallet.unlockedRelics);
        return { ...wallet, unlockedRelics: unlocked, discoveredRelics: [...new Set([...wallet.discoveredRelics, ...unlocked])] };
    }), []);
    const unlockResearch = useCallback(id => setResearchWallet(wallet => purchaseResearch(wallet, id)), []);
    const setClaimedDiscoveries = useCallback(value => setResearchWallet(wallet => ({ ...wallet, claimedDiscoveries: normalizeClaimedDiscoveries(value) })), []);
    const claimDiscovery = useCallback(id => setResearchWallet(wallet => claimDiscoveryReward(wallet, persistentStats, id)), [persistentStats]);

    const markDiscoverySeen = useCallback((type) => {
        setSeenDiscoveries((prev) => (prev.includes(type) ? prev : [...prev, type]));
    }, []);

    // Persist Meta-Progression
    useEffect(() => {
        if(expeditionRuntime.readRoute())return;
        saveMetaSave({
            quantumFragments,
            unlockedCores,
            selectedCore,
            equippedConfigurations:normalizeEquippedConfigurations(equippedConfigurations,{unlockedCores,coreMastery}),
            unlockedRelics,
            metaUpgrades,
            discoveredRelics,
            seenDiscoveries,
            claimedDiscoveries,
            coreMastery, configurationProgress,
            hasSeenTutorial,
        });
    }, [quantumFragments, unlockedCores, selectedCore, unlockedRelics, metaUpgrades, discoveredRelics, seenDiscoveries, claimedDiscoveries, coreMastery, configurationProgress, hasSeenTutorial,equippedConfigurations,expeditionRuntime]);

    // Persist Stats
    useEffect(() => {
        if(!expeditionRuntime.readRoute())saveStatsSave(persistentStats);
    }, [persistentStats,expeditionRuntime]);

    // Persist Settings & Sync Audio Volumes
    useEffect(() => {
        saveSettingsSave(gameSettings);
        if (sfx && sfx.updateVolumes) {
            sfx.updateVolumes(
                gameSettings.masterVolume,
                gameSettings.musicVolume,
                gameSettings.sfxVolume
            );
        }
    }, [gameSettings, sfx]);

    const makeRunSnapshot=useCallback(checkpoint=>({
                masteryRun: checkpoint,
                runLoadout,corePhaseState:corePhaseRef.current,
                gameState,
                blocks,
                phase,
                quarryRoute, navigation, alternateAnomaly,
                score,
                targetScore,
                movesLeft,
                baseMoves,
                gold,
                boardAngle,
                movesToGravityShift,
                nextPiece,
                reservedPiece,
                reservedPieceGlow,
                activeRelics,
                shopOffer,
                runRelicPool, legacyResearch,
                gadgets,
                gadgetCooldowns,
                activeAnomaly,
                pendingAnomaly,
                pendingRareDraft,
                moveCounter,
                wormholeAvailable,
                entropicShieldUsed,
                phaseScoreMultiplier,
                twinDropCounter,
                launchStreak,
                maxBlockReached,
                hasExchangedThisTurn,
                isNextPiecePromoted,
                nextRotationDelta,
                forcedRotation,
                stasisMovesLeft,
                overdriveMovesLeft,
                totalWallsDestroyed,
                rerollCost,
                lastEarnedGold,
                gridHazards,
                sessionStats,
                selectedCore:runLoadout?.coreId || selectedCore,
                runFragmentsEarned,
                runSeed,
                isDailyRun,
                rngState: rngStateRef.current,
                runCounters: { ...runCountersRef.current },
            }), [
        gameState, blocks, phase, quarryRoute, navigation, alternateAnomaly, score, targetScore, movesLeft,
        baseMoves, gold, boardAngle, movesToGravityShift, nextPiece, reservedPiece, reservedPieceGlow,
        activeRelics, shopOffer, runRelicPool, legacyResearch, gadgets, gadgetCooldowns, activeAnomaly, pendingAnomaly,
        pendingRareDraft, moveCounter, wormholeAvailable, entropicShieldUsed, phaseScoreMultiplier,
        twinDropCounter, launchStreak, maxBlockReached, hasExchangedThisTurn, isNextPiecePromoted,
        nextRotationDelta, forcedRotation, stasisMovesLeft, overdriveMovesLeft, totalWallsDestroyed, rerollCost,
        lastEarnedGold, gridHazards, sessionStats, selectedCore, runFragmentsEarned, runSeed, isDailyRun, runLoadout
    ]);
    // Expedition commits in a layout effect at a settled render, before the
    // next user event. No legacy autosave or profile write can race the journal.
    useLayoutEffect(()=>{
        if(expeditionEnabled&&gameState==='menu'){
            expeditionRuntime.releaseTerminal();
            return;
        }
        if(!expeditionEnabled||!expeditionRuntime.readRoute()||isTutorialActive||isChoosingRotation||isAnimating||
            !['playing','shop','gameover'].includes(gameState)||expeditionRuntime.isBlocked())return;
        const run=masteryRunRef.current;
        let checkpoint=run?{...run,bestScore:Math.max(run.bestScore,Math.max(0,Math.floor(score)))}:null;
        if(gameState==='gameover'&&checkpoint&&!checkpoint.completed)checkpoint=recordMasteryEvent(checkpoint,{type:'finish',score});
        const result=expeditionRuntime.settle({...makeRunSnapshot(checkpoint),gameOverReason});
        if(result.ok&&!result.pending&&!result.unchanged){
            masteryRunRef.current=checkpoint;
            // Synchronous projection of a durable external-store commit, before input is enabled.
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setMasteryRun(checkpoint);
        }
    },[expeditionEnabled,expeditionRuntime,isTutorialActive,isChoosingRotation,isAnimating,gameState,score,makeRunSnapshot,gameOverReason]);

    // Original Classic persistence path remains passive.
    useEffect(()=>{
        if(expeditionRuntime.readRoute()||isTutorialActive||isChoosingRotation||isAnimating)return;
        if(gameState==='gameover'){
            const run=masteryRunRef.current;
            if(run?.eligible){
                if(run.completed)return;
                const finished=recordMasteryEvent(run,{type:'finish',score});
                if(saveActiveRun({gameState,masteryRun:finished,runLoadout,corePhaseState:corePhaseRef.current})){
                    masteryRunRef.current=finished;
                    commitMastery(finished,runLoadout);
                }
            }else clearActiveRun();
            return;
        }
        if(gameState==='playing'||gameState==='shop'){
            const run=masteryRunRef.current;
            const checkpoint=run?{...run,bestScore:Math.max(run.bestScore,Math.max(0,Math.floor(score)))}:null;
            masteryRunRef.current=checkpoint;
            if(saveActiveRun(makeRunSnapshot(checkpoint)))commitMastery(checkpoint,runLoadout);
        }
    },[expeditionRuntime,isTutorialActive,isChoosingRotation,isAnimating,gameState,score,runLoadout,commitMastery,makeRunSnapshot]);

    const resumeSavedRun = useCallback(() => {
        const status=readActiveRunStatus();
        let snapshot;
        if(status.status==='expedition'&&expeditionEnabled){
            const recovered=expeditionRuntime.restore();
            if(!recovered.ok)return false;
            snapshot=recovered.snapshot;
            setExpeditionError(null);
        }else snapshot=loadActiveRun();
        if (!snapshot) return false;
        setRunLoadout(snapshot.runLoadout);
        setGameOverReason(snapshot.gameOverReason||'moves');
        corePhaseRef.current = snapshot.corePhaseState;
        masteryRunRef.current = snapshot.masteryRun;
        setMasteryRun(snapshot.masteryRun);

        sfx?.init();
        sfx?.playClick();
        initRunRng(snapshot.runSeed || 'QDROP', snapshot.rngState ?? null);
        runCountersRef.current = normalizeRunCounters(snapshot.runCounters);
        setIsDailyRun(Boolean(snapshot.isDailyRun));
        setBlocks(snapshot.blocks || []);
        setPhase(snapshot.phase || 1);
        setQuarryRoute(snapshot.quarryRoute === true && (snapshot.phase === QUARRY.phase ||
            (snapshot.phase === QUARRY.phase - 1 && snapshot.gameState === 'shop')));
        setNavigation(restoreNavigation(snapshot.navigation,precisionRules(snapshot.runLoadout.coreId,snapshot.activeRelics||[],snapshot.runLoadout.configurationId).cooldown));
        setAlternateAnomaly(snapshot.alternateAnomaly || null);
        setScore(snapshot.score || 0);
        setTargetScore(snapshot.targetScore || 1000);
        setMovesLeft(snapshot.movesLeft ?? 25);
        setBaseMoves(snapshot.baseMoves ?? 25);
        setGold(snapshot.gold || 0);
        setBoardAngle(snapshot.boardAngle || 0);
        setMovesToGravityShift(snapshot.movesToGravityShift ?? 5);
        setNextPiece(snapshot.nextPiece ?? 1);
        setReservedPiece(snapshot.reservedPiece ?? null);
        setReservedPieceGlow(Boolean(snapshot.reservedPieceGlow));
        const ownedRelics = snapshot.activeRelics || [];
        setActiveRelics(ownedRelics);
        setDiscoveredRelics(previous => {
            const recovered = ownedRelics.map(relic => relic.id).filter(id => id && !previous.includes(id));
            return recovered.length ? [...new Set([...previous, ...recovered])] : previous;
        });
        setShopOffer(snapshot.shopOffer || []);
        const legacy = restoreRunResearch(snapshot);
        setLegacyResearch(legacy);
        setRunRelicPool([...new Set([...(snapshot.runRelicPool || []), ...legacy])]);
        setGadgets(snapshot.gadgets || ['disruptor', 'dark_matter']);
        setActiveGadget(null);
        setGadgetCooldowns(snapshot.gadgetCooldowns || {});
        setActiveAnomaly(snapshot.activeAnomaly || null);
        setPendingAnomaly(snapshot.pendingAnomaly || null);
        setPendingRareDraft(snapshot.pendingRareDraft || null);
        setMoveCounter(snapshot.moveCounter || 0);
        setWormholeAvailable(Boolean(snapshot.wormholeAvailable));
        setEntropicShieldUsed(Boolean(snapshot.entropicShieldUsed));
        setPhaseScoreMultiplier(snapshot.phaseScoreMultiplier || 1);
        setTwinDropCounter(snapshot.twinDropCounter || 0);
        setLaunchStreak(snapshot.launchStreak || 0);
        setMaxBlockReached(snapshot.maxBlockReached || 1);
        setHasExchangedThisTurn(Boolean(snapshot.hasExchangedThisTurn));
        setIsNextPiecePromoted(Boolean(snapshot.isNextPiecePromoted));
        setNextRotationDelta(snapshot.nextRotationDelta ?? null);
        setForcedRotation(snapshot.forcedRotation ?? null);
        setIsChoosingRotation(false);
        setStasisMovesLeft(snapshot.stasisMovesLeft || 0);
        setOverdriveMovesLeft(snapshot.overdriveMovesLeft || 0);
        setTotalWallsDestroyed(snapshot.totalWallsDestroyed || 0);
        setRerollCost(snapshot.rerollCost || 10);
        setLastEarnedGold(snapshot.lastEarnedGold || 0);
        setGridHazards(snapshot.gridHazards || []);
        setSessionStats(snapshot.sessionStats || createEmptySessionStats());
        // Restoring a run must not change the menu's equipped core.
        setRunFragmentsEarned(snapshot.runFragmentsEarned || 0);
        setIsAnimating(false);
        setIsBigBangAnimating(false);
        setSingularityActive(false);
        clearBoardEvents();
        setGameState(snapshot.gameState);
        return true;
    }, [sfx, initRunRng, clearBoardEvents, setScore, setGold, setDiscoveredRelics,expeditionRuntime,expeditionEnabled]);

    const clearSavedRunState = useCallback(() => {
        clearActiveRun();
    }, []);

    const earnFragments = useCallback((amount) => {
        if(!expeditionRuntime.readRoute())setQuantumFragments((prev) => prev + amount);
        setRunFragmentsEarned((prev) => prev + amount);
    }, [setQuantumFragments,expeditionRuntime]);

    const updatePersistentStats = useCallback((newStats) => {
        if(expeditionRuntime.stageStats(newStats,persistentStats))return;
        setPersistentStats((prev) => ({...prev,...newStats}));
    }, [expeditionRuntime,persistentStats]);

    const unlockCore = useCallback((coreId, cost) => {
        if (quantumFragments >= cost && !unlockedCores.includes(coreId)) {
            setQuantumFragments((prev) => prev - cost);
            setUnlockedCores((prev) => [...prev, coreId]);
            return true;
        }
        return false;
    }, [quantumFragments, unlockedCores, setQuantumFragments]);

    const value = {
        blocks, setBlocks,
        phase, setPhase,
        score, setScore, readScore, quarryRoute, setQuarryRoute, navigation, setNavigation, alternateAnomaly, setAlternateAnomaly,
        targetScore, setTargetScore,
        movesLeft, setMovesLeft,
        gold, setGold,readGold,
        boardAngle, setBoardAngle,
        movesToGravityShift, setMovesToGravityShift,
        nextPiece, setNextPiece,
        reservedPiece, setReservedPiece,
        reservedPieceGlow, setReservedPieceGlow,
        activeRelics, setActiveRelics,
        shopOffer, setShopOffer,
        gameState, setGameState,
        gameOverReason, setGameOverReason,
        isAnimating, setIsAnimating,expeditionJump,setExpeditionJump,
        isBigBangAnimating, setIsBigBangAnimating,
        boardEvents, emitBoardEvent, clearBoardEvents,
        screenShake, setScreenShake,
        lastEarnedGold, setLastEarnedGold,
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
        rerollCost, setRerollCost,
        // Singularity system
        singularityActive, setSingularityActive,
        phaseScoreMultiplier, setPhaseScoreMultiplier,
        sfx,
        // Dynamic Relics
        twinDropCounter, setTwinDropCounter,
        launchStreak, setLaunchStreak,
        maxBlockReached, setMaxBlockReached,
        hasExchangedThisTurn, setHasExchangedThisTurn,
        isNextPiecePromoted, setIsNextPiecePromoted,
        // Meta Progression
        quantumFragments, setQuantumFragments, earnFragments,
        runFragmentsEarned, setRunFragmentsEarned,
        unlockedCores, setUnlockedCores, unlockCore,
        selectedCore:gameState==='menu'?selectedCore:runLoadout?.coreId||selectedCore, setSelectedCore,
        menuCore:selectedCore, equippedConfigurations, setEquippedConfigurations, equipConfiguration,runLoadout,setRunLoadout,readCorePhaseState,writeCorePhaseState,
        unlockedRelics, setUnlockedRelics, unlockResearch,
        metaUpgrades, setMetaUpgrades,
        // Hazard & Discovery System
        gridHazards, setGridHazards,
        seenDiscoveries, setSeenDiscoveries, markDiscoverySeen,
        claimedDiscoveries, setClaimedDiscoveries, claimDiscovery,
        coreMastery, masteryRun, beginMasteryRun, recordMastery, claimMastery, setCoreMastery,configurationProgress,setConfigurationProgress,
        gadgetCooldowns, setGadgetCooldowns,
        // Curated Pool
        runRelicPool, setRunRelicPool, legacyResearch, setLegacyResearch,
        discoveredRelics, setDiscoveredRelics,
        isAlmanacOpen, setIsAlmanacOpen,
        isStatsModalOpen, setIsStatsModalOpen,
        sessionStats, setSessionStats,
        persistentStats, setPersistentStats, updatePersistentStats,
        forcedRotation, setForcedRotation,
        isChoosingRotation, setIsChoosingRotation,
        nextRotationDelta, setNextRotationDelta,
        stasisMovesLeft, setStasisMovesLeft,
        overdriveMovesLeft, setOverdriveMovesLeft,
        totalWallsDestroyed, setTotalWallsDestroyed,
        hasSeenTutorial, setHasSeenTutorial,
        isTutorialActive, setIsTutorialActive,
        gameSettings, setGameSettings,
        // Seed & Daily Challenge
        runSeed, setRunSeed, isDailyRun, setIsDailyRun, initRunRng, nextRand, copyRunRng,
        // Active Run Persistence
        resumeSavedRun, clearSavedRunState,
        expeditionBridge,expeditionError,expeditionEnabled,runRoute:expeditionRuntime.readRoute(),
        readRunCounter, writeRunCounter, resetRunCounters,
    };

    return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
};
