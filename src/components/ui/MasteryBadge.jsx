import rank1 from '../../assets/mastery/rank-1.webp';
import rank2 from '../../assets/mastery/rank-2.webp';
import rank3 from '../../assets/mastery/rank-3.webp';
const ranks = [rank1, rank2, rank3];
export default function MasteryBadge({ level, className = '' }) {
    return <img className={'qdrop-mastery-badge ' + className} data-unearned={level === 0} src={ranks[Math.max(0, Math.min(2, level - 1))]} alt="" draggable={false} />;
}
