import React, { useId } from 'react';

const SvgWrap = ({ children, viewBox = '0 0 32 32', className = 'w-full h-full' }) => (
    <svg viewBox={viewBox} fill="none" className={className} aria-hidden="true">
        {children}
    </svg>
);

export const CustomRelicSvg = ({ id, className = 'w-full h-full' }) => {
    const uid = useId().replace(/:/g, '');
    const gA = `${uid}_a`;
    const gB = `${uid}_b`;

    switch (id) {
        case 'multiplier':
            return (
                <SvgWrap className={className}>
                    <defs>
                        <linearGradient id={gA} x1="6" y1="28" x2="26" y2="4" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#ef4444" />
                            <stop offset="55%" stopColor="#f97316" />
                            <stop offset="100%" stopColor="#fde047" />
                        </linearGradient>
                    </defs>
                    <path d="M16 3C16 9 10 11 10 18a6 6 0 0012 0c0-3-1.5-5-3-6.5C18.5 14 16 14 16 14s3-4 0-11z" fill={`url(#${gA})`} />
                    <path d="M16 13c-1.8 2.2-3 3.8-3 6a3 3 0 006 0c0-1.5-.8-3-3-6z" fill="#fef08a" opacity="0.9" />
                    <ellipse cx="16" cy="26.5" rx="7" ry="1.8" fill="#fb923c" opacity="0.35" />
                </SvgWrap>
            );

        case 'golden_contract':
            return (
                <SvgWrap className={className}>
                    <defs>
                        <linearGradient id={gA} x1="5" y1="5" x2="27" y2="27" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#fef08a" />
                            <stop offset="60%" stopColor="#eab308" />
                            <stop offset="100%" stopColor="#a16207" />
                        </linearGradient>
                    </defs>
                    <rect x="7" y="5" width="18" height="22" rx="3" fill="#422006" stroke={`url(#${gA})`} strokeWidth="2" />
                    <path d="M11 11h10M11 15h8M11 19h5" stroke="#fde047" strokeWidth="1.8" strokeLinecap="round" />
                    <circle cx="21" cy="21" r="4" fill="#ef4444" stroke="#fef08a" strokeWidth="1.4" />
                </SvgWrap>
            );

        case 'bulldozer':
            return (
                <SvgWrap className={className}>
                    <defs>
                        <linearGradient id={gA} x1="4" y1="6" x2="28" y2="26" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#f59e0b" />
                            <stop offset="100%" stopColor="#78716c" />
                        </linearGradient>
                    </defs>
                    <path d="M5 10h13l4 12H5V10z" fill="#57534e" stroke="#a8a29e" strokeWidth="1.8" />
                    <path d="M21 8c4 4 4 12 0 16l6-2V10l-6-2z" fill={`url(#${gA})`} />
                    <circle cx="9" cy="24" r="3" fill="#292524" stroke="#d6d3d1" strokeWidth="1.6" />
                    <circle cx="17" cy="24" r="3" fill="#292524" stroke="#d6d3d1" strokeWidth="1.6" />
                </SvgWrap>
            );

        case 'discount':
            return (
                <SvgWrap className={className}>
                    <defs>
                        <linearGradient id={gA} x1="6" y1="26" x2="26" y2="6" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#8b5cf6" />
                            <stop offset="100%" stopColor="#e9d5ff" />
                        </linearGradient>
                    </defs>
                    <path d="M25 5C16 6 10 12 7 25c6-2 11-5 14-10l-4-1 5-3c1.5-2 2.5-4 3-6z" fill={`url(#${gA})`} />
                    <path d="M7 25L23 8" stroke="#f5f3ff" strokeWidth="1.6" strokeLinecap="round" />
                    <ellipse cx="16" cy="27" rx="8" ry="1.8" stroke="#a78bfa" strokeWidth="1.2" opacity="0.6" />
                </SvgWrap>
            );

        case 'scavenger':
            return (
                <SvgWrap className={className}>
                    <circle cx="14" cy="14" r="8" fill="#064e3b" stroke="#34d399" strokeWidth="2.2" />
                    <circle cx="14" cy="14" r="4" fill="#6ee7b7" opacity="0.4" />
                    <path d="M11 11a4 4 0 014-1" stroke="#ecfdf5" strokeWidth="1.5" strokeLinecap="round" />
                    <path d="M20 20l7 7" stroke="#10b981" strokeWidth="3" strokeLinecap="round" />
                </SvgWrap>
            );

        case 'twin_drop':
            return (
                <SvgWrap className={className}>
                    <rect x="4" y="6" width="11" height="11" rx="2.5" fill="#db2777" stroke="#fbcfe8" strokeWidth="1.6" />
                    <rect x="17" y="15" width="11" height="11" rx="2.5" fill="#ec4899" stroke="#fbcfe8" strokeWidth="1.6" />
                    <path d="M9.5 19v6M22.5 7v6" stroke="#f472b6" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="2 2" />
                </SvgWrap>
            );

        case 'recycler':
            return (
                <SvgWrap className={className}>
                    <polygon points="16,4 27,10.5 27,21.5 16,28 5,21.5 5,10.5" fill="#042f2e" stroke="#2dd4bf" strokeWidth="1.8" />
                    <path d="M16 9l4 4h-2.5v5h-3v-5H12l4-4z" fill="#5eead4" />
                    <circle cx="16" cy="22" r="2" fill="#99f6e4" />
                </SvgWrap>
            );

        case 'permafrost':
            return (
                <SvgWrap className={className}>
                    <path d="M16 3v26M4.7 9.5l22.6 13M27.3 9.5L4.7 22.5" stroke="#67e8f9" strokeWidth="2" strokeLinecap="round" />
                    <polygon points="16,9 22,12.5 22,19.5 16,23 10,19.5 10,12.5" fill="#083344" stroke="#a5f3fc" strokeWidth="1.6" />
                    <circle cx="16" cy="16" r="2.5" fill="#cffafe" />
                </SvgWrap>
            );

        case 'condensatore':
            return (
                <SvgWrap className={className}>
                    <rect x="7" y="8" width="18" height="18" rx="3" fill="#172554" stroke="#60a5fa" strokeWidth="2" />
                    <path d="M11 8V5M21 8V5" stroke="#93c5fd" strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M17 12l-3.5 5h3L15 22l4.5-6h-3L17 12z" fill="#38bdf8" />
                </SvgWrap>
            );

        case 'metronomo':
            return (
                <SvgWrap className={className}>
                    <polygon points="16,4 26,27 6,27" fill="#451a03" stroke="#fbbf24" strokeWidth="2" strokeLinejoin="round" />
                    <path d="M16 24L22 9" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
                    <circle cx="20.5" cy="12.5" r="2.2" fill="#fef08a" />
                </SvgWrap>
            );

        case 'dimensional_pocket':
            return (
                <SvgWrap className={className}>
                    <path d="M6 12c0-3 4-5 10-5s10 2 10 5v10c0 4-4 6-10 6s-10-2-10-6V12z" fill="#1e1b4b" stroke="#818cf8" strokeWidth="2" />
                    <ellipse cx="16" cy="12" rx="7" ry="2.5" fill="#4f46e5" stroke="#c7d2fe" strokeWidth="1.2" />
                    <path d="M16 17l1.2 2.4 2.6.4-1.9 1.8.4 2.6L16 23l-2.3 1.2.4-2.6-1.9-1.8 2.6-.4L16 17z" fill="#e0e7ff" />
                </SvgWrap>
            );

        case 'thermal_core':
            return (
                <SvgWrap className={className}>
                    <circle cx="16" cy="16" r="6.5" fill="#ea580c" stroke="#fed7aa" strokeWidth="1.8" />
                    <circle cx="16" cy="16" r="3" fill="#fef08a" />
                    <path d="M16 3v3M16 26v3M3 16h3M26 16h3M6.8 6.8l2.1 2.1M23.1 23.1l2.1 2.1M25.2 6.8l-2.1 2.1M8.9 23.1l-2.1 2.1" stroke="#fb923c" strokeWidth="2" strokeLinecap="round" />
                </SvgWrap>
            );

        case 'gravity_bounce':
            return (
                <SvgWrap className={className}>
                    <path d="M6 25h20" stroke="#94a3b8" strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M7 8l9 13 9-13" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="16" cy="21" r="2.8" fill="#fef08a" />
                </SvgWrap>
            );

        case 'architect':
            return (
                <SvgWrap className={className}>
                    <rect x="6" y="6" width="20" height="20" rx="2.5" fill="#172554" stroke="#60a5fa" strokeWidth="1.8" />
                    <path d="M12.7 6v20M19.3 6v20M6 12.7h20M6 19.3h20" stroke="#93c5fd" strokeWidth="1.3" opacity="0.8" />
                    <circle cx="16" cy="16" r="2.2" fill="#bfdbfe" />
                </SvgWrap>
            );

        case 'critical_mass':
            return (
                <SvgWrap className={className}>
                    <ellipse cx="16" cy="16" rx="12" ry="4.5" transform="rotate(35 16 16)" stroke="#c084fc" strokeWidth="1.6" />
                    <ellipse cx="16" cy="16" rx="12" ry="4.5" transform="rotate(-35 16 16)" stroke="#a855f7" strokeWidth="1.6" />
                    <circle cx="16" cy="16" r="4" fill="#e9d5ff" />
                </SvgWrap>
            );

        case 'combustion_engine':
            return (
                <SvgWrap className={className}>
                    <circle cx="16" cy="16" r="7.5" fill="#431407" stroke="#fb923c" strokeWidth="2.2" />
                    <path d="M16 4v4M16 24v4M4 16h4M24 16h4M7.5 7.5l2.8 2.8M21.7 21.7l2.8 2.8M24.5 7.5l-2.8 2.8M10.3 21.7l-2.8 2.8" stroke="#f97316" strokeWidth="2.4" strokeLinecap="round" />
                    <circle cx="16" cy="16" r="3" fill="#fde047" />
                </SvgWrap>
            );

        case 'quake':
            return (
                <SvgWrap className={className}>
                    <polygon points="4,26 12,8 17,17 21,11 28,26" fill="#450a0a" stroke="#f87171" strokeWidth="2" strokeLinejoin="round" />
                    <path d="M15 26l2-5-2.5-3 2-5" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </SvgWrap>
            );

        case 'last_breath':
            return (
                <SvgWrap className={className}>
                    <path d="M16 27S5 19.5 5 11.5A5.5 5.5 0 0116 9a5.5 5.5 0 0111 2.5C27 19.5 16 27 16 27z" fill="#4c0519" stroke="#fb7185" strokeWidth="2" />
                    <path d="M7 15h5l2-4 3 8 2-4h6" stroke="#fda4af" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </SvgWrap>
            );

        case 'ballast':
            return (
                <SvgWrap className={className}>
                    <circle cx="16" cy="7" r="2.5" stroke="#93c5fd" strokeWidth="1.8" />
                    <path d="M16 9.5v16M11 13h10M8 20c1.5 4 4.5 6 8 6s6.5-2 8-6" stroke="#60a5fa" strokeWidth="2.2" strokeLinecap="round" />
                </SvgWrap>
            );

        case 'time_warp':
            return (
                <SvgWrap className={className}>
                    <path d="M8 5h16M8 27h16M10 5c0 6 6 8 6 11s-6 5-6 11M22 5c0 6-6 8-6 11s6 5 6 11" stroke="#60a5fa" strokeWidth="2" strokeLinecap="round" />
                    <polygon points="12,25 20,25 16,20" fill="#93c5fd" />
                </SvgWrap>
            );

        case 'capitalist':
            return (
                <SvgWrap className={className}>
                    <polygon points="9,6 23,6 28,13 16,27 4,13" fill="#082f49" stroke="#38bdf8" strokeWidth="2" strokeLinejoin="round" />
                    <path d="M4 13h24M9 6l3 7 4 14 4-14 3-7" stroke="#bae6fd" strokeWidth="1.3" opacity="0.8" />
                </SvgWrap>
            );

        case 'giroscopio':
            return (
                <SvgWrap className={className}>
                    <circle cx="16" cy="16" r="11" stroke="#818cf8" strokeWidth="1.8" />
                    <ellipse cx="16" cy="16" rx="11" ry="4.5" stroke="#a5b4fc" strokeWidth="1.6" />
                    <ellipse cx="16" cy="16" rx="4.5" ry="11" stroke="#6366f1" strokeWidth="1.6" />
                    <circle cx="16" cy="16" r="2.5" fill="#e0e7ff" />
                </SvgWrap>
            );

        case 'slingshot':
            return (
                <SvgWrap className={className}>
                    <path d="M9 6c0 6 3 9 7 9s7-3 7-9" stroke="#bef264" strokeWidth="2.2" strokeLinecap="round" />
                    <path d="M16 15v12M7 10l9 7 9-7" stroke="#84cc16" strokeWidth="2" strokeLinecap="round" />
                    <circle cx="16" cy="10" r="2.5" fill="#ecfccb" />
                </SvgWrap>
            );

        case 'sniper':
            return (
                <SvgWrap className={className}>
                    <circle cx="16" cy="16" r="9.5" stroke="#fb923c" strokeWidth="2" />
                    <path d="M16 3v5M16 24v5M3 16h5M24 16h5" stroke="#fdba74" strokeWidth="2" strokeLinecap="round" />
                    <circle cx="16" cy="16" r="2.5" fill="#ef4444" />
                </SvgWrap>
            );

        case 'magnet':
            return (
                <SvgWrap className={className}>
                    <path d="M9 6v10a7 7 0 0014 0V6" stroke="#6366f1" strokeWidth="4.2" strokeLinecap="butt" />
                    <path d="M9 6v4M23 6v4" stroke="#e2e8f0" strokeWidth="4.2" />
                    <circle cx="16" cy="6" r="2" fill="#c7d2fe" />
                </SvgWrap>
            );

        case 'mirror':
            return (
                <SvgWrap className={className}>
                    <polygon points="16,4 27,16 16,28 5,16" fill="#0f172a" stroke="#cbd5e1" strokeWidth="2" />
                    <polygon points="16,4 27,16 16,28" fill="#94a3b8" opacity="0.35" />
                    <path d="M11 12l4-4M13 18l7-7" stroke="#f8fafc" strokeWidth="1.5" strokeLinecap="round" />
                </SvgWrap>
            );

        case 'phase_tuner':
            return (
                <SvgWrap className={className}>
                    <path d="M8 21a10 10 0 0114-14L8 21z" fill="#172554" stroke="#60a5fa" strokeWidth="2" />
                    <path d="M14 15l5-5M19 6a7 7 0 017 7M20 10a3 3 0 013 3" stroke="#93c5fd" strokeWidth="1.8" strokeLinecap="round" />
                    <path d="M10 24h9" stroke="#60a5fa" strokeWidth="2.2" strokeLinecap="round" />
                </SvgWrap>
            );

        case 'cascade_amp':
            return (
                <SvgWrap className={className}>
                    <circle cx="9" cy="16" r="4" fill="#701a75" stroke="#e879f9" strokeWidth="2" />
                    <circle cx="16" cy="10" r="4" fill="#701a75" stroke="#f0abfc" strokeWidth="2" />
                    <circle cx="23" cy="20" r="4" fill="#701a75" stroke="#e879f9" strokeWidth="2" />
                    <path d="M12.5 13.5l1-1M18.5 13.2l2.5 3.6" stroke="#f5d0fe" strokeWidth="2" strokeLinecap="round" />
                </SvgWrap>
            );

        case 'modular_interface':
            return (
                <SvgWrap className={className}>
                    <rect x="5" y="5" width="9" height="9" rx="2" fill="#0891b2" stroke="#a5f3fc" strokeWidth="1.5" />
                    <rect x="18" y="5" width="9" height="9" rx="2" fill="#0284c7" stroke="#bae6fd" strokeWidth="1.5" />
                    <rect x="5" y="18" width="9" height="9" rx="2" fill="#0284c7" stroke="#bae6fd" strokeWidth="1.5" />
                    <rect x="18" y="18" width="9" height="9" rx="2" fill="#0891b2" stroke="#a5f3fc" strokeWidth="1.5" />
                    <circle cx="16" cy="16" r="2.2" fill="#ecfeff" />
                </SvgWrap>
            );

        case 'resonance':
            return (
                <SvgWrap className={className}>
                    <circle cx="16" cy="16" r="3" fill="#7dd3fc" />
                    <circle cx="16" cy="16" r="7" stroke="#38bdf8" strokeWidth="1.8" opacity="0.85" />
                    <circle cx="16" cy="16" r="11.5" stroke="#0284c7" strokeWidth="1.5" strokeDasharray="3 2.5" />
                </SvgWrap>
            );

        case 'quantum_infuser':
            return (
                <SvgWrap className={className}>
                    <path d="M12 6h8M14 6v5l-5 9a3 3 0 002.6 4.5h8.8A3 3 0 0023 20l-5-9V6" fill="#3b0764" stroke="#c084fc" strokeWidth="2" strokeLinejoin="round" />
                    <path d="M10.5 19h11l-1.5 3h-8l-1.5-3z" fill="#e879f9" opacity="0.7" />
                </SvgWrap>
            );

        case 'sequencer':
            return (
                <SvgWrap className={className}>
                    <rect x="5" y="19" width="5" height="7" rx="1.2" fill="#3b82f6" />
                    <rect x="13.5" y="13" width="5" height="13" rx="1.2" fill="#60a5fa" />
                    <rect x="22" y="6" width="5" height="20" rx="1.2" fill="#bae6fd" />
                </SvgWrap>
            );

        case 'sbriciolatore':
            return (
                <SvgWrap className={className}>
                    <path d="M10 9h12v7H10z" fill="#78716c" stroke="#e7e5e4" strokeWidth="1.8" transform="rotate(-25 16 12)" />
                    <path d="M15 15l7 11" stroke="#a8a29e" strokeWidth="3" strokeLinecap="round" />
                    <path d="M7 22l3-2 2 3" stroke="#fca5a5" strokeWidth="1.5" strokeLinecap="round" />
                </SvgWrap>
            );

        case 'mobius_strip':
            return (
                <SvgWrap className={className}>
                    <defs>
                        <linearGradient id={gA} x1="4" y1="16" x2="28" y2="16" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#6366f1" />
                            <stop offset="50%" stopColor="#e879f9" />
                            <stop offset="100%" stopColor="#22d3ee" />
                        </linearGradient>
                    </defs>
                    <path d="M10 11c-3.5 0-5.5 2.2-5.5 5s2 5 5.5 5c4.5 0 7.5-10 12-10 3.5 0 5.5 2.2 5.5 5s-2 5-5.5 5c-4.5 0-7.5-10-12-10z" stroke={`url(#${gA})`} strokeWidth="3" strokeLinecap="round" />
                </SvgWrap>
            );

        case 'assimilation':
            return (
                <SvgWrap className={className}>
                    <path d="M16 5c6 0 11 4.5 11 10.5S22 27 16 27c-5 0-11-3.5-11-11S10 5 16 5z" fill="#064e3b" stroke="#34d399" strokeWidth="2" />
                    <circle cx="14" cy="14" r="3.5" fill="#6ee7b7" />
                    <circle cx="21" cy="19" r="2" fill="#a7f3d0" />
                </SvgWrap>
            );

        case 'extreme_pressure':
            return (
                <SvgWrap className={className}>
                    <path d="M16 4v7M16 28v-7M12 8l4 4 4-4M12 24l4-4 4 4" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    <rect x="7" y="13" width="18" height="6" rx="2" fill="#1e293b" stroke="#64748b" strokeWidth="1.8" />
                </SvgWrap>
            );

        case 'diagonal':
            return (
                <SvgWrap className={className}>
                    <polygon points="16,4 28,16 16,28 4,16" stroke="#f59e0b" strokeWidth="1.6" opacity="0.5" />
                    <path d="M7 25L25 7" stroke="#fde047" strokeWidth="2.8" strokeLinecap="round" />
                    <path d="M19 7h6v6" stroke="#fef08a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </SvgWrap>
            );

        case 'phoenix':
            return (
                <SvgWrap className={className}>
                    <defs>
                        <linearGradient id={gB} x1="4" y1="26" x2="28" y2="6" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#be123c" />
                            <stop offset="60%" stopColor="#f97316" />
                            <stop offset="100%" stopColor="#fde047" />
                        </linearGradient>
                    </defs>
                    <path d="M16 26c0-5 2-9 2-9s4 2 9-4c-4 1-7-2-8-6 0 0-3 4-3 8 0-4-3-8-3-8-1 4-4 7-8 6 5 6 9 4 9 4s2 4 2 9z" fill={`url(#${gB})`} />
                </SvgWrap>
            );

        case 'overdrive':
            return (
                <SvgWrap className={className}>
                    <path d="M9 5L4 16h6l-2 11 10-13h-6L16 5H9z" fill="#facc15" />
                    <path d="M20 7l-4 9h5l-2 9 9-11h-5l3-7h-6z" fill="#fef08a" opacity="0.85" />
                </SvgWrap>
            );

        case 'eclipse':
            return (
                <SvgWrap className={className}>
                    <circle cx="17" cy="16" r="8.5" fill="#f8fafc" opacity="0.25" />
                    <circle cx="15" cy="16" r="8.5" fill="#020617" stroke="#cbd5e1" strokeWidth="1.8" />
                    <path d="M20 8.5a8.5 8.5 0 010 15" stroke="#fde047" strokeWidth="2.4" strokeLinecap="round" />
                </SvgWrap>
            );

        case 'apocalypse':
            return (
                <SvgWrap className={className}>
                    <circle cx="16" cy="17" r="9" fill="#450a0a" stroke="#f43f5e" strokeWidth="2" />
                    <path d="M16 8V4M20 7l2-2" stroke="#fda4af" strokeWidth="2" strokeLinecap="round" />
                    <path d="M12 15l8 4M20 15l-8 4" stroke="#fb7185" strokeWidth="1.8" strokeLinecap="round" />
                </SvgWrap>
            );

        case 'entanglement':
            return (
                <SvgWrap className={className}>
                    <circle cx="11" cy="16" r="5" fill="#4c1d95" stroke="#c084fc" strokeWidth="2" />
                    <circle cx="21" cy="16" r="5" fill="#1e1b4b" stroke="#38bdf8" strokeWidth="2" />
                    <path d="M14 12c2 2 2 6 0 8M18 12c-2 2-2 6 0 8" stroke="#f5d0fe" strokeWidth="1.5" strokeLinecap="round" />
                </SvgWrap>
            );

        case 'superconduttore':
            return (
                <SvgWrap className={className}>
                    <ellipse cx="16" cy="21" rx="10" ry="4" fill="#083344" stroke="#22d3ee" strokeWidth="2" />
                    <path d="M18 4l-6 10h4l-2 8 7-11h-4l1-7z" fill="#a5f3fc" />
                </SvgWrap>
            );

        default:
            return null;
    }
};
