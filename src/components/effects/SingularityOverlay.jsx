import React, { useEffect } from 'react';
import { useGame } from '../../context/GameContext';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';

const SingularityOverlay = () => {
    const { singularityActive, setSingularityActive } = useGame();

    useEffect(() => {
        if (!singularityActive) return;

        // Fire singularity confetti
        const timer = setTimeout(() => {
            confetti({
                particleCount: 150,
                spread: 360,
                origin: { x: 0.5, y: 0.5 },
                colors: ['#000000', '#a855f7', '#c084fc', '#ffffff', '#fbbf24'],
                gravity: 0.4,
                scalar: 1.2,
                ticks: 120,
            });
        }, 800);

        // Auto-dismiss
        const dismiss = setTimeout(() => {
            setSingularityActive(false);
        }, 1700);

        return () => { clearTimeout(timer); clearTimeout(dismiss); };
    }, [singularityActive, setSingularityActive]);

    return (
        <AnimatePresence>
            {singularityActive && (
                <motion.div
                    key="singularity-overlay"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="fixed inset-0 z-[200] flex items-center justify-center pointer-events-none"
                    style={{ background: 'rgba(0,0,0,0.92)' }}
                >
                    {/* Gravitational Lens — outer rings */}
                    <motion.div
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: [0, 1.3, 1], opacity: [0, 1, 0.8] }}
                        transition={{ duration: 0.6, ease: "easeOut" }}
                        className="absolute"
                        style={{
                            width: 220,
                            height: 220,
                            borderRadius: '50%',
                            background: 'radial-gradient(circle, transparent 40%, rgba(168,85,247,0.15) 60%, rgba(168,85,247,0.05) 80%, transparent 100%)',
                            boxShadow: '0 0 80px 30px rgba(168,85,247,0.2), 0 0 160px 60px rgba(139,92,246,0.1)',
                            animation: 'gravity-lens 2s ease-in-out infinite',
                        }}
                    />

                    {/* Accretion ring */}
                    <motion.div
                        initial={{ scale: 0, rotate: 0 }}
                        animate={{ scale: [0, 1.1, 1], rotate: 360 }}
                        transition={{ scale: { duration: 0.5 }, rotate: { duration: 3, repeat: Infinity, ease: "linear" } }}
                        className="absolute"
                        style={{
                            width: 160,
                            height: 160,
                            borderRadius: '50%',
                            border: '2px solid transparent',
                            borderTopColor: 'rgba(168,85,247,0.6)',
                            borderBottomColor: 'rgba(251,191,36,0.4)',
                            filter: 'blur(1px)',
                        }}
                    />

                    {/* Black sphere core */}
                    <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: [0, 1.2, 1] }}
                        transition={{ duration: 0.4, ease: [0.34, 1.56, 0.64, 1] }}
                        style={{
                            width: 90,
                            height: 90,
                            borderRadius: '50%',
                            background: 'radial-gradient(circle at 35% 35%, #1a1a2e, #000000)',
                            boxShadow: '0 0 40px 15px rgba(0,0,0,0.8), 0 0 80px 30px rgba(168,85,247,0.3), inset 0 0 30px rgba(0,0,0,1)',
                        }}
                    />

                    {/* Inner glow ring */}
                    <motion.div
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: [0, 1, 0.6, 1] }}
                        transition={{ duration: 0.5, opacity: { duration: 1.5, repeat: Infinity } }}
                        className="absolute"
                        style={{
                            width: 100,
                            height: 100,
                            borderRadius: '50%',
                            border: '1px solid rgba(255,255,255,0.15)',
                            boxShadow: '0 0 20px 5px rgba(168,85,247,0.4), inset 0 0 15px rgba(168,85,247,0.2)',
                        }}
                    />

                    {/* Text */}
                    <motion.div
                        initial={{ y: 60, opacity: 0, scale: 0.5 }}
                        animate={{ y: 100, opacity: 1, scale: 1 }}
                        transition={{ delay: 0.3, type: "spring", stiffness: 200, damping: 15 }}
                        className="absolute text-center"
                    >
                        <h2
                            className="text-3xl font-black tracking-[0.3em] uppercase"
                            style={{
                                background: 'linear-gradient(180deg, #ffffff 0%, #c084fc 50%, #7c3aed 100%)',
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                                filter: 'drop-shadow(0 0 20px rgba(168,85,247,0.8))',
                            }}
                        >
                            Singolarità
                        </h2>
                        <motion.p
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: 0.6 }}
                            className="text-xs text-amber-400/80 font-bold mt-1 tracking-widest uppercase"
                        >
                            x2 Moltiplicatore Attivo
                        </motion.p>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default SingularityOverlay;
