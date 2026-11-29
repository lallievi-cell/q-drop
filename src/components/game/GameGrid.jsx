import React from 'react';
import { useGame } from '../../context/GameContext';
import { useGameEngine } from '../../hooks/useGameEngine';
import { GRID_SIZE, COLORS, BLOCK_GLOW, HAZARDS_DB } from '../../utils/constants';
import { mapVisualToBoardCoords, mapBoardToVisualCoords, predictLandingCell } from '../../engine/grid';

// Premium icons for high-level blocks
const BLOCK_ICON = {
    '-3': '💎',
    '-2': '⚙️',
    '-1': '🧱',
    6: '⭐',
    7: '💎',
    8: '👑',
    9: '🔱',
    10: '✨'
};

const GameGrid = ({ keyboardCol = null }) => {
    const { blocks, boardAngle, floatingTexts, activeGadget, gridHazards, activeAnomaly, isAnimating, isBigBangAnimating, nextPiece } = useGame();
    const { handleDrop, isButtonBlocked, triggerDisruptorOnTarget, triggerUnstableCoreOnTarget, triggerWormholeOnTarget } = useGameEngine();
    const [hoveredCell, setHoveredCell] = React.useState({ c: null, r: null });
    const [ripples, setRipples] = React.useState([]);
    const gridRef = React.useRef(null);

    const activePreviewCol = hoveredCell.c !== null ? hoveredCell.c : keyboardCol;
    const isTargetingGadget = activeGadget === 'disruptor' || activeGadget === 'unstable_core' || activeGadget === 'wormhole';
    const landingPreview = React.useMemo(() => {
        if (isAnimating || isTargetingGadget || activePreviewCol === null) return null;
        const internal = predictLandingCell(blocks, boardAngle, activePreviewCol);
        if (!internal) return null;
        return mapBoardToVisualCoords(internal.r, internal.c, boardAngle);
    }, [blocks, boardAngle, activePreviewCol, isAnimating, isTargetingGadget]);

    // Calculate cell coordinates from pointer position
    const getCoordsFromPointer = (e) => {
        if (!gridRef.current) return { c: null, r: null };
        const rect = gridRef.current.getBoundingClientRect();

        // Robust coordinate extraction for Mouse and Touch events
        let clientX, clientY;
        if (e.clientX !== undefined) {
            clientX = e.clientX;
            clientY = e.clientY;
        } else if (e.touches && e.touches[0]) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else if (e.changedTouches && e.changedTouches[0]) {
            clientX = e.changedTouches[0].clientX;
            clientY = e.changedTouches[0].clientY;
        } else {
            return { c: null, r: null };
        }

        const x = clientX - rect.left;
        const y = clientY - rect.top;
        const colWidth = rect.width / GRID_SIZE;
        const rowHeight = rect.height / GRID_SIZE;
        const col = Math.floor(x / colWidth);
        const row = Math.floor(y / rowHeight);

        return {
            c: (col >= 0 && col < GRID_SIZE) ? col : null,
            r: (row >= 0 && row < GRID_SIZE) ? row : null
        };
    };

    const handlePointerMove = (e) => {
        setHoveredCell(getCoordsFromPointer(e));
    };

    const handlePointerDown = (e) => {
        setHoveredCell(getCoordsFromPointer(e));
    };

    const handlePointerUp = () => {
        setHoveredCell({ c: null, r: null });
    };

    const handlePointerLeave = () => {
        setHoveredCell({ c: null, r: null });
    };

    // Handle click
    const handleGridClick = (e) => {
        const coords = getCoordsFromPointer(e);
        if (coords.c === null || coords.r === null) return;

        if (activeGadget === 'disruptor' || activeGadget === 'unstable_core' || activeGadget === 'wormhole') {
            const { r: rB, c: cB } = mapVisualToBoardCoords(coords.c, coords.r, boardAngle);

            if (activeGadget === 'disruptor') triggerDisruptorOnTarget(rB, cB);
            if (activeGadget === 'unstable_core') triggerUnstableCoreOnTarget(rB, cB);
            if (activeGadget === 'wormhole') triggerWormholeOnTarget(rB, cB);
            return;
        }

        // Get click position relative to the grid for ripple
        const rect = gridRef.current.getBoundingClientRect();

        let clientX = e.clientX !== undefined ? e.clientX : (e.changedTouches ? e.changedTouches[0].clientX : 0);
        let clientY = e.clientY !== undefined ? e.clientY : (e.changedTouches ? e.changedTouches[0].clientY : 0);

        const x = clientX - rect.left;
        const y = clientY - rect.top;

        // Create ripple
        const rippleId = Date.now() + Math.random();
        setRipples(prev => [...prev, { id: rippleId, x, y }]);
        setTimeout(() => setRipples(prev => prev.filter(r => r.id !== rippleId)), 600);

        handleDrop(coords.c);
    };

    return (
        <div className={`relative w-full max-w-[340px] md:max-w-[420px] z-20 flex flex-col items-center transition-transform duration-500 game-interaction-zone ${isBigBangAnimating ? 'animate-big-bang' : ''}`}>

            {/* TRIANGLE DROP INDICATORS (PIXEL PERFECT ALIGNMENT) */}
            <div className="w-full grid grid-cols-5 px-4 md:px-6 mb-3 z-30 pointer-events-none drop-buttons">
                {Array(GRID_SIZE).fill(0).map((_, i) => (
                    <div key={`dot-${i}`} className={`flex justify-center relative drop-col-${i}`}>
                        {/* Triangle shape */}
                        <div
                            className={`w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[10px] transition-all duration-300 ${isButtonBlocked(i)
                                ? 'border-t-slate-700/30'
                                : 'border-t-cyan-400 drop-shadow-[0_0_8px_rgba(6,182,212,0.8)]'
                                } ${activePreviewCol === i && !isTargetingGadget ? 'scale-125 translate-y-1' : 'scale-100'}`}
                        />
                        {/* Glow pulse */}
                        {!isButtonBlocked(i) && (
                            <div className="absolute top-0 w-3 h-3 rounded-full bg-cyan-400/20 animate-ping" style={{ animationDuration: '2s' }} />
                        )}
                    </div>
                ))}
            </div>

            {/* GAME GRID */}
            <div
                className={`w-full aspect-square relative glass-panel rounded-[2rem] p-2.5 md:p-3 overflow-hidden transition-colors duration-1000 game-grid ${activeGadget === 'disruptor' ? 'ring-2 ring-red-500/50 shadow-[0_0_30px_rgba(239,68,68,0.3)] border border-white/8' :
                    activeAnomaly ? 'border-2 z-10' : 'border border-white/8'
                    } ${activeAnomaly?.id === 'kinetic' ? 'border-red-500/80 shadow-[0_0_60px_rgba(220,38,38,0.3)]' : ''
                    } ${activeAnomaly?.id === 'entropic' ? 'border-slate-500/80 shadow-[0_0_60px_rgba(15,23,42,0.6)]' : ''
                    } ${activeAnomaly?.id === 'petrifying' ? 'border-stone-400/80 shadow-[0_0_60px_rgba(87,83,78,0.5)]' : ''
                    } ${activeAnomaly?.id === 'photonic' ? 'border-yellow-400/80 shadow-[0_0_60px_rgba(234,179,8,0.3)]' : ''
                    } ${activeAnomaly?.id === 'event_horizon' ? 'border-indigo-500/80 shadow-[0_0_60px_rgba(67,56,202,0.4),_inset_0_0_40px_rgba(0,0,0,0.8)]' : ''
                    } ${activeAnomaly?.id === 'seismic' ? 'border-orange-600/80 shadow-[0_0_60px_rgba(234,88,12,0.4)]' : ''}`}
                style={{
                    transform: `rotate(${boardAngle}deg)`,
                    transition: 'transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 1s ease, border-color 1s ease',
                    boxShadow: activeGadget === 'disruptor' || activeAnomaly ? undefined : '0 25px 80px rgba(0,0,0,0.8), 0 0 1px rgba(255,255,255,0.1)'
                }}
            >
                {/* 🔘 ANOMALY: Event Horizon Center distortion */}
                {activeAnomaly?.id === 'event_horizon' && (
                    <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
                        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-[radial-gradient(circle_at_center,rgba(0,0,0,0.8)_0%,rgba(67,56,202,0.1)_30%,transparent_70%)] opacity-60"></div>
                        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 rounded-full border border-indigo-500/10 animate-pulse"></div>
                    </div>
                )}

                {/* Background grid cells */}
                <div className="absolute inset-2.5 md:inset-3 grid grid-cols-5 gap-1.5 md:gap-2 z-0">
                    {Array(GRID_SIZE * GRID_SIZE).fill(0).map((_, i) => {
                        const r = Math.floor(i / GRID_SIZE);
                        const c = i % GRID_SIZE;
                        const hazard = gridHazards?.find(h => h.r === r && h.c === c);

                        let hazardClass = "";
                        let hazardContent = null;
                        if (hazard) {
                            if (HAZARDS_DB[hazard.type]) {
                                hazardClass = `border-2 ${HAZARDS_DB[hazard.type].color}`;
                            }

                            if (hazard.type === 'hotzone') {
                                hazardContent = (
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="w-1/2 h-1/2 rounded-full bg-red-500/40 blur-md animate-pulse"></div>
                                        <div className="absolute text-red-500/60 font-black text-2xl md:text-3xl animate-pulse mix-blend-screen" style={{ textShadow: '0 0 10px rgba(239,68,68,0.8)' }}>x5</div>
                                    </div>
                                );
                            } else if (hazard.type === 'nebula') {
                                hazardContent = <div className="absolute inset-0 flex items-center justify-center"><div className="w-3/4 h-3/4 rounded-full border border-fuchsia-400/30 border-dashed animate-[spin_8s_linear_infinite] flex items-center justify-center"><div className="w-1/2 h-1/2 rounded-full border border-purple-400/40 border-dotted animate-[spin_4s_linear_infinite_reverse]"></div></div></div>;
                            } else if (hazard.type === 'blackhole') {
                                hazardContent = <div className="absolute inset-0 flex items-center justify-center"><div className="w-[85%] h-[85%] rounded-full bg-black shadow-[0_0_15px_rgba(0,0,0,1)] border-t-2 border-r border-indigo-900/40 animate-[spin_2s_linear_infinite] flex items-center justify-center"><div className="w-1/2 h-1/2 rounded-full bg-black shadow-[inset_0_0_20px_rgba(0,0,0,1)]"></div></div></div>;
                            } else if (hazard.type === 'whitehole') {
                                hazardContent = <div className="absolute inset-0 flex items-center justify-center"><div className="w-1/2 h-1/2 rounded-full bg-white animate-ping opacity-30"></div><div className="w-1/4 h-1/4 rounded-full bg-white shadow-[0_0_15px_rgba(255,255,255,1)]"></div></div>;
                            } else if (hazard.type === 'corrosive') {
                                hazardContent = <div className="absolute inset-x-0 bottom-0 h-1/2 bg-green-500/30 animate-pulse"><div className="absolute inset-0 flex items-center justify-center text-[8px] font-black text-green-400/40">ACID</div></div>;
                            } else if (hazard.type === 'stasis') {
                                hazardContent = <div className="absolute inset-0 flex items-center justify-center"><div className="w-3/4 h-3/4 border border-amber-500/40 rotate-45 animate-pulse"></div><div className="w-1/2 h-1/2 border border-amber-500/60 -rotate-45 absolute"></div></div>;
                            } else if (hazard.type === 'prism') {
                                hazardContent = (
                                    <div className="absolute inset-0 bg-gradient-to-tr from-fuchsia-500/20 via-cyan-500/20 to-yellow-500/20 animate-pulse flex items-center justify-center">
                                        <div className="w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-b-[14px] border-b-white/60 drop-shadow-[0_0_8px_rgba(255,255,255,0.8)] animate-pulse"></div>
                                        <div className="absolute w-full h-[1px] bg-white/20 rotate-[35deg] blur-sm"></div>
                                        <div className="absolute w-full h-[1px] bg-white/20 rotate-[-35deg] blur-sm"></div>
                                    </div>
                                );
                            } else if (hazard.type === 'repulsor') {
                                hazardContent = (
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="absolute inset-0 flex flex-col justify-around py-2 items-center opacity-60">
                                            {[...Array(3)].map((_, idx) => (
                                                <div key={idx} className="w-[80%] h-0.5 bg-gradient-to-r from-transparent via-red-500 to-transparent animate-pulse" style={{ animationDelay: `${idx * 0.2}s` }}></div>
                                            ))}
                                        </div>
                                        <div className="w-6 h-6 rounded-full border border-red-500/40 animate-ping"></div>
                                    </div>
                                );
                            }
                        }

                        return (
                            <div key={i} className={`grid-cell relative transition-all duration-500 overflow-hidden ${hazardClass}`}>
                                <div className="absolute inset-0" style={{ transform: `rotate(${-boardAngle}deg)`, transition: 'transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)' }}>
                                    {hazardContent && hazardContent}
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Click overlay with ripple */}
                <div
                    ref={gridRef}
                    className={`absolute inset-0 z-40 touch-none ${activeGadget === 'disruptor' ? 'cursor-crosshair' : 'cursor-pointer'}`}
                    style={{ transform: `rotate(${-boardAngle}deg)` }}
                    onPointerMove={handlePointerMove}
                    onPointerDown={handlePointerDown}
                    onPointerUp={handlePointerUp}
                    onPointerLeave={handlePointerLeave}
                    onClick={handleGridClick}
                >
                    {/* Hover Highlights */}
                    {isTargetingGadget && hoveredCell.c !== null && hoveredCell.r !== null && (
                        <div
                            className="absolute bg-red-500/30 rounded-lg pointer-events-none transition-all duration-75 border-2 border-red-500/60 shadow-[0_0_15px_rgba(239,68,68,0.5)]"
                            style={{
                                left: `${(hoveredCell.c / GRID_SIZE) * 100}%`,
                                top: `${(hoveredCell.r / GRID_SIZE) * 100}%`,
                                width: `${100 / GRID_SIZE}%`,
                                height: `${100 / GRID_SIZE}%`
                            }}
                        />
                    )}
                    {!isTargetingGadget && activePreviewCol !== null && (
                        <div
                            className={`absolute bg-gradient-to-b ${activeGadget === 'dark_matter' ? 'from-fuchsia-500/30 via-fuchsia-500/10' : 'from-cyan-400/20 via-cyan-400/5'} to-transparent pointer-events-none transition-all duration-150`}
                            style={{
                                left: `${(activePreviewCol / GRID_SIZE) * 100}%`,
                                top: 0,
                                width: `${100 / GRID_SIZE}%`,
                                height: '100%'
                            }}
                        />
                    )}
                    {landingPreview && (
                        <div
                            className="absolute p-1.5 pointer-events-none transition-all duration-100"
                            style={{
                                left: `${(landingPreview.c / GRID_SIZE) * 100}%`,
                                top: `${(landingPreview.r / GRID_SIZE) * 100}%`,
                                width: `${100 / GRID_SIZE}%`,
                                height: `${100 / GRID_SIZE}%`
                            }}
                        >
                            <div className={`w-full h-full rounded-xl md:rounded-2xl border-2 border-dashed flex items-center justify-center text-lg font-black opacity-45 ${activeGadget === 'dark_matter' ? 'border-fuchsia-400 bg-fuchsia-500/15 text-fuchsia-200' : 'border-cyan-300 bg-cyan-400/10 text-cyan-200'}`}>
                                {activeAnomaly?.id === 'entropic' ? '?' : activeGadget === 'dark_matter' ? '0' : nextPiece}
                            </div>
                        </div>
                    )}

                    {/* Ripple effects */}
                    {ripples.map(ripple => (
                        <div
                            key={ripple.id}
                            className="absolute rounded-full pointer-events-none ripple-effect bg-white/30"
                            style={{
                                left: ripple.x,
                                top: ripple.y,
                                transform: 'translate(-50%, -50%)',
                            }}
                        />
                    ))}
                </div>

                {/* Blocks layer */}
                <div className="absolute inset-2.5 md:inset-3 z-10 overflow-visible pointer-events-none">
                    {blocks.map(block => {
                        const left = `${(block.c / GRID_SIZE) * 100}%`;
                        const top = `${(block.r / GRID_SIZE) * 100}%`;
                        const width = `${100 / GRID_SIZE}%`;
                        const height = `${100 / GRID_SIZE}%`;
                        const glowColor = BLOCK_GLOW[block.val] || 'rgba(255,255,255,0.2)';
                        const icon = BLOCK_ICON[block.val];
                        const hazardUnder = gridHazards?.find(h => h.r === block.r && h.c === block.c);

                        let extraClasses = 'scale-100 opacity-100';
                        if (block.isDestroyed) extraClasses = 'scale-50 opacity-0 blur-sm';
                        else if (block.isMerging) extraClasses = 'scale-110 brightness-150';

                        return (
                            <div
                                key={block.id}
                                data-block-id={block.id}
                                className={`absolute p-0.5 md:p-1 transition-all duration-300 ease-out ${extraClasses}`}
                                style={{ left, top, width, height }}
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
                                {block.isMerging && (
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
                                    className={`w-full h-full rounded-xl md:rounded-2xl flex items-center justify-center text-2xl md:text-3xl font-black transition-shadow duration-300 relative ${block.val > 0 ? COLORS[block.val] : ''} ${block.val > 0 ? 'glossy-block' : ''} overflow-hidden`}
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
                                            className="drop-shadow-lg relative z-10 flex flex-col items-center leading-none"
                                            style={{
                                                transform: `rotate(${-boardAngle}deg)`,
                                                transition: 'transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)',
                                                textShadow: '0 2px 4px rgba(0,0,0,0.3)'
                                            }}
                                        >
                                            <>
                                                {icon && (
                                                    <span className="text-[9px] md:text-[11px] leading-none mb-[-2px] opacity-90"
                                                        style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.5))' }}>
                                                        {icon}
                                                    </span>
                                                )}
                                                <span>{block.val}</span>
                                            </>
                                        </span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Floating Texts */}
            <div className="absolute inset-0 pointer-events-none z-50"
                style={{ transform: `rotate(${boardAngle}deg)`, transition: 'transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)' }}
            >
                {floatingTexts.map(ft => (
                    <div
                        key={ft.id}
                        className="absolute pointer-events-none"
                        style={{
                            left: `${((ft.c + 0.5) / GRID_SIZE) * 100}%`,
                            top: `${((ft.r + 0.5) / GRID_SIZE) * 100}%`,
                            transform: `translate(-50%, -50%) rotate(${-boardAngle}deg)`,
                            transition: 'transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)'
                        }}
                    >
                        <div
                            className="font-black text-2xl md:text-4xl opacity-0 whitespace-nowrap text-center"
                            style={{
                                animation: 'floatUp 1s cubic-bezier(0.1, 0.8, 0.2, 1) forwards',
                                color: ft.color || (ft.isCombo ? '#f59e0b' : '#22d3ee'),
                                textShadow: `0 0 20px ${ft.color || (ft.isCombo ? 'rgba(245,158,11,0.8)' : 'rgba(34,211,238,0.8)')}, 0 4px 8px rgba(0,0,0,0.8)`
                            }}
                        >
                            {ft.text}
                            {ft.isCombo && (
                                <span className="text-xs md:text-sm block text-center mt-[-4px] text-amber-200 tracking-[0.2em] font-black"
                                    style={{ textShadow: '0 0 10px rgba(245,158,11,0.6)' }}>
                                    COMBO!
                                </span>
                            )}
                        </div>
                    </div>
                ))}
            </div>

        </div>
    );
};

export default GameGrid;
