import { motion } from 'framer-motion';
import { Gem } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { getRelicDescriptions } from '../../utils/constants';
import { useTranslation } from '../../hooks/useTranslation';
import RelicIcon from './RelicIcon';

const RareDraft = ({ onClaim }) => {
    const { pendingRareDraft } = useGame();
    const { t } = useTranslation();

    if (!pendingRareDraft?.choices?.length) return null;

    return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="qdrop-overlay">
            <motion.section initial={{ y: 8 }} animate={{ y: 0 }} className="qdrop-dialog qdrop-draft" role="dialog" aria-modal="true" aria-labelledby="qdrop-draft-title">
                <header>
                    <Gem size={23} aria-hidden="true" />
                    <h2 id="qdrop-draft-title">{t('draft.title')}</h2>
                    <p className="qdrop-label">{t('draft.desc')}</p>
                </header>
                <div className="qdrop-draft-options">
                    {pendingRareDraft.choices.map((relic, index) => (
                        <button key={relic.id} type="button" autoFocus={index === 0} className="qdrop-button qdrop-draft-option" onClick={() => onClaim(relic)}>
                            <RelicIcon id={relic.id} rarity="rare" level={relic.level || 1} />
                            <strong>{t(`relic.${relic.id}.name`, relic.name)}</strong>
                            {getRelicDescriptions(relic).map(({ level, text }) => (
                                <span key={level} className="qdrop-label">
                                    {t(`relic.${relic.id}.desc${level === 1 ? '' : `L${level}`}`, text)}
                                </span>
                            ))}
                        </button>
                    ))}
                </div>
            </motion.section>
        </motion.div>
    );
};

export default RareDraft;
