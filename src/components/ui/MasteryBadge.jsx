import rank1 from '../../assets/mastery/rank-1.svg';
import rank2 from '../../assets/mastery/rank-2.svg';
import rank3 from '../../assets/mastery/rank-3.svg';
const ranks = [rank1, rank2, rank3];
export default function MasteryBadge({ level, className = '' }) {
    return <img className={'qdrop-mastery-badge ' + className} data-unearned={level === 0} src={ranks[Math.max(0, Math.min(2, level - 1))]} alt="" draggable={false} />;
}
