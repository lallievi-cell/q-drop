import React from 'react';
import { useGame } from '../../context/GameContext';
import { useGameEngine } from '../../hooks/useGameEngine';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { getRelicDescriptions } from '../../utils/constants';
import { useTranslation } from '../../hooks/useTranslation';
import { Gem } from 'lucide-react';
import RelicIcon from './RelicIcon';

const RareDraft = () => {
    const { pendingRareDraft } = useGame();
    const { claimRareRelic } = useGameEngine();
    const { t } = useTranslation();

    if (!pendingRareDraft || !pendingRareDraft.choices?.length) return null;

    const handleClaim = (relic) => {
        confetti({
            particleCount: 80,
            spread: 90,
            origin: { y: 0.5 },
            colors: ['#a855f7', '#c084fc', '#e879f9', '#f0abfc', '#fbbf24'],
            gravity: 0.7,
        });
        claimRareRelic(relic);
    };

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
        >
            <motion.div
                initial={{ scale: 0.8, y: 30 }}
                animate={{ scale: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 200, damping: 18 }}
                className="w-full max-w-md"
            >
                {/* Header */}
                <motion.div
                    initial={{ y: -20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.2 }}
                    className="text-center mb-6"
                >
                    <Gem size={34} className="mx-auto mb-2 text-fuchsia-400 fill-fuchsia-400/20 drop-shadow-[0_0_12px_rgba(232,121,249,0.6)]" />
                    <h2 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-b from-purple-200 to-fuchsia-400"
                        style={{ textShadow: '0 0 30px rgba(168,85,247,0.3)' }}>
                        {t('draft.title', 'Reliquia Rara!')}
                    </h2>
                    <p className="text-xs text-slate-400 mt-1 uppercase tracking-wider">
                        {t('draft.desc', 'Scegli la tua ricompensa')}
                    </p>
                </motion.div>

                {/* Cards */}
                <div className="flex gap-3">
                    {pendingRareDraft.choices.map((relic, index) => (
                        <motion.button
                            key={relic.id}
                            initial={{ y: 40, opacity: 0, rotateY: -30 }}
                            animate={{ y: 0, opacity: 1, rotateY: 0 }}
                            transition={{ delay: 0.3 + index * 0.15, type: "spring", stiffness: 200 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => handleClaim(relic)}
                            className="flex-1 relative rounded-2xl p-4 border border-white/10 overflow-hidden group"
                            style={{
                                background: 'rgba(15, 23, 42, 0.7)',
                                backdropFilter: 'blur(20px)',
                                boxShadow: '0 8px 32px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.05)'
                            }}
                        >
                            {/* Holographic shimmer */}
                            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                                style={{
                                    background: 'linear-gradient(135deg, transparent 30%, rgba(168,85,247,0.1) 50%, transparent 70%)',
                                    animation: 'shimmer 3s ease-in-out infinite'
                                }} />

                            {/* Gradient accent */}
                            <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${relic.color}`} />

                            {/* Rare badge */}
                            <div className="absolute top-2 right-2">
                                <span className="text-[8px] font-black uppercase tracking-widest text-fuchsia-400 bg-fuchsia-950/50 px-1.5 py-0.5 rounded-full border border-fuchsia-500/30">
                                    {t('draft.rare_badge', 'Rara')}
                                </span>
                            </div>

                            {/* Icon */}
                            <div className="w-16 h-16 mx-auto mb-3 mt-1 rounded-2xl bg-slate-950/85 border border-fuchsia-400/25 p-1 flex items-center justify-center shadow-lg">
                                <RelicIcon id={relic.id} rarity="rare" level={relic.level || 1} />
                            </div>

                            {/* Name */}
                            <h3 className="text-sm font-black text-white mb-1.5 leading-tight">{t(`relic.${relic.id}.name`, relic.name)}</h3>

                            {/* Description */}
                            <div className="flex flex-col gap-1.5 mb-2">
                                {getRelicDescriptions(relic).map((lvl) => (
                                    <p key={lvl.level} className="text-[10px] text-slate-400 leading-relaxed text-left">
                                        {relic.level > 1 && (
                                            <span className="font-black mr-1 text-fuchsia-400">LV.{lvl.level}:</span>
                                        )}
                                        {Object.keys(relic).some(k => k === `descL${lvl.level}`) ? t(`relic.${relic.id}.desc${lvl.level === 1 ? '' : `L${lvl.level}`}`, lvl.text) : t(`relic.${relic.id}.desc`, lvl.text)}
                                    </p>
                                ))}
                            </div>

                            {/* Bottom glow */}
                            <div className={`absolute bottom-0 left-1/4 right-1/4 h-8 bg-gradient-to-t ${relic.color} opacity-10 blur-xl`} />
                        </motion.button>
                    ))}
                </div>
            </motion.div>
        </motion.div>
    );
};

export default RareDraft;
