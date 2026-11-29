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

import logo from '../../assets/logo-qdrop.webp';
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
        <div className="fixed inset-0 text-slate-100 flex flex-col p-4 sm:pb-6 overflow-hidden w-full bg-slate-950 pointer-events-auto">

            <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full flex justify-between z-20 flex-none"
            >
                <div className="flex items-center bg-slate-900/80 backdrop-blur-md rounded-full px-4 py-2 border border-slate-700/50 shadow-[0_0_20px_rgba(34,211,238,0.15)] gap-2">
                    <Gem size={18} className="text-cyan-400 fill-cyan-400/20 drop-shadow-md" />
                    <span className="text-cyan-400 font-black text-lg tracking-wider">{quantumFragments}</span>
                </div>
                <button 
                    onClick={() => setShowSettings(true)}
                    className="p-3 bg-slate-900/80 backdrop-blur-md rounded-full border border-slate-700/50 text-slate-400 hover:text-white transition-colors"
                >
                    <Settings size={20} />
                </button>
            </motion.div>

            {/* Main Content Area */}
            <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, ease: "easeOut" }}
                className="w-full max-w-md mx-auto flex flex-col flex-1 min-h-0 justify-between gap-2"
            >
                {/* Upper Section: Logo */}
                <div className="flex-1 flex flex-col items-center justify-center min-h-[100px] w-full px-4 mb-4">
                    <img
                        src={logo}
                        alt="Q-DROP Logo"
                        className="w-full max-w-[300px] sm:max-w-[340px] h-auto object-contain drop-shadow-[0_0_40px_rgba(34,211,238,0.3)]"
                    />
                </div>

                {/* Lower Section: Controls */}
                <div className="w-full flex flex-col gap-3 flex-none mt-auto pb-4">
                    {/* Laboratory / Core Selection */}
                    <div className="w-full bg-slate-900/60 backdrop-blur-xl border border-slate-700/50 rounded-3xl px-4 py-3 shadow-2xl relative overflow-hidden flex-shrink-0">
                        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-cyan-500 to-transparent opacity-50"></div>

                        <h2 className="text-center text-[8px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-1.5">{t('main.core_selector', 'Nucleo Operativo')}</h2>

                        <div className="flex items-center justify-between mb-2">
                            <button onClick={handlePrevCore} className="p-1.5 text-slate-500 hover:text-white transition-colors active:scale-95"><ChevronLeft size={18} /></button>

                            <div className="flex flex-col items-center justify-center text-center space-y-1 flex-1 px-2 min-h-[88px]">
                                <AnimatePresence mode="wait">
                                    <motion.div
                                        key={currentCore.id}
                                        initial={{ scale: 0.85, opacity: 0, x: -16 }}
                                        animate={{ scale: 1, opacity: 1, x: 0 }}
                                        exit={{ scale: 0.85, opacity: 0, x: 16 }}
                                        transition={{ duration: 0.2 }}
                                        className="flex flex-col items-center"
                                    >
                                        <div className={`w-13 h-13 rounded-2xl p-1 flex items-center justify-center shadow-lg mb-1 relative overflow-hidden bg-slate-950/90 border border-white/15 ${!isUnlocked ? 'grayscale opacity-50' : 'ring-1 ring-cyan-400/30'}`}>
                                            <div className={`absolute inset-0 bg-gradient-to-br ${currentCore.color} opacity-20 pointer-events-none`} />
                                            <EntityVisual id={currentCore.id} className="relative z-10 w-full h-full" />
                                        </div>
                                        <h3 className={`text-xs font-black tracking-wide leading-none ${isUnlocked ? 'text-white' : 'text-slate-500'}`}>{t(`core.${currentCore.id}.name`, currentCore.name)}</h3>
                                        <p className="text-[8.5px] text-slate-400 mt-0.5 leading-tight">{t(`core.${currentCore.id}.desc`, currentCore.desc)}</p>
                                    </motion.div>
                                </AnimatePresence>
                            </div>

                            <button onClick={handleNextCore} className="p-2 text-slate-500 hover:text-white transition-colors active:scale-95"><ChevronRight size={20} /></button>
                        </div>

                        {/* Core Action Button */}
                        <button
                            onClick={handleCoreAction}
                            disabled={!isUnlocked && quantumFragments < currentCore.unlockCost}
                            className={`w-full py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center transition-all ${isSelected
                                ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/50 cursor-default'
                                : isUnlocked
                                    ? 'bg-slate-700 hover:bg-slate-600 text-white shadow-md'
                                    : quantumFragments >= currentCore.unlockCost
                                        ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-lg shadow-fuchsia-500/30 active:scale-95'
                                        : 'bg-slate-800 text-slate-600 cursor-not-allowed'
                                }`}
                        >
                            {isSelected ? (
                                <><ShieldCheck size={14} className="mr-1.5" /> {t('main.core_equipped', 'Equipaggiato')}</>
                            ) : isUnlocked ? (
                                t('main.core_equip', 'Equipaggia')
                            ) : quantumFragments >= currentCore.unlockCost ? (
                                <><Lock size={14} className="mr-1.5" /> {t('main.core_unlock', 'Sblocca')} ({currentCore.unlockCost} <Gem size={12} className="inline ml-1 text-cyan-300" />)</>
                            ) : (
                                <><Lock size={14} className="mr-1.5" /> {currentCore.unlockCost} <Gem size={12} className="inline mx-1 text-cyan-300" /> {t('main.core_insuff', '(Insuff.)')}</>
                            )}
                        </button>
                    </div>

                    {/* Primary Action Buttons */}
                    <div className="space-y-2 w-full flex-shrink-0">
                        {savedRun && (
                            <motion.button
                                whileHover={{ scale: 1.02, y: -2 }}
                                whileTap={{ scale: 0.97 }}
                                onClick={resumeSavedRun}
                                className="group relative w-full py-2.5 rounded-2xl text-white font-black text-base flex items-center justify-center overflow-hidden holo-shimmer border border-emerald-400/40"
                                style={{
                                    background: 'linear-gradient(180deg, #10b981 0%, #047857 100%)',
                                    boxShadow: '0 8px 30px rgba(16,185,129,0.35), inset 0 1px 0 rgba(255,255,255,0.25)',
                                }}
                            >
                                <RotateCcw className="mr-2.5" size={18} />
                                {t('main.resume_run', 'CONTINUA RUN')} ({t('ui.phase', 'Fase')} {savedRun.phase})
                            </motion.button>
                        )}
                        <motion.button
                            whileHover={{ scale: 1.02, y: -2 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={() => onStart({ seed: showSeedInput && customSeed.trim() ? customSeed.trim() : undefined })}
                            className="group relative w-full py-2.5 rounded-2xl text-white font-black text-lg flex items-center justify-center overflow-hidden holo-shimmer"
                            style={{
                                background: 'linear-gradient(180deg, #22d3ee 0%, #2563eb 100%)',
                                boxShadow: '0 10px 40px rgba(6,182,212,0.4), 0 0 1px rgba(255,255,255,0.3), inset 0 1px 0 rgba(255,255,255,0.3)',
                            }}
                        >
                            <Play className="mr-3" size={20} fill="currentColor" />
                            {t('main.start_run')}
                        </motion.button>

                        {/* Daily Challenge + Optional Seed Toggle */}
                        <div className="flex gap-2 w-full">
                            <motion.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.97 }}
                                onClick={() => onStart({ isDaily: true })}
                                className="flex-1 py-2 px-3 rounded-xl hud-glass hover:bg-amber-500/15 text-amber-300 font-black text-[10px] transition-all flex items-center justify-center gap-1.5 uppercase tracking-wider border border-amber-400/25"
                            >
                                <Calendar size={13} className="shrink-0" />
                                <span className="truncate">{t('main.daily_run', 'Sfida del Giorno')}</span>
                                {todayDailyBest > 0 && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 font-mono text-[9px] shrink-0">
                                        {todayDailyBest.toLocaleString()}
                                    </span>
                                )}
                            </motion.button>
                            <motion.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.97 }}
                                onClick={() => setShowSeedInput(v => !v)}
                                className={`px-3 py-2 rounded-xl hud-glass font-black text-[10px] transition-all flex items-center justify-center gap-1 uppercase tracking-wider border ${showSeedInput || customSeed.trim() ? 'text-cyan-300 border-cyan-400/40 bg-cyan-500/10' : 'text-slate-400 border-white/10 hover:text-slate-200'}`}
                            >
                                <Hash size={12} />
                                <span>{t('main.seed_toggle', 'Seed')}</span>
                            </motion.button>
                        </div>

                        <AnimatePresence>
                            {showSeedInput && (
                                <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className="overflow-hidden"
                                >
                                    <div className="flex items-center gap-1.5 pt-0.5">
                                        <div className="flex-1 flex items-center bg-slate-900/90 border border-cyan-500/30 rounded-xl px-2.5 py-1.5">
                                            <Hash size={12} className="text-cyan-400 mr-1.5 shrink-0" />
                                            <input
                                                type="text"
                                                value={customSeed}
                                                onChange={(e) => setCustomSeed(e.target.value.slice(0, 32))}
                                                placeholder={t('main.seed_placeholder', 'Inserisci seed condivisibile...')}
                                                aria-label={t('main.seed_placeholder', 'Inserisci seed condivisibile...')}
                                                className="w-full bg-transparent text-xs font-mono text-white placeholder-slate-500 focus:outline-none"
                                            />
                                            {customSeed && (
                                                <button
                                                    type="button"
                                                    onClick={() => setCustomSeed('')}
                                                    className="text-slate-500 hover:text-white ml-1"
                                                    aria-label={t('discovery.close', 'Chiudi')}
                                                >
                                                    <X size={12} />
                                                </button>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => onStart({ seed: customSeed.trim() || undefined })}
                                            className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-[10px] font-black uppercase tracking-wider shrink-0"
                                        >
                                            {t('main.seed_go', 'Avvia')}
                                        </button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        <div className="flex gap-2 w-full">
                            <motion.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.97 }}
                                onClick={onShowRules}
                                className="flex-1 py-2 rounded-xl hud-glass hover:bg-white/8 text-slate-400 font-black text-[9px] transition-all flex items-center justify-center uppercase tracking-wider"
                            >
                                <Info className="mr-1.5" size={12} /> {t('main.rules')}
                            </motion.button>

                            {/* Relic Almanac Button */}
                            <motion.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.97 }}
                                onClick={() => setIsAlmanacOpen(true)}
                                className="flex-1 py-1.5 rounded-xl hud-glass hover:bg-white/8 text-emerald-400 font-black text-[8px] transition-all flex flex-col items-center justify-center uppercase tracking-wider border border-emerald-500/10"
                            >
                                <Library className="mb-0.5" size={12} /> {t('main.almanac')}
                            </motion.button>

                            {/* Hall of Fame Button */}
                            <motion.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.97 }}
                                onClick={() => setShowStats(true)}
                                className="flex-1 py-1.5 rounded-xl hud-glass hover:bg-white/8 text-amber-400 font-black text-[8px] transition-all flex flex-col items-center justify-center uppercase tracking-wider border border-amber-500/20"
                            >
                                <Trophy className="mb-0.5" size={12} /> {t('main.records', 'Records')}
                            </motion.button>

                            {/* Meta Shop Button */}
                            <motion.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.97 }}
                                onClick={() => setShowMetaShop(true)}
                                className="flex-1 py-1.5 rounded-xl hud-glass hover:bg-white/8 text-fuchsia-400 font-black text-[8px] transition-all flex flex-col items-center justify-center uppercase tracking-wider border border-fuchsia-500/20"
                            >
                                <ShoppingBag className="mb-0.5" size={12} /> {t('main.shop')}
                            </motion.button>
                        </div>

                        {/* Replay Tutorial Button */}
                        <motion.button
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={() => {
                                setHasSeenTutorial(false);
                                setGameState('playing');
                                setIsTutorialActive(true);
                            }}
                            className="w-full py-2 rounded-xl hud-glass hover:bg-white/8 text-sky-400 font-bold text-[10px] transition-all flex items-center justify-center uppercase tracking-[0.2em] border border-sky-500/20"
                        >
                            <Play className="mr-2" size={12} /> {t('main.tutorial')}
                        </motion.button>
                    </div>
                </div>
            </motion.div>

            {/* Meta-Shop Modal Overlay */}
            <AnimatePresence>
                {showMetaShop && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-4"
                    >
                        <motion.div
                            initial={{ y: 50, scale: 0.95 }}
                            animate={{ y: 0, scale: 1 }}
                            exit={{ y: 50, scale: 0.95 }}
                            className="w-full max-w-md bg-slate-900 border border-fuchsia-500/30 rounded-3xl p-6 shadow-2xl relative overflow-hidden"
                        >
                            <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-violet-600 via-fuchsia-500 to-pink-500"></div>

                            {/* Modal Header */}
                            <div className="flex justify-between items-center mb-6">
                                <div>
                                    <h2 className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-400 to-pink-400">{t('main.syncro_terminal', 'Terminal Sincro')}</h2>
                                    <p className="text-xs text-slate-400">{t('main.syncro_desc', 'Sblocchi permanenti')}</p>
                                </div>
                                <button onClick={() => setShowMetaShop(false)} className="p-2 text-slate-400 hover:text-white bg-slate-800 rounded-full transition-colors active:scale-95">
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
                        className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-4"
                    >
                        <motion.div
                            initial={{ y: 50, scale: 0.95 }}
                            animate={{ y: 0, scale: 1 }}
                            exit={{ y: 50, scale: 0.95 }}
                            className="w-full max-w-sm bg-slate-900 border border-amber-500/30 rounded-3xl p-6 shadow-2xl relative overflow-hidden"
                        >
                            <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-amber-600 via-yellow-500 to-amber-600"></div>

                            {/* Modal Header */}
                            <div className="flex justify-between items-center mb-6">
                                <div className="flex items-center gap-2">
                                    <Trophy size={20} className="text-amber-500" />
                                    <div>
                                        <h2 className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-yellow-200">{t('stats.global.title', 'Records')}</h2>
                                        <p className="text-[10px] text-slate-400 uppercase tracking-widest">{t('main.records_desc', 'Lifetime Milestones')}</p>
                                    </div>
                                </div>
                                <button onClick={() => setShowStats(false)} className="p-2 text-slate-400 hover:text-white bg-slate-800 rounded-full transition-colors active:scale-95">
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
        </div>
    );
};

export default MainMenu;
