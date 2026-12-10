import {Coins, LockKeyhole} from 'lucide-react';
import {researchTier} from '../../engine/reactor/marketResearch.js';
import RelicIcon from '../ui/RelicIcon';
import {names} from './relicCopy.js';

export default function WorkshopOffer({offer, ownedLevel, selected, blocked, onInspect, lang}) {
    const {id, level, price, available} = offer;
    const tier = researchTier(id);
    const tierName = 'Tier ' + ['', 'I', 'II', 'III'][tier];
    const name = names(id, lang);
    const it = lang === 'it';
    const upgrade = ownedLevel > 0 && level > ownedLevel;
    const levelText = upgrade
        ? (it ? 'Dal livello ' + ownedLevel + ' al ' : 'From level ' + ownedLevel + ' to ') + level
        : (it ? 'Livello ' : 'Level ') + level;
    const label = [name, tierName, levelText, price + (it ? ' oro' : ' gold')];
    if (!available) label.push(it ? 'Non disponibile' : 'Unavailable');

    return <button type="button" className="qdrop-offer rx-stock-option" data-tier={tier}
        data-rx-offer={id} data-rx-offer-price={price} data-rx-offer-level={level}
        data-available={available} aria-label={label.join(' · ')} aria-pressed={selected}
        disabled={blocked} onClick={() => onInspect(id)}>
        <span className="rx-stock-grade">
            <span className="qdrop-tier-mark" data-rx-offer-tier={tier}>{tierName}</span>
            {!available && <LockKeyhole className="rx-offer-lock" size={12} aria-hidden="true"/>}
        </span>
        <RelicIcon id={id} unframed className="qdrop-stock-art"/>
        <strong className="qdrop-stock-name">{name}</strong>
        <small className="qdrop-level-mark" data-upgrade={upgrade}>
            {upgrade ? 'L' + ownedLevel + ' → L' + level : 'Lv. ' + level}
        </small>
        <span className="qdrop-price"><Coins size={13}/>{price}</span>
    </button>;
}
