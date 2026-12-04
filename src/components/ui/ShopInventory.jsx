import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Coins, Library } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import { getRelicDescriptions, getRelicTier } from '../../utils/constants';
import RelicIcon from './RelicIcon';
import RareRelicUse from './RareRelicUse';
import { TierMark, LevelMark } from './RelicGrade';

export default function ShopInventory({ relics, slots, used, onSell, onAlmanac, almanacOpen,sellValue=relic=>Math.floor((relic.cost||100)/2) }) {
    const { t } = useTranslation();
    const [expanded, setExpanded] = useState(null);
    const heading = useRef(null);
    const list = useRef(null);
    const almanacButton = useRef(null);
    const wasInAlmanac = useRef(false);
    const name = relic => t('relic.' + relic.id + '.name', relic.name);

    useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
    useEffect(() => {
        if (wasInAlmanac.current && !almanacOpen) almanacButton.current?.focus({ preventScroll: true });
        wasInAlmanac.current = almanacOpen;
    }, [almanacOpen]);

    function collapse(index) {
        setExpanded(null);
        requestAnimationFrame(() => {
            const rows = list.current?.querySelectorAll('.qdrop-inventory-entry');
            const target = rows?.[index] || rows?.[index - 1] || heading.current;
            target?.focus({ preventScroll: true });
        });
    }

    return <section className="qdrop-inventory-view" aria-labelledby="qdrop-inventory-title" onKeyDown={event => {
        if (event.key === 'Escape' && expanded) {
            event.stopPropagation();
            collapse(relics.findIndex(item => item.id === expanded));
        }
    }}>
        <header className="qdrop-inventory-header">
            <div>
                <h2 id="qdrop-inventory-title" ref={heading} tabIndex={-1}>{t('hud.relics')}</h2>
                <span>{t('shop.slots', { used, slots })}</span>
            </div>
            <button type="button" className="qdrop-button" ref={almanacButton} onClick={onAlmanac}>
                <Library size={16} aria-hidden="true" />{t('shop.almanac')}
            </button>
        </header>
        <div className="qdrop-inventory-list" ref={list}>
            {relics.map((relic, index) => {
                const open = expanded === relic.id;
                const level = relic.level || 1;
                return <article key={relic.id} data-tier={relic.rarity ? undefined : getRelicTier(relic)} data-open={open}>
                    <button type="button" className="qdrop-inventory-entry" aria-expanded={open}
                        aria-controls={open ? 'qdrop-sale-details' : undefined}
                        aria-describedby={'qdrop-owned-grade-' + relic.id}
                        aria-label={t('shop.sell') + ' ' + name(relic)} onClick={() => setExpanded(open ? null : relic.id)}>
                        <RelicIcon id={relic.id} unframed className="qdrop-inventory-art" />
                        <span className="qdrop-inventory-copy"><strong>{name(relic)}</strong>
                            <span className="qdrop-inventory-grade" id={'qdrop-owned-grade-' + relic.id}>{relic.rarity ? t('shop.boss_item') : <>
                                <TierMark tier={getRelicTier(relic)} /><LevelMark level={level} />
                            </>}</span>
                        </span>
                        <ChevronDown size={18} aria-hidden="true" />
                    </button>
                    {open && <div className="qdrop-inventory-sale" id="qdrop-sale-details">
                        {relic.rarity && <RareRelicUse relic={relic} />}
                        <ul className="qdrop-level-descriptions">
                            {getRelicDescriptions(relic).map(({ level: rank, text }) =>
                                <li key={rank} data-current={rank === level}>
                                    {!relic.rarity && <span>L{rank}</span>}{t('relic.' + relic.id + '.desc' + (rank > 1 ? 'L' + rank : ''), text)}
                                </li>)}
                        </ul>
                        <p>{t('shop.sell_confirm', { name: name(relic), gold: sellValue(relic) })}</p>
                        <div className="qdrop-dialog-actions">
                            <button type="button" className="qdrop-button" onClick={() => collapse(index)}>{t('shop.cancel')}</button>
                            <button type="button" className="qdrop-button qdrop-danger-button sell-confirm-button"
                                onClick={() => { onSell(relic); collapse(index); }}><Coins size={16} aria-hidden="true" />{t('shop.sell')}</button>
                        </div>
                    </div>}
                </article>;
            })}
            {!relics.length && <p>{t('shop.inventory_empty')}</p>}
        </div>
    </section>;
}
