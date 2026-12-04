import React, { useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, Crosshair, LockKeyhole, Shrink } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { useTranslation } from '../../hooks/useTranslation';
import { GRID_SIZE, TARGETED_GADGETS } from '../../utils/constants';
import { mapVisualToBoardCoords, mapBoardToVisualCoords, getDropVector, buildGrid, traceDrop, absorbingHoles } from '../../engine/grid';
import { groupFloorFields, fieldTitleKeys } from '../../utils/floorFields';
import { HazardVisual } from './HazardVisual';
import { surveyValue } from '../../engine/navigation';
import { getLaunchPiece } from '../../engine/relics';
import BlockVisual from './BlockVisual';
import { BoardImpacts } from '../effects/BoardFeedback';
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
        blocks, boardAngle, boardEvents, activeGadget, gridHazards, activeAnomaly, isAnimating,
        isBigBangAnimating, isChoosingRotation, movesToGravityShift, stasisMovesLeft, movesLeft, nextPiece, activeRelics, twinDropCounter,
    } = useGame();
    const { handleDrop, isButtonBlocked, triggerDisruptorOnTarget, triggerUnstableCoreOnTarget, triggerWormholeOnTarget } = actions;
    const { t } = useTranslation();
    const [hoveredCell, setHoveredCell] = useState(EMPTY_CELL);
    const [focusedColumn, setFocusedColumn] = useState(null);
    const inputRef = useRef(null);
    const trayRef = useRef(null);
    const previousAngle = useRef(boardAngle);

    const launch = getLaunchPiece(activeRelics, twinDropCounter, nextPiece, activeGadget);
    const activePreviewCol = hoveredCell.c ?? focusedColumn ?? keyboardCol;
    const targeting = TARGETED_GADGETS.includes(activeGadget);
    const canLaunch = !isAnimating && !isChoosingRotation && movesLeft > 0 && !targeting;
    const terrain = React.useMemo(() => groupFloorFields(gridHazards), [gridHazards]);
    const grid = React.useMemo(() => buildGrid(blocks), [blocks]);
    const columns = React.useMemo(() => {
        const holes = absorbingHoles(gridHazards || [], activeRelics, launch.value);
        return Array.from({ length: GRID_SIZE }, (_, col) => {
            const vector = getDropVector(boardAngle, col);
            const hit = traceDrop(grid, vector, holes);
            const stop = grid[(hit?.r ?? vector.startR) + vector.dr]?.[(hit?.c ?? vector.startC) + vector.dc];
            const wall = !hit?.absorbed && stop?.val < 0;
            const fields = hit && terrain.get(hit.r + ',' + hit.c);
            const landing = hit && { ...mapBoardToVisualCoords(hit.r, hit.c, boardAngle), absorbed: hit.absorbed, fields, wall };
            return { landing, wall };
        });
    }, [grid, boardAngle, gridHazards, activeRelics, launch.value, terrain]);
    const signal = actions.lanePlan;
    const targetLane = signal && !signal.claimed ? signal.beacon : null;
    const target = columns[targetLane]?.landing;
    const shutter = signal?.gate != null && mapVisualToBoardCoords(signal.gate, 0, boardAngle);
    const pad = target && mapVisualToBoardCoords(target.c, target.r, boardAngle);
    const landingPreview = canLaunch && activePreviewCol !== signal?.gate && columns[activePreviewCol]?.landing;

    let previewValue = launch.value;
    if (landingPreview && activePreviewCol === targetLane && launch.value > 0) {
        if (landingPreview.fields?.includes('nebula')) {
            previewValue = activeRelics.some(r => r.id === 'controlled_paradox') ? Math.min(10, launch.value + 1) : '?';
        }
        if (typeof previewValue === 'number') previewValue = surveyValue(previewValue, activeRelics);
    }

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
        <div className="qdrop-board game-interaction-zone">
            <div className="qdrop-launch-rail drop-buttons" role="group" aria-label={t('hud.launch_columns')}>
                {Array.from({ length: GRID_SIZE }, (_, col) => {
                    const { landing, wall } = columns[col];
                    const gate = signal?.gate === col;
                    const marked = targetLane === col;
                    const blocked = !landing || gate;
                    const detail = [];
                    if (marked) detail.push(t('nav.beacon_aim', { lane: col + 1 }));
                    if (gate) detail.push(t('nav.gate_aim'));
                    if (landing?.absorbed) detail.push(t('terrain.aim.absorb'));
                    else if (landing?.fields) detail.push(t('terrain.aim.field', { field: landing.fields.map(field => t(fieldTitleKeys[field])).join(' + ') }));
                    if (wall) detail.push(t(blocked ? 'terrain.aim.wall_entry' : 'terrain.aim.wall'));

                    return <button
                        key={col}
                        type="button"
                        className={`qdrop-launch-key drop-col-${col}`}
                        disabled={!canLaunch || blocked}
                        data-aimed={landingPreview?.c === col}
                        data-blocked={blocked}
                        data-signal={gate ? 'gate' : marked ? 'beacon' : undefined}
                        aria-label={t('hud.launch_column', { column: col + 1 })}
                        aria-keyshortcuts={String(col + 1)}
                        aria-describedby={detail.length ? 'qdrop-column-info-' + col : undefined}
                        onClick={() => handleDrop(col)}
                        onFocus={() => {
                            setHoveredCell(EMPTY_CELL);
                            setFocusedColumn(col);
                        }}
                        onBlur={() => setFocusedColumn(null)}
                        onPointerEnter={event => { if (event.pointerType !== 'touch') setHoveredCell({ c: col, r: null }); }}
                        onPointerLeave={() => setHoveredCell(EMPTY_CELL)}
                    >
                        <span className="qdrop-launch-mark" aria-hidden="true">
                            <span>{col + 1}</span>{blocked ? <LockKeyhole size={12} /> : marked ? <Crosshair size={15} /> : <ChevronDown size={15} />}
                        </span>
                        {detail.length > 0 && <span id={'qdrop-column-info-' + col} className="sr-only">{detail.join(' ')}</span>}
                    </button>;
                })}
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
                                const fields = terrain.get(r + ',' + c);
                                const occupant = grid[r][c];
                                const contactId = occupant && !occupant.isFalling ? occupant.id : undefined;

                                return (
                                    <div key={i} className="grid-cell qdrop-well" data-field={fields?.[0]} data-row={r} data-column={c}>
                                        <div className="absolute inset-0 qdrop-upright">
                                            {shutter && shutter.r === r && shutter.c === c && <span className="qdrop-gate-shutter" />}
                                            {pad?.r === r && pad.c === c && !isAnimating && <span className="qdrop-beacon-pad" />}
                                            {fields && <HazardVisual fields={fields} covered={contactId != null} contactId={contactId} animateContact={showEffects} />}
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
                                const field = !block.isDestroyed && !block.isFalling ? terrain.get(block.r + ',' + block.c)?.[0] : undefined;

                                const mergeTarget = block.isDestroyed ? block.mergeTarget : null;
                                const blockState = mergeTarget ? 'converge' : block.isDestroyed ? 'spent' : block.isMerging ? 'merge' : undefined;

                                return (
                                    <div
                                        key={block.id}
                                        data-block-id={block.id}
                                        className="qdrop-block"
                                        data-motion={blockState}
                                        data-falling={block.isFalling || undefined}
                                        data-teleporting={block.isTeleporting || undefined}
                                        style={{
                                            left, top, width, height,
                                            '--merge-x': mergeTarget ? `${(mergeTarget.c - block.c) * 100}%` : undefined,
                                            '--merge-y': mergeTarget ? `${(mergeTarget.r - block.r) * 100}%` : undefined,
                                        }}
                                    >
                                        <BlockVisual value={block.val} frozen={block.isFrozen} merging={block.isMerging} field={field} />
                                    </div>
                                );
                            })}
                        </div>
                        {showEffects && <BoardImpacts bursts={boardEvents} hazards={gridHazards} relics={activeRelics} />}
                    </div>
                    {showEffects && isBigBangAnimating && <div className="qdrop-fold" aria-hidden="true" />}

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
                                <div className="qdrop-landing-cell" data-terrain={landingPreview.fields?.[0]} data-above-wall={landingPreview.wall || undefined}
                                    data-contact={landingPreview.absorbed ? 'absorb' : 'land'} style={{
                                    '--aim-col': landingPreview.c,
                                    '--aim-row': landingPreview.r,
                                }}>
                                    <span className="qdrop-aim-frame">{landingPreview.absorbed ? <Shrink aria-hidden="true" /> : <b>{activeAnomaly?.id === 'entropic' ? '?' : previewValue}</b>}</span>
                                </div>
                            </>
                        )}
                    </div>

                    <SingularityOverlay showEffects={showEffects} />
                </div>
            </div>
        </div>
    );
};

export default GameGrid;
