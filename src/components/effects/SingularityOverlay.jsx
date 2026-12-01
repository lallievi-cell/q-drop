import { useGame } from '../../context/GameContext';
import { useTranslation } from '../../hooks/useTranslation';
import { mapBoardToVisualCoords } from '../../engine/grid';
import { GRID_SIZE } from '../../utils/constants';

const SingularityOverlay = ({ showEffects }) => {
    const { singularityActive, phaseScoreMultiplier, boardAngle } = useGame();
    const { t, lang } = useTranslation();
    if (!singularityActive) return null;

    const { r, c } = mapBoardToVisualCoords(singularityActive.r, singularityActive.c, boardAngle);
    return (
        <div className="qdrop-singularity" data-effects={showEffects} data-side={r < 2 ? 'bottom' : 'top'} style={{
            '--origin-x': `${(c + .5) * 100 / GRID_SIZE}%`,
            '--origin-y': `${(r + .5) * 100 / GRID_SIZE}%`,
        }}>
            {showEffects && <span className="qdrop-singularity-lens" aria-hidden="true" />}
            <div className="qdrop-singularity-caption" role="status">
                <div className="qdrop-singularity-label">
                    {t('hud.singularity')} <strong className="qdrop-number">×{phaseScoreMultiplier}</strong>
                </div>
                <span>{t('fx.points', { count: singularityActive.points.toLocaleString(lang) })}</span>
            </div>
        </div>
    );
};

export default SingularityOverlay;
