import { memo, useMemo } from 'react';
import { Aperture, Crosshair, Layers3, Orbit, Zap } from 'lucide-react';
import { mapBoardToVisualCoords } from '../../engine/grid';
import { getBoardImpacts, getBoardReadout } from '../../engine/boardFeedback';
import { useTranslation } from '../../hooks/useTranslation';
import { BLOCK_GLOW, GRID_SIZE } from '../../utils/constants';

const icons = { fusion: Layers3, portal: Orbit, pull: Orbit, laser: Crosshair, blast: Zap, lock: Crosshair };

function cellPosition(c, r) {
    return { left: ((c + .5) * 100 / GRID_SIZE) + '%', top: ((r + .5) * 100 / GRID_SIZE) + '%' };
}

export const BoardImpacts = memo(function BoardImpacts({ bursts }) {
    const impacts = useMemo(() => getBoardImpacts(bursts), [bursts]);
    return <div className="qdrop-impact-layer" aria-hidden="true">
        {impacts.map(({ id, type, event: { c, r, values } }) => {
            if (type === 'portal' && values.toC != null) {
                const dx = values.toC - c;
                const dy = values.toR - r;
                return <div className="qdrop-transit" key={id}>
                    <span className="qdrop-transit-path" style={{
                        ...cellPosition(c, r), width: Math.hypot(dx, dy) * 100 / GRID_SIZE + '%',
                        rotate: Math.atan2(dy, dx) + 'rad',
                    }} />
                    <span className="qdrop-impact" data-effect="portal" style={cellPosition(c, r)} />
                    <span className="qdrop-impact" data-effect="portal" style={cellPosition(values.toC, values.toR)} />
                </div>;
            }
            return <span key={id} className="qdrop-impact" data-effect={type} data-chain={values.combo > 1}
                style={{ ...cellPosition(c, r), '--fusion-color': BLOCK_GLOW[values.value],
                    '--kick-turn': type === 'repulse' ? Math.atan2(values.dx, -values.dy) + 'rad' : undefined }}>
                {type === 'fusion' && <i className="qdrop-fusion-wave" />}
            </span>;
        })}
    </div>;
});

export function BoardReadout({ bursts, boardAngle }) {
    const { t, lang } = useTranslation();
    const item = useMemo(() => getBoardReadout(bursts), [bursts]);
    const amount = useMemo(() => new Intl.NumberFormat(lang), [lang]);
    const { fusionCount = 0, combo = 0, cubes = 0 } = item || {};
    const label = ({ key, values }) => t('fx.' + (key === 'moves' && values.count === 1 ? 'move' : key), values);
    const heading = item && (fusionCount
        ? (fusionCount > 1 ? t('fx.simultaneous', { count: fusionCount }) : t('fx.fusion'))
        : label(item.title));
    const number = fusionCount ? '+' + amount.format(item.points) : '';
    const measure = fusionCount ? (combo > 1 ? t('fx.combo', { count: combo }) : t('fx.cubes', { count: cubes })) : '';
    const Icon = icons[item?.effect] || Aperture;
    const position = item && mapBoardToVisualCoords(item.origin.r, item.origin.c, boardAngle);

    return <>
        <span className="sr-only" role="status" aria-atomic="true">
            {item && [heading, number, measure, ...item.details.map(label)].filter(Boolean).join(', ')}
        </span>
        {item && <div key={item.id} className="qdrop-board-readout" data-side={position.r >= 2 ? 'top' : 'bottom'}
            data-effect={item.effect} data-score={Boolean(fusionCount)} data-chain={combo > 1} aria-hidden="true">
            <div className="qdrop-readout-face">
                <div className="qdrop-readout-title"><Icon aria-hidden="true" /><span>{heading}</span></div>
                {fusionCount > 0 && <div className="qdrop-readout-score"><strong>{number}</strong><span>{measure}</span></div>}
                {item.details.length > 0 && <div className="qdrop-readout-notes">
                    {item.details.slice(0, 2).map(detail => <span key={detail.key}>{label(detail)}</span>)}
                </div>}
            </div>
        </div>}
    </>;
}
