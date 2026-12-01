import React, { useState } from 'react';
import { Play, ChevronLeft, ChevronRight, Lock, ShieldCheck, X, CheckCircle2, Library, Info, Settings, Trophy, BarChart3, RotateCcw, Calendar, Hash, Gem, ShoppingBag, Flame, Layers, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGame } from '../../context/GameContext';
import { CORES_DB, RELICS_DB, CONSTELLATIONS_DB } from '../../utils/constants';
import { loadActiveRun } from '../../utils/storage';
import { getDailySeed } from '../../engine/prng';
import SettingsModal from './SettingsModal';
import RelicIcon from './RelicIcon';
import { EntityVisual } from './EntitySvgArtwork';
import { useTranslation } from '../../hooks/useTranslation';

import GameBrand from './GameBrand';
import bgMusic from '../../assets/bg-music.mp3';

const MainMenu = ({ onStart, onShowRules }) => {
    const { 
        sfx, 
        quantumFragments, 
        setQuantumFragments, 
        unlockedCores, 
        selectedCore, 
        setSelectedCore, 
        unlockCore, 
        unlockedRelics, 
        setUnlockedRelics, 
        metaUpgrades, 
        setMetaUpgrades, 
        isAlmanacOpen,
        setIsAlmanacOpen, 
        setGameState, 
        setIsTutorialActive,
        setHasSeenTutorial,
        persistentStats,
        resumeSavedRun,
    } = useGame();
    
    const { t } = useTranslation();
    const savedRun = React.useMemo(() => loadActiveRun(), []);

    const [showStats, setShowStats] = useState(false);
    const [showSeedInput, setShowSeedInput] = useState(false);
    const [customSeed, setCustomSeed] = useState('');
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
    const isUnlocked = unlockedCores.includes(currentCore.id);
    const isSelected = selectedCore === currentCore.id;

    const handleNextCore = () => setViewingCoreIdx(v => (v + 1) % CORES_DB.length);
    const handlePrevCore = () => setViewingCoreIdx(v => (v - 1 + CORES_DB.length) % CORES_DB.length);
    const closeSeed = () => {
        setShowSeedInput(false);
        requestAnimationFrame(() => seedButtonRef.current?.focus());
    };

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
            <div className="qdrop-menu-shell" inert={showMetaShop || showStats || showSettings || isAlmanacOpen || showSeedInput}>
                <header className="qdrop-menu-header">
                    <span className="qdrop-fragment-balance" title={t('gameover.fragments')}>
                        <Gem size={18} aria-hidden="true" />
                        <span className="qdrop-number">{quantumFragments}</span>
                    </span>
                    <button type="button" onClick={() => setShowSettings(true)} className="qdrop-button qdrop-icon-button qdrop-quiet-button"
                        aria-label={t('settings.title')} title={t('settings.title')}>
                        <Settings size={20} aria-hidden="true" />
                    </button>
                </header>

                <div className="qdrop-menu-stage">
                    <section className="qdrop-menu-intro">
                        <GameBrand as="h1" className="qdrop-menu-wordmark" />
                        <p className="qdrop-menu-description">{t('main.game_description')}</p>

                        <div className="qdrop-menu-actions">
                            {savedRun && (
                                <button type="button" onClick={resumeSavedRun} className="qdrop-button qdrop-button-primary qdrop-play-button">
                                    <Play size={18} fill="currentColor" aria-hidden="true" />
                                    <span>{t('main.resume_run')}</span>
                                    <span className="qdrop-resume-phase">{t('ui.phase')} {savedRun.phase}</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => onStart()}
                                className={`qdrop-button qdrop-play-button ${savedRun ? '' : 'qdrop-button-primary'}`}
                            >
                                {savedRun ? <RotateCcw size={18} aria-hidden="true" /> : <Play size={18} fill="currentColor" aria-hidden="true" />}
                                <span>{t(savedRun ? 'main.new_run' : 'main.start_run')}</span>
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
                        <div className="qdrop-core-chamber" aria-hidden="true">
                            <div className="qdrop-core-ring">
                                <AnimatePresence mode="wait" initial={false}>
                                    <motion.div key={currentCore.id} className="qdrop-core-art"
                                        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .16 }}>
                                        <EntityVisual id={currentCore.id} />
                                    </motion.div>
                                </AnimatePresence>
                            </div>
                            <span className="qdrop-core-contact qdrop-core-contact-left" />
                            <span className="qdrop-core-contact qdrop-core-contact-right" />
                        </div>

                        <div className="qdrop-core-selector">
                            <button type="button" onClick={handlePrevCore} className="qdrop-button qdrop-icon-button qdrop-quiet-button"
                                aria-label={t('main.core_previous')}>
                                <ChevronLeft size={22} aria-hidden="true" />
                            </button>
                            <div className="qdrop-core-copy" aria-live="polite">
                                {CORES_DB.map(core => (
                                    <div key={core.id} aria-hidden={core.id !== currentCore.id}
                                        style={{ gridArea: '1 / 1', visibility: core.id === currentCore.id ? 'visible' : 'hidden' }}>
                                        <h2 id={core.id === currentCore.id ? 'qdrop-core-title' : undefined}>{t(`core.${core.id}.name`, core.name)}</h2>
                                        <p>{t(`core.${core.id}.desc`, core.desc)}</p>
                                    </div>
                                ))}
                            </div>
                            <button type="button" onClick={handleNextCore} className="qdrop-button qdrop-icon-button qdrop-quiet-button"
                                aria-label={t('main.core_next')}>
                                <ChevronRight size={22} aria-hidden="true" />
                            </button>
                        </div>

                        {isSelected ? (
                            <p className="qdrop-core-status"><ShieldCheck size={16} aria-hidden="true" />{t('main.core_equipped')}</p>
                        ) : (
                            <button type="button" onClick={handleCoreAction} disabled={!isUnlocked && quantumFragments < currentCore.unlockCost}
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
                    </section>
                </div>

                <nav className="qdrop-menu-nav" aria-label={t('main.menu_links')}>
                    <button type="button" onClick={onShowRules} className="qdrop-button qdrop-quiet-button"><Info size={17} aria-hidden="true" /><span>{t('main.rules')}</span></button>
                    <button type="button" onClick={() => setIsAlmanacOpen(true)} className="qdrop-button qdrop-quiet-button"><Library size={17} aria-hidden="true" /><span>{t('main.almanac')}</span></button>
                    <button type="button" onClick={() => setShowStats(true)} className="qdrop-button qdrop-quiet-button"><Trophy size={17} aria-hidden="true" /><span>{t('main.records')}</span></button>
                    <button type="button" onClick={() => setShowMetaShop(true)} className="qdrop-button qdrop-quiet-button"><ShoppingBag size={17} aria-hidden="true" /><span>{t('main.shop')}</span></button>
                    <button type="button" className="qdrop-button qdrop-quiet-button" onClick={() => {
                        setHasSeenTutorial(false);
                        setGameState('playing');
                        setIsTutorialActive(true);
                    }}>
                        <Play size={17} aria-hidden="true" /><span>{t('main.tutorial')}</span>
                    </button>
                </nav>
            </div>

            {showSeedInput && (
                <div className="qdrop-overlay qdrop-overlay-seed" onClick={closeSeed}>
                    <section className="qdrop-dialog qdrop-seed-dialog" role="dialog" aria-modal="true" aria-labelledby="qdrop-seed-title"
                        onClick={event => event.stopPropagation()}
                        onKeyDown={event => { if (event.key === 'Escape') closeSeed(); }}>
                        <h2 id="qdrop-seed-title">{t('main.seed_toggle')}</h2>
                        <button type="button" autoFocus onClick={closeSeed} className="qdrop-button qdrop-icon-button qdrop-quiet-button qdrop-dialog-close"
                            aria-label={t('discovery.close')}><X size={19} aria-hidden="true" /></button>
                        <form className="qdrop-seed-form" onSubmit={event => {
                            event.preventDefault();
                            onStart({ seed: customSeed.trim() || undefined });
                        }}>
                            <input type="text" value={customSeed} maxLength={32} onChange={event => setCustomSeed(event.target.value)}
                                placeholder={t('main.seed_placeholder')} aria-label={t('main.seed_placeholder')} />
                            <button type="submit" className="qdrop-button qdrop-button-primary">{t('main.seed_go')}</button>
                        </form>
                    </section>
                </div>
            )}

            {/* Meta-Shop Modal Overlay */}
            <AnimatePresence>
                {showMetaShop && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="qdrop-overlay"
                    >
                        <motion.div
                            initial={{ y: 50, scale: 0.95 }}
                            animate={{ y: 0, scale: 1 }}
                            exit={{ y: 50, scale: 0.95 }}
                            className="qdrop-dialog qdrop-meta-panel"
                        >

                            {/* Modal Header */}
                            <div className="flex justify-between items-center mb-6">
                                <div>
                                    <h2 className="qdrop-section-heading">{t('main.syncro_terminal', 'Terminal Sincro')}</h2>
                                    <p className="text-xs text-slate-400">{t('main.syncro_desc', 'Sblocchi permanenti')}</p>
                                </div>
                                <button onClick={() => setShowMetaShop(false)} className="qdrop-button qdrop-icon-button qdrop-quiet-button" aria-label={t('discovery.close')}>
                                    <X size={20} />
                                </button>
                            </div>

                            {/* Current Balance */}
                            <div className="flex items-center justify-center bg-slate-950 rounded-2xl py-3 mb-6 border border-slate-800 gap-2">
                                <Gem size={20} className="text-cyan-400 fill-cyan-400/20" />
                                <span className="text-cyan-400 font-black text-2xl">{quantumFragments}</span>
                            </div>

                            {/* Upgrades List */}
                            <div className="space-y-3 overflow-y-auto max-h-[50vh] pr-2 custom-scrollbar">

                                {/* Slot Shop Upgrade */}
                                <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-3 flex items-center justify-between">
                                    <div className="flex-1 pr-3">
                                        <h4 className="font-bold text-sm text-white mb-0.5">{t('meta.shop_slots', 'Espansione Negozio')}</h4>
                                        <p className="text-[10px] text-slate-400 leading-tight">{t('meta.shop_slots_desc', 'Aumenta gli slot dello Shop in-game da 3 a 4 reliquie presentate.')}</p>
                                    </div>
                                    <button
                                        disabled={metaUpgrades.shopSlots >= 4 || quantumFragments < 350}
                                        onClick={() => {
                                            if (quantumFragments >= 350 && metaUpgrades.shopSlots < 4) {
                                                setQuantumFragments(prev => prev - 350);
                                                setMetaUpgrades(prev => ({ ...prev, shopSlots: 4 }));
                                            }
                                        }}
                                        className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1 shadow-md ${metaUpgrades.shopSlots >= 4 ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                                            quantumFragments >= 350 ? 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white' : 'bg-slate-700 text-slate-500'
                                            }`}
                                    >
                                        {metaUpgrades.shopSlots >= 4 ? <CheckCircle2 size={16} /> : <>350 <Gem size={12} className="text-cyan-200" /></>}
                                    </button>
                                </div>

                                {/* Relic Slot 5 Upgrade */}
                                <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-3 flex items-center justify-between">
                                    <div className="flex-1 pr-3">
                                        <h4 className="font-bold text-sm text-white mb-0.5">{t('meta.relic_slot_v', 'Sincro-Slot V')}</h4>
                                        <p className="text-[10px] text-slate-400 leading-tight">{t('meta.relic_slot_v_desc', 'Sblocca permanentemente il 5° slot per le reliquie.')}</p>
                                    </div>
                                    <button
                                        disabled={metaUpgrades.relicSlots >= 5 || quantumFragments < 500}
                                        onClick={() => {
                                            if (quantumFragments >= 500 && metaUpgrades.relicSlots < 5) {
                                                setQuantumFragments(prev => prev - 500);
                                                setMetaUpgrades(prev => ({ ...prev, relicSlots: 5 }));
                                            }
                                        }}
                                        className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1 shadow-md ${metaUpgrades.relicSlots >= 5 ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                                            quantumFragments >= 500 ? 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white' : 'bg-slate-700 text-slate-500'
                                            }`}
                                    >
                                        {metaUpgrades.relicSlots >= 5 ? <CheckCircle2 size={16} /> : <>500 <Gem size={12} className="text-cyan-200" /></>}
                                    </button>
                                </div>

                                {/* Relic Slot 6 Upgrade */}
                                <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-3 flex items-center justify-between">
                                    <div className="flex-1 pr-3">
                                        <h4 className="font-bold text-sm text-white mb-0.5">{t('meta.relic_slot_vi', 'Sincro-Slot VI')}</h4>
                                        <p className="text-[10px] text-slate-400 leading-tight">{t('meta.relic_slot_vi_desc', 'Sblocca permanentemente il 6° slot finale.')}</p>
                                    </div>
                                    <button
                                        disabled={metaUpgrades.relicSlots >= 6 || metaUpgrades.relicSlots < 5 || quantumFragments < 1000}
                                        onClick={() => {
                                            if (quantumFragments >= 1000 && metaUpgrades.relicSlots === 5) {
                                                setQuantumFragments(prev => prev - 1000);
                                                setMetaUpgrades(prev => ({ ...prev, relicSlots: 6 }));
                                            }
                                        }}
                                        className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1 shadow-md ${metaUpgrades.relicSlots >= 6 ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                                            (quantumFragments >= 1000 && metaUpgrades.relicSlots === 5) ? 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white' : 'bg-slate-700 text-slate-500'
                                            }`}
                                    >
                                        {metaUpgrades.relicSlots >= 6 ? <CheckCircle2 size={16} /> : <>1000 <Gem size={12} className="text-cyan-200" /></>}
                                    </button>
                                </div>

                                {/* Constellation Relics Unlock Trees */}
                                <div className="mt-8">
                                    <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-4 px-2">{t('meta.constellations_title', 'Matrice delle Costellazioni')}</h3>
                                    
                                    {CONSTELLATIONS_DB.map((constellation) => {
                                        const unlockedCount = constellation.nodes.filter((n) => unlockedRelics.includes(n.relicId)).length;
                                        const spinePct = constellation.nodes.length > 0 ? Math.round((unlockedCount / constellation.nodes.length) * 100) : 0;
                                        return (
                                        <div key={constellation.id} className="mb-6 bg-slate-900/60 border border-slate-700/50 rounded-2xl p-4 shadow-inner relative overflow-hidden">
                                            {/* Subtle animated background glow entirely restricted inside the card bounds */}
                                            <div className={`absolute -inset-10 opacity-15 blur-3xl rounded-full bg-gradient-to-tr ${constellation.color} pointer-events-none z-0`} />
                                            
                                            <div className="flex items-center justify-between gap-3 mb-4 px-1 relative z-10">
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-10 h-10 rounded-xl p-1.5 bg-slate-950/90 border border-white/15 flex items-center justify-center shadow-lg relative overflow-hidden shrink-0`}>
                                                        <div className={`absolute inset-0 bg-gradient-to-br ${constellation.color} opacity-20`} />
                                                        <EntityVisual id={constellation.id} className="relative z-10 w-full h-full" />
                                                    </div>
                                                    <div>
                                                        <h3 className="font-black uppercase tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-slate-100 to-slate-400">{t(constellation.nameKey)}</h3>
                                                        <p className="text-[10px] text-slate-400/80 mt-0.5">{t(constellation.descKey)}</p>
                                                    </div>
                                                </div>
                                                <span className="text-[10px] font-black font-mono px-2 py-0.5 rounded-full bg-slate-950/80 border border-white/10 text-cyan-300 shrink-0">
                                                    {unlockedCount}/{constellation.nodes.length}
                                                </span>
                                            </div>
                                            
                                            <div className="flex flex-col gap-2.5 relative z-10">
                                                {/* Illuminated constellation spine behind nodes */}
                                                <div className="absolute top-6 bottom-6 left-[35px] w-1 -translate-x-1/2 rounded-full bg-slate-800/90 z-0 overflow-hidden">
                                                    <div
                                                        className={`w-full bg-gradient-to-b ${constellation.color} transition-all duration-500`}
                                                        style={{ height: `${spinePct}%` }}
                                                    />
                                                </div>
                                                
                                                {constellation.nodes.map((node, index) => {
                                                    const relic = RELICS_DB.find(r => r.id === node.relicId);
                                                    if (!relic) return null; // Safety check
                                                    
                                                    const isUnlocked = unlockedRelics.includes(relic.id);
                                                    const prevUnlocked = index === 0 || unlockedRelics.includes(constellation.nodes[index - 1].relicId);
                                                    const canBuy = prevUnlocked && !isUnlocked && quantumFragments >= node.cost;
                                                    
                                                    return (
                                                        <div key={relic.id} className={`relative z-10 bg-slate-800/90 border ${isUnlocked ? 'border-fuchsia-500/40 shadow-[0_0_15px_rgba(217,70,239,0.15)]' : prevUnlocked ? 'border-slate-500/50 hover:border-slate-400' : 'border-slate-800'} rounded-xl p-3 flex items-center justify-between transition-all duration-300`}>
                                                            <div className="flex-1 pr-3 flex items-center gap-3">
                                                                <div className={`w-12 h-12 rounded-xl flex border items-center justify-center text-2xl flex-shrink-0 transition-all relative ${
                                                                    isUnlocked ? `bg-gradient-to-br ${relic.color} border-white/25 shadow-lg` : 
                                                                    prevUnlocked ? 'bg-slate-700 border-slate-500' : 
                                                                    'bg-slate-900 border-slate-800 opacity-40'
                                                                }`}>
                                                                    {isUnlocked || prevUnlocked ? <RelicIcon id={relic.id} /> : <Lock size={16} className="text-slate-600" />}
                                                                </div>
                                                                <div className="flex-1 overflow-hidden">
                                                                    <h4 className={`font-bold text-[13px] mb-1 ${isUnlocked ? 'text-white' : prevUnlocked ? 'text-slate-200' : 'text-slate-600'}`}>
                                                                        {isUnlocked || prevUnlocked ? t(`relic.${relic.id}.name`, relic.name) : '???'}
                                                                    </h4>
                                                                    {isUnlocked || prevUnlocked ? (
                                                                        <div className="space-y-1.5 pr-2">
                                                                            <div className="flex gap-1.5 items-start">
                                                                                <span className="text-[8px] font-bold px-1 rounded bg-slate-700/50 text-slate-400 mt-[1px]">L1</span>
                                                                                <p className={`text-[9.5px] leading-tight ${isUnlocked ? 'text-slate-300' : 'text-slate-400'}`}>{t(`relic.${relic.id}.desc`, relic.desc)}</p>
                                                                            </div>
                                                                            {relic.descL2 && (
                                                                                <div className="flex gap-1.5 items-start">
                                                                                    <span className="text-[8px] font-bold px-1 rounded bg-blue-500/20 text-blue-400 mt-[1px]">L2</span>
                                                                                    <p className={`text-[9px] leading-tight italic ${isUnlocked ? 'text-slate-400' : 'text-slate-500'}`}>{t(`relic.${relic.id}.descL2`, relic.descL2)}</p>
                                                                                </div>
                                                                            )}
                                                                            {relic.descL3 && (
                                                                                <div className="flex gap-1.5 items-start">
                                                                                    <span className="text-[8px] font-bold px-1 rounded bg-purple-500/20 text-purple-400 mt-[1px]">L3</span>
                                                                                    <p className={`text-[9px] leading-tight italic ${isUnlocked ? 'text-slate-400' : 'text-slate-500'}`}>{t(`relic.${relic.id}.descL3`, relic.descL3)}</p>
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    ) : (
                                                                        <p className="text-[9.5px] leading-tight text-slate-600 pr-2">{t('meta.missing_modules', 'Moduli Dati Mancanti')}</p>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <button
                                                                disabled={isUnlocked || !canBuy}
                                                                onClick={() => {
                                                                    if (canBuy) {
                                                                        setQuantumFragments(prev => prev - node.cost);
                                                                        setUnlockedRelics(prev => [...prev, relic.id]);
                                                                    }
                                                                }}
                                                                className={`px-3 py-2 rounded-lg text-xs font-black transition-all flex items-center justify-center shadow-md min-w-[75px] h-9 border ${
                                                                    isUnlocked 
                                                                    ? 'bg-fuchsia-500/20 text-fuchsia-400 border-fuchsia-500/30' 
                                                                    : canBuy 
                                                                        ? 'bg-gradient-to-b from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-white border-blue-400/50 shadow-[0_4px_12px_rgba(56,189,248,0.3)] active:scale-95' 
                                                                        : 'bg-slate-900 text-slate-600 border-slate-800 shadow-none'
                                                                }`}
                                                            >
                                                                {isUnlocked ? <CheckCircle2 size={16} /> : !prevUnlocked ? <Lock size={14} /> : <span className="drop-shadow-sm flex items-center gap-1">{node.cost} <Gem size={11} className="text-cyan-200" /></span>}
                                                            </button>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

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
                            initial={{ y: 50, scale: 0.95 }}
                            animate={{ y: 0, scale: 1 }}
                            exit={{ y: 50, scale: 0.95 }}
                            className="qdrop-dialog qdrop-records-panel"
                        >

                            {/* Modal Header */}
                            <div className="flex justify-between items-center mb-6">
                                <div className="flex items-center gap-2">
                                    <Trophy size={20} className="text-amber-500" />
                                    <div>
                                        <h2 className="qdrop-section-heading">{t('stats.global.title', 'Records')}</h2>
                                        <p className="text-[10px] text-slate-400 uppercase tracking-widest">{t('main.records_desc', 'Lifetime Milestones')}</p>
                                    </div>
                                </div>
                                <button onClick={() => setShowStats(false)} className="qdrop-button qdrop-icon-button qdrop-quiet-button" aria-label={t('discovery.close')}>
                                    <X size={20} />
                                </button>
                            </div>

                            {/* Stats Grid */}
                            <div className="space-y-4">
                                {/* Best Ever Card */}
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="bg-slate-800/50 p-3 rounded-2xl border border-slate-700/50 flex flex-col items-center">
                                        <span className="text-[10px] text-slate-400 font-bold uppercase mb-1">{t('stats.global.best_score', 'Best Score')}</span>
                                        <span className="text-xl font-black text-white">{persistentStats.bestScore.toLocaleString()}</span>
                                    </div>
                                    <div className="bg-slate-800/50 p-3 rounded-2xl border border-slate-700/50 flex flex-col items-center">
                                        <span className="text-[10px] text-slate-400 font-bold uppercase mb-1">{t('stats.global.best_phase', 'Max Phase')}</span>
                                        <span className="text-xl font-black text-cyan-400">{persistentStats.bestPhase}</span>
                                    </div>
                                </div>

                                {/* Cumulative Stats List */}
                                <div className="bg-slate-950/50 rounded-2xl p-4 border border-slate-800 space-y-3">
                                    <div className="flex justify-between items-center">
                                        <span className="text-[11px] text-slate-400 flex items-center"><BarChart3 size={12} className="mr-1.5" /> {t('stats.global.total_points', 'Total Pts')}</span>
                                        <span className="text-xs font-bold text-slate-200">{persistentStats.totalPoints.toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between items-center border-t border-slate-800/50 pt-2">
                                        <span className="text-[11px] text-slate-400 flex items-center"><Gem size={12} className="mr-1.5 text-cyan-400" /> {t('stats.global.total_runs', 'Runs played')}</span>
                                        <span className="text-xs font-bold text-slate-200">{persistentStats.totalRuns}</span>
                                    </div>
                                    <div className="flex justify-between items-center border-t border-slate-800/50 pt-2">
                                        <span className="text-[11px] text-slate-400 flex items-center"><Zap size={12} className="mr-1.5 text-fuchsia-400" /> {t('stats.global.total_fusions', 'Lifetime Fusions')}</span>
                                        <span className="text-xs font-bold text-slate-200">{persistentStats.totalFusions}</span>
                                    </div>
                                    <div className="flex justify-between items-center border-t border-slate-800/50 pt-2">
                                        <span className="text-[11px] text-slate-400 flex items-center"><Layers size={12} className="mr-1.5 text-stone-400" /> {t('stats.global.total_walls', 'Walls Cleared')}</span>
                                        <span className="text-xs font-bold text-slate-200">{persistentStats.totalWallsDestroyed}</span>
                                    </div>
                                    <div className="flex justify-between items-center border-t border-slate-800/50 pt-2">
                                        <span className="text-[11px] text-slate-400 flex items-center"><Flame size={12} className="mr-1.5 text-amber-400" /> {t('stats.global.max_combo', 'Best Combo')}</span>
                                        <span className="text-xs font-bold text-amber-400">x{persistentStats.maxCombo}</span>
                                    </div>
                                    <div className="flex justify-between items-center border-t border-slate-800/50 pt-2">
                                        <span className="text-[11px] text-slate-400 flex items-center"><Trophy size={12} className="mr-1.5 text-emerald-400" /> {t('stats.global.max_merge', 'Highest Block')}</span>
                                        <span className="text-xs font-bold text-emerald-400">[{persistentStats.maxMerge}]</span>
                                    </div>
                                </div>

                                <button 
                                    onClick={() => setShowStats(false)}
                                    className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition-all active:scale-95 text-xs uppercase"
                                >
                                    {t('stats.global.close', 'Close')}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Settings Modal */}
            <AnimatePresence>
                {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
            </AnimatePresence>
        </main>
    );
};

export default MainMenu;
