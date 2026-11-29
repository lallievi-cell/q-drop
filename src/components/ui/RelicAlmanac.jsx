import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGame } from '../../context/GameContext';
import { RELICS_DB } from '../../utils/constants';
import { useTranslation } from '../../hooks/useTranslation';
import { Library, Lock, HelpCircle, X } from 'lucide-react';
import RelicIcon from './RelicIcon';

const RelicAlmanac = ({ isOpen, onClose }) => {
    const { runRelicPool, discoveredRelics, unlockedRelics } = useGame();
    const { t } = useTranslation();

    const tiers = [
        { label: t('almanac.tier1', 'Tier 1 — Comuni'), val: 1, color: 'text-emerald-400' },
        { label: t('almanac.tier2', 'Tier 2 — Avanzate'), val: 2, color: 'text-blue-400' },
        { label: t('almanac.tier3', 'Tier 3 — Epiche'), val: 3, color: 'text-purple-400' }
    ];

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md"
                onClick={onClose}
            >
                <motion.div
                    initial={{ scale: 0.9, y: 20, opacity: 0 }}
                    animate={{ scale: 1, y: 0, opacity: 1 }}
                    exit={{ scale: 0.9, y: 20, opacity: 0 }}
                    className="relative w-full max-w-4xl max-h-[85vh] bg-slate-900 border border-slate-700 rounded-3xl overflow-hidden shadow-2xl flex flex-col"
                    onClick={e => e.stopPropagation()}
                >
                    {/* Header */}
                    <div className="p-6 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
                        <div>
                            <h2 className="text-2xl font-bold text-white flex items-center gap-2.5">
                                <Library size={26} className="text-emerald-400" /> {t('almanac.title', 'Almanacco delle Reliquie')}
                            </h2>
                            <p className="text-slate-400 text-sm mt-1">
                                {t('almanac.desc', 'Scopri e studia le reliquie del Multiverso. Quelle illuminate sono disponibili in questa run.')}
                            </p>
                        </div>
                        <button
                            onClick={onClose}
                            className="w-10 h-10 rounded-full bg-slate-800 text-white flex items-center justify-center hover:bg-slate-700 transition-colors"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    {/* Scrollable Content */}
                    <div className="flex-1 overflow-y-auto p-6 space-y-10 custom-scrollbar">
                        {tiers.map(tier => {
                            const relicsInTier = RELICS_DB.filter(r => r.tier === tier.val);
                            return (
                                <div key={tier.val} className="space-y-4">
                                    <h3 className={`text-lg font-bold uppercase tracking-wider ${tier.color} border-l-4 pl-3 border-current`}>
                                        {tier.label}
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {relicsInTier.map(relic => {
                                            const isLocked = relic.isUnlockable && !unlockedRelics.includes(relic.id);
                                            const isDiscovered = discoveredRelics.includes(relic.id);
                                            const isAvailable = runRelicPool.includes(relic.id);
                                            
                                            // Determine visual state
                                            const showDetails = !isLocked && isDiscovered;

                                            return (
                                                <div
                                                    key={relic.id}
                                                    className={`relative p-4 rounded-2xl border transition-all duration-300 ${isAvailable && showDetails
                                                        ? 'bg-slate-800/50 border-slate-600 shadow-lg border-teal-500/30'
                                                        : 'bg-slate-900/40 border-slate-800 opacity-90'
                                                        }`}
                                                >
                                                    <div className="flex gap-4 items-start">
                                                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl shadow-inner flex-shrink-0 ${showDetails ? `bg-gradient-to-br ${relic.color || 'from-slate-600 to-slate-700'}` : isLocked ? 'bg-slate-900 border border-slate-700 opacity-50' : 'bg-slate-800 text-slate-600'
                                                            }`}>
                                                            {showDetails ? <RelicIcon id={relic.id} /> : isLocked ? <Lock size={18} className="text-slate-400" /> : <HelpCircle size={20} className="text-slate-500" />}
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <h4 className={`font-bold truncate ${showDetails ? 'text-white' : 'text-slate-500 italic'}`}>
                                                                {showDetails ? t(`relic.${relic.id}.name`, relic.name) : isLocked ? '???' : t('almanac.unknown', 'Sconosciuta')}
                                                            </h4>
                                                            <div className="space-y-2 mt-2">
                                                                {showDetails ? (
                                                                    <>
                                                                        <div className="flex gap-2 items-start">
                                                                            <span className="text-[10px] font-bold px-1 rounded bg-slate-700 text-slate-300 mt-0.5">L1</span>
                                                                            <p className="text-xs text-slate-300 leading-relaxed">{t(`relic.${relic.id}.desc`, relic.desc)}</p>
                                                                        </div>
                                                                        {relic.descL2 && (
                                                                            <div className="flex gap-2 items-start">
                                                                                <span className="text-[10px] font-bold px-1 rounded bg-blue-500/20 text-blue-400 mt-0.5">L2</span>
                                                                                <p className="text-xs text-slate-400 leading-relaxed italic">{t(`relic.${relic.id}.descL2`, relic.descL2)}</p>
                                                                            </div>
                                                                        )}
                                                                        {relic.descL3 && (
                                                                            <div className="flex gap-2 items-start">
                                                                                <span className="text-[10px] font-bold px-1 rounded bg-purple-500/20 text-purple-400 mt-0.5">L3</span>
                                                                                <p className="text-xs text-slate-400 leading-relaxed italic">{t(`relic.${relic.id}.descL3`, relic.descL3)}</p>
                                                                            </div>
                                                                        )}
                                                                    </>
                                                                ) : isLocked ? (
                                                                    <p className="text-[10px] font-black uppercase tracking-widest text-fuchsia-500/80 italic mt-3 flex items-center gap-1 border border-fuchsia-500/20 p-2 rounded-lg bg-fuchsia-950/20">
                                                                        {t('almanac.decode_terminal', 'Decodifica questo artefatto nel Terminal Sincro')}
                                                                    </p>
                                                                ) : (
                                                                    <p className="text-xs text-slate-500 italic mt-2">{t('almanac.play_to_discover', 'Continua a giocare per scoprire questa reliquia.')}</p>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Availability Badge */}
                                                    {isAvailable && (
                                                        <div className="absolute -top-2 -right-2 bg-emerald-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-lg animate-pulse">
                                                            {t('almanac.active', 'ATTIVA')}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Footer Info */}
                    <div className="p-4 bg-slate-950/50 border-t border-slate-800 text-center text-[10px] text-slate-500 uppercase tracking-[0.2em]">
                        {t('almanac.progress', 'Progresso Scoperte')}: {discoveredRelics.length} / {RELICS_DB.length}
                    </div>
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
};

export default RelicAlmanac;
