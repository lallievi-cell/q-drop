import React, { useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Sparkles } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import { useGame } from '../../context/GameContext';

const DISCOVERY_META = {
    wall: { emoji: '🧱', style: 'border-stone-500/50 bg-stone-950/90 text-stone-100 shadow-stone-900/40' },
    ice: { emoji: '❄️', style: 'border-cyan-400/50 bg-slate-950/90 text-cyan-100 shadow-cyan-500/20' },
    hotzone: { emoji: '⚡', style: 'border-amber-400/50 bg-slate-950/90 text-amber-100 shadow-amber-500/20' },
    nebula: { emoji: '🌀', style: 'border-purple-400/50 bg-slate-950/90 text-purple-100 shadow-purple-500/20' },
    blackhole: { emoji: '🕳️', style: 'border-rose-500/50 bg-slate-950/90 text-rose-100 shadow-rose-500/20' },
    whitehole: { emoji: '⚪', style: 'border-slate-200/50 bg-slate-950/90 text-slate-100 shadow-slate-400/20' },
    corrosive: { emoji: '🧪', style: 'border-emerald-400/50 bg-slate-950/90 text-emerald-100 shadow-emerald-500/20' },
    stasis: { emoji: '⏳', style: 'border-indigo-400/50 bg-slate-950/90 text-indigo-100 shadow-indigo-500/20' },
    prism: { emoji: '💎', style: 'border-pink-400/50 bg-slate-950/90 text-pink-100 shadow-pink-500/20' },
    repulsor: { emoji: '🌪️', style: 'border-sky-400/50 bg-slate-950/90 text-sky-100 shadow-sky-500/20' },
};

const DISCOVERY_ORDER = [
    'wall',
    'ice',
    'hotzone',
    'nebula',
    'blackhole',
    'whitehole',
    'corrosive',
    'stasis',
    'prism',
    'repulsor',
];

const DiscoveryToast = ({ isTutorialActive = false }) => {
    const { t } = useTranslation();
    const { blocks, gridHazards, seenDiscoveries, markDiscoverySeen, gameState } = useGame();

    const activeDiscovery = useMemo(() => {
        if (gameState !== 'playing' || isTutorialActive) return null;
        const seen = Array.isArray(seenDiscoveries) ? seenDiscoveries : [];
        const present = new Set();

        for (const b of blocks) {
            if (b.isDestroyed) continue;
            if (b.val < 0) present.add('wall');
            if (b.val > 0 && b.isFrozen) present.add('ice');
        }
        for (const h of gridHazards) {
            if (h?.type && DISCOVERY_META[h.type]) {
                present.add(h.type);
            }
        }

        return DISCOVERY_ORDER.find((key) => present.has(key) && !seen.includes(key)) || null;
    }, [blocks, gridHazards, seenDiscoveries, gameState, isTutorialActive]);

    useEffect(() => {
        if (!activeDiscovery) return undefined;
        const timer = setTimeout(() => {
            markDiscoverySeen(activeDiscovery);
        }, 5500);
        return () => clearTimeout(timer);
    }, [activeDiscovery, markDiscoverySeen]);

    const meta = activeDiscovery ? DISCOVERY_META[activeDiscovery] : null;

    return (
        <div className="pointer-events-none fixed top-16 left-0 right-0 z-40 flex justify-center px-3">
            <AnimatePresence>
                {activeDiscovery && meta && (
                    <motion.div
                        key={activeDiscovery}
                        initial={{ opacity: 0, y: -14, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -10, scale: 0.96 }}
                        transition={{ duration: 0.2 }}
                        onClick={() => markDiscoverySeen(activeDiscovery)}
                        role="status"
                        aria-live="polite"
                        className={`pointer-events-auto flex items-center gap-2.5 max-w-sm w-full px-3.5 py-2.5 rounded-xl border backdrop-blur-md shadow-xl cursor-pointer select-none ${meta.style}`}
                    >
                        <span className="text-xl shrink-0">{meta.emoji}</span>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider opacity-75">
                                <Sparkles className="w-3 h-3" />
                                <span>{t('discovery.badge', 'Scoperta')}</span>
                            </div>
                            <p className="text-xs leading-snug font-medium">
                                {t(`discovery.${activeDiscovery}`)}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                markDiscoverySeen(activeDiscovery);
                            }}
                            aria-label={t('discovery.close', 'Chiudi')}
                            className="p-1 rounded-lg opacity-70 hover:opacity-100 hover:bg-white/10 transition-colors shrink-0"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default DiscoveryToast;
