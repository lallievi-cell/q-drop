import AnomalyEffect from './AnomalyEffect';
import { useRef, useState } from 'react';
import { ArrowRight, BriefcaseBusiness, Check, Coins, RefreshCw, Sparkles } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { useTranslation } from '../../hooks/useTranslation';
import { hasRelicSynergy } from '../../engine/relics';
import { calculateMaxRelicSlots, getRelicDescriptions } from '../../utils/constants';
import RareDraft from './RareDraft';
import RelicIcon from './RelicIcon';
import ShopInventory from './ShopInventory';
import { EntityVisual } from './EntitySvgArtwork';

const phaseNotices = {
    3: ['shop.unlock_t1_l2'],
    4: ['shop.unlock_t2'],
    6: ['shop.unlock_t1_l3'],
    7: ['shop.unlock_t3', 'shop.unlock_t2_l2'],
    10: ['shop.unlock_t2_l3_t3_l2'],
    13: ['shop.unlock_t3_l3'],
};

function Price({ amount }) {
    return <span className="qdrop-price"><Coins size={15} aria-hidden="true" />{amount.toLocaleString()}</span>;
}

export default function GameShop({ actions }) {
    const {
        phase, lastEarnedGold, gold, activeRelics, shopOffer, pendingRareDraft, pendingAnomaly,
        metaUpgrades, isAlmanacOpen, setIsAlmanacOpen, rerollCost,
    } = useGame();
    const { t } = useTranslation();
    const [selectedId, setSelectedId] = useState(null);
    const [purchase, setPurchase] = useState(null);
    const [inventoryOpen, setInventoryOpen] = useState(false);
    const inventoryButton = useRef(null);
    const equipped = activeRelics.filter(relic => !relic.rarity);
    const slots = calculateMaxRelicSlots(metaUpgrades, activeRelics);
    const selected = purchase || shopOffer.find(item => item.id === selectedId) || shopOffer[0];
    const owned = selected && equipped.find(item => item.id === selected.id);
    const upgrading = purchase ? purchase.isUpgrade : Boolean(owned);
    const level = purchase?.nextLevel || (upgrading ? (owned.level || 1) + 1 : 1);
    const descriptions = selected ? getRelicDescriptions({ ...selected, level }) : [];
    const previous = upgrading && descriptions.find(item => item.level === level - 1);
    const current = descriptions.find(item => item.level === level);
    const noRoom = !upgrading && equipped.length >= slots;
    const hasDraft = Boolean(pendingRareDraft?.choices?.length);
    const notices = phaseNotices[phase] || [];
    const name = relic => t(`relic.${relic.id}.name`, relic.name);
    const describe = (relic, lvl, fallback) => t(`relic.${relic.id}.desc${lvl > 1 ? 'L' + lvl : ''}`, fallback);

    function buy() {
        if (!selected || purchase || noRoom || gold < selected.cost) return;
        actions.buyRelic(selected);
        setPurchase({ ...selected, nextLevel: level, isUpgrade: upgrading });
    }

    function reroll() {
        actions.rerollShop();
        setSelectedId(null);
        setPurchase(null);
    }

    function closeInventory() {
        setInventoryOpen(false);
        requestAnimationFrame(() => inventoryButton.current?.focus({ preventScroll: true }));
    }

    const anomalyName = pendingAnomaly && t(`anomaly.${pendingAnomaly.id}.name`, pendingAnomaly.name);
    return (
        <main className="qdrop-shop">
            <div className="qdrop-shop-shell" inert={inventoryOpen || hasDraft || isAlmanacOpen}>
                <header className="qdrop-shop-header">
                    <div>
                        <p className="qdrop-shop-phase">{t('shop.phase_title', { phase })}</p>
                        <h1>{t('shop.title')}</h1>
                    </div>
                    <div className="qdrop-shop-balance">
                        <span>{t('ui.gold')}</span>
                        <strong><Price amount={gold} /></strong>
                        {lastEarnedGold > 0 && <small aria-label={t('shop.earned', { gold: lastEarnedGold })}>+{lastEarnedGold.toLocaleString()}</small>}
                    </div>
                </header>

                <div className="qdrop-shop-body">
                    <article className="qdrop-showcase" data-rank={level} data-tier={selected?.tier || 1} aria-labelledby="qdrop-exhibit-name">
                        <div className="qdrop-showcase-stage" aria-hidden="true">
                            {selected && <div key={selected.id} className="qdrop-exhibit-model"><RelicIcon id={selected.id} unframed /></div>}
                        </div>
                        {selected ? (
                            <div className="qdrop-exhibit-panel">
                                <div className="qdrop-exhibit-caption">
                                    <span className="qdrop-exhibit-tier">{t('shop.relic_tier', { tier: selected.tier || 1 })}</span>
                                    <span className="qdrop-rank"><i aria-hidden="true"><i /><i /><i /></i>{upgrading ? `L${level - 1} → L${level}` : `L${level}`}</span>
                                    {hasRelicSynergy(selected, activeRelics) && <span className="qdrop-exhibit-synergy">{t('shop.synergy')}</span>}
                                </div>
                                <h2 id="qdrop-exhibit-name">{name(selected)}</h2>
                                <div className="qdrop-exhibit-effects">
                                    {previous && <p className="qdrop-previous-effect"><b>L{previous.level}</b>{describe(selected, previous.level, previous.text)}</p>}
                                    <p>{upgrading && <b>L{level}</b>}{describe(selected, level, current?.text || selected.desc)}</p>
                                </div>
                                <button type="button" onClick={buy} disabled={Boolean(purchase) || noRoom || gold < selected.cost}
                                    className="qdrop-button qdrop-buy-button" data-purchased={Boolean(purchase)}>
                                    {purchase
                                        ? <><Check size={18} aria-hidden="true" /><span>{t(upgrading ? 'shop.upgraded' : 'shop.equipped')}</span></>
                                        : <><span>{t(noRoom ? 'shop.full_slots' : gold < selected.cost ? 'shop.short_funds' : upgrading ? 'shop.upgrade' : 'shop.buy')}</span><Price amount={selected.cost} /></>}
                                </button>
                                <span className="sr-only" role="status">{purchase && t('shop.purchase_done', { name: name(purchase), level })}</span>
                            </div>
                        ) : <div className="qdrop-exhibit-panel"><h2 id="qdrop-exhibit-name">{t('shop.stock')}</h2><p>{t('shop.empty')}</p></div>}
                    </article>

                    <section className="qdrop-stock" aria-labelledby="qdrop-stock-title">
                        <header className="qdrop-stock-header">
                            <h2 id="qdrop-stock-title">{t('shop.stock')}</h2>
                            <button type="button" onClick={reroll} disabled={gold < rerollCost} className="qdrop-button reroll-button">
                                <RefreshCw size={14} aria-hidden="true" />{t('shop.reroll')}<Price amount={rerollCost} />
                            </button>
                        </header>
                        <div className="qdrop-shop-offers shop-items" role="group" aria-label={t('shop.stock')}
                            style={{ '--offer-count': Math.max(1, shopOffer.length) }}>
                            {shopOffer.map(relic => (
                                <button key={relic.id} type="button" className="qdrop-offer" data-tier={relic.tier || 1}
                                    aria-pressed={!purchase && relic.id === selected?.id}
                                    aria-label={t('shop.inspect', { name: name(relic), gold: relic.cost })}
                                    onClick={() => { setPurchase(null); setSelectedId(relic.id); }}>
                                    <RelicIcon id={relic.id} className="qdrop-stock-art" unframed />
                                    <span className="qdrop-stock-copy"><strong>{name(relic)}</strong><Price amount={relic.cost} /></span>
                                </button>
                            ))}
                            {purchase && !shopOffer.length && <p className="qdrop-empty-stock">{t('shop.empty')}</p>}
                        </div>
                        {notices.length > 0 && <div className="qdrop-shop-notice"><Sparkles size={15} aria-hidden="true" />
                            <div>{notices.map(key => <p key={key}>{t(key)}</p>)}</div>
                        </div>}
                        {pendingAnomaly && <div className="qdrop-shop-anomaly" data-anomaly={pendingAnomaly.id}>
                            <EntityVisual id={pendingAnomaly.id} className="w-8 h-8 shrink-0" />
                            <div><strong>{t('shop.next_anomaly')} · {anomalyName}</strong>
                                <p><AnomalyEffect anomaly={pendingAnomaly} phase={phase + 1} relics={activeRelics} /></p></div>
                        </div>}
                    </section>
                </div>

                <footer className="qdrop-shop-footer">
                    <button type="button" ref={inventoryButton} className="qdrop-button qdrop-inventory-trigger shop-inventory"
                        aria-haspopup="dialog" onClick={() => setInventoryOpen(true)}>
                        <BriefcaseBusiness size={18} aria-hidden="true" /><span>{t('shop.inventory')}</span><small>{equipped.length}/{slots}</small>
                    </button>
                    <button type="button" className="qdrop-button qdrop-button-primary qdrop-next-phase" onClick={actions.nextPhase}>
                        {pendingAnomaly ? `${t('shop.face_anomaly')} ${anomalyName}` : `${t('shop.start_phase')} ${phase + 1}`}
                        <ArrowRight size={18} aria-hidden="true" />
                    </button>
                </footer>
            </div>

            {inventoryOpen && <ShopInventory relics={activeRelics} slots={slots} used={equipped.length}
                onClose={closeInventory} onAlmanac={() => setIsAlmanacOpen(true)} almanacOpen={isAlmanacOpen}
                onSell={relic => { actions.sellRelic(relic); if (purchase?.id === relic.id) setPurchase(null); }} />}
            {hasDraft && <RareDraft onClaim={actions.claimRareRelic} />}
        </main>
    );
}
