import coreCaliber from '../assets/art/core_caliber.webp?no-inline';
import coreCartographer from '../assets/art/core_cartographer.webp?no-inline';
import coreStandardWebp from '../assets/art/core_standard.webp?no-inline';
import coreChaotic from '../assets/art/core_chaotic.webp?no-inline';
import coreGreedy from '../assets/art/core_greedy.webp?no-inline';
import coreHeavyWebp from '../assets/art/core_heavy.webp?no-inline';
import supernovaWebp from '../assets/art/supernova.webp';

const relicImages = import.meta.glob('../assets/art/relics/*.webp', { eager: true, import: 'default', query: '?no-inline' });
const configurationImages=import.meta.glob('../assets/art/configurations/*.webp',{eager:true,import:'default',query:'?no-inline'});
const encounterImages = import.meta.glob('../assets/art/encounters/*.webp', { eager: true, import: 'default', query: '?no-inline' });

function byId(images) {
    return Object.fromEntries(Object.entries(images).map(([path, url]) => [path.split('/').pop().replace('.webp', ''), url]));
}

export const RELIC_ARTWORK = byId(relicImages);

export const WEBP_ARTWORK = {
    ...RELIC_ARTWORK,
    ...byId(encounterImages),
    ...byId(configurationImages),
    core_caliber: coreCaliber,
    core_cartographer: coreCartographer,
    core_chaotic: coreChaotic,
    core_greedy: coreGreedy,
    core_standard: coreStandardWebp,
    core_heavy: coreHeavyWebp,
    supernova: supernovaWebp,
};
