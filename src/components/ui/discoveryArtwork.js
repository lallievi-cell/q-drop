// Generated, transparent WebP emblems take priority over vector fallbacks.
const rendered = import.meta.glob('../../assets/discoveries/*.webp', { eager: true, import: 'default' });
const artwork = import.meta.glob('../../assets/discoveries/*.svg', { eager: true, import: 'default' });
export function discoveryArt(id) {
    return rendered['../../assets/discoveries/' + id + '.webp']
        || artwork['../../assets/discoveries/' + id + '.svg']
        || rendered['../../assets/discoveries/archive.webp'];
}
