import AnomalyEffect from './AnomalyEffect';
import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BriefcaseBusiness, Check, Coins, RefreshCw, Sparkles } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { useTranslation } from '../../hooks/useTranslation';
import { hasRelicSynergy } from '../../engine/relics';
import { cappedResale,resolveCoreRules } from '../../engine/coreRules';
import { encounterAlternative } from '../../engine/navigation';
import { QUARRY } from '../../engine/phaseBoard';
import { availableNodes } from '../../engine/atlasGraph';
import { computePhaseSpec } from '../../engine/routeRules';
import { ANOMALIES_DB, calculateMaxRelicSlots, getRelicDescriptions, getRelicTier } from '../../utils/constants';
import RareDraft from './RareDraft';
import RelicIcon from './RelicIcon';
import ShopInventory from './ShopInventory';
import { TierMark, LevelMark } from './RelicGrade';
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
        phase, lastEarnedGold, gold, activeRelics, shopOffer, pendingRareDraft, pendingAnomaly,runLoadout,
        metaUpgrades, isAlmanacOpen, setIsAlmanacOpen, rerollCost, quarryRoute, setQuarryRoute, alternateAnomaly, setAlternateAnomaly, setPendingAnomaly,runRoute,isAnimating,gameState,
    } = useGame();
    const { t } = useTranslation();
    const [selectedId, setSelectedId] = useState(null);
    const [purchase, setPurchase] = useState(null);
    const [inventoryOpen, setInventoryOpen] = useState(false);
    const inventoryButton = useRef(null);
    const equipped = activeRelics.filter(relic => !relic.rarity);
    const slots = calculateMaxRelicSlots(metaUpgrades, activeRelics);
    const selected = purchase || shopOffer.find(item => item.id === selectedId) || shopOffer[0];
    function ownedLevel(relic) {
        const owned = equipped.find(item => item.id === relic.id);
        return owned ? owned.level || 1 : 0;
    }
    const from = purchase ? (purchase.isUpgrade ? purchase.nextLevel - 1 : 0) : selected ? ownedLevel(selected) : 0;
    const upgrading = from > 0;
    const level = from + 1;
    const descriptions = selected ? getRelicDescriptions({ ...selected, level }) : [];
    const previous = upgrading && descriptions.find(item => item.level === level - 1);
    const current = descriptions.find(item => item.level === level);
    const noRoom = !upgrading && equipped.length >= slots;
    const hasDraft = Boolean(pendingRareDraft?.choices?.length);
    const expedition=runRoute?.mode==='expedition';
    const hasFork = !expedition&&phase + 1 === QUARRY.phase;
    const quarryAvailable = hasFork && actions.canEnterQuarry();
    const quarrySelected = quarryAvailable && quarryRoute;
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
    const alternative = pendingAnomaly && (alternateAnomaly || encounterAlternative(ANOMALIES_DB, phase + 1, pendingAnomaly));
    const opponents = !expedition&&alternative && (pendingAnomaly.challenger ? [alternative, pendingAnomaly] : [pendingAnomaly, alternative]);
    const [routeOpen,setRouteOpen]=useState(false);
    const [routeId,setRouteId]=useState(null);
    const routeOptions=expedition&&gameState==='shop'&&runRoute.status==='shop'?availableNodes({seed:runRoute.seed,phase,currentId:runRoute.activeNode.id,quarryFeasible:actions.canEnterQuarry()}):[];
    const chosen=routeOptions.find(n=>n.id===routeId&&n.available)||routeOptions.find(n=>n.available);
    const [routeError,setRouteError]=useState(false);
    // Temporary functional view for opt-in integration QA, not final Atlas.
    if(expedition&&gameState==='shop'&&routeOpen&&!hasDraft)return <main className="qdrop-shop" data-atlas-test="true">
        <section className="qdrop-shop-shell" aria-label="Quantum Atlas QA">
            <header className="qdrop-shop-header"><h1>Quantum Atlas · QA</h1><span>{t('ui.phase')} {phase+1}</span></header>
            <div className="qdrop-shop-body" style={{display:'grid',gap:12,alignContent:'start',overflowY:'auto',padding:12}}>
                {routeOptions.map(n=>{
                    const anomalyId=n.type==='boss'?runRoute.bossOffer?.ids[n.slot]:null;
                    const spec=computePhaseSpec({p:n.p,type:n.type,anomalyId});
                    return <button key={n.id} data-route-id={n.id} data-route-type={n.type} aria-pressed={chosen?.id===n.id}
                        type="button" className="qdrop-button" disabled={!n.available||isAnimating}
                        onClick={()=>{setRouteId(n.id);setRouteError(false);}}>
                        {anomalyId||n.type} · {spec.target.toLocaleString()} · {spec.moves} · {spec.routeGold>=0?'+':''}{spec.routeGold}
                    </button>;
                })}
                {routeError&&<p role="alert">Route unavailable. Recheck the shop.</p>}
            </div>
            <footer className="qdrop-shop-footer">
                <button className="qdrop-button" type="button" onClick={()=>setRouteOpen(false)} disabled={isAnimating}>← {t('shop.title')}</button>
                <button className="qdrop-button qdrop-button-primary" data-confirm-route type="button" disabled={!chosen||isAnimating}
                    onClick={async()=>{if(await actions.nextPhase(chosen.id)===false)setRouteError(true);}}>{t('shop.start_phase')} {phase+1}</button>
            </footer>
        </section>
    </main>;
    return (
        <main className="qdrop-shop">
            <div className="qdrop-shop-shell" inert={hasDraft || isAlmanacOpen} onKeyDown={event => {
                if (inventoryOpen && event.key === 'Escape') { event.stopPropagation(); closeInventory(); }
            }}>
                <header className="qdrop-shop-header">
                    <div>
                        <p className="qdrop-shop-phase">{phase === QUARRY.phase && quarryRoute
                            ? t('route.reward', { phase, gold: QUARRY.bonusGold })
                            : t('shop.phase_title', { phase })}</p>
                        <h1>{t(inventoryOpen ? 'shop.inventory' : 'shop.title')}</h1>
                    </div>
                    <div className="qdrop-shop-balance">
                        <span>{t('ui.gold')}</span>
                        <strong><Price amount={gold} /></strong>
                        {lastEarnedGold > 0 && <small aria-label={t('shop.earned', { gold: lastEarnedGold })}>+{lastEarnedGold.toLocaleString()}</small>}
                    </div>
                </header>

                {inventoryOpen ? <ShopInventory relics={activeRelics} slots={slots} used={equipped.length}
                    onAlmanac={() => setIsAlmanacOpen(true)} almanacOpen={isAlmanacOpen}
                    sellValue={relic=>runLoadout?cappedResale(Math.floor((relic.cost||100)/2),relic.paidPrice,resolveCoreRules(runLoadout.coreId,runLoadout.configurationId)):Math.floor((relic.cost||100)/2)}
                     onSell={relic => { actions.sellRelic(relic); if (purchase?.id === relic.id) setPurchase(null); }} />
                : <div className="qdrop-shop-body">
                    <section className="qdrop-stock" aria-labelledby="qdrop-stock-title">
                        <header className="qdrop-stock-header">
                            <h2 id="qdrop-stock-title">{t('shop.stock')}</h2>
                            <button type="button" onClick={reroll} disabled={gold < rerollCost} className="qdrop-button reroll-button">
                                <RefreshCw size={14} aria-hidden="true" />{t('shop.reroll')}<Price amount={rerollCost} />
                            </button>
                        </header>
                        <div className="qdrop-shop-offers shop-items" role="group" aria-label={t('shop.stock')}
                            style={{ '--offer-count': Math.max(metaUpgrades?.shopSlots || 3, shopOffer.length) }}>
                            {shopOffer.map(relic => {
                                const tier = getRelicTier(relic);
                                const before = ownedLevel(relic);
                                const rank = before + 1;
                                const grade = t(before ? 'grade.step' : 'grade.level', { from: before, level: rank });
                                return <button key={relic.id} type="button" className="qdrop-offer" data-tier={tier} data-level={rank}
                                    aria-pressed={!purchase && relic.id === selected?.id}
                                    aria-label={[t('shop.inspect', { name: name(relic), gold: relic.cost }), t('grade.tier', { tier }), grade].join(', ')}
                                    onClick={() => { setPurchase(null); setSelectedId(relic.id); }}>
                                    <TierMark tier={tier} />
                                    <RelicIcon id={relic.id} className="qdrop-stock-art" unframed />
                                    <strong className="qdrop-stock-name">{name(relic)}</strong>
                                    <LevelMark level={rank} from={before} />
                                    <Price amount={relic.cost} />
                                </button>;
                            })}
                            {purchase && !shopOffer.length && <p className="qdrop-empty-stock">{t('shop.empty')}</p>}
                        </div>
                    </section>

                    <article className="qdrop-showcase" data-rank={level} data-tier={selected && getRelicTier(selected)} aria-labelledby="qdrop-exhibit-name">
                        <div className="qdrop-showcase-stage" aria-hidden="true">
                            {selected && <div key={selected.id} className="qdrop-exhibit-model"><RelicIcon id={selected.id} unframed /></div>}
                        </div>
                        {selected ? (
                            <div className="qdrop-exhibit-panel">
                                <div className="qdrop-exhibit-caption">
                                    <TierMark tier={getRelicTier(selected)} />
                                    <LevelMark level={level} from={purchase ? 0 : from} />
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

                    {(notices.length > 0 || pendingAnomaly) && <aside className="qdrop-shop-conditions">
                        {notices.length > 0 && <div className="qdrop-shop-notice"><Sparkles size={15} aria-hidden="true" />
                            <div>{notices.map(key => <p key={key}>{t(key)}</p>)}</div>
                        </div>}
                        {opponents && <div className="qdrop-opponents">
                            <strong className="qdrop-opponent-title" id="qdrop-opponent-title">{t('nav.choose_boss')}</strong>
                            <div className="qdrop-opponent-list" role="group" aria-labelledby="qdrop-opponent-title">
                                {opponents.map(boss => <button key={boss.id} type="button" data-anomaly={boss.id}
                                    aria-pressed={boss.id === pendingAnomaly.id} onClick={() => {
                                        if (boss.id === pendingAnomaly.id) return;
                                        setAlternateAnomaly(pendingAnomaly);
                                        setPendingAnomaly(boss);
                                    }}>
                                    <EntityVisual id={boss.id} /><span>{t(`anomaly.${boss.id}.short`, boss.name)}</span>
                                </button>)}
                            </div>
                            <div className="qdrop-opponent-rules" aria-live="polite">{opponents.map(boss =>
                                <p key={boss.id} aria-hidden={boss.id !== pendingAnomaly.id}>
                                    {boss.challenger ? t(`anomaly.${boss.id}.preview`) : <AnomalyEffect anomaly={boss} phase={phase + 1} relics={activeRelics} />}
                                </p>)}</div>
                        </div>}
                    </aside>}
                </div>}

                <footer className="qdrop-shop-footer" data-fork={hasFork || undefined}>
                    <button type="button" ref={inventoryButton} className="qdrop-button qdrop-inventory-trigger shop-inventory"
                        aria-expanded={inventoryOpen} onClick={() => inventoryOpen ? closeInventory() : setInventoryOpen(true)}>
                        {inventoryOpen ? <ArrowLeft size={18} aria-hidden="true" /> : <BriefcaseBusiness size={18} aria-hidden="true" />}
                        <span>{t(inventoryOpen ? 'shop.back_offers' : 'shop.inventory')}</span>
                        {!inventoryOpen && <small>{equipped.length}/{slots}</small>}
                    </button>
                    {hasFork && <fieldset className="qdrop-routes">
                        <legend className="sr-only">{t('route.choose', { phase: QUARRY.phase })}</legend>
                        <label>
                            <input type="radio" name="phase-route" value="regular" checked={!quarrySelected} onChange={() => setQuarryRoute(false)} />
                            <span><strong>{t('route.regular')}</strong><small>{t('route.regular_hint')}</small></span>
                        </label>
                        <label>
                            <input type="radio" name="phase-route" value="quarry" checked={Boolean(quarrySelected)}
                                disabled={!quarryAvailable} onChange={() => setQuarryRoute(true)} />
                            <span><strong>{t('route.quarry')}</strong><small>{quarryAvailable
                                ? t('route.stakes', { walls: QUARRY.extraWalls, gold: QUARRY.bonusGold })
                                : t('route.no_room')}</small></span>
                        </label>
                    </fieldset>}
                    <button type="button" className="qdrop-button qdrop-button-primary qdrop-next-phase" onClick={expedition?()=>setRouteOpen(true):actions.nextPhase}
                        aria-label={!expedition&&pendingAnomaly ? t('nav.start_boss', { phase: phase + 1, boss: anomalyName }) : undefined}>
                        {expedition?'Quantum Atlas':t('shop.start_phase')+' '+(phase+1)}
                        <ArrowRight size={18} aria-hidden="true" />
                    </button>
                </footer>
            </div>

            {hasDraft && <RareDraft onClaim={actions.claimRareRelic} />}
        </main>
    );
}
