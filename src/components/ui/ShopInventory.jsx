import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Coins, Library, X } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import { getRelicDescriptions } from '../../utils/constants';
import RelicIcon from './RelicIcon';

export default function ShopInventory({ relics, slots, used, onClose, onSell, onAlmanac, almanacOpen }) {
    const { t } = useTranslation();
    const [selling, setSelling] = useState(null);
    const selectedId = useRef(null);
    const lastEntry = useRef(null);
    const almanacButton = useRef(null);
    const wasInAlmanac = useRef(false);
    const closeButton = useRef(null);
    const name = relic => t(`relic.${relic.id}.name`, relic.name);

    useEffect(() => {
        if (wasInAlmanac.current && !almanacOpen) almanacButton.current?.focus({ preventScroll: true });
        wasInAlmanac.current = almanacOpen;
    }, [almanacOpen]);

    function back() {
        setSelling(null);
        requestAnimationFrame(() => {
            const target = lastEntry.current?.isConnected ? lastEntry.current : closeButton.current;
            target?.focus({ preventScroll: true });
        });
    }
    const dismiss = selling ? back : onClose;
    return (
        <div className="qdrop-overlay qdrop-inventory-overlay" onClick={dismiss} inert={almanacOpen}>
            <section className="qdrop-dialog qdrop-inventory-dialog" role="dialog" aria-modal="true" aria-labelledby="qdrop-inventory-title"
                onClick={event => event.stopPropagation()} onKeyDown={event => {
                    if (event.key === 'Escape') { event.stopPropagation(); dismiss(); }
                }}>
                <header className="qdrop-inventory-header">
                    <div>
                        <p className="qdrop-shop-phase">{t(selling ? 'shop.sell' : 'hud.relics')}</p>
                        <h2 id="qdrop-inventory-title">{selling ? name(selling) : t('shop.inventory')}</h2>
                    </div>
                    <button type="button" autoFocus ref={closeButton} onClick={dismiss} className="qdrop-button qdrop-icon-button qdrop-quiet-button"
                        aria-label={t('discovery.close')}><X size={20} aria-hidden="true" /></button>
                </header>
                {selling ? (
                    <div className="qdrop-inventory-sale">
                        <RelicIcon id={selling.id} unframed className="qdrop-inventory-sale-art" />
                        <p>{t('shop.sell_confirm', { name: name(selling), gold: Math.floor((selling.cost || 100) / 2) })}</p>
                        <ul className="qdrop-level-descriptions">
                            {getRelicDescriptions(selling).map(({ level, text }) => (
                                <li key={level} data-current={level === (selling.level || 1)}>
                                    {!selling.rarity && <span>L{level}</span>}{t(`relic.${selling.id}.desc${level > 1 ? 'L' + level : ''}`, text)}
                                </li>
                            ))}
                        </ul>
                        <div className="qdrop-dialog-actions">
                            <button type="button" autoFocus className="qdrop-button" onClick={back}>{t('shop.cancel')}</button>
                            <button type="button" className="qdrop-button qdrop-danger-button sell-confirm-button" onClick={() => { onSell(selling); back(); }}>
                                <Coins size={16} aria-hidden="true" />{t('shop.sell')}
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="qdrop-inventory-list">
                            {relics.map(relic => (
                                <button key={relic.id} type="button" className="qdrop-inventory-entry"
                                    aria-label={`${t('shop.sell')} ${name(relic)}`}
                                    ref={node => { if (node && relic.id === selectedId.current) lastEntry.current = node; }}
                                    onClick={() => { selectedId.current = relic.id; setSelling(relic); }}>
                                    <RelicIcon id={relic.id} unframed className="qdrop-inventory-art" />
                                    <span><strong>{name(relic)}</strong><small>{relic.rarity ? t('shop.boss_relics') : `T${relic.tier || 1} · L${relic.level || 1}`}</small></span>
                                    <ChevronRight size={16} aria-hidden="true" />
                                </button>
                            ))}
                            {!relics.length && <p>{t('shop.inventory_empty')}</p>}
                        </div>
                        <footer><span>{t('shop.slots', { used, slots })}</span>
                            <button type="button" className="qdrop-button" ref={almanacButton} onClick={onAlmanac}><Library size={16} aria-hidden="true" />{t('shop.almanac')}</button>
                        </footer>
                    </>
                )}
            </section>
        </div>
    );
}
