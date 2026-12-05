import { useTranslation } from '../../hooks/useTranslation';
import { sectorForPhase,themeForPhase } from '../../engine/atlasCatalog';
import { EntityVisual } from '../ui/EntitySvgArtwork';
import './ExpeditionJump.css';

// A single bounded overlay. It never writes game state, never starts a
// second transition, and is only displayed after a durable route intent.
export default function ExpeditionJump({jump}){
    const {t}=useTranslation();
    const sector=sectorForPhase(jump.phase);
    const destination=t(sector>4?'atlas.sector.deep':'atlas.sector.'+themeForPhase(jump.phase));
    const route=jump.anomalyId?t('anomaly.'+jump.anomalyId+'.short'):t('atlas.route.'+jump.type+'.name');
    return <div className="expedition-jump" data-expedition-jump={jump.id} data-duration={jump.duration} data-sector-theme={themeForPhase(jump.phase)}
        data-animated={jump.animated} style={{'--jump-duration':jump.duration+'ms'}} role="status" aria-live="polite">
        <div className="expedition-jump-field" aria-hidden="true"/>
        {jump.animated&&<div className="expedition-jump-gate" aria-hidden="true"><div/><div/><div/></div>}
        <div className="expedition-jump-title">
            <p>{t('atlas.jumping')} · {t('atlas.sector',{sector:String(sector).padStart(2,'0')})}</p>
            <h2>{destination}</h2>
            <span>{t('ui.phase')} {jump.phase} / {route}</span>
            {jump.anomalyId&&<EntityVisual id={jump.anomalyId} className="expedition-jump-anomaly"/>}
        </div>
    </div>;
}
