import React, { useState } from 'react';
import { ArrowRight, Coins, Library, RefreshCw, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useGame } from '../../context/GameContext';
import { useTranslation } from '../../hooks/useTranslation';
import { hasRelicSynergy } from '../../engine/relics';
import { calculateMaxRelicSlots, getRelicDescriptions } from '../../utils/constants';
import RareDraft from './RareDraft';
import RelicIcon from './RelicIcon';
import { EntityVisual } from './EntitySvgArtwork';

const phaseNotices = {
    3: ['shop.unlock_t1_l2'],
    4: ['shop.unlock_t2'],
    6: ['shop.unlock_t1_l3'],
    7: ['shop.unlock_t3', 'shop.unlock_t2_l2'],
    10: ['shop.unlock_t2_l3_t3_l2'],
    13: ['shop.unlock_t3_l3'],
};

const GameShop = ({ actions }) => {
    const {
        phase, lastEarnedGold, gold, activeRelics, shopOffer, pendingRareDraft, pendingAnomaly,
        metaUpgrades, isAlmanacOpen, setIsAlmanacOpen, rerollCost,
    } = useGame();
    const { buyRelic, rerollShop, nextPhase, sellRelic, claimRareRelic } = actions;
    const { t } = useTranslation();
    const [relicToSell, setRelicToSell] = useState(null);
    const [rerollKey, setRerollKey] = useState(0);

    const equipped = activeRelics.filter(relic => !relic.rarity);
    const rare = activeRelics.filter(relic => relic.rarity);
    const slots = calculateMaxRelicSlots(metaUpgrades, activeRelics);
    const notices = phaseNotices[phase];

    const describe = (relic, level, text) => t(`relic.${relic.id}.desc${level > 1 ? `L${level}` : ''}`, text);
    const relicName = relic => t(`relic.${relic.id}.name`, relic.name);

    const handleReroll = () => {
        rerollShop();
        setRerollKey(key => key + 1);
    };

    const handleSell = () => {
        sellRelic(relicToSell);
        setRelicToSell(null);
    };

    const renderEquipped = relic => (
        <button key={relic.id} type="button" className="qdrop-button qdrop-icon-button qdrop-relic-button"
            onClick={() => setRelicToSell(relic)} title={relicName(relic)} aria-label={`${t('shop.sell')} ${relicName(relic)}`}>
            <RelicIcon id={relic.id} size={18} />
            <span className="qdrop-relic-level">{relic.level || 1}</span>
        </button>
    );

    return (
        <main className="qdrop-shop">
            <div className="qdrop-shop-shell" inert={Boolean(pendingRareDraft || relicToSell || isAlmanacOpen)}>
                <header className="qdrop-shop-header">
                    <div>
                        <p className="qdrop-phase">{t('shop.phase_title', { phase })}</p>
                        <h1>{t('shop.title')}</h1>
                    </div>
                    <div className="qdrop-shop-balance">
                        <span className="qdrop-label">{t('ui.gold')}</span>
                        <strong className="qdrop-number"><Coins size={18} aria-hidden="true" />{gold.toLocaleString()}</strong>
                        {lastEarnedGold > 0 && <span className="qdrop-gold-gain qdrop-number">+{lastEarnedGold.toLocaleString()}</span>}
                    </div>
                </header>

                <div className="qdrop-shop-body">
                    <section className="qdrop-shop-inventory shop-inventory" aria-label={t('hud.relics')}>
                        <div className="qdrop-shop-inventory-title">
                            <span className="qdrop-label">{t('hud.relics')}</span>
                            <strong className="qdrop-number">{equipped.length}/{slots}</strong>
                        </div>
                        <div className="qdrop-shop-inventory-rack">
                            <button type="button" onClick={() => setIsAlmanacOpen(true)} className="qdrop-button qdrop-icon-button"
                                title={t('shop.almanac')} aria-label={t('shop.almanac')}>
                                <Library size={18} aria-hidden="true" />
                            </button>
                            {Array.from({ length: slots }, (_, index) => equipped[index]
                                ? renderEquipped(equipped[index])
                                : <span key={`empty-${index}`} className="qdrop-empty-slot" aria-hidden="true" />)}
                            {rare.map(renderEquipped)}
                        </div>
                    </section>

                    <div className="qdrop-shop-offers-heading">
                        <h2>{t('shop.relics_upgrades')}</h2>
                        <button type="button" onClick={handleReroll} disabled={gold < rerollCost} className="qdrop-button reroll-button">
                            <RefreshCw size={16} aria-hidden="true" />
                            {t('shop.reroll')}
                            <span className="qdrop-price qdrop-number"><Coins size={14} aria-hidden="true" />{rerollCost}</span>
                        </button>
                    </div>

                    {notices && (
                        <div className="qdrop-shop-notice">
                            <Sparkles size={17} aria-hidden="true" />
                            <div>{notices.map(key => <p key={key}>{t(key)}</p>)}</div>
                        </div>
                    )}

                    <div className="qdrop-shop-offers shop-items" style={{ '--offer-count': Math.max(1, Math.min(3, shopOffer.length)) }}>
                        {shopOffer.map((relic, index) => {
                            const level = relic.nextLevel || 1;
                            const descriptions = getRelicDescriptions({ ...relic, level });
                            const current = descriptions.find(item => item.level === level);
                            const previous = relic.isUpgrade && descriptions.find(item => item.level === level - 1);
                            const blockedBySlots = !relic.isUpgrade && equipped.length >= slots;
                            return (
                                <motion.article key={`${relic.id}-${rerollKey}`} className="qdrop-offer" data-tier={relic.tier || 1}
                                    initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .18, delay: index * .045 }}>
                                    <div className="qdrop-offer-art">
                                        <RelicIcon id={relic.id} tier={relic.tier} level={level} />
                                    </div>
                                    <div className="qdrop-offer-content">
                                        <div className="qdrop-offer-labels">
                                            <span className="qdrop-tier qdrop-number">T{relic.tier || 1}</span>
                                            {relic.isUpgrade && <span className="qdrop-number">L{level - 1} → L{level}</span>}
                                            {hasRelicSynergy(relic, activeRelics) && <span className="qdrop-synergy">{t('shop.synergy')}</span>}
                                        </div>
                                        <h3>{relicName(relic)}</h3>
                                        {previous && <p className="qdrop-offer-previous"><strong>L{previous.level}</strong> {describe(relic, previous.level, previous.text)}</p>}
                                        <p>{relic.isUpgrade && <strong>L{level} </strong>}{describe(relic, level, current?.text || relic.desc)}</p>
                                        <button type="button" onClick={() => buyRelic(relic)}
                                            disabled={gold < relic.cost || blockedBySlots} className="qdrop-button qdrop-buy-button"
                                            title={blockedBySlots ? t('shop.full_slots') : undefined}>
                                            <span>{t(relic.isUpgrade ? 'shop.upgrade' : 'shop.buy')}</span>
                                            <span className="qdrop-price qdrop-number"><Coins size={15} aria-hidden="true" />{relic.cost}</span>
                                        </button>
                                    </div>
                                </motion.article>
                            );
                        })}
                        {shopOffer.length === 0 && <p className="qdrop-label">{t('shop.empty')}</p>}
                    </div>
                </div>

                <footer className="qdrop-shop-footer">
                    {pendingAnomaly && (
                        <div className="qdrop-shop-anomaly">
                            <EntityVisual id={pendingAnomaly.id} className="w-8 h-8 shrink-0" />
                            <div>
                                <strong>{t('shop.next_anomaly')} · {t(`anomaly.${pendingAnomaly.id}.name`, pendingAnomaly.name)}</strong>
                                <p>{t(`anomaly.${pendingAnomaly.id}.desc`, pendingAnomaly.desc)}</p>
                            </div>
                        </div>
                    )}
                    <button type="button" className="qdrop-button qdrop-button-primary qdrop-next-phase" onClick={nextPhase}>
                        {pendingAnomaly ? `${t('shop.face_anomaly')} ${t(`anomaly.${pendingAnomaly.id}.name`, pendingAnomaly.name)}` : `${t('shop.start_phase')} ${phase + 1}`}
                        <ArrowRight size={18} aria-hidden="true" />
                    </button>
                </footer>
            </div>

            {pendingRareDraft && <RareDraft onClaim={claimRareRelic} />}

            <AnimatePresence>
                {relicToSell && (
                    <motion.div className="qdrop-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        onClick={() => setRelicToSell(null)}>
                        <section className="qdrop-dialog qdrop-detail" role="dialog" aria-modal="true" aria-labelledby="qdrop-sell-title"
                            onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key === 'Escape') setRelicToSell(null); }}>
                            <button autoFocus type="button" onClick={() => setRelicToSell(null)} className="qdrop-button qdrop-icon-button qdrop-quiet-button qdrop-dialog-close"
                                aria-label={t('discovery.close')}><X size={19} aria-hidden="true" /></button>
                            <RelicIcon id={relicToSell.id} level={relicToSell.level} rarity={relicToSell.rarity} className="qdrop-detail-art" />
                            <h2 id="qdrop-sell-title">{relicName(relicToSell)}</h2>
                            <p>{t('shop.sell_confirm', { name: relicName(relicToSell), gold: Math.floor(relicToSell.cost / 2) })}</p>
                            <ul>
                                {getRelicDescriptions(relicToSell).map(({ level, text }) => (
                                    <li key={level} data-current={level === (relicToSell.level || 1)}>
                                        <span className="qdrop-number">L{level}</span>
                                        {describe(relicToSell, level, text)}
                                    </li>
                                ))}
                            </ul>
                            <div className="qdrop-dialog-actions">
                                <button type="button" onClick={() => setRelicToSell(null)} className="qdrop-button">{t('shop.cancel')}</button>
                                <button type="button" onClick={handleSell} className="qdrop-button qdrop-danger-button sell-confirm-button">{t('shop.sell')}</button>
                            </div>
                        </section>
                    </motion.div>
                )}
            </AnimatePresence>
        </main>
    );
};

export default GameShop;
