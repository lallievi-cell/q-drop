export const fieldTitleKeys = {
    hotzone: 'rules.h1.title',
    nebula: 'rules.h2.title',
    blackhole: 'rules.h3.title',
    portal: 'rules.h4.title',
    whitehole: 'rules.h5.title',
    corrosive: 'rules.h6.title',
    stasis: 'rules.h7.title',
    prism: 'rules.h8.title',
    repulsor: 'rules.h9.title',
    ice: 'rules.b4.title',
};

export function fieldType(type) {
    return type === 'portal_a' || type === 'portal_b' ? 'portal' : type;
}

// A permanent thermal cell can coincide with the Event Horizon. Keep both readings on its rim.
export function groupFloorFields(hazards = []) {
    const cells = new Map();
    for (const hazard of hazards) {
        const type = fieldType(hazard.type);
        if (!Object.hasOwn(fieldTitleKeys, type)) continue;
        const key = hazard.r + ',' + hazard.c;
        const fields = cells.get(key) || [];
        if (fields.includes(type)) continue;
        if (type === 'blackhole') fields.unshift(type);
        else fields.push(type);
        cells.set(key, fields);
    }
    return cells;
}
