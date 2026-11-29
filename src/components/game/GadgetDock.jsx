import React from 'react';
import { useGame } from '../../context/GameContext';
import { useGameEngine } from '../../hooks/useGameEngine';
import { motion } from 'framer-motion';
import { Zap, Atom } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';

const GadgetDock = () => {
    const { gadgets, activeGadget, gameState } = useGame();
    const { armDarkMatter, activateDisruptor } = useGameEngine();
    const { t } = useTranslation();

    if (gameState !== 'playing') return null;

    const GADGET_DEFS = {
        'disruptor': {
            name: t('gadget.disruptor.name', 'Laser'),
            Icon: Zap,
            shortcut: 'Q',
            gradient: 'from-orange-500/80 to-red-600/80',
            glow: '#f97316',
            activeGradient: 'from-orange-400 to-red-500',
            action: activateDisruptor
        },
        'dark_matter': {
            name: t('gadget.dark_matter.name', 'Joker'),
            Icon: Atom,
            shortcut: 'E',
            gradient: 'from-fuchsia-500/80 to-purple-600/80',
            glow: '#d946ef',
            activeGradient: 'from-fuchsia-400 to-purple-500',
            action: armDarkMatter
        }
    };

    return (
        <div className="flex gap-3 items-center justify-center mt-1 mb-1 z-40 w-full max-w-[340px] md:max-w-[420px] px-4">
            {['disruptor', 'dark_matter'].map(gadgetId => {
                const def = GADGET_DEFS[gadgetId];
                const isOwned = gadgets.includes(gadgetId);
                const isActive = activeGadget === gadgetId;

                return (
                    <div key={gadgetId} className="flex-1">
                        <motion.button
                            initial={false}
                            animate={{
                                opacity: isOwned ? 1 : 0.4,
                                scale: isOwned ? 1 : 0.95,
                                filter: isOwned ? 'none' : 'grayscale(100%)'
                            }}
                            whileTap={isOwned ? { scale: 0.92 } : {}}
                            onClick={() => isOwned && def.action()}
                            disabled={!isOwned}
                            className={`w-full relative flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl transition-all duration-300 overflow-hidden border gadget-${gadgetId}
                                ${isActive
                                    ? 'border-white/60'
                                    : 'border-white/10'
                                } ${!isOwned ? 'cursor-not-allowed' : 'hover:border-white/25 active:border-white/40'}`}
                            style={{
                                background: isActive
                                    ? `linear-gradient(135deg, ${def.glow}22, ${def.glow}44)`
                                    : 'rgba(15, 23, 42, 0.6)',
                                backdropFilter: 'blur(12px)',
                                boxShadow: isActive
                                    ? `0 0 20px ${def.glow}66, 0 0 40px ${def.glow}22, inset 0 1px 0 rgba(255,255,255,0.1)`
                                    : isOwned
                                        ? `0 4px 12px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.05)`
                                        : 'none'
                            }}
                        >
                            {/* Gradient overlay */}
                            <div className={`absolute inset-0 bg-gradient-to-r ${isActive ? def.activeGradient : def.gradient} ${isActive ? 'opacity-30' : 'opacity-10'} transition-opacity duration-300`} />

                            {/* Inner light line at top */}
                            <div className="absolute top-0 left-4 right-4 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

                            {/* Icon */}
                            <div className={`relative z-10 flex items-center justify-center w-7 h-7 rounded-lg transition-all duration-300
                                ${isActive ? 'bg-white/20' : 'bg-white/5'}`}
                                style={isActive ? { boxShadow: `0 0 10px ${def.glow}44` } : {}}
                            >
                                <def.Icon
                                    size={16}
                                    className={`transition-all duration-300 ${isActive ? 'text-white' : isOwned ? 'text-slate-400' : 'text-slate-600'}`}
                                    style={isActive ? { filter: `drop-shadow(0 0 4px ${def.glow})` } : {}}
                                    strokeWidth={2.5}
                                />
                            </div>

                            {/* Label */}
                            <span className={`relative z-10 text-[11px] font-bold uppercase tracking-wider transition-colors duration-300
                                ${isActive ? 'text-white' : isOwned ? 'text-slate-400' : 'text-slate-600'}`}
                                style={isActive ? { textShadow: `0 0 8px ${def.glow}88` } : {}}
                            >
                                {def.name}
                            </span>

                            {/* Used slash indicator */}
                            {!isOwned && (
                                <div className="absolute inset-0 flex items-center justify-center rotate-[-10deg] pointer-events-none">
                                    <div className="w-full h-[1px] bg-red-500/40" />
                                </div>
                            )}

                            {/* Active pulse ring */}
                            {isActive && (
                                <motion.div
                                    initial={{ scale: 0.95, opacity: 0.5 }}
                                    animate={{ scale: 1.08, opacity: 0 }}
                                    transition={{ repeat: Infinity, duration: 1.4, ease: "easeOut" }}
                                    className="absolute inset-0 rounded-2xl pointer-events-none"
                                    style={{ border: `2px solid ${def.glow}` }}
                                />
                            )}
                        </motion.button>
                    </div>
                );
            })}
        </div>
    );
};

export default GadgetDock;
