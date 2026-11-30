import React, { useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { useTranslation } from '../../hooks/useTranslation';
import { GRID_SIZE, COLORS, BLOCK_GLOW, HAZARDS_DB, TARGETED_GADGETS } from '../../utils/constants';
import { mapVisualToBoardCoords, mapBoardToVisualCoords, predictLandingCell } from '../../engine/grid';
import { HazardVisual, BlockTierGlyph } from './HazardVisual';
import SingularityOverlay from '../effects/SingularityOverlay';

const EMPTY_CELL = { c: null, r: null };
const TURN_DURATION = 500;
const TURN_EASING = 'cubic-bezier(.42, .05, .28, 1)';

function getTurnFrames(from, to) {
    const steps = Math.ceil(Math.abs(to - from) / 15);
    return Array.from({ length: steps + 1 }, (_, index) => {
        const angle = from + (to - from) * (index / steps);
        const radians = angle * Math.PI / 180;
        const scale = 1 / Math.max(1, Math.abs(Math.cos(radians)) + Math.abs(Math.sin(radians)));
        return { transform: `rotate(${angle}deg) scale(${scale})` };
    });
}

const GameGrid = ({ actions, keyboardCol, shake, showEffects }) => {
    const {
        blocks, boardAngle, floatingTexts, activeGadget, gridHazards, activeAnomaly, isAnimating,
        isBigBangAnimating, isChoosingRotation, movesToGravityShift, stasisMovesLeft, movesLeft, nextPiece,
    } = useGame();
    const { handleDrop, isButtonBlocked, triggerDisruptorOnTarget, triggerUnstableCoreOnTarget, triggerWormholeOnTarget } = actions;
    const { t } = useTranslation();
    const [hoveredCell, setHoveredCell] = useState(EMPTY_CELL);
    const [focusedColumn, setFocusedColumn] = useState(null);
    const inputRef = useRef(null);
    const trayRef = useRef(null);
    const previousAngle = useRef(boardAngle);

    const activePreviewCol = hoveredCell.c ?? focusedColumn ?? keyboardCol;
    const targeting = TARGETED_GADGETS.includes(activeGadget);
    const canLaunch = !isAnimating && !isChoosingRotation && movesLeft > 0 && !targeting;
    const landingPreview = React.useMemo(() => {
        if (!canLaunch || activePreviewCol == null) return null;
        const cell = predictLandingCell(blocks, boardAngle, activePreviewCol);
        return cell && mapBoardToVisualCoords(cell.r, cell.c, boardAngle);
    }, [blocks, boardAngle, activePreviewCol, canLaunch]);

    useLayoutEffect(() => {
        const from = previousAngle.current;
        previousAngle.current = boardAngle;
        if (!showEffects || !isAnimating || from === boardAngle || !trayRef.current?.animate) return;

        const turn = trayRef.current.animate(getTurnFrames(from, boardAngle), { duration: TURN_DURATION, easing: TURN_EASING });
        return () => turn.cancel();
    }, [boardAngle, isAnimating, showEffects]);

    const getPointerCell = ({ clientX, clientY }) => {
        const rect = inputRef.current.getBoundingClientRect();
        const c = Math.floor((clientX - rect.left) / rect.width * GRID_SIZE);
        const r = Math.floor((clientY - rect.top) / rect.height * GRID_SIZE);
        return c >= 0 && c < GRID_SIZE && r >= 0 && r < GRID_SIZE ? { c, r } : EMPTY_CELL;
    };

    const trackPointer = (event) => {
        const cell = getPointerCell(event);
        setHoveredCell(current => current.c === cell.c && current.r === cell.r ? current : cell);
    };

    const handleGridClick = (event) => {
        if (isAnimating || isChoosingRotation) return;
        const { c, r } = getPointerCell(event);
        if (c === null) return;

        if (!targeting) {
            if (canLaunch && !isButtonBlocked(c)) handleDrop(c);
            return;
        }

        const cell = mapVisualToBoardCoords(c, r, boardAngle);
        if (activeGadget === 'disruptor') triggerDisruptorOnTarget(cell.r, cell.c);
        if (activeGadget === 'unstable_core') triggerUnstableCoreOnTarget(cell.r, cell.c);
        if (activeGadget === 'wormhole') triggerWormholeOnTarget(cell.r, cell.c);
    };

    return (
        <div className={`qdrop-board game-interaction-zone ${showEffects && isBigBangAnimating ? 'animate-big-bang' : ''}`}>
            <div className="qdrop-launch-rail drop-buttons" role="group" aria-label={t('hud.launch_columns')}>
                {Array.from({ length: GRID_SIZE }, (_, col) => (
                    <button
                        key={col}
                        type="button"
                        className={`qdrop-launch-key drop-col-${col}`}
                        disabled={!canLaunch || isButtonBlocked(col)}
                        data-aimed={landingPreview?.c === col}
                        aria-label={t('hud.launch_column', { column: col + 1 })}
                        aria-keyshortcuts={String(col + 1)}
                        onClick={() => handleDrop(col)}
                        onFocus={() => setFocusedColumn(col)}
                        onBlur={() => setFocusedColumn(null)}
                        onPointerEnter={event => { if (event.pointerType !== 'touch') setHoveredCell({ c: col, r: null }); }}
                        onPointerLeave={() => setHoveredCell(EMPTY_CELL)}
                    >
                        <ChevronDown size={22} strokeWidth={2.4} aria-hidden="true" />
                    </button>
                ))}
            </div>

            <div className={`qdrop-board-bezel ${shake ? 'qdrop-board-impact' : ''}`}
                data-imminent={movesToGravityShift <= 1 && stasisMovesLeft === 0}
                data-anomaly={activeAnomaly?.id}
                data-targeting={targeting}
            >
                <div className="qdrop-board-window">
                    <div className="game-grid qdrop-game-tray" ref={trayRef} aria-hidden="true" style={{
                        transform: `rotate(${boardAngle}deg)`,
                        '--counter-turn': `${-boardAngle}deg`,
                        '--turn-duration': showEffects ? `${TURN_DURATION}ms` : '0ms',
                        '--turn-easing': TURN_EASING,
                    }}>
                        {/* 🔘 ANOMALY: Event Horizon Center distortion */}
                        {activeAnomaly?.id === 'event_horizon' && (
                            <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
                                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-[radial-gradient(circle_at_center,rgba(0,0,0,0.8)_0%,rgba(67,56,202,0.1)_30%,transparent_70%)] opacity-60"></div>
                                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 rounded-full border border-indigo-500/10 animate-pulse"></div>
                            </div>
                        )}

                        {/* Background grid cells */}
                        <div className="qdrop-wells">
                            {Array(GRID_SIZE * GRID_SIZE).fill(0).map((_, i) => {
                                const r = Math.floor(i / GRID_SIZE);
                                const c = i % GRID_SIZE;
                                const hazard = gridHazards?.find(h => h.r === r && h.c === c);

                                let hazardClass = "";
                                if (hazard && HAZARDS_DB[hazard.type]) {
                                    hazardClass = `border-2 ${HAZARDS_DB[hazard.type].color}`;
                                }

                                return (
                                    <div key={i} className={`grid-cell qdrop-well ${hazardClass}`}>
                                        <div className="absolute inset-0 qdrop-upright">
                                            {hazard && <HazardVisual type={hazard.type} />}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Blocks layer */}
                        <div className="qdrop-blocks">
                            {blocks.map(block => {
                                const left = `${(block.c / GRID_SIZE) * 100}%`;
                                const top = `${(block.r / GRID_SIZE) * 100}%`;
                                const width = `${100 / GRID_SIZE}%`;
                                const height = `${100 / GRID_SIZE}%`;
                                const glowColor = BLOCK_GLOW[block.val] || 'rgba(255,255,255,0.2)';
                                const hazardUnder = gridHazards?.find(h => h.r === block.r && h.c === block.c);
                                const tierClass = block.val >= 10 ? 'block-tier-max' : block.val >= 7 ? 'block-tier-high' : block.val >= 4 ? 'block-tier-mid' : '';

                                const mergeTarget = block.isDestroyed ? block.mergeTarget : null;
                                const blockState = mergeTarget ? 'converge' : block.isDestroyed ? 'spent' : block.isMerging ? 'merge' : undefined;

                                return (
                                    <div
                                        key={block.id}
                                        data-block-id={block.id}
                                        className="qdrop-block"
                                        data-motion={blockState}
                                        style={{
                                            left, top, width, height,
                                            '--merge-x': mergeTarget ? `${(mergeTarget.c - block.c) * 100}%` : undefined,
                                            '--merge-y': mergeTarget ? `${(mergeTarget.r - block.r) * 100}%` : undefined,
                                        }}
                                    >
                                        {/* Hazard Bleed-through Auras (Only show when NOT falling) */}
                                        {hazardUnder && !block.isDestroyed && !block.isFalling && (
                                            <div className="absolute inset-[-2px] md:inset-[-4px] rounded-xl md:rounded-2xl pointer-events-none z-0">
                                                {hazardUnder.type === 'hotzone' && (
                                                    <div className="absolute inset-0 border-2 border-red-500/80 shadow-[0_0_15px_rgba(239,68,68,0.8)] rounded-xl md:rounded-2xl animate-pulse mix-blend-screen"></div>
                                                )}
                                                {hazardUnder.type === 'nebula' && (
                                                    <div className="absolute inset-[-4px] md:inset-[-6px] border-2 border-fuchsia-400/80 border-dashed rounded-full animate-[spin_4s_linear_infinite] opacity-80"></div>
                                                )}
                                                {hazardUnder.type === 'blackhole' && (
                                                    <div className="absolute inset-[-4px] shadow-[0_0_20px_rgba(0,0,0,0.9),inset_0_0_10px_rgba(0,0,0,1)] rounded-xl md:rounded-2xl border border-indigo-900/40 mix-blend-multiply bg-black/10"></div>
                                                )}
                                                {hazardUnder.type === 'whitehole' && (
                                                    <div className="absolute inset-0 shadow-[0_0_15px_white] rounded-xl animate-pulse ring-2 ring-white/50 blur-[2px]"></div>
                                                )}
                                                {hazardUnder.type === 'corrosive' && (
                                                    <div className="absolute inset-0 bg-green-500/20 rounded-xl border-x-4 border-green-500/40 animate-pulse"></div>
                                                )}
                                                {hazardUnder.type === 'stasis' && (
                                                    <div className="absolute inset-[-4px] border-2 border-amber-500/60 rounded-xl md:rounded-2xl shadow-[0_0_10px_rgba(245,158,11,0.5)] flex items-center justify-center overflow-hidden">
                                                        <div className="w-full h-[1px] bg-amber-500/30 rotate-45 animate-pulse"></div>
                                                        <div className="w-full h-[1px] bg-amber-500/30 -rotate-45 absolute animate-pulse"></div>
                                                    </div>
                                                )}
                                                {hazardUnder.type === 'prism' && (
                                                    <div className="absolute inset-[-2px] border border-white/40 rounded-xl bg-gradient-to-tr from-fuchsia-500/10 via-cyan-500/10 to-yellow-500/10 animate-pulse"></div>
                                                )}
                                                {hazardUnder.type === 'repulsor' && (
                                                    <div className="absolute inset-0 border-t-4 border-red-500/60 rounded-xl animate-bounce"></div>
                                                )}
                                            </div>
                                        )}

                                        {/* Shockwave on merge */}
                                        {showEffects && block.isMerging && (
                                            <div
                                                className="absolute inset-0 flex items-center justify-center pointer-events-none z-20"
                                            >
                                                <div
                                                    className="shockwave"
                                                    style={{
                                                        borderColor: glowColor,
                                                        boxShadow: `0 0 20px ${glowColor}`
                                                    }}
                                                />
                                            </div>
                                        )}

                                        {/* Frozen Overlay Layer */}
                                        {block.isFrozen && (
                                            <div className="absolute inset-0 z-30 rounded-xl md:rounded-2xl border-2 border-sky-300/60 shadow-[inset_0_0_15px_rgba(125,211,252,0.8),0_0_15px_rgba(125,211,252,0.5)] bg-sky-100/30 backdrop-blur-[2px] backdrop-brightness-125 overflow-hidden flex items-center justify-center pointer-events-none">
                                                <div className="absolute inset-0 bg-gradient-to-br from-white/40 to-transparent mix-blend-overlay"></div>
                                                <div className="w-[150%] h-[150%] bg-[linear-gradient(45deg,transparent_25%,rgba(255,255,255,0.2)_25%,rgba(255,255,255,0.2)_50%,transparent_50%,transparent_75%,rgba(255,255,255,0.2)_75%,rgba(255,255,255,0.2)_100%)] bg-[length:20px_20px] mix-blend-overlay opacity-50"></div>
                                            </div>
                                        )}

                                        <div
                                            className={`w-full h-full rounded-xl md:rounded-2xl flex items-center justify-center text-2xl md:text-3xl font-black transition-shadow duration-300 relative ${block.val > 0 ? COLORS[block.val] : ''} ${block.val > 0 ? 'glossy-block' : ''} ${tierClass} overflow-hidden`}
                                            style={block.val > 0 ? {
                                                boxShadow: block.isMerging
                                                    ? `0 0 30px ${glowColor}, 0 0 60px ${glowColor}, inset 0 2px 3px rgba(255,255,255,0.3)`
                                                    : `0 4px 12px rgba(0,0,0,0.4), 0 0 8px ${glowColor.replace('0.6', '0.15')}, inset 0 2px 3px rgba(255,255,255,0.25), inset 0 -2px 6px rgba(0,0,0,0.4)`
                                            } : {}}
                                        >

                                            {/* AAA CSS Walls */}
                                            {block.val === -1 && (
                                                <div className="absolute inset-0 bg-stone-700 before:absolute before:inset-0 before:bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] before:from-stone-500/40 before:to-transparent border-t-2 border-l-2 border-stone-500 shadow-[inset_-4px_-4px_10px_rgba(0,0,0,0.6)]">
                                                    <div className="w-full h-full opacity-20 bg-[repeating-linear-gradient(45deg,transparent,transparent_5px,#000_5px,#000_6px)]"></div>
                                                </div>
                                            )}
                                            {block.val === -2 && (
                                                <div className="absolute inset-0 bg-slate-600 before:absolute before:inset-0 before:bg-gradient-to-br before:from-slate-400 before:to-slate-800 border-2 border-slate-400 shadow-[inset_0_0_15px_rgba(0,0,0,0.8)]">
                                                    <div className="absolute inset-[15%] border border-slate-400/30 flex items-center justify-center bg-slate-800/50 shadow-inner">
                                                        <div className="w-2 h-2 rounded-full bg-cyan-400/80 shadow-[0_0_8px_rgba(34,211,238,0.8)]"></div>
                                                    </div>
                                                    <div className="absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-slate-900"></div>
                                                    <div className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-slate-900"></div>
                                                    <div className="absolute bottom-1 left-1 w-1.5 h-1.5 rounded-full bg-slate-900"></div>
                                                    <div className="absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full bg-slate-900"></div>
                                                </div>
                                            )}
                                            {block.val === -3 && (
                                                <div className="absolute inset-0 bg-indigo-950 before:absolute before:inset-0 before:bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] before:from-purple-900/50 before:to-black border border-indigo-500/30 shadow-[inset_0_0_20px_rgba(0,0,0,1)] flex items-center justify-center">
                                                    <div className="w-3/4 h-3/4 bg-black rotate-45 border border-fuchsia-500/20 shadow-[0_0_15px_rgba(192,38,211,0.3)]"></div>
                                                    <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-80"></div>
                                                </div>
                                            )}
                                            {block.val === 0 && (
                                                <div className="absolute inset-0 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 border border-white/40 shadow-[inset_0_0_20px_rgba(255,255,255,0.5),0_0_15px_rgba(236,72,153,0.6)] flex items-center justify-center overflow-hidden">
                                                    <div className="absolute w-full h-full bg-[conic-gradient(from_0deg,transparent_0_340deg,white_360deg)] animate-[spin_2s_linear_infinite] opacity-50"></div>
                                                    <div className="w-[85%] h-[85%] rounded-md bg-gradient-to-br from-indigo-900 via-purple-900 to-black flex items-center justify-center shadow-inner z-10">
                                                        <div className="w-2 h-2 rounded-full bg-white animate-ping"></div>
                                                    </div>
                                                </div>
                                            )}

                                            {block.val > 0 && (
                                                <span
                                                    className="drop-shadow-lg relative z-10 flex flex-col items-center leading-none qdrop-upright"
                                                    style={{
                                                        textShadow: '0 2px 4px rgba(0,0,0,0.3)'
                                                    }}
                                                >
                                                    {block.val >= 6 && (
                                                        <span className="mb-[-1px] opacity-90">
                                                            <BlockTierGlyph val={block.val} />
                                                        </span>
                                                    )}
                                                    <span>{block.val}</span>
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div
                        ref={inputRef}
                        className="qdrop-board-input"
                        data-targeting={targeting}
                        data-joker={activeGadget === 'dark_matter'}
                        onPointerMove={trackPointer}
                        onPointerDown={trackPointer}
                        onPointerUp={event => { if (event.pointerType === 'touch') setHoveredCell(EMPTY_CELL); }}
                        onPointerCancel={() => setHoveredCell(EMPTY_CELL)}
                        onPointerLeave={() => setHoveredCell(EMPTY_CELL)}
                        onClick={handleGridClick}
                    >
                        {targeting && hoveredCell.r !== null && !isAnimating && (
                            <div className="qdrop-target-cell" style={{
                                '--aim-col': hoveredCell.c,
                                '--aim-row': hoveredCell.r,
                            }} />
                        )}
                        {landingPreview && (
                            <>
                                <div className="qdrop-launch-trace" style={{
                                    '--aim-col': landingPreview.c,
                                    '--aim-row': landingPreview.r,
                                }} />
                                <div className="qdrop-landing-cell" style={{
                                    '--aim-col': landingPreview.c,
                                    '--aim-row': landingPreview.r,
                                }}>
                                    <span>{activeAnomaly?.id === 'entropic' ? '?' : activeGadget === 'dark_matter' ? '0' : nextPiece}</span>
                                </div>
                            </>
                        )}
                    </div>

                    <div className="qdrop-score-effects" aria-hidden="true">
                        {floatingTexts.map(effect => {
                            const position = mapBoardToVisualCoords(effect.r, effect.c, boardAngle);
                            return (
                                <div key={effect.id} className="qdrop-floating-score" data-combo={effect.isCombo} style={{
                                    left: `${Math.max(12, Math.min(88, (position.c + .5) * 100 / GRID_SIZE))}%`,
                                    top: `${Math.max(10, Math.min(92, (position.r + .5) * 100 / GRID_SIZE))}%`,
                                    '--point-color': effect.color || (effect.isCombo ? '#ffd095' : '#e1fff6'),
                                }}>
                                    <span>{effect.text}</span>
                                    {effect.isCombo && <small>{t('ui.combo')}</small>}
                                </div>
                            );
                        })}
                    </div>
                    <SingularityOverlay showEffects={showEffects} />
                </div>
            </div>
        </div>
    );
};

export default GameGrid;
