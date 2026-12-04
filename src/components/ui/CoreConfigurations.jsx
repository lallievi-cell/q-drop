import { Check, Lock } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { useTranslation } from '../../hooks/useTranslation';
import { getCoreConfigurations, canEquipConfiguration, getBaseConfiguration } from '../../engine/coreConfigurations';
import { WEBP_ARTWORK } from '../../utils/artworkRegistry';
import { EntityVisual } from './EntitySvgArtwork';
import MasteryBadge from './MasteryBadge';

export default function CoreConfigurations({coreId}) {
    const {coreMastery,unlockedCores,equippedConfigurations,equipConfiguration,sfx,configurationProgress}=useGame();
    const {t}=useTranslation();
    const equipped=equippedConfigurations?.[coreId] || getBaseConfiguration(coreId)?.id;
    return <div className="qdrop-config-list">
        {getCoreConfigurations(coreId).map(config=>{
            const available=canEquipConfiguration({coreMastery,unlockedCores},config.id);
            const active=available&&equipped===config.id;
            const record=configurationProgress?.records?.[config.id];
            return <article className="qdrop-config-card" data-config={config.id} data-equipped={active} data-unlocked={available} key={config.id}>
                <div className="qdrop-config-art"><EntityVisual id={WEBP_ARTWORK[config.artKey]?config.artKey:coreId}/></div>
                <div className="qdrop-config-copy">
                    <div className="qdrop-config-rank"><MasteryBadge level={config.requiredMastery}/><span>{config.original?t('config.base'):t('config.require',{rank:config.requiredMastery===2?'II':'III'})}</span></div>
                    <h4>{t('config.'+config.name+'.name')}</h4>
                    <p>{t('config.'+config.name+'.desc')}</p>
                    {!config.original&&<div className="qdrop-config-tactics"><strong>{t('config.strategy')}</strong><span>{t('config.'+config.name+'.strategy')}</span><strong>{t('config.tradeoff')}</strong><span>{t('config.'+config.name+'.tradeoff')}</span></div>}
                </div>
                {record&&<dl className="qdrop-config-record"><div><dt>{t('mastery.runs')}</dt><dd>{record.runsStarted}</dd></div><div><dt>{t('mastery.best_phase')}</dt><dd>{record.bestPhase}</dd></div><div><dt>{t('stats.global.best_score')}</dt><dd>{record.bestScore.toLocaleString()}</dd></div></dl>}
                <button type="button" className="qdrop-button qdrop-config-equip" disabled={!available||active} aria-pressed={active} onClick={()=>{equipConfiguration(config.id);sfx.playPowerup?.();}}>
                    {active?<Check size={16}/>:!available?<Lock size={16}/>:null}{t(active?'config.equipped':available?'config.equip':'config.locked')}
                </button>
            </article>;
        })}
        <p className="qdrop-mastery-note">{t('config.note')}</p>
    </div>;
}
