import { Check, Gem, Lock, X } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { useDialogEscape } from '../../hooks/useDialogEscape';
import { useTranslation } from '../../hooks/useTranslation';
import { CONSTELLATIONS_DB, RELICS_DB, getRelicDescriptions } from '../../utils/constants';
import { EntityVisual } from './EntitySvgArtwork';
import { TierMark } from './RelicGrade';
import RelicIcon from './RelicIcon';

const modules = [
    { key: 'shopSlots', target: 4, title: 'meta.shop_slots', cost: 350 },
    { key: 'relicSlots', target: 5, title: 'meta.relic_slot_v', cost: 500 },
    { key: 'relicSlots', target: 6, title: 'meta.relic_slot_vi', cost: 1000, requires: 5 },
];

function UnlockButton({ name, cost, installed, locked, funds, onBuy }) {
    const { t } = useTranslation();
    const label = installed ? t('meta.installed') : locked ? t('meta.locked') : t('meta.unlock_cost', { name, cost });
    return <button type="button" className="qdrop-button qdrop-unlock-key"
        aria-label={installed || locked ? name + ', ' + label : label}
        data-installed={installed} disabled={installed || locked || cost > funds} onClick={onBuy}>
        {installed ? <><Check size={15} />{t('meta.installed')}</> : <>
            {locked ? <Lock size={14} /> : <Gem size={14} />} {cost}
        </>}
    </button>;
}

export default function SyncTerminal({ onClose }) {
    const { quantumFragments, setQuantumFragments, metaUpgrades, setMetaUpgrades, unlockedRelics, setUnlockedRelics } = useGame();
    const { t } = useTranslation();
    useDialogEscape(onClose);
    return <div className="qdrop-overlay">
        <section className="qdrop-dialog qdrop-meta-panel" role="dialog" aria-modal="true" aria-labelledby="qdrop-meta-title">
            <header className="qdrop-panel-heading qdrop-terminal-heading">
                <div><h2 id="qdrop-meta-title">{t('main.syncro_terminal')}</h2><p>{t('main.syncro_desc')}</p></div>
                <button type="button" autoFocus onClick={onClose} className="qdrop-button qdrop-icon-button" aria-label={t('discovery.close')}><X size={20} /></button>
            </header>
            <div className="qdrop-terminal-balance"><span>{t('gameover.fragments')}</span><strong><Gem size={17} />{quantumFragments.toLocaleString()}</strong></div>
            <div className="qdrop-terminal-body">
                {modules.map(mod => {
                    const owned = metaUpgrades[mod.key];
                    const installed = owned >= mod.target;
                    const locked = Boolean(mod.requires && owned < mod.requires);
                    return <article className="qdrop-module" key={mod.title}>
                        <span className="qdrop-slot-bank" aria-hidden="true">
                            {Array.from({ length: mod.target }, (_, slot) => <i key={slot} data-filled={slot < owned} />)}
                        </span>
                        <div><h3>{t(mod.title)}</h3><p>{t(mod.title + '_desc')}</p>
                            {locked && <small>{t('meta.needs_slot_v')}</small>}</div>
                        <UnlockButton name={t(mod.title)} installed={installed} locked={locked} cost={mod.cost} funds={quantumFragments}
                            onBuy={() => {
                                setQuantumFragments(prev => prev - mod.cost);
                                setMetaUpgrades(prev => ({ ...prev, [mod.key]: mod.target }));
                            }} />
                    </article>;
                })}
                <h3 className="qdrop-matrix-title">{t('meta.constellations_title')}</h3>
                {CONSTELLATIONS_DB.map(tree => {
                    const count = tree.nodes.filter(node => unlockedRelics.includes(node.relicId)).length;
                    return <section className="qdrop-constellation" key={tree.id}>
                        <header><EntityVisual id={tree.id} className="qdrop-tree-art" />
                            <div><h3>{t(tree.nameKey)}</h3><p>{t(tree.descKey)}</p></div>
                            <strong>{count}/{tree.nodes.length}</strong>
                        </header>
                        <ol>{tree.nodes.map((node, index) => {
                            const relic = RELICS_DB.find(item => item.id === node.relicId);
                            if (!relic) return null;
                            const installed = unlockedRelics.includes(relic.id);
                            const locked = !installed && index > 0 && !unlockedRelics.includes(tree.nodes[index - 1].relicId);
                            const name = locked ? t('meta.locked') : t('relic.' + relic.id + '.name', relic.name);
                            return <li key={relic.id} data-locked={locked}>
                                <span className="qdrop-tree-relic" aria-hidden="true">
                                    {locked ? <Lock size={18} /> : <RelicIcon id={relic.id} unframed />}
                                </span>
                                <div className="qdrop-tree-node">
                                    {!locked && <TierMark tier={relic.tier} />}<h4>{name}</h4>
                                    {locked && <p>{t('meta.missing_modules')}</p>}
                                </div>
                                <span className="qdrop-tree-action">{!locked && <UnlockButton name={name} installed={installed} cost={node.cost} funds={quantumFragments}
                                    onBuy={() => {
                                        setQuantumFragments(prev => prev - node.cost);
                                        setUnlockedRelics(prev => [...prev, relic.id]);
                                    }} />}</span>
                                {!locked && <ul className="qdrop-level-descriptions">
                                    {getRelicDescriptions({ ...relic, level: 3 }).map(({ level, text }) =>
                                        <li key={level}><span>L{level}</span>{t('relic.' + relic.id + '.desc' + (level > 1 ? 'L' + level : ''), text)}</li>)}
                                </ul>}
                            </li>;
                        })}</ol>
                    </section>;
                })}
            </div>
        </section>
    </div>;
}
