import React, { createContext, useContext, useState, useEffect } from 'react';

const GameContext = createContext();

export const useGame = () => useContext(GameContext);

export const GameProvider = ({ children, sfx }) => {
    const [blocks, setBlocks] = useState([]);
    const [phase, setPhase] = useState(1);
    const [score, setScore] = useState(0);
    const [targetScore, setTargetScore] = useState(1000);
    const [movesLeft, setMovesLeft] = useState(25);
    const [gold, setGold] = useState(0);
    const [boardAngle, setBoardAngle] = useState(0);
    const [movesToGravityShift, setMovesToGravityShift] = useState(5);
    const [nextPiece, setNextPiece] = useState(1);
    const [activeRelics, setActiveRelics] = useState([]);
    const [shopOffer, setShopOffer] = useState([]);
    const [runRelicPool, setRunRelicPool] = useState([]); // Array of IDs available this run
    const [discoveredRelics, setDiscoveredRelics] = useState([]); // Array of discovered relic IDs
    const [isAlmanacOpen, setIsAlmanacOpen] = useState(false);
    const [isStatsModalOpen, setIsStatsModalOpen] = useState(false);
    const [gameState, setGameState] = useState('menu');
    const [isAnimating, setIsAnimating] = useState(false);
    const [isBigBangAnimating, setIsBigBangAnimating] = useState(false);
    const [floatingTexts, setFloatingTexts] = useState([]);
    const [screenShake, setScreenShake] = useState(false);
    const [lastEarnedGold, setLastEarnedGold] = useState(0);
    const [reservedPiece, setReservedPiece] = useState(null);
    const [rerollCost, setRerollCost] = useState(10); // Escalating Shop Reroll Cost

    // Gadget states
    const [gadgets, setGadgets] = useState(['disruptor', 'dark_matter']);
    const [activeGadget, setActiveGadget] = useState(null);
    const [gadgetCooldowns, setGadgetCooldowns] = useState({}); // { id: currentCooldown }
    const [previousTurnState, setPreviousTurnState] = useState(null);

    // Anomaly states
    const [activeAnomaly, setActiveAnomaly] = useState(null);         // Current anomaly object or null
    const [moveCounter, setMoveCounter] = useState(0);                // For Temporal Echo (every 4th free)
    const [wormholeAvailable, setWormholeAvailable] = useState(false); // For Wormhole relic
    const [entropicShieldUsed, setEntropicShieldUsed] = useState(false); // Entropic Shield (once per run)
    const [pendingRareDraft, setPendingRareDraft] = useState(null);   // {choices: [relic1, relic2]} after boss
    const [baseMoves, setBaseMoves] = useState(25);
    const [pendingAnomaly, setPendingAnomaly] = useState(null);       // Pre-selected anomaly for next phase (shown in shop preview)

    // Singularity states
    const [singularityActive, setSingularityActive] = useState(false);   // Overlay trigger
    const [phaseScoreMultiplier, setPhaseScoreMultiplier] = useState(1); // 1x default, 2x after singularity

    // Dynamic Relics Trackers
    const [twinDropCounter, setTwinDropCounter] = useState(0);
    const [launchStreak, setLaunchStreak] = useState(0);
    const [maxBlockReached, setMaxBlockReached] = useState(1);
    const [hasExchangedThisTurn, setHasExchangedThisTurn] = useState(false);
    const [isNextPiecePromoted, setIsNextPiecePromoted] = useState(false);
    const [forcedRotation, setForcedRotation] = useState(null); // 'cw', 'ccw'
    const [isChoosingRotation, setIsChoosingRotation] = useState(false);
    const [nextRotationDelta, setNextRotationDelta] = useState(null);
    const [stasisMovesLeft, setStasisMovesLeft] = useState(0);
    const [totalWallsDestroyed, setTotalWallsDestroyed] = useState(0);
    const [reservedPieceGlow, setReservedPieceGlow] = useState(false);

    // Tutorial States
    const [hasSeenTutorial, setHasSeenTutorial] = useState(false);
    const [isTutorialActive, setIsTutorialActive] = useState(false);

    const [sessionStats, setSessionStats] = useState({
        maxSingleMoveScore: 0,
        totalBlocksDestroyed: 0,
        totalFusions: 0,
        fusionsByLevel: {}, // { [val]: count }
        totalGoldEarned: 0,
        maxComboReached: 0,
        totalMovesMade: 0,
        maxStreakReached: 0
    });

    // ⚠️ DYNAMIC GRID HAZARDS
    const [gridHazards, setGridHazards] = useState([]); // [{id, type, r, c, duration}]

    // 🧬 META-PROGRESSION STATES
    const [quantumFragments, setQuantumFragments] = useState(0);
    const [unlockedCores, setUnlockedCores] = useState(['core_standard']);
    const [selectedCore, setSelectedCore] = useState('core_standard');
    const [unlockedRelics, setUnlockedRelics] = useState([]); // IDs of Meta-Shop unlocked relics
    const [metaUpgrades, setMetaUpgrades] = useState({ shopSlots: 3, startingGoldLevel: 0, gadgetSlots: 2, relicSlots: 4 });

    // ⚙️ GLOBAL SETTINGS
    const [gameSettings, setGameSettings] = useState({
        masterVolume: 1.0,
        musicVolume: 0.6,
        sfxVolume: 1.0,
        vfxEnabled: true,
        screenShakeEnabled: true,
        language: 'it'
    });
    
    // 🏆 GLOBAL PERSISTENT RECORDS
    const [persistentStats, setPersistentStats] = useState({
        bestScore: 0,
        bestPhase: 0,
        totalPoints: 0,
        totalFusions: 0,
        totalWallsDestroyed: 0,
        totalRuns: 0,
        maxCombo: 0,
        maxMerge: 0
    });

    const isLoaded = React.useRef(false);

    // Load Meta-Progression from LocalStorage on mount
    useEffect(() => {
        const savedMeta = localStorage.getItem('qdrop_meta_save');
        if (savedMeta) {
            try {
                const parsed = JSON.parse(savedMeta);
                if (parsed.quantumFragments !== undefined) setQuantumFragments(parsed.quantumFragments);
                if (parsed.unlockedCores) setUnlockedCores(parsed.unlockedCores);
                if (parsed.selectedCore) setSelectedCore(parsed.selectedCore);
                if (parsed.unlockedRelics) setUnlockedRelics(parsed.unlockedRelics);
                if (parsed.metaUpgrades) setMetaUpgrades(parsed.metaUpgrades);
                if (parsed.discoveredRelics) setDiscoveredRelics(parsed.discoveredRelics);
                if (parsed.hasSeenTutorial !== undefined) setHasSeenTutorial(parsed.hasSeenTutorial);
            } catch (e) {
                console.error("Failed to load meta progression", e);
            }
        }

        const savedStats = localStorage.getItem('qdrop_stats_save');
        if (savedStats) {
            try {
                const parsedStats = JSON.parse(savedStats);
                setPersistentStats(prev => ({ ...prev, ...parsedStats }));
            } catch (e) {
                console.error("Failed to load global stats", e);
            }
        }
        
        const savedSettings = localStorage.getItem('qdrop_settings_save');
        if (savedSettings) {
            try {
                const parsedSettings = JSON.parse(savedSettings);
                setGameSettings(prev => ({ ...prev, ...parsedSettings }));
            } catch (e) {
                console.error("Failed to load settings", e);
            }
        }

        isLoaded.current = true;
    }, []);

    // Save Meta-Progression whenever it changes
    useEffect(() => {
        if (!isLoaded.current) return;

        const metaState = {
            quantumFragments,
            unlockedCores,
            selectedCore,
            unlockedRelics,
            metaUpgrades,
            discoveredRelics,
            hasSeenTutorial
        };
        localStorage.setItem('qdrop_meta_save', JSON.stringify(metaState));
    }, [quantumFragments, unlockedCores, selectedCore, unlockedRelics, metaUpgrades, discoveredRelics, hasSeenTutorial]);

    // Save Stats whenever they change
    useEffect(() => {
        if (!isLoaded.current) return;
        localStorage.setItem('qdrop_stats_save', JSON.stringify(persistentStats));
    }, [persistentStats]);

    // 🏆 AUTO-DISCOVERY SYNC: Any Meta-Unlock is automatically Discovered
    useEffect(() => {
        if (!isLoaded.current || unlockedRelics.length === 0) return;
        
        setDiscoveredRelics(prev => {
            let changed = false;
            const newDiscovered = [...prev];
            unlockedRelics.forEach(id => {
                if (!newDiscovered.includes(id)) {
                    newDiscovered.push(id);
                    changed = true;
                }
            });
            return changed ? newDiscovered : prev;
        });
    }, [unlockedRelics]);

    // Save Settings whenever they change and push volumes to SoundEngine
    useEffect(() => {
        if (!isLoaded.current) return;
        localStorage.setItem('qdrop_settings_save', JSON.stringify(gameSettings));
        
        if (sfx && sfx.updateVolumes) {
            sfx.updateVolumes(
                gameSettings.masterVolume, 
                gameSettings.musicVolume, 
                gameSettings.sfxVolume
            );
        }
    }, [gameSettings, sfx]);

    const earnFragments = (amount) => {
        setQuantumFragments(prev => prev + amount);
    };

    const updatePersistentStats = (newStats) => {
        setPersistentStats(prev => ({
            ...prev,
            ...newStats
        }));
    };

    const unlockCore = (coreId, cost) => {
        if (quantumFragments >= cost && !unlockedCores.includes(coreId)) {
            setQuantumFragments(prev => prev - cost);
            setUnlockedCores(prev => [...prev, coreId]);
            return true;
        }
        return false;
    };

    const value = {
        blocks, setBlocks,
        phase, setPhase,
        score, setScore,
        targetScore, setTargetScore,
        movesLeft, setMovesLeft,
        gold, setGold,
        boardAngle, setBoardAngle,
        movesToGravityShift, setMovesToGravityShift,
        nextPiece, setNextPiece,
        reservedPiece, setReservedPiece,
        reservedPieceGlow, setReservedPieceGlow,
        activeRelics, setActiveRelics,
        shopOffer, setShopOffer,
        gameState, setGameState,
        isAnimating, setIsAnimating,
        isBigBangAnimating, setIsBigBangAnimating,
        floatingTexts, setFloatingTexts,
        screenShake, setScreenShake,
        lastEarnedGold, setLastEarnedGold,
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
        unlockedCores, setUnlockedCores, unlockCore,
        selectedCore, setSelectedCore,
        unlockedRelics, setUnlockedRelics,
        metaUpgrades, setMetaUpgrades,
        // Hazard System
        gridHazards, setGridHazards,
        gadgetCooldowns, setGadgetCooldowns,
        // Curated Pool
        runRelicPool, setRunRelicPool,
        discoveredRelics, setDiscoveredRelics,
        isAlmanacOpen, setIsAlmanacOpen,
        isStatsModalOpen, setIsStatsModalOpen,
        sessionStats, setSessionStats,
        persistentStats, setPersistentStats, updatePersistentStats,
        forcedRotation, setForcedRotation,
        isChoosingRotation, setIsChoosingRotation,
        nextRotationDelta, setNextRotationDelta,
        stasisMovesLeft, setStasisMovesLeft,
        totalWallsDestroyed, setTotalWallsDestroyed,
        hasSeenTutorial, setHasSeenTutorial,
        isTutorialActive, setIsTutorialActive,
        gameSettings, setGameSettings
    };

    return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
};
