import { useState } from 'react';
import { motion } from 'framer-motion';
import { Atom, Compass, FlaskConical, ClipboardList, Check, Gem, X } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { useTranslation } from '../../hooks/useTranslation';
import { useDialogEscape } from '../../hooks/useDialogEscape';
import { DISCOVERIES, getDiscoveryStatus } from '../../engine/discoveries';

const categories = [{ id: 'exploration', Icon: Compass }, { id: 'physics', Icon: Atom }, { id: 'research', Icon: FlaskConical }];

export default function DiscoveryArchive({ onClose }) {
    const { persistentStats, discoveredRelics, unlockedRelics, claimedDiscoveries, claimDiscovery, sfx } = useGame();
    const { t } = useTranslation();
    const [category, setCategory] = useState('all');
    useDialogEscape(onClose);
    const wallet = { discoveredRelics, unlockedRelics, claimedDiscoveries };
    const entries = DISCOVERIES.map(item => ({ ...item, ...getDiscoveryStatus(item, persistentStats, wallet) }));
    const completed = entries.filter(item => item.claimed || item.ready).length;
    const ready = entries.filter(item => item.ready).length;
    const shown = entries.filter(item => category === 'all' || item.category === category);
    return (
        <motion.div className="qdrop-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
            <motion.section className="qdrop-dialog qdrop-archive-panel" role="dialog" aria-modal="true" aria-labelledby="archive-title"
                initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 8, opacity: 0 }} onClick={event => event.stopPropagation()}>
                <header className="qdrop-panel-heading qdrop-menu-panel-heading qdrop-archive-heading">
                    <ClipboardList size={26} aria-hidden="true" />
                    <div><h2 id="archive-title">{t('archive.title')}</h2><p>{t('archive.subtitle')}</p></div>
                    <button type="button" autoFocus onClick={onClose} className="qdrop-button qdrop-icon-button qdrop-quiet-button" aria-label={t('discovery.close')}><X size={20} /></button>
                </header>
                <div className="qdrop-archive-summary">
                    <div><span>{t('archive.completed')}</span><strong>{completed} / {entries.length}</strong></div>
                    <div><span>{t('archive.ready')}</span><strong>{ready}</strong></div>
                    <div className="qdrop-archive-meter" role="progressbar" aria-label={t('archive.completed')} aria-valuemin={0} aria-valuemax={entries.length} aria-valuenow={completed}><span style={{ width: (100 * completed / entries.length) + '%' }} /></div>
                </div>
                <div className="qdrop-archive-tabs" role="group" aria-label={t('archive.filter')}>
                    <button type="button" className="qdrop-button" aria-pressed={category === 'all'} onClick={() => setCategory('all')}>{t('archive.all')}</button>
                    {categories.map(entry => {
                        const { id, Icon } = entry;
                        return <button key={id} type="button" className="qdrop-button" aria-pressed={category === id} onClick={() => setCategory(id)}><Icon size={15} aria-hidden="true" />{t('archive.' + id)}</button>;
                    })}
                </div>
                <div className="qdrop-archive-body">
                    <p className="qdrop-archive-note">{t('archive.note')}</p>
                    {shown.map(item => {
                        const Icon = categories.find(entry => entry.id === item.category).Icon;
                        return <article className="qdrop-archive-entry" key={item.id} data-status={item.claimed ? 'claimed' : item.ready ? 'ready' : 'locked'}>
                            <div className="qdrop-archive-symbol"><Icon size={21} aria-hidden="true" /></div>
                            <div className="qdrop-archive-copy">
                                <h3>{t('archive.' + item.id + '.name')}</h3><p>{t('archive.' + item.id + '.desc')}</p>
                                <div className="qdrop-archive-progress">
                                    <div className="qdrop-archive-meter" role="progressbar" aria-label={t('archive.' + item.id + '.name')} aria-valuemin={0} aria-valuemax={item.target} aria-valuenow={item.progress}><span style={{ width: (100 * item.progress / item.target) + '%' }} /></div>
                                    <span>{item.progress}/{item.target}</span>
                                </div>
                            </div>
                            <div className="qdrop-archive-reward">
                                <span><Gem size={14} aria-hidden="true" /> +{item.reward}</span>
                                {item.claimed ? <small><Check size={14} aria-hidden="true" />{t('archive.claimed')}</small> : <button type="button" className="qdrop-button qdrop-archive-claim" disabled={!item.ready} onClick={() => { claimDiscovery(item.id); sfx.playClick(); }}>{t('archive.claim')}</button>}
                            </div>
                        </article>;
                    })}
                </div>
            </motion.section>
        </motion.div>
    );
}
