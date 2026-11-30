import { useGame } from '../../context/GameContext';
import { useTranslation } from '../../hooks/useTranslation';
import { mapBoardToVisualCoords } from '../../engine/grid';
import { GRID_SIZE } from '../../utils/constants';

const SingularityOverlay = ({ showEffects }) => {
    const { singularityActive, phaseScoreMultiplier, boardAngle } = useGame();
    const { t } = useTranslation();
    if (!singularityActive) return null;

    const { r, c } = mapBoardToVisualCoords(singularityActive.r, singularityActive.c, boardAngle);
    return (
        <div className="qdrop-singularity" data-effects={showEffects} style={{
            '--origin-x': `${(c + .5) * 100 / GRID_SIZE}%`,
            '--origin-y': `${(r + .5) * 100 / GRID_SIZE}%`,
        }}>
            {showEffects && <span className="qdrop-singularity-lens" aria-hidden="true" />}
            <div className="qdrop-singularity-label" role="status">
                {t('hud.singularity')} <strong className="qdrop-number">×{phaseScoreMultiplier}</strong>
            </div>
        </div>
    );
};

export default SingularityOverlay;
