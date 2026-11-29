import React from 'react';
import { createPortal } from 'react-dom';
import { useGame } from '../../context/GameContext';
import { motion, AnimatePresence } from 'framer-motion';
import { COLORS, BLOCK_GLOW, formatCompactNumber, getRelicDescriptions, calculateStreakMultiplier, calculateCurrentMultipliers, calculateMaxRelicSlots } from '../../utils/constants';
import { useGameEngine } from '../../hooks/useGameEngine';
import { BookOpen, Library, Settings, BarChart2, Flame, Sparkles, Zap, Hourglass, Compass, ArrowUp, ArrowLeft, ArrowRight, ArrowDown } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import CountUp from 'react-countup';
import RelicIcon from '../ui/RelicIcon';
import { EntityVisual } from '../ui/EntitySvgArtwork';
import StatsModal from '../ui/StatsModal';
import SettingsModal from '../ui/SettingsModal';

const GameHUD = ({ onOpenRules }) => {
    const {
        phase, score, targetScore, movesLeft, nextPiece, reservedPiece, reservedPieceGlow, movesToGravityShift, activeRelics, activeGadget, activeAnomaly, phaseScoreMultiplier, setGameState, twinDropCounter, gadgetCooldowns, launchStreak, metaUpgrades, setIsAlmanacOpen,
        nextRotationDelta, forcedRotation, setForcedRotation, isChoosingRotation, isNextPiecePromoted,
        isStatsModalOpen, setIsStatsModalOpen,
        totalWallsDestroyed, blocks, gold, stasisMovesLeft, overdriveMovesLeft
    } = useGame();
    const { exchangeReservedPiece, triggerActiveArtifact, ALL_GADGETS, setManualGravity } = useGameEngine();
    const { t } = useTranslation();

    const currentMultipliers = React.useMemo(
        () => calculateCurrentMultipliers(activeRelics, activeAnomaly, launchStreak, phaseScoreMultiplier, movesLeft, gold, totalWallsDestroyed, blocks.length),
        [activeRelics, activeAnomaly, launchStreak, phaseScoreMultiplier, movesLeft, gold, totalWallsDestroyed, blocks.length]
    );

    const timeWarpRelic = activeRelics.find(r => r.id === 'time_warp');
    const timeWarpLvl = timeWarpRelic ? (timeWarpRelic.level || 1) : 0;

    let maxShift = 5;
    if (timeWarpLvl > 0) maxShift = timeWarpLvl >= 2 ? 8 : 6;
    if (activeAnomaly?.id === 'kinetic' && timeWarpLvl < 3) maxShift = 2;
    const progress = Math.min(100, (score / targetScore) * 100);
    const movesColor = movesLeft <= 3 ? 'text-red-400' : movesLeft <= 7 ? 'text-amber-400' : 'text-cyan-400';
    const movesGlow = movesLeft <= 3 ? 'rgba(239,68,68,0.6)' : movesLeft <= 7 ? 'rgba(245,158,11,0.4)' : 'rgba(6,182,212,0.5)';

    // Twin Drop Logic
    const twinRelic = activeRelics.find(r => r.id === 'twin_drop');
    const twinThreshold = twinRelic ? (twinRelic.level >= 2 ? 3 : 5) : 5;
    const isTwinReady = activeRelics.some(r => r.id === 'twin_drop') && twinDropCounter === (twinThreshold - 1);
    const showTwinProgress = activeRelics.some(r => r.id === 'twin_drop') && !isTwinReady;

    const giroscopioRelic = activeRelics.find(r => r.id === 'giroscopio');
    const giroLvl = giroscopioRelic?.level || 0;

    const [showSettings, setShowSettings] = React.useState(false);

    // Long-press tooltip state
    const [tooltip, setTooltip] = React.useState(null); // { type: 'relic'|'anomaly', data: {...} }
    const pressTimer = React.useRef(null);

    const startPress = (type, data) => {
        pressTimer.current = setTimeout(() => {
            setTooltip({ type, data });
        }, 300);
    };
    const endPress = () => {
        clearTimeout(pressTimer.current);
    };
    const dismissTooltip = () => setTooltip(null);

    return (
        <div className="w-full max-w-[420px] flex flex-col gap-2 mb-2 z-10 px-4">

            {/* ── TOP ROW: COMPACT AAA DESIGN ── */}
            <div className="flex justify-between items-end w-full px-1">
                {/* Score & Phase */}
                <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap multipliers-indicator">
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[8px] font-black text-cyan-400 uppercase tracking-tighter border border-cyan-500/20 phase-indicator">{t('ui.phase', 'Fase')} {phase}</span>
                        {launchStreak > 0 && (
                            <div className="flex items-center gap-1 px-1.5 py-0.5 bg-orange-500/10 border border-orange-500/30 rounded-full">
                                <Flame size={10} className="text-orange-400 animate-pulse" />
                                <span className="text-[9px] font-black text-orange-400">
                                    {calculateStreakMultiplier(launchStreak, activeRelics).toFixed(2)}x
                                </span>
                            </div>
                        )}
                        {phaseScoreMultiplier > 1 && (
                            <div className="flex items-center gap-1 px-1.5 py-0.5 bg-amber-400/10 border border-amber-400/30 rounded-full">
                                <Sparkles size={10} className="text-amber-400 animate-pulse" />
                                <span className="text-[9px] font-black text-amber-400">x{phaseScoreMultiplier}</span>
                            </div>
                        )}
                        {currentMultipliers.total > 1 && (
                            <div className="flex items-center gap-1 px-1.5 py-0.5 bg-cyan-400/10 border border-cyan-400/30 rounded-full">
                                <Zap size={10} className="text-cyan-400" />
                                <span className="text-[9px] font-black text-cyan-400">
                                    x{currentMultipliers.total.toFixed(2)}
                                </span>
                            </div>
                        )}
                        {stasisMovesLeft > 0 && (
                            <div className="flex items-center gap-1 px-1.5 py-0.5 bg-amber-500/15 border border-amber-400/40 rounded-full">
                                <Hourglass size={10} className="text-amber-300" />
                                <span className="text-[9px] font-black text-amber-300">{stasisMovesLeft}</span>
                            </div>
                        )}
                        {overdriveMovesLeft > 0 && (
                            <div className="flex items-center gap-1 px-1.5 py-0.5 bg-yellow-400/15 border border-yellow-300/40 rounded-full">
                                <Zap size={10} className="text-yellow-300 animate-pulse" />
                                <span className="text-[9px] font-black text-yellow-300">OD {overdriveMovesLeft}</span>
                            </div>
                        )}
                    </div>

                    <div className="flex items-baseline gap-1 mt-0.5">
                        <motion.span
                            key={score}
                            initial={{ y: 5, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            className="text-2xl font-black text-white leading-none tracking-tight score-indicator"
                            style={{ textShadow: '0 2px 10px rgba(0,0,0,0.5)' }}
                        >
                            <CountUp end={score} preserveValue duration={0.4} separator="," formattingFn={formatCompactNumber} />
                        </motion.span>
                        <span className="text-[10px] font-bold text-slate-500 target-score-indicator">/ {formatCompactNumber(targetScore)}</span>
                    </div>
                </div>

                {/* Right: Moves & Icons */}
                <div className="flex flex-col items-end gap-1">
                    <div className="flex items-center gap-0.5">
                        <button onClick={() => (onOpenRules ? onOpenRules() : setGameState('rules'))} className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-300 active:scale-90 transition-all"><BookOpen size={13} /></button>
                        <button onClick={() => setShowSettings(true)} className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-300 active:scale-90 transition-all">
                            <Settings size={13} />
                        </button>
                    </div>
                    <div className="flex items-center gap-1">
                        <span className="text-[8px] font-black text-slate-500 uppercase tracking-tighter">{t('ui.moves', 'Mosse')}</span>
                        <motion.span
                            key={movesLeft}
                            className={`text-2xl font-black leading-none moves-indicator ${movesColor}`}
                            style={{ textShadow: `0 0 12px ${movesGlow}` }}
                        >
                            {movesLeft}
                        </motion.span>
                    </div>
                </div>
            </div>

            {/* ── PROGRESS BAR ── */}
            <div className="w-full h-1.5 bg-slate-900/80 rounded-full overflow-hidden border border-white/5 relative score-progress">
                <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    transition={{ type: "spring", stiffness: 100, damping: 20 }}
                    className="h-full rounded-full relative"
                    style={{
                        background: 'linear-gradient(90deg, #06b6d4, #3b82f6, #8b5cf6)',
                        boxShadow: '0 0 12px rgba(6,182,212,0.5), 0 0 4px rgba(6,182,212,0.8)'
                    }}
                >
                    <div className="absolute inset-0 rounded-full overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                            style={{ animation: 'shimmer 2s ease-in-out infinite', width: '200%' }} />
                    </div>
                </motion.div>
            </div>

            {/* ── ACTIVE RELICS TRAY ── */}
            <div className="w-full mt-0.5 max-w-full">
                <div className="flex items-center rounded-2xl bg-slate-900/40 border border-white/5 shadow-2xl backdrop-blur-md overflow-hidden pl-2.5 pr-1 py-1">
                    {/* Fixed Left Section (Slot Counter + Almanac) */}
                    <div className="flex items-center flex-shrink-0 mr-1.5 h-full">
                        <div className="flex flex-col items-center justify-center pr-2 mr-1 border-r border-white/10 h-7 relic-slots-indicator">
                            <span className="text-[6px] font-black text-slate-500 uppercase tracking-tighter">Slot</span>
                            <span className="text-[10px] font-black text-cyan-400 leading-none">
                                {activeRelics.filter(r => !r.rarity).length}/{calculateMaxRelicSlots(metaUpgrades, activeRelics)}
                            </span>
                        </div>
                        <button
                            onClick={() => setIsAlmanacOpen(true)}
                            className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 active:scale-90 transition-transform flex-shrink-0 almanac-button"
                        >
                            <Library size={14} />
                        </button>
                        <button
                            onClick={() => setIsStatsModalOpen(true)}
                            className="w-7 h-7 rounded-lg bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 active:scale-90 transition-transform flex-shrink-0 ml-1.5 stats-button"
                        >
                            <BarChart2 size={14} />
                        </button>
                    </div>

                    {/* Scrollable Relics Container */}
                    <div className="flex-1 overflow-x-auto hide-scrollbar scroll-smooth flex items-center gap-1.5 min-w-0 pr-2">
                        {activeRelics.map((relic) => {
                            const isMany = activeRelics.length > 8;
                            return (
                                <button
                                    key={relic.id}
                                    onTouchStart={() => startPress('relic', relic)}
                                    onTouchEnd={endPress}
                                    onMouseDown={() => startPress('relic', relic)}
                                    onMouseUp={endPress}
                                    onMouseLeave={endPress}
                                    className={`${isMany ? 'min-w-[22px] h-[22px]' : 'min-w-[26px] h-[26px]'} rounded-lg flex items-center justify-center text-sm bg-white/5 active:bg-white/10 transition-all border border-white/5 relative shadow-sm flex-shrink-0`}
                                >
                                    <div className="absolute inset-0 bg-gradient-to-tr from-white/10 to-transparent pointer-events-none rounded-lg" />
                                    <RelicIcon id={relic.id} size={isMany ? 12 : 14} />
                                    <div className={`absolute -bottom-1 -right-1 ${(relic.level || 1) === 3 ? 'bg-amber-400 text-slate-900 ring-1 ring-amber-200' : 'bg-slate-800 text-white border border-white/10'} text-[6px] font-black rounded-[2px] px-[2.5px] py-[1px] leading-none shadow-sm z-20`}>
                                        {relic.level || 1}
                                    </div>
                                </button>
                            );
                        })}

                        {/* Anomaly badge appended to the scrolling list */}
                        {activeAnomaly && (
                            <button
                                onTouchStart={() => startPress('anomaly', activeAnomaly)}
                                onTouchEnd={endPress}
                                onMouseDown={() => startPress('anomaly', activeAnomaly)}
                                onMouseUp={endPress}
                                onMouseLeave={endPress}
                                className="ml-0.5 flex items-center gap-1.5 px-2 py-1 rounded-lg bg-red-950/40 border border-red-500/30 active:bg-red-950/60 transition-all flex-shrink-0"
                            >
                                <span className="w-3.5 h-3.5 shrink-0 flex items-center justify-center"><EntityVisual id={activeAnomaly.id} /></span>
                                <span className="text-[7px] font-black text-red-400 uppercase tracking-tighter whitespace-nowrap">{t(`anomaly.${activeAnomaly.id}.name`, activeAnomaly.name)}</span>
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* ── ACTIVE ARTEFACTS (RELICS) TOOLBAR ── */}
            {activeRelics.filter(r => r.rarity === 'rare' && r.type === 'active').length > 0 && (
                <div className="w-full flex overflow-x-auto hide-scrollbar scroll-smooth gap-3 py-1 px-1">
                    <div className="flex items-center gap-3 w-max mx-auto px-1">
                        {activeRelics.filter(r => r.rarity === 'rare' && r.type === 'active').map((artifact, idx) => {
                            const gId = artifact.id;
                            const isOnCooldown = (gadgetCooldowns[gId] > 0);
                            const isTargeting = (activeGadget === gId);

                            return (
                                <motion.button
                                    key={`${gId}-${idx}`}
                                    whileHover={{ scale: isOnCooldown ? 1 : 1.05 }}
                                    whileTap={{ scale: isOnCooldown ? 1 : 0.9 }}
                                    onClick={() => !isOnCooldown && triggerActiveArtifact(gId)}
                                    className={`relative w-10 h-10 rounded-xl flex items-center justify-center transition-all flex-shrink-0 ${isOnCooldown
                                        ? 'bg-slate-800/40 grayscale opacity-50 cursor-not-allowed border-slate-700'
                                        : isTargeting
                                            ? 'bg-amber-500 shadow-[0_0_20px_rgba(245,158,11,0.5)] ring-2 ring-white border-white'
                                            : `bg-gradient-to-br ${artifact.color} shadow-lg border-b-4 border-black/30 hover:shadow-xl`
                                        }`}
                                >
                                    <div className="z-10 w-7 h-7 flex items-center justify-center drop-shadow-md">
                                        <RelicIcon id={gId} />
                                    </div>

                                    {isOnCooldown && (
                                        <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-xl z-20">
                                            <span className="text-[9px] font-black text-white px-1 py-0.5 bg-black/60 rounded-md">
                                                {gadgetCooldowns[gId] > 100 ? t('ui.phase_lock', 'FASE') : gadgetCooldowns[gId]}
                                            </span>
                                        </div>
                                    )}

                                    {!isOnCooldown && !isTargeting && (
                                        <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-cyan-400 rounded-full animate-pulse shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
                                    )}
                                </motion.button>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* ── FLOATING TOOLTIP POPUP (portal to body) ── */}
            {createPortal(
                <AnimatePresence>
                    {tooltip && (
                        <motion.div
                            key="tooltip-overlay"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.12 }}
                            className="fixed inset-0 z-[100] flex items-center justify-center"
                            onClick={dismissTooltip}
                            onTouchEnd={dismissTooltip}
                        >
                            {/* Backdrop */}
                            <div className="absolute inset-0 bg-black/40" />

                            {/* Popup card */}
                            <motion.div
                                initial={{ scale: 0.85, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0.85, opacity: 0 }}
                                transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                                className="relative z-10 mx-6 px-5 py-4 rounded-2xl border max-w-[300px] text-center"
                                style={{
                                    background: tooltip.type === 'anomaly'
                                        ? 'linear-gradient(180deg, rgba(30,10,10,0.97), rgba(15,5,5,0.98))'
                                        : 'linear-gradient(180deg, rgba(15,23,42,0.97), rgba(10,15,30,0.98))',
                                    borderColor: tooltip.type === 'anomaly' ? 'rgba(239,68,68,0.3)' : 'rgba(251,191,36,0.2)',
                                    boxShadow: tooltip.type === 'anomaly'
                                        ? '0 12px 40px rgba(239,68,68,0.2)'
                                        : '0 12px 40px rgba(0,0,0,0.5)',
                                }}
                                onClick={(e) => e.stopPropagation()}
                            >
                                <div className="w-16 h-16 mx-auto mb-2 relative flex items-center justify-center rounded-xl bg-black/40 border border-white/10 shadow-inner p-1.5">
                                    {tooltip.type === 'relic' ? (
                                        <RelicIcon id={tooltip.data.id} level={tooltip.data.level} className="w-full h-full" />
                                    ) : (
                                        <EntityVisual id={tooltip.data.id} className="w-full h-full drop-shadow-[0_0_12px_rgba(239,68,68,0.75)]" />
                                    )}
                                </div>
                                <h3 className={`text-sm font-black uppercase tracking-wider mb-1 ${tooltip.type === 'anomaly' ? 'text-red-400' : 'text-amber-400'
                                    }`}>
                                    {tooltip.type === 'relic'
                                        ? t(`relic.${tooltip.data.id}.name`, tooltip.data.name)
                                        : t(`anomaly.${tooltip.data.id}.name`, tooltip.data.name)}
                                </h3>
                                {tooltip.type === 'relic' ? (
                                    <div className="flex flex-col gap-2 mt-1">
                                        {getRelicDescriptions(tooltip.data).map((lvl) => (
                                            <div key={lvl.level} className="text-[11px] text-left leading-relaxed">
                                                <span className={`font-black mr-1 ${lvl.level === tooltip.data.level ? 'text-amber-400' : 'text-slate-500'}`}>
                                                    LV.{lvl.level}:
                                                </span>
                                                <span className={lvl.level === tooltip.data.level ? 'text-slate-200' : 'text-slate-500'}>
                                                    {t(`relic.${tooltip.data.id}.desc${lvl.level === 1 ? '' : `L${lvl.level}`}`, lvl.text)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-[11px] text-slate-400 leading-relaxed">
                                        {t(`anomaly.${tooltip.data.id}.desc`, tooltip.data.desc)}
                                    </p>
                                )}
                                {tooltip.data.rarity === 'rare' && (
                                    <span className="inline-flex items-center gap-1 text-[9px] font-bold text-fuchsia-400 uppercase tracking-widest mt-1.5">
                                        <Sparkles size={10} /> {t('hud.legendary_relic', 'Reliquia Leggendaria')}
                                    </span>
                                )}
                                {tooltip.data.tier && (
                                    <span className={`text-[9px] font-bold uppercase tracking-widest mt-1.5 block ${tooltip.data.tier === 1 ? 'text-emerald-400' : tooltip.data.tier === 2 ? 'text-blue-400' : 'text-fuchsia-400'}`}>
                                        {tooltip.data.tier === 1 ? t('hud.tier1', 'T1 Comune') : tooltip.data.tier === 2 ? t('hud.tier2', 'T2 Avanzata') : t('hud.tier3', 'T3 Epica')}
                                    </span>
                                )}
                                <p className="text-[8px] text-slate-600 mt-2">{t('hud.tap_to_close', 'Tocca per chiudere')}</p>
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>,
                document.body
            )}

            {/* ── MIDDLE ROW: NEXT, RESERVE, ROTATION ── */}
            <div className="flex justify-between items-stretch w-full gap-2">

                {/* Next Piece */}
                <div className={`flex flex-col items-center justify-center flex-1 min-w-0 py-2 px-2 transition-all duration-500 hud-glass relative next-piece-indicator ${isTwinReady ? 'ring-2 ring-pink-500/50 shadow-[0_0_15px_rgba(236,72,153,0.3)]' : ''}`}>
                    <span className="text-[8px] font-bold text-slate-500 uppercase tracking-[0.1em] mb-1.5 flex items-center gap-1">
                        {t('hud.next', 'Prossimo')}
                        {isTwinReady && (
                            <motion.span
                                animate={{ y: [0, -2, 0] }}
                                transition={{ repeat: Infinity, duration: 1 }}
                                className="text-[10px] text-pink-400 font-black"
                            >
                                x2
                            </motion.span>
                        )}
                        {showTwinProgress && (
                            <span className="text-[7px] text-slate-400 font-medium lowercase">
                                ({twinDropCounter + 1}/{twinThreshold})
                            </span>
                        )}
                    </span>
                    {(() => {
                        const isBoosted = isTwinReady && twinRelic?.level === 3 && nextPiece > 0 && activeGadget !== 'dark_matter';
                        const displayedVal = isBoosted ? nextPiece + 1 : nextPiece;
                        const isJoker = nextPiece === 0 || activeGadget === 'dark_matter';

                        return (
                            <motion.div
                                key={activeGadget === 'dark_matter' ? 'joker' : displayedVal}
                                initial={{ rotate: -90, scale: 0, opacity: 0 }}
                                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                                transition={{ type: "spring", stiffness: 400, damping: 15 }}
                                className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg font-black ${isJoker ? 'bg-slate-900 text-fuchsia-400 border border-fuchsia-500/50' : COLORS[displayedVal]} glossy-block relative z-10 ${isBoosted ? 'ring-2 ring-white animate-pulse' : ''} ${isNextPiecePromoted ? 'shiny-promotion' : ''}`}
                                style={isJoker
                                    ? { boxShadow: `0 8px 20px rgba(0,0,0,0.5), inset 0 0 10px rgba(232,121,249,0.3), 0 0 15px rgba(232,121,249,0.5)` }
                                    : { boxShadow: `0 8px 20px rgba(0,0,0,0.5), 0 0 20px ${BLOCK_GLOW[displayedVal]}` }
                                }
                            >
                                {activeAnomaly?.id === 'entropic'
                                    ? '???'
                                    : isJoker ? <EntityVisual id="dark_matter" className="w-7 h-7" /> : displayedVal
                                }
                                {isBoosted && (
                                    <div className="absolute -top-1 -right-1 bg-white text-pink-600 text-[8px] font-black rounded-full w-4 h-4 flex items-center justify-center border border-pink-500 shadow-sm animate-bounce">
                                        +1
                                    </div>
                                )}
                                {isNextPiecePromoted && (
                                    <div className="absolute -top-1 -left-1 bg-cyan-400 text-white text-[8px] font-black rounded-full w-4 h-4 flex items-center justify-center border border-cyan-300 shadow-sm animate-bounce">
                                        +1
                                    </div>
                                )}
                            </motion.div>
                        );
                    })()}
                </div>

                {/* Reserve (Hold) */}
                <div
                    onClick={() => activeAnomaly?.id !== 'entropic' && exchangeReservedPiece()}
                    className={`relative z-20 transition-all duration-500 flex-1 min-w-0 reserve-indicator ${activeAnomaly?.id === 'entropic' ? 'opacity-40 pointer-events-none' : 'cursor-pointer active:scale-95'} ${reservedPiece ? 'breathing-glow' : ''} ${reservedPieceGlow ? 'shiny-promotion' : ''}`}
                >
                    <div className={`flex flex-col items-center justify-center h-full py-2 px-2 transition-all duration-500 ${reservedPiece ? 'bg-transparent' : 'hud-glass hover:bg-white/8'}`}
                        style={reservedPiece ? { filter: 'drop-shadow(0 0 20px rgba(6,182,212,0.2))' } : {}}>
                        <span className="text-[8px] font-bold text-slate-500 uppercase tracking-[0.1em] mb-1.5">{t('hud.reserve', 'Riserva')}</span>
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg font-black transition-all ${reservedPiece
                            ? `${COLORS[reservedPiece]} glossy-block`
                            : 'bg-slate-900/60 border border-dashed border-slate-700 text-slate-700'
                            }`}
                            style={reservedPiece ? { boxShadow: `0 8px 20px rgba(0,0,0,0.5), 0 0 15px ${BLOCK_GLOW[reservedPiece]}` } : {}}>
                            {reservedPiece || '?'}
                        </div>
                    </div>
                </div>

                {/* Rotation Timer */}
                <div className="hud-glass flex flex-col items-center justify-center flex-1 min-w-0 py-2 px-2 rotation-counter">
                    <span className="text-[8px] font-bold text-slate-500 uppercase tracking-[0.1em] mb-1">{t('hud.rotation', 'Rotazione')}</span>
                    <motion.span
                        key={movesToGravityShift}
                        initial={{ scale: 1.3 }}
                        animate={{ scale: 1 }}
                        className="text-lg font-black text-amber-400 leading-none mb-1"
                        style={{ textShadow: '0 0 8px rgba(245,158,11,0.5)' }}
                    >
                        {movesToGravityShift}
                    </motion.span>
                    <div className="w-full max-w-[40px] h-1 bg-slate-900 rounded-full overflow-hidden border border-white/5 relative">
                        <motion.div
                            animate={{ width: `${(movesToGravityShift / maxShift) * 100}%` }}
                            className="h-full rounded-full"
                            style={{
                                background: 'linear-gradient(90deg, #f59e0b, #ea580c)',
                                boxShadow: '0 0 6px rgba(245,158,11,0.5)'
                            }}
                        />
                    </div>
                    {/* 🎡 Giroscopio Prediction (L1) & Control (L2) */}
                    {giroLvl >= 1 && (
                        <div className="flex items-center gap-1.5 mt-1.5 pt-1 border-t border-white/5 w-full justify-center">
                            {/* Prediction Indicator */}
                            <div className="flex flex-col items-center">
                                <span className="text-[5px] text-slate-500 font-bold uppercase mb-0.5">{t('hud.next_dir', 'Pross.')}</span>
                                <div className="text-xs text-amber-500 font-bold drop-shadow-glow">
                                    {nextRotationDelta === 90 ? 'CW ↻' : nextRotationDelta === -90 ? 'CCW ↺' : nextRotationDelta === 180 ? 'INV ↕' : '???'}
                                </div>
                            </div>

                            {/* Level 2 Toggle */}
                            {giroLvl >= 2 && (
                                <button
                                    onClick={() => setForcedRotation(forcedRotation === 'cw' ? 'ccw' : forcedRotation === 'ccw' ? null : 'cw')}
                                    className={`px-1 py-0.5 rounded border text-[6px] font-black uppercase transition-all ${forcedRotation
                                        ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-400'
                                        : 'bg-slate-800 border-white/10 text-slate-500'
                                        }`}
                                >
                                    {forcedRotation || 'AUTO'}
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* ── 🎡 GIROSCOPIO MANUAL SELECTION (LV3) ── */}
            {createPortal(
                <AnimatePresence>
                    {isChoosingRotation && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm"
                        >
                            <motion.div
                                initial={{ scale: 0.8 }}
                                animate={{ scale: 1 }}
                                className="bg-slate-900 border border-indigo-500/50 p-6 rounded-3xl shadow-2xl flex flex-col items-center gap-6"
                            >
                                <div className="text-center">
                                    <h2 className="text-indigo-400 font-black uppercase tracking-widest text-sm mb-1 flex items-center justify-center gap-1.5">
                                        <Compass size={16} /> {t('relic.giroscopio.name', 'GIROSCOPIO')}
                                    </h2>
                                    <p className="text-white font-bold text-lg">{t('hud.choose_gravity', 'SCEGLI LA GRAVITÀ')}</p>
                                </div>

                                <div className="grid grid-cols-3 grid-rows-3 gap-2">
                                    <div />
                                    <button onClick={() => setManualGravity('up')} aria-label="Up" className="w-14 h-14 bg-indigo-600 hover:bg-indigo-500 rounded-xl flex items-center justify-center text-white shadow-lg ring-1 ring-white/20 active:scale-90 transition-all"><ArrowUp size={24} /></button>
                                    <div />

                                    <button onClick={() => setManualGravity('left')} aria-label="Left" className="w-14 h-14 bg-indigo-600 hover:bg-indigo-500 rounded-xl flex items-center justify-center text-white shadow-lg ring-1 ring-white/20 active:scale-90 transition-all"><ArrowLeft size={24} /></button>
                                    <div className="w-14 h-14 bg-slate-800 rounded-xl flex items-center justify-center text-xs font-bold text-slate-500 border border-white/5">HUB</div>
                                    <button onClick={() => setManualGravity('right')} aria-label="Right" className="w-14 h-14 bg-indigo-600 hover:bg-indigo-500 rounded-xl flex items-center justify-center text-white shadow-lg ring-1 ring-white/20 active:scale-90 transition-all"><ArrowRight size={24} /></button>

                                    <div />
                                    <button onClick={() => setManualGravity('down')} aria-label="Down" className="w-14 h-14 bg-indigo-600 hover:bg-indigo-500 rounded-xl flex items-center justify-center text-white shadow-lg ring-1 ring-white/20 active:scale-90 transition-all"><ArrowDown size={24} /></button>
                                    <div />
                                </div>

                                <p className="text-[10px] text-slate-500 uppercase font-black">{t('ui.active_control', 'Controllo Totale Attivo')}</p>
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>,
                document.body
            )}
            {/* ── STATS MODAL ── */}
            <StatsModal isOpen={isStatsModalOpen} onClose={() => setIsStatsModalOpen(false)} />
            
            {/* ── SETTINGS MODAL ── */}
            <AnimatePresence>
                {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
            </AnimatePresence>
        </div>
    );
};

export default GameHUD;
