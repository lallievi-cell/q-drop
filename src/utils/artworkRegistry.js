import coreStandardWebp from '../assets/art/core_standard.webp';
import coreHeavyWebp from '../assets/art/core_heavy.webp';
import supernovaWebp from '../assets/art/supernova.webp';

const relicImages = import.meta.glob('../assets/art/relics/*.webp', { eager: true, import: 'default', query: '?no-inline' });
export const RELIC_ARTWORK = Object.fromEntries(Object.entries(relicImages).map(([path, url]) => [
    path.split('/').pop().replace('.webp', ''), url,
]));

export const WEBP_ARTWORK = {
    ...RELIC_ARTWORK,
    core_standard: coreStandardWebp,
    core_heavy: coreHeavyWebp,
    supernova: supernovaWebp,
};
