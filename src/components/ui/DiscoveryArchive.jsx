import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, Lock, X, ChevronRight } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { useTranslation } from '../../hooks/useTranslation';
import { useDialogEscape } from '../../hooks/useDialogEscape';
import { DISCOVERIES, getDiscoveryStatus } from '../../engine/discoveries';
import { discoveryArt } from './discoveryArtwork';

const categories = ['exploration', 'physics', 'research'];
const getState = item => item.claimed ? 'claimed' : item.ready ? 'ready' : item.progress > 0 ? 'active' : 'locked';

function Progress({ value, max, label }) {
    return <div className="qdrop-archive-meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
        <span style={{ width: (100 * value / max) + '%' }} />
    </div>;
}

export default function DiscoveryArchive({ onClose }) {
    const { persistentStats, discoveredRelics, unlockedRelics, claimedDiscoveries, claimDiscovery, quantumFragments, sfx } = useGame();
    const { t } = useTranslation();
    const [category, setCategory] = useState('all');
    const [lastClaim, setLastClaim] = useState(null);
    const reduced = useReducedMotion();
    useDialogEscape(onClose);
    const wallet = { discoveredRelics, unlockedRelics, claimedDiscoveries };
    const entries = DISCOVERIES.map((item, index) => ({ ...item, index, ...getDiscoveryStatus(item, persistentStats, wallet) }));
    const completed = entries.filter(item => item.claimed || item.ready).length;
    const ready = entries.filter(item => item.ready).length;
    const claimed = entries.filter(item => item.claimed).length;
    const groups = category === 'all' ? categories : [category];
    const confirmedClaim = lastClaim && claimedDiscoveries?.includes(lastClaim.id);

    function collect(item) {
        if (!item.ready) return;
        claimDiscovery(item.id);
        setLastClaim(item);
        sfx.playPowerup?.();
    }

    return (
        <motion.div className="qdrop-overlay qdrop-archive-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
            <motion.section className="qdrop-dialog qdrop-archive-panel" role="dialog" aria-modal="true" aria-labelledby="archive-title"
                initial={reduced ? false : { y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: .22 }} onClick={event => event.stopPropagation()}>
                <header className="qdrop-archive-hero">
                    <div className="qdrop-archive-hero-art"><img src={discoveryArt('archive')} alt="" /></div>
                    <div className="qdrop-archive-heading">
                        <span className="qdrop-archive-kicker">{t('archive.kicker')}</span>
                        <h2 id="archive-title">{t('archive.title')}</h2>
                        <p>{t('archive.tagline')}</p>
                    </div>
                    <button type="button" autoFocus onClick={onClose} className="qdrop-button qdrop-icon-button qdrop-quiet-button qdrop-archive-close" aria-label={t('discovery.close')}><X size={21} /></button>
                    <div className="qdrop-archive-summary">
                        <div className="qdrop-archive-overall">
                            <div><span>{t('archive.completed')}</span><strong>{completed}<small> / {entries.length}</small></strong></div>
                            <Progress value={completed} max={entries.length} label={t('archive.completed')} />
                        </div>
                        <div className="qdrop-archive-counter" data-ready={ready > 0}><img className="qdrop-archive-counter-art" src={discoveryArt('ready')} alt="" /><span>{t('archive.ready')}</span><strong>{ready}</strong></div>
                        <div className="qdrop-archive-counter"><img className="qdrop-archive-counter-art" src={discoveryArt('claimed')} alt="" /><span>{t('archive.claimed_total')}</span><strong>{claimed}</strong></div>
                    </div>
                </header>
                <nav className="qdrop-archive-tabs" aria-label={t('archive.filter')}>
                    {['all', ...categories].map(id => {
                        const items = entries.filter(item => id === 'all' || item.category === id);
                        return <button key={id} type="button" className="qdrop-archive-tab" aria-pressed={category === id} onClick={() => setCategory(id)}>
                            <img src={discoveryArt(id === 'all' ? 'archive' : id)} alt="" />
                            <span>{t('archive.' + id)}</span><small>{items.filter(item => item.ready || item.claimed).length}/{items.length}</small>
                        </button>;
                    })}
                </nav>
                <div className="qdrop-archive-body" key={category}>
                    {groups.map(id => {
                        const group = entries.filter(item => item.category === id);
                        return <section className="qdrop-archive-group" key={id} data-category={id}>
                            <header className="qdrop-archive-section-title"><img src={discoveryArt(id)} alt="" /><div><h3>{t('archive.' + id)}</h3><span>{t('archive.' + id + '_caption')}</span></div><b>{group.filter(item => item.ready || item.claimed).length}/{group.length}</b></header>
                            <div className="qdrop-archive-grid">
                                {group.map(item => {
                                    const status = getState(item);
                                    const name = t('archive.' + item.id + '.name');
                                    return <article className="qdrop-archive-entry" key={item.id} data-status={status}>
                                        <div className="qdrop-archive-cardtop"><span>Q / {String(item.index + 1).padStart(2, '0')}</span><span className="qdrop-archive-status">{status === 'claimed' ? <Check size={12} /> : status === 'locked' ? <Lock size={12} /> : <i />}{t('archive.status_' + status)}</span></div>
                                        <div className="qdrop-archive-cardmain">
                                            <div className="qdrop-archive-symbol"><img src={discoveryArt(item.id)} alt="" /></div>
                                            <div className="qdrop-archive-copy"><h4>{name}</h4><p>{t('archive.' + item.id + '.desc')}</p></div>
                                        </div>
                                        <div className="qdrop-archive-progress"><Progress value={item.progress} max={item.target} label={name}/><span>{item.progress}/{item.target}</span></div>
                                        <div className="qdrop-archive-reward">
                                            <span><img src={discoveryArt('fragment')} alt="" /><b>+{item.reward}</b></span>
                                            {item.claimed ? <small><img className="qdrop-archive-claimed-seal" src={discoveryArt('claimed')} alt="" />{t('archive.claimed')}</small> : <button type="button" className="qdrop-button qdrop-archive-claim" disabled={!item.ready} onClick={() => collect(item)}>{t('archive.claim')}{item.ready && <ChevronRight size={15}/>}</button>}
                                        </div>
                                    </article>;
                                })}
                            </div>
                        </section>;
                    })}
                    <p className="qdrop-archive-note">{t('archive.note')}</p>
                </div>
                <footer className="qdrop-archive-footer">
                    <span><img src={discoveryArt('fragment')} alt="" /> <strong>{quantumFragments}</strong> {t('archive.balance')}</span>
                    <span role="status" aria-live="polite">
                        <AnimatePresence mode="wait">{confirmedClaim && <motion.span key={lastClaim.id} className="qdrop-archive-receipt" initial={reduced ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><Check size={15} />{t('archive.reward_received', { count: lastClaim.reward })}</motion.span>}</AnimatePresence>
                    </span>
                </footer>
            </motion.section>
        </motion.div>
    );
}
