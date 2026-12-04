import { masteryLevel } from './mastery';

export const CORE_RULES_VERSION = 1;
const families = {
    core_standard: ['equilibrium', 'synthesis', 'resonance'],
    core_caliber: ['mandrel', 'frequency', 'compression'],
    core_cartographer: ['tracker', 'geometer', 'explorer'],
    core_heavy: ['demolisher', 'recycler', 'titan'],
    core_chaotic: ['vortex', 'inversion', 'pendulum'],
    core_greedy: ['merchant', 'investor', 'transmuter'],
};
export const CORE_CONFIGURATIONS = Object.freeze(Object.entries(families).flatMap(([coreId, names]) =>
    names.map((name, i) => Object.freeze({
        id: coreId + ':' + name, coreId, name, requiredMastery: [0,2,3][i],
        original: i === 0, rulesVersion: CORE_RULES_VERSION,
        artKey: i === 0 ? coreId : coreId + '_' + name,
    }))));
export const getConfiguration = id => CORE_CONFIGURATIONS.find(config => config.id === id) || null;
export const getBaseConfiguration = coreId => CORE_CONFIGURATIONS.find(config => config.coreId === coreId && config.original) || null;
export const getCoreConfigurations = coreId => CORE_CONFIGURATIONS.filter(config => config.coreId === coreId);
export function canEquipConfiguration(profile, id) {
    const config = getConfiguration(id);
    return Boolean(config && profile?.unlockedCores?.includes(config.coreId)
        && masteryLevel(profile.coreMastery, config.coreId) >= config.requiredMastery);
}
export function normalizeEquippedConfigurations(saved, profile) {
    return Object.fromEntries(Object.keys(families).map(coreId => {
        const requested = Object.hasOwn(saved || {}, coreId) ? saved[coreId] : null;
        const config = getConfiguration(requested);
        return [coreId, config?.coreId === coreId && canEquipConfiguration(profile, requested) ? requested : getBaseConfiguration(coreId).id];
    }));
}
export function createRunLoadout({ coreId, requested, mode = 'random', profile }) {
    const base = getBaseConfiguration(coreId);
    if (!base || !profile?.unlockedCores?.includes(coreId) || !['random','manual','daily','tutorial'].includes(mode)) return null;
    const candidate = getConfiguration(requested);
    const config = ['daily','tutorial'].includes(mode) || candidate?.coreId !== coreId || !canEquipConfiguration(profile, requested) ? base : candidate;
    return Object.freeze({ coreId, configurationId: config.id, rulesVersion: CORE_RULES_VERSION, mode });
}
// A resumed loadout is validated structurally, never re-selected using menu preference.
export function normalizeRunLoadout(saved) {
    const config = getConfiguration(saved?.configurationId);
    if (!config || config.coreId !== saved.coreId || saved.rulesVersion !== CORE_RULES_VERSION
        || !['random','manual','daily','tutorial','legacy'].includes(saved.mode)
        || (['daily','tutorial','legacy'].includes(saved.mode) && !config.original)) return null;
    return Object.freeze({coreId:config.coreId, configurationId:config.id, rulesVersion:CORE_RULES_VERSION,mode:saved.mode});
}
export function legacyRunLoadout(coreId, isDailyRun = false) {
    const config = getBaseConfiguration(coreId);
    return config ? normalizeRunLoadout({coreId,configurationId:config.id,rulesVersion:CORE_RULES_VERSION,mode:isDailyRun?'daily':'legacy'}) : null;
}
