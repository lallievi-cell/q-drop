import { Atom, Zap } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { useTranslation } from '../../hooks/useTranslation';

const GadgetDock = ({ actions }) => {
    const { gadgets, activeGadget, gameState, isAnimating } = useGame();
    const { armDarkMatter, activateDisruptor } = actions;
    const { t } = useTranslation();

    if (gameState !== 'playing') return null;

    const controls = [
        { id: 'disruptor', Icon: Zap, key: 'Q', activate: activateDisruptor },
        { id: 'dark_matter', Icon: Atom, key: 'E', activate: armDarkMatter },
    ];
    const hint = activeGadget === 'disruptor'
        ? t('hud.laser_target')
        : activeGadget === 'dark_matter'
            ? t('hud.joker_target')
            : '';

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
                        <control.Icon size={17} aria-hidden="true" />
                        <span className="qdrop-gadget-name">{name}</span>
                        <span className="qdrop-gadget-count qdrop-number">{count}</span>
                        <kbd className="qdrop-shortcut" aria-hidden="true">{key}</kbd>
                    </button>
                );
            })}
            {hint && <p className="qdrop-gadget-hint" role="status">{hint}</p>}
        </div>
    );
};

export default GadgetDock;
