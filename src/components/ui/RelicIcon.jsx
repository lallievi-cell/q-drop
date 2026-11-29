import React from 'react';
import { motion } from 'framer-motion';
import { HelpCircle } from 'lucide-react';
import { RELICS_DB, RARE_RELICS_DB, GADGETS_DB } from '../../utils/constants';
import { CustomRelicSvg } from './RelicSvgArtwork';
import { SpecialEntitySvg } from './EntitySvgArtwork';
import { WEBP_ARTWORK } from '../../utils/artworkRegistry';

const ALL_RELIC_META = new Map([
    ...RELICS_DB.map((r) => [r.id, { tier: r.tier || 1, rarity: 'standard' }]),
    ...RARE_RELICS_DB.map((r) => [r.id, { tier: 4, rarity: 'rare' }]),
    ...GADGETS_DB.map((g) => [g.id, { tier: 0, rarity: 'gadget' }]),
]);

const TIER_RING_CLASSES = {
    rare: 'ring-1 ring-fuchsia-400/50 shadow-[inset_0_0_10px_rgba(217,70,239,0.28)]',
    gadget: 'ring-1 ring-cyan-400/40 shadow-[inset_0_0_8px_rgba(34,211,238,0.22)]',
    3: 'ring-1 ring-amber-400/45 shadow-[inset_0_0_10px_rgba(245,158,11,0.25)]',
    2: 'ring-1 ring-sky-400/35 shadow-[inset_0_0_8px_rgba(56,189,248,0.18)]',
    1: 'ring-1 ring-emerald-400/25',
};

const RelicIcon = ({ id, tier, rarity, level, size, className = '' }) => {
    const meta = ALL_RELIC_META.get(id);
    const resolvedRarity = rarity || meta?.rarity || 'standard';
    const resolvedTier = tier || meta?.tier || 1;
    const ringStyle = TIER_RING_CLASSES[resolvedRarity === 'standard' ? resolvedTier : resolvedRarity] || '';
    const webpSrc = WEBP_ARTWORK[id];
    const compact = typeof size === 'number' && size <= 18;

    let artwork;
    if (webpSrc) {
        artwork = (
            <img
                src={webpSrc}
                alt=""
                draggable={false}
                className="w-full h-full object-cover rounded-md mix-blend-lighten drop-shadow-[0_0_8px_rgba(255,255,255,0.35)]"
            />
        );
    } else if (meta?.rarity === 'standard') {
        artwork = <CustomRelicSvg id={id} />;
    } else if (meta?.rarity === 'rare' || meta?.rarity === 'gadget') {
        artwork = <SpecialEntitySvg id={id} />;
    } else {
        artwork = <HelpCircle className="w-4/5 h-4/5 text-slate-400" />;
    }

    return (
        <div
            className={`flex items-center justify-center w-full h-full relative rounded-lg overflow-hidden ${compact ? 'p-0.5' : 'p-1'} ${ringStyle} ${className}`}
        >
            {/* Subtle top glass sheen */}
            <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent opacity-30 pointer-events-none" />

            <motion.div
                className="relative z-10 flex items-center justify-center w-[88%] h-[88%]"
                animate={compact ? undefined : {
                    y: [0, -1.5, 0],
                    filter: ['brightness(1)', 'brightness(1.18)', 'brightness(1)'],
                }}
                transition={compact ? undefined : {
                    duration: 3.2,
                    repeat: Infinity,
                    ease: 'easeInOut',
                }}
            >
                {artwork}
            </motion.div>

            {/* Optional Level Gem Pips */}
            {typeof level === 'number' && level > 0 && !compact && (
                <div className="absolute bottom-0.5 inset-x-0 flex justify-center gap-0.5 z-20 pointer-events-none">
                    {[1, 2, 3].map((pip) => (
                        <span
                            key={pip}
                            className={`w-1 h-1 rounded-full ${pip <= level ? 'bg-amber-300 shadow-[0_0_4px_rgba(252,211,77,0.9)]' : 'bg-white/15'}`}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

export default RelicIcon;
