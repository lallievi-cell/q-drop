import React from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useGame } from '../../context/GameContext';
import { formatCompactNumber, COLORS, BLOCK_GLOW, calculateCurrentMultipliers } from '../../utils/constants';
import { X, Trophy, BarChart2, Zap, TrendingUp, Coins, Target, Info } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';

const StatsModal = ({ isOpen, onClose }) => {
    const { sessionStats, activeRelics, activeAnomaly, launchStreak, phaseScoreMultiplier, movesLeft, gold, totalWallsDestroyed, blocks } = useGame();
    const { t } = useTranslation();

    const { multipliers, total } = calculateCurrentMultipliers(activeRelics, activeAnomaly, launchStreak, phaseScoreMultiplier, movesLeft, gold, totalWallsDestroyed, blocks.length);

    const statItems = [
        { label: t('stats.max_pts_move', 'Punti Max per Mossa'), value: formatCompactNumber(sessionStats.maxSingleMoveScore), icon: <Zap size={14} className="text-yellow-400" /> },
        { label: t('stats.total_gold', 'Oro Totale Guadagnato'), value: formatCompactNumber(sessionStats.totalGoldEarned), icon: <Coins size={14} className="text-amber-500" /> },
        { label: t('stats.max_combo', 'Combo Max Raggiunta'), value: `x${sessionStats.maxComboReached}`, icon: <TrendingUp size={14} className="text-pink-400" /> },
        { label: t('stats.max_streak', 'Serie Drop Max'), value: `v${sessionStats.maxStreakReached}`, icon: <Zap size={14} className="text-orange-500" /> },
        { label: t('stats.total_moves', 'Mosse Totali Effettuate'), value: sessionStats.totalMovesMade, icon: <Target size={14} className="text-cyan-400" /> },
        { label: t('stats.total_fusions', 'Fusioni Totali'), value: sessionStats.totalFusions, icon: <Trophy size={14} className="text-emerald-400" /> },
    ];

    return createPortal(
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[999] flex items-center justify-center p-4">
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="absolute inset-0 bg-black/80 backdrop-blur-md"
                    />
                    
                    <motion.div
                        initial={{ scale: 0.9, opacity: 0, y: 20 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        exit={{ scale: 0.9, opacity: 0, y: 20 }}
                        className="relative w-full max-w-[420px] bg-slate-900 border border-white/10 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Header */}
                        <div className="flex justify-between items-center p-6 border-b border-white/5 bg-slate-800/50">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-cyan-500/20 flex items-center justify-center text-cyan-400">
                                    <BarChart2 size={24} />
                                </div>
                                <div>
                                    <h2 className="text-xl font-black text-white uppercase tracking-tighter">{t('stats.title')}</h2>
                                    <p className="text-[10px] font-black text-cyan-500/60 uppercase tracking-widest">{t('stats.session')}</p>
                                </div>
                            </div>
                            <button onClick={onClose} className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-slate-400 hover:text-white transition-all">
                                <X size={20} />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="flex-1 overflow-y-auto p-6 space-y-8 scrollbar-hide">
                            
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
                                                <span className="text-lg">{m.icon}</span>
                                                <div className="flex flex-col">
                                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter leading-none">{t(`relic.${m.id}.name`, m.name)}</span>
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
                                                <div 
                                                    className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-black ${COLORS[val]} glossy-block shadow-lg`}
                                                    style={{ boxShadow: sessionStats.fusionsByLevel[val] ? `0 4px 10px ${BLOCK_GLOW[val]}` : 'none', opacity: sessionStats.fusionsByLevel[val] ? 1 : 0.2 }}
                                                >
                                                    {val}
                                                </div>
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
