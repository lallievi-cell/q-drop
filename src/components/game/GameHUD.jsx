import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BarChart2, BookOpen, Compass, Flame, Hourglass, Library, RotateCw, Settings, Sparkles, X, Zap } from 'lucide-react';
import CountUp from 'react-countup';
import { useGame } from '../../context/GameContext';
import { TierMark, LevelMark } from '../ui/RelicGrade';
import { useTranslation } from '../../hooks/useTranslation';
import { calculateCurrentMultipliers, calculateMaxRelicSlots, calculateStreakMultiplier, formatCompactNumber, getRelicTier, getRelicDescriptions } from '../../utils/constants';
import { getLaunchPiece } from '../../engine/relics';
import { getRelicActivations } from '../../engine/boardFeedback';
import { precisionRules, INITIAL_NAVIGATION } from '../../engine/navigation';
import { getConfiguration } from '../../engine/coreConfigurations';
import { resolveCoreRules, phaseInterest } from '../../engine/coreRules';
import { sectorForPhase,themeForPhase } from '../../engine/atlasCatalog';
import { QUARRY } from '../../engine/phaseBoard';
import BlockVisual from './BlockVisual';
import AnomalyEffect from '../ui/AnomalyEffect';
import RareRelicUse from '../ui/RareRelicUse';
import GameBrand from '../ui/GameBrand';
import RelicIcon from '../ui/RelicIcon';
import { EntityVisual } from '../ui/EntitySvgArtwork';
import StatsModal from '../ui/StatsModal';
import DiscoveryToast from './DiscoveryToast';
import ScoreFeedback from './ScoreFeedback';

const directionControls = [
    { direction: 'up', Icon: ArrowUp },
    { direction: 'left', Icon: ArrowLeft },
    { direction: 'right', Icon: ArrowRight },
    { direction: 'down', Icon: ArrowDown },
];

const GameHUD = ({ actions, onOpenRules, onOpenSettings, showEffects }) => {
    const {
        phase, selectedCore, runLoadout, runRoute,readCorePhaseState, navigation = INITIAL_NAVIGATION, moveCounter = 0, hasExchangedThisTurn, quarryRoute, score, targetScore, movesLeft, nextPiece, reservedPiece, reservedPieceGlow,
        movesToGravityShift, activeRelics, activeGadget, activeAnomaly, phaseScoreMultiplier,
        twinDropCounter, gadgetCooldowns, launchStreak, metaUpgrades, setIsAlmanacOpen,
        nextRotationDelta, forcedRotation, setForcedRotation, isChoosingRotation, isNextPiecePromoted,
        isStatsModalOpen, setIsStatsModalOpen, totalWallsDestroyed, blocks, gold, stasisMovesLeft,
        overdriveMovesLeft, isAnimating, boardEvents, singularityActive,
    } = useGame();
    const { exchangeReservedPiece, triggerActiveArtifact, setManualGravity, getBaseMovesToShift } = actions;
    const { t } = useTranslation();
    const [detail, setDetail] = useState(null);
    const activations = React.useMemo(() => getRelicActivations(boardEvents), [boardEvents]);

    const currentMultipliers = React.useMemo(
        () => calculateCurrentMultipliers(activeRelics, activeAnomaly, launchStreak, phaseScoreMultiplier, movesLeft, gold, totalWallsDestroyed, blocks.length, phase),
        [activeRelics, activeAnomaly, launchStreak, phaseScoreMultiplier, movesLeft, gold, totalWallsDestroyed, blocks.length, phase]
    );

    const launch = getLaunchPiece(activeRelics, twinDropCounter, nextPiece, activeGadget);
    const plan = actions.lanePlan;
    const {limit,cooldown} = precisionRules(selectedCore,activeRelics,runLoadout?.coreId===selectedCore?runLoadout.configurationId:undefined);
    const recharge = Math.max(0, cooldown - (moveCounter - navigation.lastPrecision));
    const config=getConfiguration(runLoadout?.configurationId);
    const cs=readCorePhaseState?.() || {};
    const configRules=config&&!config.original?resolveCoreRules(config.coreId,config.id):null;
    let configStatus=config?t('config.'+config.name+'.short'):'';
    if(config?.name==='geometer'||config?.name==='pendulum')configStatus=t('config.remaining',{count:Math.max(0,(config.name==='geometer'?configRules.beaconRefundCap:configRules.rotationRefundCap)-(config.name==='geometer'?(cs.beaconRefunds||0):(cs.rotationRefunds||0))),max:config.name==='geometer'?configRules.beaconRefundCap:configRules.rotationRefundCap});
    if(config?.name==='recycler')configStatus=t('config.wall_gold',{count:cs.wallGold||0,max:configRules.wallGoldCap});
    if(config?.name==='investor')configStatus=t('config.interest',{count:phaseInterest(gold,configRules)});
    if(config?.name==='titan')configStatus=t('config.impact',{status:t(cs.lastImpactCycle===Math.floor(moveCounter/3)?'config.recharge':'config.ready')});
    const isEntropic = activeAnomaly?.id === 'entropic';

    const giroLevel = activeRelics.find(relic => relic.id === 'giroscopio')?.level || 0;
    const rotationPrediction = forcedRotation === 'cw' ? 90 : forcedRotation === 'ccw' ? -90 : nextRotationDelta;
    const rotationSymbol = { 90: '+90°', '-90': '−90°', 180: '180°' }[rotationPrediction];
    const remainingRotation = Math.max(0, movesToGravityShift);
    const rotationCharge = Math.min(100, 100 * (1 - remainingRotation / getBaseMovesToShift()));
    const rotationLabel = isChoosingRotation
        ? t('hud.choose_gravity')
        : stasisMovesLeft > 0
            ? t('hud.rotation_stasis')
            : t(remainingRotation === 1 ? 'hud.rotation_one' : 'hud.rotation_many', { count: remainingRotation });
    const progress = targetScore > 0 ? Math.min(100, (score / targetScore) * 100) : 0;
    const relicCount = activeRelics.filter(relic => !relic.rarity).length;
    const activeArtifacts = activeRelics.filter(relic => relic.rarity === 'rare' && relic.type === 'active');

    return (
        <>
            <header className="qdrop-arena-header">
                <div className="qdrop-arena-title">
                    <GameBrand />
                    {activeAnomaly ? (
                        <button type="button" className="qdrop-boss-signal" data-anomaly={activeAnomaly.id}
                            onClick={() => setDetail({ kind: 'anomaly', item: activeAnomaly })}
                            aria-label={t('hud.boss_info', { phase, name: t(`anomaly.${activeAnomaly.id}.name`, activeAnomaly.name) })}>
                            <EntityVisual id={activeAnomaly.id} />
                            <span><small className="phase-indicator">{t('hud.boss_phase', { phase })}</small>
                                <strong>{t(`anomaly.${activeAnomaly.id}.short`, activeAnomaly.name)}</strong></span>
                        </button>
                    ) : <span className="qdrop-phase phase-indicator">{t('ui.phase')} {phase}</span>}
                </div>
                <div className="qdrop-arena-tools">
                    <button type="button" onClick={onOpenRules} className="qdrop-button qdrop-icon-button qdrop-quiet-button" aria-label={t('main.rules')} title={t('main.rules')}>
                        <BookOpen size={18} aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => setIsAlmanacOpen(true)} className="qdrop-button qdrop-icon-button qdrop-quiet-button almanac-button" aria-label={t('main.almanac')} title={t('main.almanac')}>
                        <Library size={18} aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => setIsStatsModalOpen(true)} className="qdrop-button qdrop-icon-button qdrop-quiet-button stats-button" aria-label={t('stats.title')} title={t('stats.title')}>
                        <BarChart2 size={18} aria-hidden="true" />
                    </button>
                    <button type="button" onClick={onOpenSettings} className="qdrop-button qdrop-icon-button qdrop-quiet-button" aria-label={t('settings.title')} title={t('settings.title')}>
                        <Settings size={18} aria-hidden="true" />
                    </button>
                </div>
            </header>

            <div className="qdrop-scoreboard">
                <div className="qdrop-objective">
                    <span className="qdrop-label atlas-target-label">{t(phase === QUARRY.phase && quarryRoute ? 'route.quarry' : 'ui.target')}{runRoute?.mode==='expedition'&&<span className="atlas-hud-location" title={t('atlas.sector.'+themeForPhase(phase))+' · '+t('atlas.route.'+runRoute.activeNode.type+'.name')}><span>{t('atlas.sector',{sector:sectorForPhase(phase)})}</span><strong>{t(sectorForPhase(phase)>4?'atlas.sector.deep':'atlas.sector.'+themeForPhase(phase))}</strong></span>}</span>
                    <div className="qdrop-score-line">
                        <strong className="qdrop-score qdrop-number score-indicator">
                            {showEffects ? (
                                <CountUp end={score} preserveValue duration={0.28} formattingFn={formatCompactNumber} />
                            ) : formatCompactNumber(score)}
                        </strong>
                        <span className="qdrop-number qdrop-target target-score-indicator"> / {formatCompactNumber(targetScore)}</span>
                    </div>
                    <progress className="qdrop-score-progress score-progress" max={100} value={progress} aria-label={t('ui.target')} />
                </div>
                <div className="qdrop-moves" data-low={movesLeft <= 3 ? 'critical' : movesLeft <= 7 ? 'warning' : undefined}>
                    <span className="qdrop-label">{t('ui.moves')}</span>
                    <strong className="qdrop-number moves-indicator">{movesLeft}</strong>
                </div>
                <ScoreFeedback bursts={boardEvents} singularity={singularityActive} phaseMultiplier={phaseScoreMultiplier}>
                    {configRules&&<span className="qdrop-system-signal" data-signal="configuration" title={t('config.'+config.name+'.desc')}>{t('config.'+config.name+'.name')} <small>{configStatus}</small></span>}
                    {plan?.beacon != null && <span className="qdrop-system-signal" data-signal="beacon"
                        title={activeAnomaly?.id === 'parallax' && plan.remaining === 1 ? t('nav.last_chance') : t('nav.beacon')}>
                        {t(plan.claimed ? 'nav.beacon_done' : 'nav.beacon_turn', { lane: plan.beacon + 1, left: plan.remaining })}
                        {selectedCore === 'core_cartographer' && <small>{navigation.captures % 2}/2</small>}
                    </span>}
                    {plan?.gate != null && <span className="qdrop-system-signal" data-signal="gate">
                        {t('nav.gate_turn', { lane: plan.gate + 1, left: 2 - moveCounter % 2 })}</span>}
                    {limit > 0 && <span className="qdrop-system-signal" data-signal="precision">
                        {t(recharge ? 'nav.precision_wait' : 'nav.precision', { limit, wait: recharge })}</span>}
                    {launchStreak > 0 && <span title={t('stats.max_streak')}><Flame size={14} aria-hidden="true" /> ×{calculateStreakMultiplier(launchStreak, activeRelics).toFixed(2)}</span>}
                    {phaseScoreMultiplier > 1 && <span title={t('stats.multipliers')}><Sparkles size={14} aria-hidden="true" /> ×{phaseScoreMultiplier}</span>}
                    {currentMultipliers.total > 1 && <span title={t('stats.total_mult')}><Zap size={14} aria-hidden="true" /> ×{currentMultipliers.total.toFixed(2)}</span>}
                    {stasisMovesLeft > 0 && <span title={t('hud.rotation_stasis')}><Hourglass size={14} aria-hidden="true" /> {stasisMovesLeft}</span>}
                    {overdriveMovesLeft > 0 && <span title={t('relic.overdrive.name')}><Zap size={14} aria-hidden="true" /> {overdriveMovesLeft}</span>}
                </ScoreFeedback>
            </div>

            <div className="qdrop-controls">
                <div className="qdrop-rotation rotation-counter" data-imminent={remainingRotation <= 1 && stasisMovesLeft === 0}>
                    <span className="qdrop-rotation-dial" style={{ '--turn-charge': `${rotationCharge}%` }} aria-hidden="true">
                        <span>{stasisMovesLeft > 0 ? <Hourglass size={19} /> : <RotateCw size={20} />}</span>
                    </span>
                    <div>
                        <span className="qdrop-label">{t('hud.rotation')}</span>
                        <strong className="qdrop-rotation-label">{rotationLabel}</strong>
                        {(giroLevel > 0||runLoadout?.configurationId==='core_chaotic:inversion') && rotationSymbol && (
                            <span className="qdrop-prediction qdrop-number">{t('hud.next_dir')} {rotationSymbol}</span>
                        )}
                    </div>
                    {giroLevel === 2 && (
                        <button type="button" className="qdrop-button qdrop-rotation-mode" onClick={() => setForcedRotation(forcedRotation === 'cw' ? 'ccw' : forcedRotation === 'ccw' ? null : 'cw')}>
                            {forcedRotation === 'cw' ? '+90°' : forcedRotation === 'ccw' ? '−90°' : t('hud.rotation_auto')}
                        </button>
                    )}
                </div>
                <div className="qdrop-piece-pair">
                    <div className="qdrop-piece-slot next-piece-indicator">
                        <span className="qdrop-label">{t('hud.next')}</span>
                        <div className={`qdrop-hud-piece ${isEntropic ? 'qdrop-hidden-piece' : ''}`}>
                            {isEntropic ? '?' : <BlockVisual value={launch.value} />}
                            {!isEntropic && launch.value === 0 && <span className="sr-only">{t('gadget.dark_matter.name')}</span>}
                        </div>
                        {!isEntropic && launch.threshold > 0 && (
                            <span className="qdrop-piece-tag" title={t('relic.twin_drop.name')}>{launch.ready ? '×2' : `${twinDropCounter + 1}/${launch.threshold}`}</span>
                        )}
                        {!isEntropic && (launch.boosted || isNextPiecePromoted) && <span className="qdrop-piece-tag qdrop-piece-upgrade">+1</span>}
                    </div>
                    <button
                        type="button"
                        className={`qdrop-piece-slot reserve-indicator ${reservedPieceGlow ? 'qdrop-reserve-promoted' : ''}`}
                        onClick={exchangeReservedPiece}
                        disabled={isEntropic || isAnimating || isChoosingRotation}
                        data-recalled={hasExchangedThisTurn && !isEntropic || undefined}
                        aria-keyshortcuts="R"
                        title={`${t('hud.reserve')} (R)`}
                    >
                        <span className="qdrop-label">{t('hud.reserve')}</span>
                        <span className={`qdrop-hud-piece ${reservedPiece == null ? 'qdrop-empty-piece' : ''}`}>
                            {reservedPiece == null ? '–' : <BlockVisual value={reservedPiece} />}
                            {reservedPiece === 0 && <span className="sr-only">{t('gadget.dark_matter.name')}</span>}
                        </span>
                    </button>
                </div>
            </div>

            <div className="qdrop-loadout">
                <div className="qdrop-loadout-head">
                    <div className="qdrop-loadout-title relic-slots-indicator">
                        <span className="qdrop-label">{t('hud.relics')}</span>
                        <span className="qdrop-number">{relicCount}/{calculateMaxRelicSlots(metaUpgrades, activeRelics)}</span>
                    </div>
                    <DiscoveryToast />
                </div>
                {activeRelics.length > 0 && (
                    <div className="qdrop-relic-racks">
                        {activeArtifacts.length > 0 && (
                            <div className="qdrop-relic-rack">
                                {activeArtifacts.map(artifact => {
                                    const cooldown = gadgetCooldowns[artifact.id];
                                    const title = t(`relic.${artifact.id}.name`, artifact.name);
                                    return (
                                        <button key={artifact.id} type="button" className="qdrop-button qdrop-artifact-button" disabled={cooldown > 0 || isAnimating}
                                            aria-pressed={activeGadget === artifact.id} onClick={() => triggerActiveArtifact(artifact.id)} aria-label={title} title={title}>
                                            <RelicIcon id={artifact.id} size={18} className="qdrop-relic-icon" />
                                            {cooldown > 0 && <span className="qdrop-relic-level">{cooldown > 10000 ? t('ui.run_lock') : cooldown > 100 ? t('ui.phase_lock') : cooldown}</span>}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                        <div className="qdrop-relic-rack">
                            {activeRelics.map(relic => (
                                <button key={relic.id} type="button" className="qdrop-button qdrop-icon-button qdrop-relic-button" onClick={() => setDetail({ kind: 'relic', item: relic })}
                                    data-relic={relic.id}
                                    aria-label={t(`relic.${relic.id}.name`, relic.name)} title={t(`relic.${relic.id}.name`, relic.name)}>
                                    <RelicIcon id={relic.id} size={18} level={relic.level} className="qdrop-relic-icon" />
                                    {activations.has(relic.id) && <i key={activations.get(relic.id)} className="qdrop-relic-activation" aria-hidden="true" />}
                                    {!relic.rarity && <span className="qdrop-relic-level">L{relic.level || 1}</span>}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {detail && createPortal(
                <div className="qdrop-overlay qdrop-overlay-detail" onClick={() => setDetail(null)}>
                    <section className="qdrop-dialog qdrop-detail" data-kind={detail.kind} data-tier={detail.kind === 'relic' && !detail.item.rarity ? getRelicTier(detail.item) : undefined} data-anomaly={detail.kind === 'anomaly' ? detail.item.id : undefined} role="dialog" aria-modal="true" aria-labelledby="qdrop-detail-title" onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key === 'Escape') setDetail(null); }}>
                        <button type="button" autoFocus className="qdrop-button qdrop-icon-button qdrop-quiet-button qdrop-dialog-close" onClick={() => setDetail(null)} aria-label={t('discovery.close')}><X size={19} /></button>
                        {detail.kind === 'relic'
                            ? <RelicIcon id={detail.item.id} unframed className="qdrop-detail-art" />
                            : <EntityVisual id={detail.item.id} className="qdrop-detail-art" />}
                        <h2 id="qdrop-detail-title">{t(`${detail.kind}.${detail.item.id}.name`, detail.item.name)}</h2>
                        {detail.kind === 'relic' && !detail.item.rarity && <div className="qdrop-detail-grade">
                            <TierMark tier={getRelicTier(detail.item)} /><LevelMark level={detail.item.level || 1} />
                        </div>}
                        {detail.item.rarity && <RareRelicUse relic={detail.item} />}
                        {detail.kind === 'relic' ? (
                            <ul>
                                {getRelicDescriptions(detail.item).map(({ level, text }) => (
                                    <li key={level} data-current={level === (detail.item.level || 1)}>
                                        {!detail.item.rarity && <span className="qdrop-number">L{level}</span>}
                                        {t(`relic.${detail.item.id}.desc${level === 1 ? '' : `L${level}`}`, text)}
                                    </li>
                                ))}
                            </ul>
                        ) : <p><AnomalyEffect anomaly={detail.item} phase={phase} relics={activeRelics} /></p>}
                    </section>
                </div>,
                document.body
            )}

            {isChoosingRotation && createPortal(
                <div className="qdrop-overlay qdrop-overlay-choice">
                    <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                        className="qdrop-dialog qdrop-gravity-choice" role="dialog" aria-modal="true" aria-labelledby="qdrop-gravity-title">
                        <Compass size={25} aria-hidden="true" />
                        <h2 id="qdrop-gravity-title">{t('hud.choose_gravity')}</h2>
                        <div className="qdrop-direction-grid">
                            {directionControls.map(control => (
                                <button type="button" key={control.direction} className="qdrop-button qdrop-icon-button" data-direction={control.direction}
                                    autoFocus={control.direction === 'up'} onClick={() => setManualGravity(control.direction)} aria-label={t(`hud.direction_${control.direction}`)}>
                                    <control.Icon size={22} aria-hidden="true" />
                                </button>
                            ))}
                        </div>
                    </motion.section>
                </div>,
                document.body
            )}
            <StatsModal isOpen={isStatsModalOpen} onClose={() => setIsStatsModalOpen(false)} />
        </>
    );
};

export default GameHUD;
