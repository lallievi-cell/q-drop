import React from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useGame } from '../../context/GameContext';
import { formatCompactNumber, calculateCurrentMultipliers } from '../../utils/constants';
import { X, Trophy, BarChart2, Zap, TrendingUp, Coins, Target, Info } from 'lucide-react';
import BlockVisual from '../game/BlockVisual';
import RelicIcon from './RelicIcon';
import { EntityVisual } from './EntitySvgArtwork';
import { useTranslation } from '../../hooks/useTranslation';

const sourceLabels = { photonic: 'anomaly.photonic.short', singularity: 'hud.singularity', streak: 'stats.streak' };

const StatsModal = ({ isOpen, onClose }) => {
    const { phase, sessionStats, activeRelics, activeAnomaly, launchStreak, phaseScoreMultiplier, movesLeft, gold, totalWallsDestroyed, blocks } = useGame();
    const { t } = useTranslation();

    const { multipliers, total } = calculateCurrentMultipliers(activeRelics, activeAnomaly, launchStreak, phaseScoreMultiplier, movesLeft, gold, totalWallsDestroyed, blocks.length, phase);

    const statItems = [
        { label: t('stats.max_pts_move', 'Punti Max per Mossa'), value: formatCompactNumber(sessionStats.maxSingleMoveScore), icon: <Zap size={14} className="text-yellow-400" /> },
        { label: t('stats.total_gold', 'Oro Totale Guadagnato'), value: formatCompactNumber(sessionStats.totalGoldEarned), icon: <Coins size={14} className="text-amber-500" /> },
        { label: t('stats.max_combo', 'Combo Max Raggiunta'), value: `x${sessionStats.maxComboReached}`, icon: <TrendingUp size={14} className="text-pink-400" /> },
        { label: t('stats.max_streak', 'Serie Drop Max'), value: sessionStats.maxStreakReached, icon: <Zap size={14} className="text-orange-500" /> },
        { label: t('stats.total_moves', 'Mosse Totali Effettuate'), value: sessionStats.totalMovesMade, icon: <Target size={14} className="text-cyan-400" /> },
        { label: t('stats.total_fusions', 'Fusioni Totali'), value: sessionStats.totalFusions, icon: <Trophy size={14} className="text-emerald-400" /> },
    ];

    return createPortal(
        <AnimatePresence>
            {isOpen && (
                <div className="qdrop-overlay qdrop-settings-overlay">
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="absolute inset-0"
                    />
                    
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="qdrop-dialog qdrop-settings-panel qdrop-stats-panel"
                        role="dialog" aria-modal="true" aria-labelledby="qdrop-stats-title"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Header */}
                        <div className="qdrop-settings-header qdrop-panel-heading flex justify-between items-center">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-cyan-500/20 flex items-center justify-center text-cyan-400">
                                    <BarChart2 size={24} />
                                </div>
                                <div>
                                    <h2 id="qdrop-stats-title">{t('stats.title')}</h2>
                                    <p className="text-[10px] font-black text-cyan-500/60 uppercase tracking-widest">{t('stats.session')}</p>
                                </div>
                            </div>
                            <button type="button" autoFocus onClick={onClose} className="qdrop-button qdrop-icon-button qdrop-quiet-button" aria-label={t('discovery.close')}>
                                <X size={20} />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6">
                            
                            {/* --- MULTIPLIERS SECTION --- */}
                            <section>
                                <div className="flex items-center gap-2 mb-4">
                                    <Zap size={16} className="text-yellow-400" />
                                    <h3 className="text-sm font-black text-white uppercase tracking-wider">{t('stats.multipliers')}</h3>
                                </div>
                                
                                <div className="bg-white/5 rounded-2xl p-4 border border-white/5">
                                    <div className="flex justify-between items-center mb-4 pb-4 border-b border-white/5">
                                        <span className="text-xs font-bold text-slate-400">{t('stats.total_mult')}</span>
                                        <div className="flex items-center gap-2">
                                            <span className="text-2xl font-black text-yellow-400">x{total.toFixed(2)}</span>
                                            <div className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse shadow-[0_0_8px_rgba(250,204,21,0.8)]" />
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap gap-2">
                                        {multipliers.length > 0 ? multipliers.map(m => (
                                            <div key={m.id} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-800 border border-white/5">
                                                <span className="qdrop-stat-source" aria-hidden="true">{m.id === 'photonic' ? <EntityVisual id={m.id} />
                                                    : m.id === 'streak' ? <Zap size={18} /> : m.id === 'singularity' ? <span className="qdrop-stat-lens" />
                                                        : <RelicIcon id={m.id} unframed />}</span>
                                                <div className="flex flex-col">
                                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter leading-none">{t(sourceLabels[m.id] || `relic.${m.id}.name`, m.name)}</span>
                                                    <span className="text-xs font-black text-white">x{m.val.toFixed(2)}</span>
                                                </div>
                                            </div>
                                        )) : (
                                            <p className="text-[10px] text-slate-500 font-bold uppercase italic">{t('stats.no_mult')}</p>
                                        )}
                                    </div>
                                </div>
                            </section>

                            {/* --- STATS GRID --- */}
                            <section>
                                <div className="flex items-center gap-2 mb-4">
                                    <TrendingUp size={16} className="text-cyan-400" />
                                    <h3 className="text-sm font-black text-white uppercase tracking-wider">{t('stats.perf')}</h3>
                                </div>
                                
                                <div className="grid grid-cols-2 gap-3">
                                    {statItems.map((item, idx) => (
                                        <div key={idx} className="bg-slate-800/80 border border-white/5 rounded-2xl p-4 flex flex-col gap-1">
                                            <div className="flex items-center gap-2">
                                                {item.icon}
                                                <span className="text-[10px] font-black text-slate-500 uppercase tracking-tighter">{item.label}</span>
                                            </div>
                                            <span className="text-xl font-black text-white">{item.value}</span>
                                        </div>
                                    ))}
                                </div>
                            </section>

                            {/* --- BLOCK COLLECTION --- */}
                            <section>
                                <div className="flex items-center gap-2 mb-4">
                                    <Target size={16} className="text-emerald-400" />
                                    <h3 className="text-sm font-black text-white uppercase tracking-wider">{t('stats.fusions_col')}</h3>
                                </div>
                                <div className="bg-slate-800/40 rounded-2xl p-4 border border-white/5">
                                    <div className="flex flex-wrap justify-center gap-3">
                                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(val => (
                                            <div key={val} className="flex flex-col items-center gap-1.5 grayscale-[0.5] hover:grayscale-0 transition-all">
                                                <div className="qdrop-stat-cube"><BlockVisual value={val} /></div>
                                                <span className="text-[10px] font-black text-slate-500">{sessionStats.fusionsByLevel[val] || 0}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </section>
                        </div>

                        {/* Footer Tips */}
                        <div className="p-4 bg-slate-950/50 border-t border-white/5 flex items-center gap-3">
                            <Info size={16} className="text-cyan-500 shrink-0" />
                            <p className="text-[9px] text-slate-500 font-bold leading-tight uppercase font-medium">
                                {t('stats.protip')}
                            </p>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>,
        document.body
    );
};

export default StatsModal;
