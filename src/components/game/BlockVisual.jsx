import { COLORS } from '../../utils/constants';
import { BlockTierGlyph } from './HazardVisual';

export default function BlockVisual({ value, frozen = false, merging = false }) {
    const numbered = value > 0;
    return (
        <>
            <span className={`qdrop-piece-face ${numbered ? 'glossy-block ' + COLORS[value] : ''}`}
                data-value={value} data-merging={merging}>
                {numbered && <span className="qdrop-piece-inscription qdrop-upright">
                    {value >= 6 && <BlockTierGlyph val={value} />}
                    <span>{value}</span>
                </span>}
            </span>
            {frozen && <span className="qdrop-piece-ice" aria-hidden="true" />}
        </>
    );
}
