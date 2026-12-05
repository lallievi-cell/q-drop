import React, { useState } from 'react';
import { Play, ChevronLeft, ChevronRight, Lock, ShieldCheck, X, Settings, Trophy, BarChart3, RotateCcw, Calendar, Hash, Gem, Flame, Layers, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGame } from '../../context/GameContext';
import { CORES_DB } from '../../utils/constants';
import { loadActiveRun,readActiveRunStatus } from '../../utils/storage';
import { resolveSharedRun } from '../../engine/runShare';
import { resolveExpeditionShare } from '../../engine/expeditionShare';
import { getConfiguration } from '../../engine/coreConfigurations';
import { getDailySeed } from '../../engine/prng';
import SettingsModal from './SettingsModal';
import SyncTerminal from './SyncTerminal';
import DiscoveryArchive from './DiscoveryArchive';
import CoreMastery from './CoreMastery';
import MasteryBadge from './MasteryBadge';
import { masteryLevel } from '../../engine/mastery';
import { menuArt } from './menuArtwork';
import { DISCOVERIES, getDiscoveryStatus } from '../../engine/discoveries';
import { EntityVisual } from './EntitySvgArtwork';
import { useDialogEscape } from '../../hooks/useDialogEscape';
import { useTranslation } from '../../hooks/useTranslation';
import { useGameUpdate } from '../../hooks/useGameUpdate';

import GameBrand from './GameBrand';
import BlockVisual from '../game/BlockVisual';
import bgMusic from '../../assets/bg-music.mp3';

const MainMenu = ({ onStart, onShowRules }) => {
    const { 
        sfx, 
        quantumFragments, 
        unlockedCores, 
        selectedCore, 
        setSelectedCore, 
        unlockCore, 
        isAlmanacOpen,
        setIsAlmanacOpen, 
        setGameState, 
        setIsTutorialActive,
        setHasSeenTutorial,
        persistentStats,
        discoveredRelics, unlockedRelics, claimedDiscoveries, coreMastery,
        resumeSavedRun, equippedConfigurations, setRunLoadout,hasSeenTutorial,expeditionEnabled,
    } = useGame();
    
    const { t } = useTranslation();
    const updateStatus=useGameUpdate();
    const savedRun = React.useMemo(() => {
        const status=readActiveRunStatus();
        return expeditionEnabled&&status.status==='expedition'?status.snapshot:loadActiveRun();
    }, [expeditionEnabled]);

    const profileLocked=savedRun?.runRoute?.mode==='expedition';
    const [showStats, setShowStats] = useState(false);
    const [showArchive, setShowArchive] = useState(false);
    const [showMastery, setShowMastery] = useState(false);
    const masteryButtonRef = React.useRef(null);
    const archiveButtonRef = React.useRef(null);
    const readyDiscoveries = DISCOVERIES.filter(item => getDiscoveryStatus(item, persistentStats, { discoveredRelics, unlockedRelics, claimedDiscoveries }).ready).length;
    const [showSeedInput, setShowSeedInput] = useState(false);
    const [customSeed, setCustomSeed] = useState('');
    const seedPreview=(expeditionEnabled?resolveExpeditionShare:resolveSharedRun)(customSeed,{unlockedCores,coreMastery},selectedCore,equippedConfigurations);
    const previewConfig=seedPreview.ok?getConfiguration(seedPreview.configurationId):null;
    const seedBlocked=!seedPreview.ok||(!hasSeenTutorial&&!previewConfig?.original);
    const recordsButtonRef = React.useRef(null);
    const settingsButtonRef = React.useRef(null);
    const terminalButtonRef = React.useRef(null);
    const seedButtonRef = React.useRef(null);
    const todayDailySeed = getDailySeed();
    const todayDailyBest = persistentStats?.dailyLastDate === todayDailySeed ? (persistentStats?.dailyBestScore || 0) : 0;

    // Gestione Musica
    React.useEffect(() => {
        sfx.startBGM(bgMusic);
    }, [sfx]);

    const [showMetaShop, setShowMetaShop] = useState(false);
    const [showSettings, setShowSettings] = useState(false);

    // Find the currently selected core's index on mount to show it first
    const [viewingCoreIdx, setViewingCoreIdx] = useState(() => {
        const idx = CORES_DB.findIndex(c => c.id === selectedCore);
        return idx !== -1 ? idx : 0;
    });

    const currentCore = CORES_DB[viewingCoreIdx];
    const currentConfig=getConfiguration(equippedConfigurations?.[currentCore.id]);
    const coreArt=currentConfig?.artKey||currentCore.id;
    const isUnlocked = unlockedCores.includes(currentCore.id);
    const isSelected = selectedCore === currentCore.id;
    const rank = masteryLevel(coreMastery, currentCore.id);
    const pendingMastery = rank - (coreMastery.cores[currentCore.id]?.claimedRewards.length || 0);

    const handleNextCore = () => setViewingCoreIdx(v => (v + 1) % CORES_DB.length);
    const handlePrevCore = () => setViewingCoreIdx(v => (v - 1 + CORES_DB.length) % CORES_DB.length);
    const closeSeed = () => {
        setShowSeedInput(false);
        requestAnimationFrame(() => seedButtonRef.current?.focus());
    };

    const closeRecords = () => {
        setShowStats(false);
        requestAnimationFrame(() => recordsButtonRef.current?.focus({ preventScroll: true }));
    };

    useDialogEscape(showSeedInput ? closeSeed : showStats ? closeRecords : undefined);

    const handleCoreAction = () => {
        if (!isUnlocked) {
            // Se cerchi di sbloccarlo e l'unlock ha successo, selezionalo in automatico
            if (unlockCore(currentCore.id, currentCore.unlockCost)) {
                setSelectedCore(currentCore.id);
            }
        } else {
            setSelectedCore(currentCore.id);
        }
    };

    return (
        <main className="qdrop-menu">
            <div className="qdrop-menu-shell" inert={showMetaShop || showStats || showArchive || showMastery || showSettings || isAlmanacOpen || showSeedInput}>
                <header className="qdrop-menu-header">
                    <span className="qdrop-fragment-balance" title={t('gameover.fragments')}>
                        <Gem aria-hidden="true" />
                        <span><small>{t('archive.balance')}</small><strong className="qdrop-number">{quantumFragments}</strong></span>
                    </span>
                    <div className="qdrop-home-call-sign"><i aria-hidden="true" /> {expeditionEnabled?'EXP · BETA':'Q-LAB'} <span className="qdrop-build-id">/{(import.meta.env.VITE_BUILD_ID || 'dev').slice(0,7)}</span></div>
                    <button type="button" ref={settingsButtonRef} onClick={() => setShowSettings(true)} className="qdrop-button qdrop-icon-button qdrop-quiet-button"
                        data-update-ready={updateStatus==='waiting'} aria-label={t('settings.title')+(updateStatus==='waiting'?' · '+t('pwa.waiting'):'')} title={updateStatus==='waiting'?t('pwa.waiting'):t('settings.title')}>
                        <Settings size={20} aria-hidden="true" />
                        {updateStatus==='waiting'&&<span className="qdrop-update-indicator" aria-hidden="true"/>}
                    </button>
                </header>

                <div className="qdrop-menu-stage">
                    <section className="qdrop-menu-intro">
                        <GameBrand as="h1" className="qdrop-menu-wordmark" />
                        <p className="qdrop-menu-description">{t('main.game_description')}</p>
                        {import.meta.env.VITE_QDROP_REACTOR_EARLY_ACCESS==='1'&&<a data-qdrop-v2-link className="qdrop-button qdrop-quiet-button" href={import.meta.env.BASE_URL} style={{display:'inline-flex',alignItems:'center',justifyContent:'center',gap:6,textDecoration:'none',margin:'4px 0'}}>Q-DROP V2 · Early Access <ChevronRight size={16} aria-hidden="true"/></a>}

                        <div className="qdrop-menu-actions" data-resume={Boolean(savedRun)}>
                            {savedRun && (
                                <button type="button" onClick={resumeSavedRun} className="qdrop-button qdrop-button-primary qdrop-play-button">
                                    <Play size={18} fill="currentColor" aria-hidden="true" />
                                    <span className="qdrop-home-action-copy"><strong>{t('main.resume_run')}</strong><small className="qdrop-resume-phase">{t('ui.phase')} {savedRun.phase}</small></span>
                                    <ChevronRight className="qdrop-home-action-chevron" size={19} aria-hidden="true" />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => onStart()}
                                className={`qdrop-button qdrop-play-button ${savedRun ? '' : 'qdrop-button-primary'}`}
                            >
                                {savedRun ? <RotateCcw size={18} aria-hidden="true" /> : <Play size={18} fill="currentColor" aria-hidden="true" />}
                                <span className="qdrop-home-action-copy"><strong>{t(savedRun ? 'main.new_run' : 'main.start_run')}</strong></span>
                                {!savedRun && <ChevronRight className="qdrop-home-action-chevron" size={19} aria-hidden="true" />}
                            </button>
                        </div>

                        <div className="qdrop-menu-modes">
                            <button type="button" onClick={() => onStart({ isDaily: true })} className="qdrop-button qdrop-quiet-button">
                                <Calendar size={16} aria-hidden="true" />
                                <span>{t('main.daily_run')}</span>
                                {todayDailyBest > 0 && <span className="qdrop-number qdrop-daily-best">{todayDailyBest.toLocaleString()}</span>}
                            </button>
                            <button type="button" ref={seedButtonRef} onClick={() => setShowSeedInput(true)} className="qdrop-button qdrop-quiet-button"
                                aria-haspopup="dialog" aria-expanded={showSeedInput}>
                                <Hash size={16} aria-hidden="true" />
                                {t('main.seed_toggle')}
                            </button>
                        </div>

                    </section>

                    <section className="qdrop-core-bay" data-core={currentCore.id} aria-labelledby="qdrop-core-title">
                        <header className="qdrop-core-bay-header">
                            <button type="button" onClick={handlePrevCore} className="qdrop-button qdrop-icon-button qdrop-quiet-button"
                                aria-label={t('main.core_previous')}>
                                <ChevronLeft size={22} aria-hidden="true" />
                            </button>
                            <div className="qdrop-core-header-copy"><span><i /> {t('main.core_selector')}</span><strong>{String(viewingCoreIdx + 1).padStart(2, '0')} / {String(CORES_DB.length).padStart(2, '0')}</strong></div>
                            <div className="qdrop-core-pagination" aria-label={t('main.core_selector')}>
                            {CORES_DB.map((core, index) => <button key={core.id} type="button" aria-label={t('core.' + core.id + '.name', core.name)} aria-pressed={index === viewingCoreIdx} onClick={() => setViewingCoreIdx(index)}><i /></button>)}
                        </div>
                            <button type="button" onClick={handleNextCore} className="qdrop-button qdrop-icon-button qdrop-quiet-button"
                                aria-label={t('main.core_next')}>
                                <ChevronRight size={22} aria-hidden="true" />
                            </button>
                        </header>
                        <div className="qdrop-core-chamber" aria-hidden="true">
                            <div className="qdrop-core-ring">
                                <AnimatePresence mode="wait" initial={false}>
                                    <motion.div key={coreArt} className="qdrop-core-art"
                                        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .16 }}>
                                        <EntityVisual id={coreArt} />
                                    </motion.div>
                                </AnimatePresence>
                            </div>
                            <span className="qdrop-core-contact qdrop-core-contact-left" />
                            <span className="qdrop-core-contact qdrop-core-contact-right" />
                        </div>

                        <div className="qdrop-core-selector">
                            
                            <div className="qdrop-core-copy" aria-live="polite">
                                {CORES_DB.map(core => (
                                    <div key={core.id} aria-hidden={core.id !== currentCore.id}
                                        style={{ gridArea: '1 / 1', visibility: core.id === currentCore.id ? 'visible' : 'hidden' }}>
                                        <h2 id={core.id === currentCore.id ? 'qdrop-core-title' : undefined}>{t(`core.${core.id}.name`, core.name)}</h2>
                                        <p>{getConfiguration(equippedConfigurations?.[core.id])?.original===false ? t('config.'+getConfiguration(equippedConfigurations[core.id]).name+'.name')+' · '+t('config.'+getConfiguration(equippedConfigurations[core.id]).name+'.short') : t(`core.${core.id}.desc`, core.desc)}</p>
                                    </div>
                                ))}
                            </div>
                            
                        </div>

                        <div className="qdrop-core-footer">
                        
                        {isSelected ? (
                            <p className="qdrop-core-status"><ShieldCheck size={16} aria-hidden="true" />{t('main.core_equipped')}</p>
                        ) : (
                            <button type="button" onClick={handleCoreAction} disabled={profileLocked||(!isUnlocked && quantumFragments < currentCore.unlockCost)}
                                className="qdrop-button qdrop-core-action">
                                {isUnlocked ? t('main.core_equip') : (
                                    <>
                                        <Lock size={15} aria-hidden="true" />
                                        {t('main.core_unlock')}
                                        <Gem size={14} aria-hidden="true" />
                                        {currentCore.unlockCost}
                                    </>
                                )}
                            </button>
                        )}
                        <button ref={masteryButtonRef} type="button" className="qdrop-button qdrop-core-mastery-action" aria-haspopup="dialog" disabled={profileLocked} onClick={() => setShowMastery(true)}>
                            <MasteryBadge level={rank}/><span>{t('mastery.title')} <b>{['0','I','II','III'][rank]}</b></span>
                            {pendingMastery > 0 && <span className="qdrop-mastery-ready">{pendingMastery}</span>}<ChevronRight size={17}/>
                        </button>
                        </div>
                    </section>
                </div>

                <nav className="qdrop-menu-nav" aria-label={t('main.menu_links')}>
                    <div className="qdrop-home-section-title"><span>{t('main.home_progression')}</span><i /></div>
                    <div className="qdrop-home-nav-grid qdrop-home-nav-progression">
                        <button type="button" onClick={() => setIsAlmanacOpen(true)} className="qdrop-button qdrop-home-tile"><span className="qdrop-home-tile-icon"><img src={menuArt('almanac')} alt="" draggable={false} /></span><span className="qdrop-home-tile-label">{t('main.almanac')}</span></button>
                        <button type="button" ref={archiveButtonRef} disabled={profileLocked} onClick={() => setShowArchive(true)} className="qdrop-button qdrop-home-tile qdrop-archive-link" data-ready={readyDiscoveries > 0} aria-haspopup="dialog"><span className="qdrop-home-tile-icon"><img src={menuArt('archive')} alt="" draggable={false} /></span><span className="qdrop-home-tile-label">{t('archive.nav')}</span>{readyDiscoveries > 0 && <span className="qdrop-archive-count" aria-label={t('archive.ready_count', { count: readyDiscoveries })}>{readyDiscoveries}</span>}</button>
                        <button type="button" ref={terminalButtonRef} disabled={profileLocked} onClick={() => setShowMetaShop(true)} className="qdrop-button qdrop-home-tile"><span className="qdrop-home-tile-icon"><img src={menuArt('shop')} alt="" draggable={false} /></span><span className="qdrop-home-tile-label">{t('main.shop')}</span></button>
                    </div>
                    <div className="qdrop-home-nav-grid qdrop-home-nav-secondary">
                        <button type="button" onClick={onShowRules} className="qdrop-button qdrop-home-tile"><span className="qdrop-home-tile-icon"><img src={menuArt('rules')} alt="" draggable={false} /></span><span className="qdrop-home-tile-label">{t('main.rules')}</span></button>
                        <button type="button" ref={recordsButtonRef} onClick={() => setShowStats(true)} className="qdrop-button qdrop-home-tile"><span className="qdrop-home-tile-icon"><img src={menuArt('records')} alt="" draggable={false} /></span><span className="qdrop-home-tile-label">{t('main.records')}</span></button>
                        <button type="button" className="qdrop-button qdrop-home-tile" disabled={profileLocked} onClick={() => {
                            setRunLoadout(null);
                            setHasSeenTutorial(false);
                            setGameState('playing');
                            setIsTutorialActive(true);
                        }}><span className="qdrop-home-tile-icon"><img src={menuArt('tutorial')} alt="" draggable={false} /></span><span className="qdrop-home-tile-label">{t('main.tutorial')}</span></button>
                    </div>
                </nav>
            </div>

            {showSeedInput && (
                <div className="qdrop-overlay qdrop-overlay-seed" onClick={closeSeed}>
                    <section className="qdrop-dialog qdrop-seed-dialog" role="dialog" aria-modal="true" aria-labelledby="qdrop-seed-title"
                        onClick={event => event.stopPropagation()}>
                        <h2 id="qdrop-seed-title">{t('main.seed_toggle')}</h2>
                        <button type="button" autoFocus onClick={closeSeed} className="qdrop-button qdrop-icon-button qdrop-quiet-button qdrop-dialog-close"
                            aria-label={t('discovery.close')}><X size={19} aria-hidden="true" /></button>
                        <form className="qdrop-seed-form" onSubmit={event => {
                            event.preventDefault();
                            if(!seedBlocked)onStart({seed:customSeed.trim()});
                        }}>
                            <input type="text" value={customSeed} maxLength={256} onChange={event => setCustomSeed(event.target.value)}
                                placeholder={t('main.seed_placeholder')} aria-label={t('main.seed_placeholder')} />
                            <p className="qdrop-seed-preview" aria-live="polite">{seedPreview.ok?(seedBlocked?t('config.share.tutorial'):t('core.'+previewConfig.coreId+'.name')+' · '+t('config.'+previewConfig.name+'.name')):customSeed.trim()?t('config.share.'+seedPreview.error):t('config.share.hint')}</p>
                            <p className="qdrop-seed-preview">{t('config.share.limit')}</p>
                            <button type="submit" disabled={seedBlocked} className="qdrop-button qdrop-button-primary">{t('main.seed_go')}</button>
                        </form>
                    </section>
                </div>
            )}

            <AnimatePresence>{showMastery && <CoreMastery initialCore={currentCore.id} onClose={() => {
                setShowMastery(false);
                requestAnimationFrame(() => masteryButtonRef.current?.focus({ preventScroll: true }));
            }}/>}</AnimatePresence>

            <AnimatePresence>{showArchive && <DiscoveryArchive onClose={() => {
                setShowArchive(false);
                requestAnimationFrame(() => archiveButtonRef.current?.focus({ preventScroll: true }));
            }} />}</AnimatePresence>

            {showMetaShop && <SyncTerminal onClose={() => {
                setShowMetaShop(false);
                requestAnimationFrame(() => terminalButtonRef.current?.focus({ preventScroll: true }));
            }} />}

            {/* Hall of Fame Modal Overlay */}
            <AnimatePresence>
                {showStats && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="qdrop-overlay"
                    >
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="qdrop-dialog qdrop-records-panel" role="dialog" aria-modal="true" aria-labelledby="qdrop-records-title"
                        >

                            {/* Modal Header */}
                            <div className="qdrop-panel-heading qdrop-menu-panel-heading flex justify-between items-center">
                                <div className="flex items-center gap-2">
                                    <Trophy size={20} className="text-amber-500" />
                                    <div>
                                        <h2 id="qdrop-records-title" className="qdrop-section-heading">{t('stats.global.title', 'Records')}</h2>
                                        <p className="text-[10px] text-slate-400 uppercase tracking-widest">{t('main.records_desc', 'Lifetime Milestones')}</p>
                                    </div>
                                </div>
                                <button type="button" autoFocus onClick={closeRecords} className="qdrop-button qdrop-icon-button qdrop-quiet-button" aria-label={t('discovery.close')}>
                                    <X size={20} />
                                </button>
                            </div>

                            <div className="qdrop-records-body">
                                <dl className="qdrop-records-best">
                                    <div><dt>{t('stats.global.best_score')}</dt><dd>{persistentStats.bestScore.toLocaleString()}</dd></div>
                                    <div><dt>{t('stats.global.best_phase')}</dt><dd>{persistentStats.bestPhase}</dd></div>
                                </dl>
                                <dl className="qdrop-records-ledger">
                                    {[
                                        ['total_points', BarChart3, persistentStats.totalPoints.toLocaleString()],
                                        ['total_runs', Gem, persistentStats.totalRuns],
                                        ['total_fusions', Zap, persistentStats.totalFusions],
                                        ['total_walls', Layers, persistentStats.totalWallsDestroyed],
                                        ['max_combo', Flame, '×' + persistentStats.maxCombo],
                                        ['max_merge', Trophy, persistentStats.maxMerge],
                                    ].map(([stat, Icon, value]) => <div key={stat}>
                                        <dt>{React.createElement(Icon, { size: 16, 'aria-hidden': true })}{t('stats.global.' + stat)}</dt>
                                        <dd>{stat === 'max_merge' && value > 0
                                            ? <span className="qdrop-record-cube"><BlockVisual value={value} /></span> : value}</dd>
                                    </div>)}
                                </dl>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Settings Modal */}
            <AnimatePresence>
                {showSettings && <SettingsModal onClose={() => {
                    setShowSettings(false);
                    requestAnimationFrame(() => settingsButtonRef.current?.focus({ preventScroll: true }));
                }} />}
            </AnimatePresence>
        </main>
    );
};

export default MainMenu;
