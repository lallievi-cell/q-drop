import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Lock, X } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { ANOMALIES_DB, RELICS_DB, RARE_RELICS_DB, getRelicDescriptions } from '../../utils/constants';
import { useTranslation } from '../../hooks/useTranslation';
import { getResearchProject } from '../../engine/research';
import RelicIcon from './RelicIcon';
import RareRelicUse from './RareRelicUse';
import { TierMark } from './RelicGrade';
import AnomalyEffect from './AnomalyEffect';
import { EntityVisual } from './EntitySvgArtwork';

const sections = ['standard', 'rare', 'boss'];

export default function RelicAlmanac({ isOpen, onClose }) {
    const { gameState, runRelicPool, legacyResearch, discoveredRelics, unlockedRelics } = useGame();
    const { t } = useTranslation();
    const [section, setSection] = useState('standard');
    const collection = section === 'rare' ? RARE_RELICS_DB : RELICS_DB;
    const discoveries = collection.filter(relic => discoveredRelics.includes(relic.id)).length;

    function relicEntry(relic) {
        const research = getResearchProject(relic.id);
        const inLegacyRun = (gameState === 'playing' || gameState === 'shop') && legacyResearch.includes(relic.id);
        const locked = relic.isUnlockable && !unlockedRelics.includes(relic.id) && !inLegacyRun;
        const known = discoveredRelics.includes(relic.id) && (!locked || Boolean(research?.core));
        return (
            <article key={relic.id} className="qdrop-almanac-entry" data-id={relic.id} data-known={known}>
                <div className="qdrop-almanac-art">
                    <RelicIcon id={relic.id} />
                    {locked && <Lock size={15} className="qdrop-almanac-lock" aria-hidden="true" />}
                </div>
                <div>
                    <h4>{known || (locked && research?.core) ? t(`relic.${relic.id}.name`, relic.name) : t(locked ? 'shop.locked' : 'almanac.unknown')}</h4>
                    {locked && research?.core && <p>{t('meta.project_origin', { tree: t(research.tree.nameKey), core: t('core.' + research.core + '.name') })}</p>}
                    {relic.originBoss && <p>{t('nav.boss_origin', { boss: t(`anomaly.${relic.originBoss}.name`) })}</p>}
                    {known && runRelicPool.includes(relic.id) && <span className="qdrop-synergy">{t('almanac.available_in_run')}</span>}
                    {known && (relic.rarity
                        ? <><RareRelicUse relic={relic} /><p>{t(`relic.${relic.id}.desc`, relic.desc)}</p></>
                        : <ul className="qdrop-level-descriptions">
                            {getRelicDescriptions({ ...relic, level: 3 }).map(({ level, text }) => (
                                <li key={level}><span className="qdrop-number">L{level}</span>{t(`relic.${relic.id}.desc${level > 1 ? 'L' + level : ''}`, text)}</li>
                            ))}
                        </ul>)}
                </div>
            </article>
        );
    }

    return (
        <AnimatePresence>
            {isOpen && <motion.div className="qdrop-overlay qdrop-almanac-overlay" onClick={onClose}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <motion.section className="qdrop-dialog qdrop-almanac" role="dialog" aria-modal="true" aria-labelledby="qdrop-almanac-title"
                    initial={{ y: 8 }} animate={{ y: 0 }} exit={{ y: 8 }} onClick={event => event.stopPropagation()}>
                    <header className="qdrop-almanac-header qdrop-panel-heading">
                        <div>
                            <h2 id="qdrop-almanac-title">{t('almanac.title')}</h2>
                            <p className="qdrop-label">{section === 'boss' ? t('almanac.boss_schedule') : <>{t('almanac.progress')} <strong className="qdrop-number">{discoveries}/{collection.length}</strong></>}</p>
                        </div>
                        <button type="button" autoFocus className="qdrop-button qdrop-icon-button qdrop-quiet-button" onClick={onClose} aria-label={t('discovery.close')}>
                            <X size={20} aria-hidden="true" />
                        </button>
                    </header>
                    <div className="qdrop-catalog-nav" role="group" aria-label={t('almanac.title')}>
                        {sections.map(id => <button key={id} type="button" aria-pressed={section === id} onClick={() => setSection(id)}>{t('almanac.section_' + id)}</button>)}
                    </div>
                    <div className="qdrop-almanac-body" key={section}>
                        {section === 'standard' && [1, 2, 3].map(tier => (
                            <section key={tier} className="qdrop-almanac-tier" data-tier={tier}>
                                <h3><TierMark tier={tier} /><span>{t('grade.class' + tier)}</span></h3>
                                <div className="qdrop-almanac-entries">{RELICS_DB.filter(relic => relic.tier === tier).map(relicEntry)}</div>
                            </section>
                        ))}
                        {section === 'rare' && <>
                            <p className="qdrop-catalog-hint">{t('almanac.rare_origin')}</p>
                            <div className="qdrop-almanac-entries">{RARE_RELICS_DB.map(relicEntry)}</div>
                        </>}
                        {section === 'boss' && <div className="qdrop-almanac-entries qdrop-encounters">
                            {ANOMALIES_DB.map(anomaly => <article key={anomaly.id} className="qdrop-encounter" data-anomaly={anomaly.id}>
                                <div className="qdrop-encounter-art"><EntityVisual id={anomaly.id} /></div>
                                <div><h3>{t(`anomaly.${anomaly.id}.name`, anomaly.name)}</h3><p><AnomalyEffect anomaly={anomaly} /></p></div>
                            </article>)}
                        </div>}
                    </div>
                </motion.section>
            </motion.div>}
        </AnimatePresence>
    );
}
