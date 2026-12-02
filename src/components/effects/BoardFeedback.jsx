import { memo, useMemo } from 'react';
import { getBoardImpacts, getBoardTransfers } from '../../engine/boardFeedback';
import { BLOCK_GLOW, GRID_SIZE } from '../../utils/constants';
import BlockVisual from '../game/BlockVisual';
import thermalPlume from '../../assets/art/optics/thermal-plume.webp';
import prismFan from '../../assets/art/optics/prism-fan.webp';
import magneticFlux from '../../assets/art/optics/magnetic-flux.webp';
import phoenixWings from '../../assets/art/optics/phoenix-wings.webp';

const opticalArt = { hotzone: thermalPlume, prism: prismFan, magnet: magneticFlux, phoenix: phoenixWings };

function cellPosition(c, r) {
    return { left: ((c + .5) * 100 / GRID_SIZE) + '%', top: ((r + .5) * 100 / GRID_SIZE) + '%' };
}

function Transfer({ type, from, to }) {
    const dx = to.c - from.c;
    const dy = to.r - from.r;
    const start = cellPosition(from.c, from.r);
    return <div className="qdrop-transfer" data-route={type}>
        {(type === 'thermal' || type === 'whitehole') && <span className="qdrop-transfer-source" style={start} />}
        {(dx !== 0 || dy !== 0) && <span className="qdrop-transfer-track" style={{
            ...start, width: Math.hypot(dx, dy) * 100 / GRID_SIZE + '%', rotate: Math.atan2(dy, dx) + 'rad',
        }}><i /></span>}
        {type !== 'thermal' && <span className="qdrop-transfer-receive" style={cellPosition(to.c, to.r)} />}
    </div>;
}

export const BoardImpacts = memo(function BoardImpacts({ bursts, hazards, relics }) {
    const impacts = useMemo(() => getBoardImpacts(bursts), [bursts]);
    const transfers = useMemo(() => getBoardTransfers(bursts), [bursts]);
    const neededArt = useMemo(() => new Set([...hazards.map(h => h.type), ...relics.map(relic => relic.id)]), [hazards, relics]);
    return <div className="qdrop-impact-layer" aria-hidden="true">
        {Object.entries(opticalArt).filter(([id]) => neededArt.has(id)).map(([id, href]) =>
            <link key={id} rel="preload" as="image" href={href} />)}
        {impacts.map(({ id, type, event: { c, r, key, values } }) => {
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
                data-refracting={key === 'refract' && values.to ? true : undefined}
                style={{ ...cellPosition(c, r), '--fusion-color': BLOCK_GLOW[values.value],
                    '--kick-turn': type === 'repulse' ? Math.atan2(values.dx, -values.dy) + 'rad' : undefined }}>
                {type === 'fusion' && <i className="qdrop-fusion-wave" />}
                {key === 'absorb' && values.value != null &&
                    <span className="qdrop-consumed-cube"><BlockVisual value={values.value} /></span>}
            </span>;
        })}
        {transfers.map(transfer => <Transfer key={transfer.id} {...transfer} />)}
    </div>;
});
