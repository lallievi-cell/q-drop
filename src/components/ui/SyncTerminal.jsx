import { useRef, useState } from 'react';
import { Check, Gem, Lock, X } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { useDialogEscape } from '../../hooks/useDialogEscape';
import { useTranslation } from '../../hooks/useTranslation';
import { CONSTELLATIONS_DB, CORE_RESEARCH, getRelicDescriptions } from '../../utils/constants';
import { getResearchProject } from '../../engine/research';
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
    const label = installed ? name + ', ' + t('meta.installed')
        : t(locked ? 'meta.locked_cost' : 'meta.unlock_cost', { name, cost });
    return <button type="button" className="qdrop-button qdrop-unlock-key"
        aria-label={label}
        data-installed={installed} disabled={installed || locked || cost > funds} onClick={onBuy}>
        {installed ? <><Check size={15} />{t('meta.installed')}</> : <>
            {locked ? <Lock size={14} /> : <Gem size={14} />} {cost}
        </>}
    </button>;
}

function Constellation({ tree }) {
    const { unlockedRelics, quantumFragments, unlockResearch } = useGame();
    const { t } = useTranslation();
    const [specialized, setSpecialized] = useState(false);
    const specialty = CORE_RESEARCH[tree.specialization];
    const count = ids => ids.filter(id => unlockedRelics.includes(id)).length;
    const paths = specialty ? [...tree.nodes, ...specialty] : tree.nodes;
    const visible = specialized ? specialty : tree.nodes;
    return <section className="qdrop-constellation" data-constellation={tree.id}>
        <header><EntityVisual id={tree.id} className="qdrop-tree-art" />
            <div><h3>{t(tree.nameKey)}</h3><p>{t(tree.descKey)}</p></div>
            <strong>{count(paths)}/{paths.length}</strong>
        </header>
        {specialty && <div className="qdrop-research-paths" role="group" aria-label={t('meta.research_path')}>
            <button type="button" aria-pressed={!specialized} onClick={() => setSpecialized(false)}>
                <span>{t('meta.main_path')}</span><small>{count(tree.nodes)}/{tree.nodes.length}</small>
            </button>
            <button type="button" aria-pressed={specialized} onClick={() => setSpecialized(true)}>
                <EntityVisual id={tree.specialization} /><span>{t('core.' + tree.specialization + '.name')}</span><small>{count(specialty)}/{specialty.length}</small>
            </button>
        </div>}
        <ol>{visible.map(id => {
            const { relic, requires } = getResearchProject(id);
            const installed = unlockedRelics.includes(id);
            const locked = !installed && requires && !unlockedRelics.includes(requires);
            const revealed = specialized || !locked;
            const name = revealed ? t('relic.' + id + '.name', relic.name) : t('meta.locked');
            return <li key={id} data-relic={id} data-locked={Boolean(locked)}>
                <span className="qdrop-tree-relic" aria-hidden="true">
                    {revealed ? <RelicIcon id={id} unframed /> : <Lock size={18} />}
                </span>
                <div className="qdrop-tree-node">
                    {revealed && <TierMark tier={relic.tier} />}<h4>{name}</h4>
                    {locked && <p>{specialized
                        ? t('meta.requires_project', { name: t('relic.' + requires + '.name') })
                        : t('meta.missing_modules')}</p>}
                </div>
                <span className="qdrop-tree-action">{revealed && <UnlockButton name={name} installed={installed}
                    locked={Boolean(locked)} cost={relic.unlockCost} funds={quantumFragments} onBuy={() => unlockResearch(id)} />}</span>
                {revealed && <ul className="qdrop-level-descriptions">
                    {getRelicDescriptions({ ...relic, level: 3 }).map(({ level, text }) =>
                        <li key={level}><span>L{level}</span>{t('relic.' + id + '.desc' + (level > 1 ? 'L' + level : ''), text)}</li>)}
                </ul>}
            </li>;
        })}</ol>
    </section>;
}

export default function SyncTerminal({ onClose }) {
    const { quantumFragments, setQuantumFragments, metaUpgrades, setMetaUpgrades } = useGame();
    const [category, setCategory] = useState('all');
    const body = useRef(null);
    const { t } = useTranslation();
    useDialogEscape(onClose);
    return <div className="qdrop-overlay">
        <section className="qdrop-dialog qdrop-meta-panel" role="dialog" aria-modal="true" aria-labelledby="qdrop-meta-title">
            <header className="qdrop-panel-heading qdrop-terminal-heading">
                <div><h2 id="qdrop-meta-title">{t('main.syncro_terminal')}</h2><p>{t('main.syncro_desc')}</p></div>
                <button type="button" autoFocus onClick={onClose} className="qdrop-button qdrop-icon-button" aria-label={t('discovery.close')}><X size={20} /></button>
            </header>
            <div className="qdrop-terminal-balance">
                <select aria-label={t('meta.category')} value={category} onChange={event => {
                    setCategory(event.target.value);
                    if (body.current) body.current.scrollTop = 0;
                }}>
                    <option value="all">{t('meta.all_categories')}</option>
                    <option value="modules">{t('meta.modules')}</option>
                    {CONSTELLATIONS_DB.map(tree => <option key={tree.id} value={tree.id}>{t(tree.nameKey)}</option>)}
                </select>
                <div className="qdrop-terminal-funds"><span>{t('gameover.fragments')}</span><strong><Gem size={17} />{quantumFragments.toLocaleString()}</strong></div>
            </div>
            <div className="qdrop-terminal-body" ref={body}>
                {(category === 'all' || category === 'modules') && modules.map(mod => {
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
                {category !== 'modules' && <>
                    <h3 className="qdrop-matrix-title">{t('meta.constellations_title')}</h3>
                    <p className="qdrop-research-hint">{t('meta.research_hint')}</p>
                    {CONSTELLATIONS_DB.filter(tree => category === 'all' || category === tree.id).map(tree =>
                        <Constellation key={tree.id} tree={tree} />)}
                </>}
            </div>
        </section>
    </div>;
}
