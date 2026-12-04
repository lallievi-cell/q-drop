import { shuffleArray } from './prng';
import { configurationPrice,resolveCoreRules } from './coreRules';
import { CORE_RESEARCH } from '../utils/constants';

const KNOWN_SYNERGY_PAIRS = {
    mobius_strip: ['diagonal', 'quantum_infuser'],
    diagonal: ['mobius_strip', 'magnet'],
    metronomo: ['superconduttore', 'resonance'],
    superconduttore: ['metronomo', 'cascade_amp'],
    bulldozer: ['sbriciolatore', 'multiplier'],
    sbriciolatore: ['bulldozer', 'multiplier'],
    phoenix: ['supernova', 'apocalypse'],
    supernova: ['phoenix', 'cascade_amp'],
    entanglement: ['controlled_paradox', 'dimensional_pocket'],
    controlled_paradox: ['entanglement', 'giroscopio'],
};

const BOSS_REWARDS = {
    gatekeeper: ['breach_bit'],
    parallax: ['parallax_recall'],
    kinetic: ['time_stasis'],
    entropic: ['entropic_shield'],
    petrifying: ['unstable_core'],
    photonic: ['temporal_echo'],
    event_horizon: ['controlled_paradox'],
    seismic: ['wormhole', 'big_bang'],
    mutant: ['supernova', 'ritual_sacrifice'],
};

export function getLaunchPiece(relics, twinDropCounter, nextPiece, activeGadget) {
    const twin = relics.find(relic => relic.id === 'twin_drop');
    const threshold = twin ? (twin.level >= 2 ? 3 : 5) : 0;
    const ready = threshold > 0 && twinDropCounter + 1 >= threshold && activeGadget !== 'wormhole';
    const value = activeGadget === 'dark_matter' ? 0 : nextPiece;
    const boosted = ready && twin.level === 3 && value > 0 && value < 10;
    return { value: boosted ? value + 1 : value, threshold, ready, boosted };
}

/**
 * Curates the per-run relic pool from unlocked relics (8 T1, 6 T2, 4 T3).
 */
export function buildCuratedRelicPool(relicsDb, unlockedRelics = [], rng = Math.random, core) {
    const unlockedSet = new Set(unlockedRelics);
    const isAvailable = (r) => !r.isUnlockable || unlockedSet.has(r.id);

    const t1 = shuffleArray(relicsDb.filter((r) => r.tier === 1 && isAvailable(r)), rng)
        .slice(0, 8)
        .map((r) => r.id);
    const t2 = shuffleArray(relicsDb.filter((r) => r.tier === 2 && isAvailable(r)), rng)
        .slice(0, 6)
        .map((r) => r.id);
    const t3 = shuffleArray(relicsDb.filter((r) => r.tier === 3 && isAvailable(r)), rng)
        .slice(0, 4)
        .map((r) => r.id);

    const kit = CORE_RESEARCH[core] || [];
    for (const [index, id] of kit.entries()) {
        const tier = index === 0 ? t1 : t2;
        if (tier.length && !tier.includes(id) && relicsDb.some(r => r.id === id && isAvailable(r))) tier[tier.length - 1] = id;
    }
    return [...t1, ...t2, ...t3];
}

/**
 * Filters and prices shop relics based on pool, phase staggering, owned levels, and core discount.
 */
export function getShopEligibleRelics({
    relicsDb,
    runRelicPool = [],
    activeRelics = [],
    unlockedRelics = [],
    phase = 1,
    selectedCore = 'core_standard',
    configurationId,
}) {
    const poolSet = new Set(runRelicPool);
    const unlockedSet = new Set(unlockedRelics);
    const ownedMap = new Map(activeRelics.map((r) => [r.id, r]));

    return relicsDb
        .filter((r) => poolSet.has(r.id))
        .filter((r) => {
            const owned = ownedMap.get(r.id);
            const currentLevel = owned ? (owned.level || 1) : 0;
            if (currentLevel >= 3) return false;

            const nextLevel = currentLevel + 1;
            const minPhase = r.minPhase || 1;
            const tier = r.tier || 1;

            let offset = (nextLevel - 1) * 3;
            if (tier === 1) {
                offset = nextLevel === 2 ? 2 : (nextLevel === 3 ? 5 : 0);
            }
            return phase >= minPhase + offset;
        })
        .filter((r) => !r.isUnlockable || unlockedSet.has(r.id))
        .map((r) => {
            const owned = ownedMap.get(r.id);
            const currentLevel = owned ? (owned.level || 1) : 0;
            const nextLevel = currentLevel + 1;

            let baseCost = r.cost;
            if (nextLevel === 2) baseCost = Math.ceil(r.cost * 1.5);
            if (nextLevel === 3) baseCost = Math.ceil(r.cost * 2.2);

            const finalCost = configurationId ? configurationPrice(baseCost,nextLevel,resolveCoreRules(selectedCore,configurationId)) : selectedCore === 'core_greedy' ? Math.ceil(baseCost * 0.7) : baseCost;
            return {
                ...r,
                cost: finalCost,
                isUpgrade: Boolean(owned),
                nextLevel,
            };
        });
}

/**
 * Generates a shuffled shop offer list up to slotCount items.
 */
export function generateShopOfferList(params, shopSlots = 3, rng = Math.random) {
    const available = getShopEligibleRelics(params);
    return shuffleArray(available, rng).slice(0, shopSlots);
}

/**
 * Selects a phase anomaly deterministically via RNG.
 */
export function pickPhaseAnomaly(anomaliesDb, rng = Math.random) {
    if (!anomaliesDb || anomaliesDb.length === 0) return null;
    return anomaliesDb[Math.floor(rng() * anomaliesDb.length)];
}

/**
 * Offer a relic from the defeated anomaly and an unrestricted alternative when available.
 */
export function buildRareDraftChoices(rareRelicsDb, activeRelics = [], rng = Math.random, anomalyId) {
    const ownedIds = new Set(activeRelics.map((r) => r.id));
    const available = rareRelicsDb.filter((r) => !ownedIds.has(r.id) && (!r.originBoss || r.originBoss === anomalyId));
    if (available.length === 0) return null;
    const shuffled = shuffleArray(available, rng);
    const affinity = BOSS_REWARDS[anomalyId] || [];
    const bossRelic = shuffled.find(relic => affinity.includes(relic.id));
    if (!bossRelic) return { choices: shuffled.slice(0, 2) };

    const alternative = shuffled.find(relic => relic.id !== bossRelic.id);
    return { choices: alternative ? [bossRelic, alternative] : [bossRelic], bossRelicId: bossRelic.id };
}

/**
 * Computes Overdrive move duration from active relics (0 if not equipped).
 */
export function getOverdriveActivationMoves(activeRelics = []) {
    const overdrive = activeRelics.find((r) => r.id === 'overdrive');
    if (!overdrive) return 0;
    return (overdrive.level || 1) >= 2 ? 5 : 3;
}

/**
 * Determines whether a shop relic has tag overlap or an explicit combo synergy with owned relics.
 */
export function hasRelicSynergy(candidateRelic, activeRelics = []) {
    if (!candidateRelic || candidateRelic.isUpgrade || activeRelics.length === 0) return false;
    const ownedIds = new Set(activeRelics.map((r) => r.id));
    const pairTargets = KNOWN_SYNERGY_PAIRS[candidateRelic.id] || [];
    if (pairTargets.some((id) => ownedIds.has(id))) return true;

    const ownedTags = new Set(activeRelics.flatMap((r) => r.tags || []));
    return (candidateRelic.tags || []).some((tag) => ownedTags.has(tag));
}

/**
 * Computes safe Slingshot center coordinates from a fusion object with bounds fallback.
 */
export function getSlingshotDisplayCoords(fusion) {
    if (fusion?.center && typeof fusion.center.c === 'number' && typeof fusion.center.r === 'number') {
        return { c: fusion.center.c, r: fusion.center.r };
    }
    const first = fusion?.group?.[0];
    if (first && typeof first.c === 'number' && typeof first.r === 'number') {
        return { c: first.c, r: first.r };
    }
    return { c: 2, r: 2 };
}

/**
 * Finds eligible level-1 blocks destroyed by Supernova on combo >= 3 (ignoring relic-spawned ones).
 */
export function getSupernovaTargets(currentBlocks = [], combo = 0, activeRelics = []) {
    if (combo < 3 || !activeRelics.some((r) => r.id === 'supernova')) return [];
    return currentBlocks.filter((b) => b.val === 1 && !b.isDestroyed && !b.isRelicSpawned);
}
