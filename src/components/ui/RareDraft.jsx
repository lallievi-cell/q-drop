import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { ANOMALIES_DB } from '../../utils/constants';
import { useTranslation } from '../../hooks/useTranslation';
import RelicIcon from './RelicIcon';
import RareRelicUse from './RareRelicUse';
import { EntityVisual } from './EntitySvgArtwork';

export default function RareDraft({ onClaim }) {
    const { pendingRareDraft, phase } = useGame();
    const { t } = useTranslation();
    if (!pendingRareDraft?.choices?.length) return null;
    const boss = ANOMALIES_DB.find(anomaly => anomaly.id === pendingRareDraft.anomalyId);

    return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="qdrop-overlay">
            <section className="qdrop-dialog qdrop-draft" role="dialog" aria-modal="true" aria-labelledby="qdrop-draft-title">
                <header className="qdrop-draft-heading" data-anomaly={boss?.id}>
                    {boss && <EntityVisual id={boss.id} className="qdrop-draft-boss" />}
                    <div>
                        <p className="qdrop-shop-phase">{t('draft.boss_cleared', { phase })}</p>
                        <h2 id="qdrop-draft-title">{t('draft.title')}</h2>
                        <p>{boss ? t(`anomaly.${boss.id}.name`, boss.name) + ' · ' : ''}{t('draft.desc')}</p>
                    </div>
                </header>
                <div className="qdrop-draft-options">
                    {pendingRareDraft.choices.map((relic, index) => (
                        <button key={relic.id} data-relic={relic.id} type="button" autoFocus={index === 0} className="qdrop-button qdrop-draft-option" onClick={() => onClaim(relic)}>
                            <RelicIcon id={relic.id} unframed className="qdrop-draft-art" />
                            <span className="qdrop-draft-copy">
                                <span className="qdrop-draft-meta">
                                    {relic.id === pendingRareDraft.bossRelicId && <span className="qdrop-draft-affinity">{t('draft.boss_affinity')}</span>}
                                    <RareRelicUse relic={relic} />
                                </span>
                                <strong>{t(`relic.${relic.id}.name`, relic.name)}</strong>
                                <span>{t(`relic.${relic.id}.desc`, relic.desc)}</span>
                            </span>
                            <ArrowRight size={15} aria-hidden="true" />
                        </button>
                    ))}
                </div>
            </section>
        </motion.div>
    );
}
