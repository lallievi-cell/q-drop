import { useGame } from '../../context/GameContext';
import { mapBoardToVisualCoords } from '../../engine/grid';
import { GRID_SIZE } from '../../utils/constants';

const SingularityOverlay = ({ showEffects }) => {
    const { singularityActive, boardAngle } = useGame();
    if (!singularityActive || !showEffects) return null;

    const { r, c } = mapBoardToVisualCoords(singularityActive.r, singularityActive.c, boardAngle);
    return (
        <div className="qdrop-singularity" aria-hidden="true" style={{
            '--origin-x': `${(c + .5) * 100 / GRID_SIZE}%`,
            '--origin-y': `${(r + .5) * 100 / GRID_SIZE}%`,
        }}>
            <span className="qdrop-singularity-lens" />
        </div>
    );
};

export default SingularityOverlay;
