const models = import.meta.glob('../../assets/art/fields/*.webp', { eager: true, import: 'default' });

export function HazardVisual({ type, compact = false }) {
    const field = type === 'portal_a' || type === 'portal_b' ? 'portal' : type;
    const source = models['../../assets/art/fields/' + field + '.webp'];
    if (type === 'ice') return <span className="qdrop-piece-ice" aria-hidden="true" />;
    if (!source) return null;

    return <span className={compact ? 'qdrop-field-contact qdrop-upright' : 'qdrop-field'} data-field={field} aria-hidden="true">
        <img src={source} alt="" draggable={false} />
        {!compact && <i className="qdrop-field-current" />}
        {!compact && field === 'hotzone' && <b className="qdrop-field-factor">×5</b>}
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
