import { AnimatePresence, motion } from 'framer-motion';
import { Lock, X } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { RELICS_DB, getRelicDescriptions } from '../../utils/constants';
import { useTranslation } from '../../hooks/useTranslation';
import RelicIcon from './RelicIcon';

const RelicAlmanac = ({ isOpen, onClose }) => {
    const { runRelicPool, discoveredRelics, unlockedRelics } = useGame();
    const { t } = useTranslation();

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div className="qdrop-overlay qdrop-almanac-overlay" onClick={onClose}
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <motion.section className="qdrop-dialog qdrop-almanac" role="dialog" aria-modal="true" aria-labelledby="qdrop-almanac-title"
                        initial={{ y: 8 }} animate={{ y: 0 }} exit={{ y: 8 }} onClick={event => event.stopPropagation()}>
                        <header className="qdrop-almanac-header">
                            <div>
                                <h2 id="qdrop-almanac-title">{t('almanac.title')}</h2>
                                <span className="qdrop-label">{t('almanac.progress')} <strong className="qdrop-number">{discoveredRelics.length}/{RELICS_DB.length}</strong></span>
                            </div>
                            <button type="button" autoFocus className="qdrop-button qdrop-icon-button qdrop-quiet-button" onClick={onClose} aria-label={t('discovery.close')}>
                                <X size={20} aria-hidden="true" />
                            </button>
                        </header>

                        <div className="qdrop-almanac-body">
                            {[1, 2, 3].map(tier => (
                                <section key={tier} className="qdrop-almanac-tier" data-tier={tier}>
                                    <h3>{t(`almanac.tier${tier}`)}</h3>
                                    <div className="qdrop-almanac-entries">
                                        {RELICS_DB.filter(relic => relic.tier === tier).map(relic => {
                                            const locked = relic.isUnlockable && !unlockedRelics.includes(relic.id);
                                            const known = !locked && discoveredRelics.includes(relic.id);
                                            const available = known && runRelicPool.includes(relic.id);
                                            return (
                                                <article key={relic.id} className="qdrop-almanac-entry" data-known={known}>
                                                    <div className="qdrop-almanac-art">
                                                        <RelicIcon id={relic.id} />
                                                        {locked && <Lock size={15} className="qdrop-almanac-lock" aria-hidden="true" />}
                                                    </div>
                                                    <div>
                                                        <h4>{known ? t(`relic.${relic.id}.name`, relic.name) : t(locked ? 'shop.locked' : 'almanac.unknown')}</h4>
                                                        {available && <span className="qdrop-synergy">{t('almanac.available_in_run')}</span>}
                                                        {known && (
                                                            <ul className="qdrop-level-descriptions">
                                                                {getRelicDescriptions({ ...relic, level: 3 }).map(({ level, text }) => (
                                                                    <li key={level}>
                                                                        <span className="qdrop-number">L{level}</span>
                                                                        {t(`relic.${relic.id}.desc${level === 1 ? '' : `L${level}`}`, text)}
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        )}
                                                    </div>
                                                </article>
                                            );
                                        })}
                                    </div>
                                </section>
                            ))}
                        </div>
                    </motion.section>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default RelicAlmanac;
