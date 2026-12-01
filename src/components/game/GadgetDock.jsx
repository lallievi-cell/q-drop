import RelicIcon from '../ui/RelicIcon';
import { useGame } from '../../context/GameContext';
import { useTranslation } from '../../hooks/useTranslation';

const targetHints = {
    disruptor: 'hud.laser_target',
    dark_matter: 'hud.joker_target',
    unstable_core: 'hud.detonator_target',
    wormhole: 'hud.wormhole_target',
};

const GadgetDock = ({ actions }) => {
    const { gadgets, activeGadget, setActiveGadget, gameState, isAnimating } = useGame();
    const { armDarkMatter, activateDisruptor } = actions;
    const { t } = useTranslation();

    if (gameState !== 'playing') return null;

    const controls = [
        { id: 'disruptor', key: 'Q', activate: activateDisruptor },
        { id: 'dark_matter', key: 'E', activate: armDarkMatter },
    ];
    const hint = targetHints[activeGadget];

    return (
        <div className="qdrop-dock" role="group" aria-label={t('hud.gadgets')}>
            {controls.map(control => {
                const { id, key, activate } = control;
                const count = gadgets.filter(gadget => gadget === id).length;
                const name = t(`gadget.${id}.name`);
                return (
                    <button key={id} type="button" className={`qdrop-button gadget-${id}`} onClick={activate}
                        disabled={count === 0 || isAnimating} aria-pressed={activeGadget === id} aria-keyshortcuts={key}
                        aria-label={`${name} · ${count}`} title={name}>
                        <RelicIcon id={id} unframed className="qdrop-gadget-art" />
                        <span className="qdrop-gadget-name">{name}</span>
                        <span className="qdrop-gadget-count qdrop-number">{count}</span>
                        <kbd className="qdrop-shortcut" aria-hidden="true">{key}</kbd>
                    </button>
                );
            })}
            <div className={`qdrop-target-slot${hint ? ' qdrop-gadget-hint' : ''}`} aria-hidden={hint ? undefined : true}>
                <span className="qdrop-target-copy">
                    {Object.values(targetHints).map(key => (
                        <span key={key} aria-hidden={key !== hint} style={{ visibility: key === hint ? 'visible' : 'hidden' }}>{t(key)}</span>
                    ))}
                </span>
                <span className="sr-only" role="status">{hint ? t(hint) : ''}</span>
                <button type="button" className="qdrop-gadget-cancel" disabled={!hint} style={{ visibility: hint ? 'visible' : 'hidden' }}
                    onClick={() => setActiveGadget(null)}>{t('hud.cancel_target')}</button>
            </div>
        </div>
    );
};

export default GadgetDock;
