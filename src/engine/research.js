import { CONSTELLATIONS_DB, CORE_RESEARCH, RELICS_DB } from '../utils/constants';

const projects = new Map();
for (const tree of CONSTELLATIONS_DB) {
    const paths = [tree.nodes, CORE_RESEARCH[tree.specialization] || []];
    for (const ids of paths) {
        ids.forEach((id, index) => {
            projects.set(id, {
                relic: RELICS_DB.find(item => item.id === id),
                tree, requires: ids[index - 1] || null,
                core: ids === tree.nodes ? null : tree.specialization,
            });
        });
    }
}

export function getResearchProject(id) {
    return projects.get(id);
}

export function purchaseResearch(wallet, id) {
    const project = getResearchProject(id);
    if (!project || wallet.unlockedRelics.includes(id)) return wallet;
    const { relic, requires } = project;
    if (wallet.quantumFragments < relic.unlockCost || (requires && !wallet.unlockedRelics.includes(requires))) return wallet;
    return {
        ...wallet,
        quantumFragments: wallet.quantumFragments - relic.unlockCost,
        unlockedRelics: [...wallet.unlockedRelics, id],
        discoveredRelics: wallet.discoveredRelics.includes(id) ? wallet.discoveredRelics : [...wallet.discoveredRelics, id],
    };
}

// These four projects used to be freely available. Honour the catalog and purchases
// of that saved run without granting permanent research to the player's profile.
const formerlyBase = ['precision_chuck', 'counterweight', 'survey_tracker', 'survey_coil'];
export function restoreRunResearch(snapshot) {
    const ids = snapshot.legacyResearch ?? [
        ...(snapshot.runRelicPool || []),
        ...(snapshot.activeRelics || []).map(relic => relic.id),
        ...(snapshot.shopOffer || []).map(relic => relic.id),
    ];
    return formerlyBase.filter(id => ids.includes(id));
}
