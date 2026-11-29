import React from 'react';
import { motion } from 'framer-motion';
import { Flame, Landmark, Tractor, Feather, Search, CopyPlus, Recycle, Snowflake, Mountain, Hourglass, Gem, Target, Magnet, Copy, Link, Radio, Rss, ArrowUpRight, Zap, Moon, Bomb, Clock, ShieldAlert, Dna, ArrowRightLeft, Sparkles, History, Plug, Timer, RefreshCw, Pipette, Orbit, Infinity as InfinityIcon, ListOrdered, Microscope, Backpack, Sun, LayoutGrid, Droplet, Atom, HeartPulse, Shrink, Anchor, Satellite, Cog, Hammer } from 'lucide-react';

const RelicIcon = ({ id, className = "" }) => {
    // We map each relic/gadget ID to a specific Lucide icon and complex CSS effects
    const icons = {
        // T1
        multiplier: <Flame className="drop-shadow-[0_0_8px_rgba(239,68,68,0.8)] text-orange-200 fill-orange-500/20" />,
        golden_contract: <Landmark className="drop-shadow-[0_0_8px_rgba(250,204,21,0.8)] text-yellow-100 fill-yellow-500/20" />,
        bulldozer: <Tractor className="drop-shadow-[0_0_8px_rgba(168,162,158,0.8)] text-stone-200" />,
        discount: <Feather className="drop-shadow-[0_0_8px_rgba(167,139,250,0.8)] text-purple-200 fill-purple-500/20" />,
        scavenger: <Search className="drop-shadow-[0_0_8px_rgba(52,211,153,0.8)] text-emerald-100" />,
        twin_drop: <CopyPlus className="drop-shadow-[0_0_8px_rgba(244,114,182,0.8)] text-pink-200 fill-pink-500/20" />,
        recycler: <Recycle className="drop-shadow-[0_0_8px_rgba(45,212,191,0.8)] text-teal-100" />,
        permafrost: <Snowflake className="drop-shadow-[0_0_8px_rgba(103,232,249,0.8)] text-cyan-100 animate-pulse" />,
        condensatore: <Plug className="drop-shadow-[0_0_8px_rgba(59,130,246,0.8)] text-blue-200 fill-blue-500/20" />,
        metronomo: <Timer className="drop-shadow-[0_0_8px_rgba(245,158,11,0.8)] text-amber-100" />,
        dimensional_pocket: <Backpack className="drop-shadow-[0_0_8px_rgba(99,102,241,0.8)] text-indigo-100" />,
        thermal_core: <Sun className="drop-shadow-[0_0_8px_rgba(249,115,22,0.8)] text-orange-100 fill-orange-500/20 animate-pulse" />,
        gravity_bounce: <Zap className="drop-shadow-[0_0_8px_rgba(250,204,21,0.8)] text-yellow-400" />,
        architect: <LayoutGrid className="drop-shadow-[0_0_8px_rgba(59,130,246,0.8)] text-blue-300 fill-blue-500/20" />,
        critical_mass: <Atom className="drop-shadow-[0_0_8px_rgba(167,139,250,0.8)] text-purple-200 animate-spin-slow" />,
        combustion_engine: <Cog className="drop-shadow-[0_0_8px_rgba(249,115,22,0.8)] text-orange-200 animate-spin-slow" />,

        // T2
        quake: <Mountain className="drop-shadow-[0_0_10px_rgba(220,38,38,0.9)] text-red-200 fill-red-800/30" />,
        time_warp: <Hourglass className="drop-shadow-[0_0_10px_rgba(96,165,250,0.9)] text-blue-100 animate-spin-slow" />,
        capitalist: <Gem className="drop-shadow-[0_0_10px_rgba(56,189,248,0.9)] text-sky-100 fill-sky-500/40" />,
        slingshot: <Radio className="drop-shadow-[0_0_10px_rgba(163,230,53,0.9)] text-lime-100" />,
        sniper: <Target className="drop-shadow-[0_0_10px_rgba(249,115,22,0.9)] text-orange-200" />,
        magnet: <Magnet className="drop-shadow-[0_0_10px_rgba(79,70,229,0.9)] text-indigo-200 fill-indigo-500/20" />,
        mirror: <Copy className="drop-shadow-[0_0_10px_rgba(148,163,184,0.9)] text-slate-100" />,
        cascade_amp: <Link className="drop-shadow-[0_0_10px_rgba(217,70,239,0.9)] text-fuchsia-200" />,
        resonance: <Rss className="drop-shadow-[0_0_10px_rgba(14,165,233,0.9)] text-sky-200 animate-pulse" />,
        giroscopio: <RefreshCw className="drop-shadow-[0_0_10px_rgba(129,140,248,0.9)] text-indigo-100 animate-spin-slow" />,
        quantum_infuser: <Pipette className="drop-shadow-[0_0_10px_rgba(168,85,247,0.8)] text-purple-100" />,
        sequencer: <ListOrdered className="drop-shadow-[0_0_10px_rgba(59,130,246,0.9)] text-blue-200" />,
        last_breath: <HeartPulse className="drop-shadow-[0_0_10px_rgba(244,63,94,0.9)] text-rose-300 animate-pulse" />,
        ballast: <Anchor className="drop-shadow-[0_0_10px_rgba(30,41,59,0.9)] text-blue-200 fill-blue-900/20" />,
        phase_tuner: <Satellite className="drop-shadow-[0_0_10px_rgba(59,130,246,0.9)] text-blue-100" />,
        sbriciolatore: <Hammer className="drop-shadow-[0_0_10px_rgba(168,162,158,0.9)] text-stone-200" />,

        extreme_pressure: <Shrink className="drop-shadow-[0_0_12px_rgba(30,41,59,1)] text-slate-100 animate-pulse" />,
        mobius_strip: <InfinityIcon className="drop-shadow-[0_0_12px_rgba(139,92,246,1)] text-indigo-200 animate-pulse" />,
        assimilation: <Microscope className="drop-shadow-[0_0_12px_rgba(5,150,105,1)] text-emerald-200 fill-emerald-900/40" />,

        // T3
        diagonal: <ArrowUpRight className="drop-shadow-[0_0_12px_rgba(251,191,36,1)] text-amber-100" />,
        phoenix: <Flame className="drop-shadow-[0_0_15px_rgba(244,63,94,1)] text-rose-300 fill-rose-500/40" />,
        overdrive: <Zap className="drop-shadow-[0_0_15px_rgba(253,224,71,1)] text-yellow-100 fill-yellow-400/30" />,
        eclipse: <Moon className="drop-shadow-[0_0_15px_rgba(51,65,85,1)] text-slate-400 fill-slate-900" />,
        apocalypse: <Bomb className="drop-shadow-[0_0_20px_rgba(225,29,72,1)] text-red-100 fill-red-900/60" />,
        entanglement: <Orbit className="drop-shadow-[0_0_15px_rgba(147,51,234,0.9)] text-purple-200 animate-spin-slow" />,
        superconduttore: <Zap className="drop-shadow-[0_0_20px_rgba(34,211,238,1)] text-cyan-100 fill-cyan-400/20" />,

        // Gadgets (Active/Consumer)
        disruptor: <Zap className="drop-shadow-[0_0_15px_rgba(244,63,94,1)] text-rose-300" />,
        dark_matter: <Sparkles className="drop-shadow-[0_0_15px_rgba(192,38,211,1)] text-fuchsia-200 animate-pulse" />,
        time_reversal: <Hourglass className="drop-shadow-[0_0_15px_rgba(45,212,191,1)] text-teal-100" />,


        // Rare Active Artefacts
        unstable_core: <Target className="drop-shadow-[0_0_18px_rgba(168,85,247,1)] text-fuchsia-200 fill-fuchsia-500/30" />,
        temporal_echo: <Clock className="drop-shadow-[0_0_18px_rgba(45,212,191,1)] text-teal-100" />,
        entropic_shield: <ShieldAlert className="drop-shadow-[0_0_18px_rgba(56,189,248,1)] text-sky-100 fill-sky-800/40" />,
        supernova: <Dna className="drop-shadow-[0_0_20px_rgba(244,63,94,1)] text-rose-300 animate-spin-slow" />,
        wormhole: <ArrowRightLeft className="drop-shadow-[0_0_20px_rgba(99,102,241,1)] text-indigo-100" />,
        big_bang: <Zap className="drop-shadow-[0_0_25px_rgba(249,115,22,1)] text-orange-200 fill-orange-500 animate-pulse scale-110" />,
        time_stasis: <Hourglass className="drop-shadow-[0_0_20px_rgba(251,191,36,1)] text-yellow-200 animate-pulse" />,
        controlled_paradox: <Orbit className="drop-shadow-[0_0_20px_rgba(168,85,247,1)] text-fuchsia-300 animate-spin-slow" />,
        ritual_sacrifice: <Droplet className="drop-shadow-[0_0_20px_rgba(220,38,38,1)] text-red-100 fill-red-600 animate-pulse" />
    };

    const icon = icons[id] || <span className="text-white text-opacity-80">?</span>;

    return (
        <div className={`flex items-center justify-center w-full h-full p-1 relative ${className}`}>
            {/* Specular highlight for crystal effect */}
            <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/40 to-transparent opacity-30 rounded-full transform scale-90 pointer-events-none" />

            <motion.div
                className="relative z-10 flex items-center justify-center w-[80%] h-[80%]"
                animate={{
                    y: [0, -2, 0],
                    filter: ["brightness(1)", "brightness(1.3)", "brightness(1)"]
                }}
                transition={{
                    duration: 3,
                    repeat: Infinity,
                    ease: "easeInOut"
                }}
            >
                {icon}
            </motion.div>

            {/* Bottom glow */}
            <div className="absolute bottom-1 w-1/2 h-1 bg-white/20 blur-[4px] rounded-full pointer-events-none" />
        </div>
    );
};

export default RelicIcon;
