import { useEffect, useRef } from 'react';
import { Droplet, Expand, Link2, MoveHorizontal, Orbit, Pause, Shrink, Snowflake, Split } from 'lucide-react';
import { fieldType } from '../../utils/floorFields';

const models = import.meta.glob('../../assets/art/fields/*.webp', { eager: true, import: 'default' });
const marks = { nebula: Orbit, blackhole: Shrink, whitehole: Expand, corrosive: Droplet, stasis: Pause,
    prism: Split, repulsor: MoveHorizontal, portal: Link2, ice: Snowflake };

function FieldMark({ type }) {
    const Icon = marks[type];
    return <span className="qdrop-field-mark" data-field={type}>
        {type === 'hotzone' ? <b className="qdrop-field-factor">×5</b> : Icon && <Icon strokeWidth={2.6} />}
    </span>;
}

export function HazardVisual({ type, fields, covered = false, contactId, animateContact = false, staticPreview = false }) {
    const readings = fields || [fieldType(type)];
    const primary = readings[0];
    const source = models['../../assets/art/fields/' + primary + '.webp'];
    const rim = useRef(null);
    const clamp = useRef(null);
    const previous = useRef(contactId);
    useEffect(() => {
        const arrived = contactId != null && previous.current !== contactId;
        previous.current = contactId;
        if (!arrived || !animateContact) return;
        const light = rim.current?.animate?.([
            { filter: 'brightness(1)' }, { filter: 'brightness(1.85)', offset: 0.28 }, { filter: 'brightness(1)' },
        ], { duration: 280, easing: 'ease-out' });
        const brake = clamp.current?.animate?.([
            { transform: 'scaleX(1.16)', opacity: 0 }, { transform: 'scaleX(.94)', opacity: 1, offset: .24 },
            { transform: 'scaleX(.94)', opacity: .9, offset: .64 }, { transform: 'scaleX(1)', opacity: 0 },
        ], { duration: 520, easing: 'ease-out' });
        return () => { light?.cancel(); brake?.cancel(); };
    }, [contactId, animateContact]);

    if (!source && primary !== 'ice') return null;

    return <span className="qdrop-field" data-field={primary} data-covered={covered} aria-hidden="true">
        <span className="qdrop-floor-inlay">
            {source ? <img src={source} alt="" draggable={false} /> : <i className="qdrop-piece-ice" />}
            {!staticPreview && <i className="qdrop-field-current" />}
        </span>
        {!staticPreview && readings.includes('stasis') && <i ref={clamp} className="qdrop-stasis-brake" />}
        <span className="qdrop-floor-rim" ref={rim}>{readings.map(kind => <FieldMark key={kind} type={kind} />)}</span>
    </span>;
}

export const BlockTierGlyph = ({ val }) => {
    switch (val) {
        case 6:
            return (
                <svg viewBox="0 0 16 16" className="w-3 h-3 text-white/90 drop-shadow-sm" fill="currentColor" aria-hidden="true">
                    <path d="M8 1.5l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.3 4.2 13.3l.7-4.3-3.1-3 4.3-.6L8 1.5z" />
                </svg>
            );
        case 7:
            return (
                <svg viewBox="0 0 16 16" className="w-3 h-3 text-white/95 drop-shadow-sm" fill="currentColor" aria-hidden="true">
                    <polygon points="4,2 12,2 15,6 8,14 1,6" />
                </svg>
            );
        case 8:
            return (
                <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 text-amber-200 drop-shadow-sm" fill="currentColor" aria-hidden="true">
                    <path d="M2 12h12v2H2v-2zm0-7l3.5 3L8 3l2.5 5L14 5l-1 6H3L2 5z" />
                </svg>
            );
        case 9:
            return (
                <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 text-yellow-200 drop-shadow-sm" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    <path d="M8 2v12M4 3v4a4 4 0 008 0V3M6 14h4" strokeLinecap="round" />
                </svg>
            );
        case 10:
            return (
                <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 text-slate-900 drop-shadow-sm" fill="currentColor" aria-hidden="true">
                    <path d="M8 1l2 4.5L14.5 8 10 10.5 8 15l-2-4.5L1.5 8 6 5.5 8 1z" />
                </svg>
            );
        default:
            return null;
    }
};
