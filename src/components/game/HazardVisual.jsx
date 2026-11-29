import React, { useId } from 'react';

/**
 * Vector hazard background visuals for Q-Drop grid cells.
 */
export const HazardVisual = ({ type }) => {
    const uid = useId().replace(/:/g, '');

    switch (type) {
        case 'hotzone':
            return (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-2/3 h-2/3 rounded-full bg-red-500/25 blur-md animate-pulse" />
                    <svg viewBox="0 0 40 40" className="w-4/5 h-4/5 absolute opacity-75" aria-hidden="true">
                        <circle cx="20" cy="20" r="14" stroke="#f87171" strokeWidth="1" strokeDasharray="4 3" fill="none" />
                        <path d="M20 4v4M20 32v4M4 20h4M32 20h4" stroke="#fca5a5" strokeWidth="1.4" strokeLinecap="round" />
                    </svg>
                    <span className="relative z-10 text-red-400/90 font-black text-lg md:text-2xl tracking-tight drop-shadow-[0_0_8px_rgba(239,68,68,0.9)]">
                        x5
                    </span>
                </div>
            );

        case 'nebula':
            return (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <svg viewBox="0 0 40 40" className="w-5/6 h-5/6 animate-spin-slow" aria-hidden="true">
                        <defs>
                            <radialGradient id={`${uid}_neb`} cx="50%" cy="50%" r="50%">
                                <stop offset="0%" stopColor="#e879f9" stopOpacity="0.6" />
                                <stop offset="70%" stopColor="#7e22ce" stopOpacity="0.2" />
                                <stop offset="100%" stopColor="#7e22ce" stopOpacity="0" />
                            </radialGradient>
                        </defs>
                        <circle cx="20" cy="20" r="16" fill={`url(#${uid}_neb)`} />
                        <ellipse cx="20" cy="20" rx="14" ry="7" transform="rotate(30 20 20)" stroke="#e879f9" strokeWidth="1.3" strokeDasharray="5 3" fill="none" opacity="0.8" />
                        <ellipse cx="20" cy="20" rx="14" ry="7" transform="rotate(-35 20 20)" stroke="#c084fc" strokeWidth="1.2" strokeDasharray="3 3" fill="none" opacity="0.7" />
                        <circle cx="20" cy="20" r="3" fill="#f5d0fe" />
                    </svg>
                </div>
            );

        case 'blackhole':
            return (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <svg viewBox="0 0 40 40" className="w-[90%] h-[90%]" aria-hidden="true">
                        <defs>
                            <radialGradient id={`${uid}_bh`} cx="50%" cy="50%" r="50%">
                                <stop offset="45%" stopColor="#000000" />
                                <stop offset="75%" stopColor="#312e81" stopOpacity="0.85" />
                                <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
                            </radialGradient>
                        </defs>
                        <circle cx="20" cy="20" r="18" fill={`url(#${uid}_bh)`} />
                        <circle cx="20" cy="20" r="13" stroke="#818cf8" strokeWidth="1.2" strokeDasharray="10 6" fill="none" className="origin-center animate-[spin_3s_linear_infinite]" opacity="0.65" />
                        <circle cx="20" cy="20" r="9.5" fill="#020617" stroke="#6366f1" strokeWidth="1" opacity="0.9" />
                    </svg>
                </div>
            );

        case 'whitehole':
            return (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-3/5 h-3/5 rounded-full bg-white/25 animate-ping" />
                    <svg viewBox="0 0 40 40" className="w-4/5 h-4/5 absolute" aria-hidden="true">
                        <path d="M20 4l2.5 11.5L34 18l-11.5 2.5L20 32l-2.5-11.5L6 18l11.5-2.5z" fill="#ffffff" opacity="0.35" />
                        <circle cx="20" cy="18" r="6" fill="#ffffff" />
                        <circle cx="20" cy="18" r="9.5" stroke="#e2e8f0" strokeWidth="1.2" strokeDasharray="3 3" fill="none" />
                    </svg>
                </div>
            );

        case 'corrosive':
            return (
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                    <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-emerald-500/35 to-transparent animate-pulse" />
                    <svg viewBox="0 0 40 40" className="w-full h-full relative" aria-hidden="true">
                        <path d="M8 29q6-4 12 0t12 0" stroke="#4ade80" strokeWidth="1.5" fill="none" opacity="0.7" />
                        <circle cx="13" cy="22" r="2.2" fill="#86efac" opacity="0.65" />
                        <circle cx="24" cy="18" r="1.6" fill="#4ade80" opacity="0.6" />
                        <circle cx="29" cy="24" r="2" fill="#bbf7d0" opacity="0.55" />
                    </svg>
                </div>
            );

        case 'stasis':
            return (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <svg viewBox="0 0 40 40" className="w-4/5 h-4/5" aria-hidden="true">
                        <polygon points="20,4 35,20 20,36 5,20" stroke="#f59e0b" strokeWidth="1.4" fill="rgba(245,158,11,0.08)" />
                        <rect x="11" y="11" width="18" height="18" rx="2" stroke="#fbbf24" strokeWidth="1.2" strokeDasharray="4 2" fill="none" />
                        <circle cx="20" cy="20" r="3" fill="#fde68a" opacity="0.85" />
                    </svg>
                </div>
            );

        case 'prism':
            return (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-gradient-to-tr from-fuchsia-500/15 via-cyan-500/15 to-amber-400/15">
                    <svg viewBox="0 0 40 40" className="w-4/5 h-4/5" aria-hidden="true">
                        <defs>
                            <linearGradient id={`${uid}_pri`} x1="10" y1="8" x2="30" y2="30" gradientUnits="userSpaceOnUse">
                                <stop offset="0%" stopColor="#f472b6" />
                                <stop offset="50%" stopColor="#38bdf8" />
                                <stop offset="100%" stopColor="#fde047" />
                            </linearGradient>
                        </defs>
                        <polygon points="20,6 32,29 8,29" fill={`url(#${uid}_pri)`} fillOpacity="0.25" stroke={`url(#${uid}_pri)`} strokeWidth="1.8" strokeLinejoin="round" />
                        <path d="M5 24l15-6 15-4" stroke="#ffffff" strokeWidth="1" opacity="0.45" />
                    </svg>
                </div>
            );

        case 'repulsor':
            return (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <svg viewBox="0 0 40 40" className="w-4/5 h-4/5" aria-hidden="true">
                        <path d="M12 16l8-6 8 6M12 24l8-6 8 6" stroke="#f87171" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.85" />
                        <circle cx="20" cy="28" r="3" fill="#ef4444" opacity="0.7" />
                    </svg>
                </div>
            );

        default:
            return null;
    }
};

/**
 * Vector micro-glyphs displayed inside high-tier blocks (6..10) instead of raw emojis.
 */
export const BlockTierGlyph = ({ val }) => {
    switch (val) {
        case 6:
            return (
                <svg viewBox="0 0 16 16" className="w-3 h-3 text-white/90 drop-shadow-sm" fill="currentColor" aria-hidden="true">
                    <path d="M8 1.5l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.3 4.2 13.3l.7-4.3-3.1-3 4.3-.6L8 1.5z" />
                </svg>
            );
        case 7:
            return (
                <svg viewBox="0 0 16 16" className="w-3 h-3 text-white/95 drop-shadow-sm" fill="currentColor" aria-hidden="true">
                    <polygon points="4,2 12,2 15,6 8,14 1,6" />
                </svg>
            );
        case 8:
            return (
                <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 text-amber-200 drop-shadow-sm" fill="currentColor" aria-hidden="true">
                    <path d="M2 12h12v2H2v-2zm0-7l3.5 3L8 3l2.5 5L14 5l-1 6H3L2 5z" />
                </svg>
            );
        case 9:
            return (
                <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 text-yellow-200 drop-shadow-sm" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    <path d="M8 2v12M4 3v4a4 4 0 008 0V3M6 14h4" strokeLinecap="round" />
                </svg>
            );
        case 10:
            return (
                <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 text-slate-900 drop-shadow-sm" fill="currentColor" aria-hidden="true">
                    <path d="M8 1l2 4.5L14.5 8 10 10.5 8 15l-2-4.5L1.5 8 6 5.5 8 1z" />
                </svg>
            );
        default:
            return null;
    }
};
