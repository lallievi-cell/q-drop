import React, { useId } from 'react';
import { WEBP_ARTWORK } from '../../utils/artworkRegistry';

const SvgWrap = ({ children, viewBox = '0 0 32 32', className = 'w-full h-full' }) => (
    <svg viewBox={viewBox} fill="none" className={className} aria-hidden="true">
        {children}
    </svg>
);

export const EntityVisual = ({ id, className = 'w-full h-full' }) => {
    const webpSrc = WEBP_ARTWORK[id];
    if (webpSrc) {
        return (
            <img
                src={webpSrc}
                alt=""
                draggable={false}
                className={`w-full h-full object-cover rounded-lg mix-blend-lighten ${className}`}
            />
        );
    }
    return <SpecialEntitySvg id={id} className={className} />;
};

export const SpecialEntitySvg = ({ id, className = 'w-full h-full' }) => {
    const uid = useId().replace(/:/g, '');
    const gA = `${uid}_a`;

    switch (id) {
        // ─── RARE RELICS & GADGETS ───
        case 'disruptor':
            return (
                <SvgWrap className={className}>
                    <path d="M5 16h12M19 10l8 6-8 6v-4H6v-4h13v-4z" fill="#fb7185" stroke="#ffe4e6" strokeWidth="1.5" strokeLinejoin="round" />
                </SvgWrap>
            );
        case 'dark_matter':
            return (
                <SvgWrap className={className}>
                    <circle cx="16" cy="16" r="7" fill="#3b0764" stroke="#f0abfc" strokeWidth="2" />
                    <ellipse cx="16" cy="16" rx="12.5" ry="4" transform="rotate(-25 16 16)" stroke="#e879f9" strokeWidth="1.5" />
                    <circle cx="16" cy="16" r="2.5" fill="#fae8ff" />
                </SvgWrap>
            );
        case 'unstable_core':
            return (
                <SvgWrap className={className}>
                    <circle cx="16" cy="17" r="8" fill="#581c87" stroke="#f43f5e" strokeWidth="2" />
                    <path d="M16 4l2 5M24 8l-3 3M8 8l3 3M13 15l6 4M19 15l-6 4" stroke="#fda4af" strokeWidth="1.8" strokeLinecap="round" />
                </SvgWrap>
            );
        case 'temporal_echo':
            return (
                <SvgWrap className={className}>
                    <circle cx="16" cy="16" r="10" fill="#042f2e" stroke="#2dd4bf" strokeWidth="2" />
                    <circle cx="16" cy="16" r="6" stroke="#5eead4" strokeWidth="1.2" strokeDasharray="3 2" />
                    <path d="M16 10v6l4 2.5" stroke="#ccfbf1" strokeWidth="2" strokeLinecap="round" />
                </SvgWrap>
            );
        case 'entropic_shield':
            return (
                <SvgWrap className={className}>
                    <path d="M16 4l10 4v7c0 6.5-4.3 10.7-10 13-5.7-2.3-10-6.5-10-13V8l10-4z" fill="#0c4a6e" stroke="#38bdf8" strokeWidth="2" />
                    <path d="M16 9l5 2v4c0 3.5-2.1 5.8-5 7-2.9-1.2-5-3.5-5-7v-4l5-2z" fill="#7dd3fc" opacity="0.35" />
                </SvgWrap>
            );
        case 'supernova':
            return (
                <SvgWrap className={className}>
                    <path d="M16 3l3.2 9.8L29 16l-9.8 3.2L16 29l-3.2-9.8L3 16l9.8-3.2L16 3z" fill="#f43f5e" stroke="#fde047" strokeWidth="1.5" />
                    <circle cx="16" cy="16" r="3.5" fill="#fef08a" />
                </SvgWrap>
            );
        case 'wormhole':
            return (
                <SvgWrap className={className}>
                    <circle cx="16" cy="16" r="11" stroke="#818cf8" strokeWidth="1.8" strokeDasharray="6 3" />
                    <circle cx="16" cy="16" r="7" stroke="#c084fc" strokeWidth="1.8" />
                    <circle cx="16" cy="16" r="3.5" fill="#020617" stroke="#e9d5ff" strokeWidth="1.2" />
                </SvgWrap>
            );
        case 'big_bang':
            return (
                <SvgWrap className={className}>
                    <circle cx="16" cy="16" r="5" fill="#fde047" />
                    <path d="M16 2v7M16 23v7M2 16h7M23 16h7M6 6l5 5M21 21l5 5M26 6l-5 5M11 21l-5 5" stroke="#fb923c" strokeWidth="2.2" strokeLinecap="round" />
                </SvgWrap>
            );
        case 'time_stasis':
            return (
                <SvgWrap className={className}>
                    <polygon points="9,5 23,5 16,16 23,27 9,27 16,16" fill="#451a03" stroke="#fbbf24" strokeWidth="2" strokeLinejoin="round" />
                    <circle cx="16" cy="16" r="11" stroke="#fde68a" strokeWidth="1.2" strokeDasharray="3 3" opacity="0.6" />
                </SvgWrap>
            );
        case 'controlled_paradox':
            return (
                <SvgWrap className={className}>
                    <polygon points="16,4 27,24 5,24" stroke="#e879f9" strokeWidth="2" fill="none" />
                    <polygon points="16,28 27,8 5,8" stroke="#38bdf8" strokeWidth="1.6" fill="none" />
                    <circle cx="16" cy="16" r="3" fill="#f5d0fe" />
                </SvgWrap>
            );
        case 'ritual_sacrifice':
            return (
                <SvgWrap className={className}>
                    <path d="M8 7h16l-2 9a6 6 0 01-12 0L8 7zM16 18v7M11 26h10" fill="#450a0a" stroke="#ef4444" strokeWidth="2" strokeLinejoin="round" />
                    <circle cx="16" cy="11" r="2.2" fill="#fca5a5" />
                </SvgWrap>
            );

        // ─── CORES ───
        case 'core_standard':
            return (
                <SvgWrap className={className}>
                    <defs>
                        <radialGradient id={gA} cx="50%" cy="50%" r="50%">
                            <stop offset="0%" stopColor="#cffafe" />
                            <stop offset="60%" stopColor="#06b6d4" />
                            <stop offset="100%" stopColor="#1e3a8a" />
                        </radialGradient>
                    </defs>
                    <circle cx="16" cy="16" r="11" stroke="#38bdf8" strokeWidth="1.8" />
                    <circle cx="16" cy="16" r="6.5" fill={`url(#${gA})`} />
                </SvgWrap>
            );
        case 'core_heavy':
            return (
                <SvgWrap className={className}>
                    <polygon points="16,4 27,10 27,22 16,28 5,22 5,10" fill="#292524" stroke="#f59e0b" strokeWidth="2" />
                    <polygon points="16,9 22,12.5 22,19.5 16,23 10,19.5 10,12.5" fill="#fb923c" opacity="0.7" />
                </SvgWrap>
            );
        case 'core_chaotic':
            return (
                <SvgWrap className={className}>
                    <defs>
                        <radialGradient id={`${uid}_ch1`} cx="50%" cy="50%" r="50%">
                            <stop offset="0%" stopColor="#fdf4ff" />
                            <stop offset="45%" stopColor="#e879f9" />
                            <stop offset="85%" stopColor="#6b21a8" />
                            <stop offset="100%" stopColor="#1e1b4b" />
                        </radialGradient>
                    </defs>
                    <circle cx="16" cy="16" r="13" fill="#090d1e" stroke="#a855f7" strokeWidth="1.2" opacity="0.9" />
                    <ellipse cx="16" cy="16" rx="11.5" ry="5" transform="rotate(30 16 16)" stroke="#f0abfc" strokeWidth="1.5" strokeDasharray="8 3" />
                    <ellipse cx="16" cy="16" rx="11.5" ry="5" transform="rotate(-30 16 16)" stroke="#38bdf8" strokeWidth="1.3" strokeDasharray="6 4" opacity="0.75" />
                    <circle cx="16" cy="16" r="5.5" fill={`url(#${uid}_ch1)`} />
                    <polygon points="16,4 18,7 14,7" fill="#f5d0fe" />
                    <polygon points="27,16 24,18 24,14" fill="#c084fc" />
                    <polygon points="5,16 8,14 8,18" fill="#c084fc" />
                </SvgWrap>
            );
        case 'core_greedy':
            return (
                <SvgWrap className={className}>
                    <defs>
                        <linearGradient id={`${uid}_gr1`} x1="6" y1="4" x2="26" y2="28" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#fef08a" />
                            <stop offset="50%" stopColor="#f59e0b" />
                            <stop offset="100%" stopColor="#78350f" />
                        </linearGradient>
                        <radialGradient id={`${uid}_gr2`} cx="50%" cy="45%" r="50%">
                            <stop offset="0%" stopColor="#fef9c3" />
                            <stop offset="65%" stopColor="#eab308" />
                            <stop offset="100%" stopColor="#422006" />
                        </radialGradient>
                    </defs>
                    <polygon points="16,3 27,10 27,22 16,29 5,22 5,10" fill="#1c1205" stroke={`url(#${uid}_gr1)`} strokeWidth="2" />
                    <polygon points="16,6 24,16 16,26 8,16" fill={`url(#${uid}_gr2)`} stroke="#fef08a" strokeWidth="1.1" />
                    <polygon points="16,10 20,16 16,22 12,16" fill="#fef9c3" opacity="0.85" />
                    <path d="M5 10l3 6M27 10l-3 6M5 22l3-6M27 22l-3-6" stroke="#fbbf24" strokeWidth="1" opacity="0.6" />
                </SvgWrap>
            );

        // ─── ANOMALIES & CONSTELLATIONS ───
        case 'kinetic':
            return (
                <SvgWrap className={className}>
                    <path d="M5 10h22M8 16h16M11 22h10" stroke="#ef4444" strokeWidth="2.4" strokeLinecap="round" />
                </SvgWrap>
            );
        case 'entropic':
            return (
                <SvgWrap className={className}>
                    <circle cx="16" cy="16" r="10" fill="#020617" stroke="#64748b" strokeWidth="2" />
                    <path d="M10 16h12" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="2 2" />
                </SvgWrap>
            );
        case 'petrifying':
            return (
                <SvgWrap className={className}>
                    <polygon points="6,24 10,9 20,7 26,18 20,26" fill="#44403c" stroke="#a8a29e" strokeWidth="2" strokeLinejoin="round" />
                </SvgWrap>
            );
        case 'photonic':
            return (
                <SvgWrap className={className}>
                    <circle cx="16" cy="16" r="5" fill="#fde047" />
                    <path d="M16 3v5M16 24v5M3 16h5M24 16h5" stroke="#facc15" strokeWidth="2.2" strokeLinecap="round" />
                </SvgWrap>
            );
        case 'event_horizon':
            return (
                <SvgWrap className={className}>
                    <circle cx="16" cy="16" r="10" fill="#000" stroke="#818cf8" strokeWidth="2.4" />
                    <circle cx="16" cy="16" r="4" fill="#312e81" />
                </SvgWrap>
            );
        case 'seismic':
            return (
                <SvgWrap className={className}>
                    <path d="M4 20l6-7 5 6 6-10 7 11" stroke="#fb923c" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                </SvgWrap>
            );
        case 'mutant':
            return (
                <SvgWrap className={className}>
                    <circle cx="16" cy="16" r="8.5" fill="#064e3b" stroke="#10b981" strokeWidth="2" />
                    <circle cx="13" cy="14" r="2.2" fill="#6ee7b7" />
                    <circle cx="19" cy="18" r="1.8" fill="#a7f3d0" />
                </SvgWrap>
            );
        case 'space':
            return (
                <SvgWrap className={className}>
                    <circle cx="8" cy="22" r="2.2" fill="#60a5fa" />
                    <circle cx="16" cy="10" r="2.6" fill="#a78bfa" />
                    <circle cx="24" cy="19" r="2.2" fill="#38bdf8" />
                    <path d="M8 22L16 10l8 9" stroke="#818cf8" strokeWidth="1.4" />
                </SvgWrap>
            );
        case 'destruction':
            return (
                <SvgWrap className={className}>
                    <polygon points="16,4 20,12 28,11 22,18 26,26 16,22 7,26 10,18 4,11 12,12" fill="#dc2626" opacity="0.85" stroke="#fca5a5" strokeWidth="1.2" />
                </SvgWrap>
            );
        case 'gravity':
            return (
                <SvgWrap className={className}>
                    <circle cx="16" cy="16" r="10" stroke="#38bdf8" strokeWidth="1.8" />
                    <ellipse cx="16" cy="16" rx="10" ry="4" stroke="#818cf8" strokeWidth="1.6" />
                    <circle cx="16" cy="16" r="2.5" fill="#e0f2fe" />
                </SvgWrap>
            );
        case 'mastery':
            return (
                <SvgWrap className={className}>
                    <polygon points="16,4 26,16 16,28 6,16" stroke="#fde047" strokeWidth="2" fill="#451a03" />
                    <circle cx="16" cy="16" r="3" fill="#fef08a" />
                </SvgWrap>
            );
        case 'anomaly':
            return (
                <SvgWrap className={className}>
                    <circle cx="16" cy="16" r="3.5" fill="#34d399" />
                    <path d="M16 5a11 11 0 019.5 5.5M16 27a11 11 0 01-9.5-5.5M5 16a11 11 0 015.5-9.5" stroke="#10b981" strokeWidth="2.4" strokeLinecap="round" />
                </SvgWrap>
            );
        default:
            return null;
    }
};
