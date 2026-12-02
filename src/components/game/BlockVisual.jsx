import { COLORS } from '../../utils/constants';
import { BlockTierGlyph } from './HazardVisual';

export default function BlockVisual({ value, frozen = false, merging = false, field }) {
    const numbered = value > 0;
    return (
        <span className="qdrop-piece-unit" data-seated={field ? true : undefined} data-field={field}>
            <span className={`qdrop-piece-face ${numbered ? 'glossy-block ' + COLORS[value] : ''}`}
                data-value={value} data-merging={merging}>
                {value < 0 && <span className="qdrop-wall-hardware qdrop-upright" aria-hidden="true">
                    <span className="qdrop-wall-brace">
                        <span className="qdrop-wall-layers">{Array.from({ length: -value }, (_, layer) => <i key={layer} />)}</span>
                    </span>
                </span>}
                {numbered && <span className="qdrop-piece-inscription qdrop-upright">
                    {value >= 6 && <BlockTierGlyph val={value} />}
                    <span>{value}</span>
                </span>}
            </span>
            {frozen && <span className="qdrop-piece-ice" aria-hidden="true" />}
        </span>
    );
}
