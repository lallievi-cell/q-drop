import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { useGameEngine } from '../../hooks/useGameEngine';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Copy, Check, Calendar, Hash, Gem } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';

const GameOver = () => {
    const { score, phase, quantumFragments, runFragmentsEarned, maxBlockReached, sessionStats, gameOverReason, runSeed, isDailyRun, setGameState } = useGame();
    const { startRun } = useGameEngine();
    const { t } = useTranslation();
    const [copiedSeed, setCopiedSeed] = useState(false);

    const handleCopySeed = () => {
        if (!runSeed || !navigator.clipboard) return;
        navigator.clipboard.writeText(runSeed).then(() => {
            setCopiedSeed(true);
            setTimeout(() => setCopiedSeed(false), 1800);
        }).catch(() => {});
    };

    // Fire red confetti on mount
    React.useEffect(() => {
        const fire = () => {
            confetti({
                particleCount: 60,
                spread: 80,
                origin: { y: 0.6 },
                colors: ['#ef4444', '#f87171', '#dc2626', '#991b1b', '#fca5a5'],
                gravity: 1.2,
                scalar: 0.9,
            });
        };
        fire();
        const t = setTimeout(fire, 400);
        return () => clearTimeout(t);
    }, []);

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 bg-slate-950/90 backdrop-blur-xl flex flex-col items-center justify-center z-50 p-6"
        >
            {/* Red glow */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full opacity-30"
                style={{ background: 'radial-gradient(circle, rgba(239,68,68,0.4) 0%, transparent 70%)' }} />

            <motion.h2
                initial={{ y: -30, scale: 0.5, opacity: 0 }}
                animate={{ y: 0, scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 200, damping: 12, delay: 0.1 }}
                className="text-7xl md:text-8xl font-black text-transparent bg-clip-text bg-gradient-to-b from-red-300 via-red-500 to-red-800 mb-2 z-10 tracking-tighter"
                style={{ textShadow: '0 0 40px rgba(239,68,68,0.5)' }}
            >
                {t('gameover.failed', 'FALLITA')}
            </motion.h2>

            <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="text-lg text-slate-400 mb-2 font-bold uppercase tracking-[0.2em] z-10"
            >
                {t('gameover.phase', 'Fase raggiunta:')} <span className="text-white text-2xl">{phase}</span>
            </motion.p>
            <p className="text-[11px] text-red-400/80 uppercase tracking-[0.18em] font-bold mb-6 z-10">
                {gameOverReason === 'grid'
                    ? t('gameover.reason_grid', 'Griglia satura')
                    : t('gameover.reason_moves', 'Mosse esaurite')}
            </p>

            <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.4, type: "spring" }}
                className="hud-glass p-6 text-center w-full max-w-xs mb-8 z-10"
            >
                <p className="text-[10px] text-slate-500 uppercase tracking-[0.15em] font-bold mb-2">{t('gameover.total_score', 'Score Totale')}</p>
                <p className="text-5xl font-black text-cyan-400 mb-5" style={{ textShadow: '0 0 20px rgba(34,211,238,0.4)' }}>
                    {score.toLocaleString()}
                </p>

                <div className="grid grid-cols-2 gap-2 border-t border-slate-700/50 pt-4 mb-4 text-xs">
                    <div className="bg-slate-900/60 rounded-xl p-2 border border-white/5">
                        <span className="text-[9px] text-slate-500 uppercase block">{t('gameover.max_block', 'Blocco Max')}</span>
                        <span className="font-black text-emerald-400">[{maxBlockReached}]</span>
                    </div>
                    <div className="bg-slate-900/60 rounded-xl p-2 border border-white/5">
                        <span className="text-[9px] text-slate-500 uppercase block">{t('gameover.max_combo', 'Combo Max')}</span>
                        <span className="font-black text-amber-400">x{sessionStats?.maxComboReached || 0}</span>
                    </div>
                </div>

                {/* Fragments Summary */}
                <div className="border-t border-slate-700/50 pt-4 mt-2">
                    <p className="text-[10px] text-violet-400 uppercase tracking-[0.15em] font-bold mb-1">{t('gameover.fragments', 'Bilancio Frammenti')}</p>
                    <div className="flex items-center justify-center gap-2">
                        <Gem size={20} className="text-cyan-400 fill-cyan-400/20 drop-shadow-md" />
                        <span className="text-2xl font-black text-white">{quantumFragments}</span>
                        {runFragmentsEarned > 0 && (
                            <span className="text-xs font-black text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                                +{runFragmentsEarned}
                            </span>
                        )}
                    </div>
                </div>

                {/* Run Seed Pill */}
                {runSeed && (
                    <div className="border-t border-slate-700/50 pt-3 mt-3 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 min-w-0">
                            {isDailyRun ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/30 text-amber-300 text-[9px] font-black uppercase shrink-0">
                                    <Calendar size={10} /> {t('gameover.daily_badge', 'Daily')}
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500 shrink-0">
                                    <Hash size={11} /> {t('gameover.seed_label', 'Seed')}
                                </span>
                            )}
                            <span className="font-mono font-bold text-slate-300 truncate">{runSeed}</span>
                        </div>
                        <button
                            type="button"
                            onClick={handleCopySeed}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold transition-colors shrink-0 border border-white/10"
                        >
                            {copiedSeed ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                            <span>{copiedSeed ? t('gameover.copied', 'Copiato!') : t('gameover.copy', 'Copia')}</span>
                        </button>
                    </div>
                )}
            </motion.div>

            <div className="w-full flex flex-col items-center gap-3">
                <motion.button
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.6 }}
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setGameState('menu')}
                    className="w-full max-w-xs py-4 rounded-2xl font-black text-base z-10 holo-shimmer uppercase tracking-wider"
                    style={{
                        background: 'linear-gradient(180deg, #8b5cf6 0%, #6d28d9 100%)',
                        boxShadow: '0 8px 30px rgba(139,92,246,0.3)',
                        color: 'white'
                    }}
                >
                    {t('gameover.back', 'TORNA AL LABORATORIO')}
                </motion.button>

                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.85 }}
                    className="flex items-center justify-center gap-5 z-10"
                >
                    {runSeed && (
                        <button
                            type="button"
                            onClick={() => startRun({ seed: runSeed, isDaily: isDailyRun })}
                            className="text-cyan-400 hover:text-cyan-300 text-xs uppercase font-bold tracking-widest transition-colors"
                        >
                            {t('gameover.retry_seed', 'Riprova Seed')}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => startRun()}
                        className="text-slate-400 hover:text-white text-xs uppercase font-bold tracking-widest transition-colors"
                    >
                        {t('gameover.retry', 'Nuova Run')}
                    </button>
                </motion.div>
            </div>
        </motion.div>
    );
};

export default GameOver;
