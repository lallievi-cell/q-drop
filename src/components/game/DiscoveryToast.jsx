import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { BrickWall, Circle, CircleDot, Diamond, FlaskConical, Hourglass, Orbit, Snowflake, Wind, X, Zap } from 'lucide-react';
import { HazardVisual } from './HazardVisual';
import BlockVisual from './BlockVisual';
import { useTranslation } from '../../hooks/useTranslation';
import { useGame } from '../../context/GameContext';

const DISCOVERY_ICONS = {
    wall: BrickWall,
    ice: Snowflake,
    hotzone: Zap,
    nebula: Orbit,
    blackhole: CircleDot,
    whitehole: Circle,
    corrosive: FlaskConical,
    stasis: Hourglass,
    prism: Diamond,
    repulsor: Wind,
};

function DiscoveryArt({ type, value }) {
    return <span className="qdrop-discovery-art" aria-hidden="true">
        {type === 'wall' || type === 'ice' ? <BlockVisual value={value} frozen={type === 'ice'} /> : <HazardVisual type={type} />}
    </span>;
}

const DiscoveryToast = () => {
    const { t } = useTranslation();
    const { blocks, gridHazards, seenDiscoveries, markDiscoverySeen, gameState, isTutorialActive } = useGame();
    const [reading, setReading] = useState(null);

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
            if (h?.type && DISCOVERY_ICONS[h.type]) {
                present.add(h.type);
            }
        }

        return Object.keys(DISCOVERY_ICONS).find((key) => present.has(key) && !seen.includes(key)) || null;
    }, [blocks, gridHazards, seenDiscoveries, gameState, isTutorialActive]);

    useEffect(() => {
        if (!activeDiscovery || reading) return undefined;
        const timer = setTimeout(() => {
            markDiscoverySeen(activeDiscovery);
        }, 5500);
        return () => clearTimeout(timer);
    }, [activeDiscovery, markDiscoverySeen, reading]);

    const Mark = DISCOVERY_ICONS[activeDiscovery];
    const sample = activeDiscovery === 'wall' ? blocks.find(block => !block.isDestroyed && block.val < 0)
        : activeDiscovery === 'ice' ? blocks.find(block => !block.isDestroyed && block.val > 0 && block.isFrozen) : undefined;
    const dismissReading = () => {
        markDiscoverySeen(reading.type);
        setReading(null);
    };

    return (
        <>
            <div className="qdrop-discovery">
                <AnimatePresence>
                    {Mark && (
                        <motion.div key={activeDiscovery} className="qdrop-discovery-card"
                            initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }}
                            transition={{ duration: .16 }}>
                            <DiscoveryArt type={activeDiscovery} value={sample?.val} />
                            <div role="status">
                                <strong>{t('discovery.badge')}</strong>
                                <p>{t(`discovery.${activeDiscovery}`)}</p>
                            </div>
                            <button type="button" className="qdrop-button qdrop-icon-button qdrop-quiet-button"
                                onClick={() => markDiscoverySeen(activeDiscovery)} aria-label={t('discovery.close')}>
                                <X size={17} aria-hidden="true" />
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
            {Mark && (
                <div className="qdrop-discovery-compact">
                    <button type="button" className="qdrop-button qdrop-icon-button" aria-haspopup="dialog"
                        aria-label={t('discovery.badge')} title={t('discovery.badge')} onClick={() => setReading({ type: activeDiscovery, value: sample?.val })}>
                        <Mark size={19} aria-hidden="true" />
                    </button>
                    <span className="sr-only" role="status">{t(`discovery.${activeDiscovery}`)}</span>
                </div>
            )}
            {reading && gameState === 'playing' && createPortal(
                <div className="qdrop-overlay qdrop-overlay-detail" onClick={dismissReading}>
                    <section className="qdrop-dialog qdrop-detail" role="dialog" aria-modal="true" aria-labelledby="qdrop-discovery-title"
                        onClick={event => event.stopPropagation()}
                        onKeyDown={event => {
                            event.stopPropagation();
                            if (event.key === 'Escape') dismissReading();
                        }}>
                        <button type="button" autoFocus className="qdrop-button qdrop-icon-button qdrop-quiet-button qdrop-dialog-close"
                            onClick={dismissReading} aria-label={t('discovery.close')}><X size={19} aria-hidden="true" /></button>
                        <DiscoveryArt type={reading.type} value={reading.value} />
                        <h2 id="qdrop-discovery-title">{t('discovery.badge')}</h2>
                        <p>{t(`discovery.${reading.type}`)}</p>
                    </section>
                </div>,
                document.body
            )}
        </>
    );
};

export default DiscoveryToast;
