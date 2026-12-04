const artwork = import.meta.glob('../../assets/discoveries/*.svg', { eager: true, import: 'default' });
export function discoveryArt(id) {
    return artwork['../../assets/discoveries/' + id + '.svg'] || artwork['../../assets/discoveries/archive.svg'];
}
