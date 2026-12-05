import { useGame } from '../../context/GameContext';
import { mapBoardToVisualCoords } from '../../engine/grid';
import SingularityLens from './SingularityLens';

const SingularityOverlay = ({ showEffects }) => {
    const { singularityActive, boardAngle } = useGame();
    if (!singularityActive || !showEffects) return null;

    const { r, c } = mapBoardToVisualCoords(singularityActive.r, singularityActive.c, boardAngle);
    return <SingularityLens cell={{r,c}}/>;
};

export default SingularityOverlay;
