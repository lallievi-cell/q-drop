import { expect, it } from 'vitest';
import { getLanePlan, INITIAL_NAVIGATION, precisionLimit, resolveSignalLanding, restoreNavigation } from '../navigation';
import { findFusions } from '../fusions';
import { getDropVector } from '../grid';
import { getInitialPhaseGadgets } from '../scoring';
import { buildCuratedRelicPool, buildRareDraftChoices } from '../relics';
import { createSeededRng } from '../prng';
import { RELICS_DB, RARE_RELICS_DB } from '../../utils/constants';

const piece = (r,c,val) => ({ id: r + '-' + c, r, c, val });
const options = { blocks: [], boardAngle: 0, activeRelics: [], phase: 3, moveCounter: 0, runSeed: 'QD-LANES' };
const plan = args => getLanePlan({ ...options, ...args });
const signal = args => resolveSignalLanding({ piece: piece(3,2,2), lane: 2, plan: { beacon: 2, cycle: 0, remaining: 1 },
    navigation: INITIAL_NAVIGATION, blocks: [], activeRelics: [], moveCounter: 2, ...args });

it.each([0,90,180,270])('keeps the only usable launch open under angle %i', angle => {
    const blockers = [0,1,3,4].map(lane => {
        const {startR,startC,dr,dc} = getDropVector(angle,lane);
        return piece(startR+dr,startC+dc,-1);
    });
    const data = { boardAngle: angle, blocks: blockers, activeAnomaly: { id: 'gatekeeper' }, selectedCore: 'core_cartographer' };
    expect(plan(data)).toMatchObject({ gate: null, beacon: 2 });
    const open = plan({ ...data, blocks: [] });
    expect(open.gate).not.toBe(open.beacon);
    expect(open.gate).toBe(plan({ ...data, blocks: [], moveCounter: 1 }).gate);
    expect(open.gate).not.toBe(plan({ ...data, blocks: [], moveCounter: 2 }).gate);
});

it('keeps the final non-absorbing lane available and refuses an unreachable beacon', () => {
    const holes = [0,1,2,3].map(c => ({r:2,c,type:'blackhole'}));
    const data = { selectedCore: 'core_cartographer', activeAnomaly: { id: 'gatekeeper' }, gridHazards: holes };
    expect(plan(data).gate).not.toBe(4);
    expect(plan(data).beacon).toBe(4);
    expect(plan({ ...data, gridHazards:[...holes,{r:2,c:4,type:'blackhole'}] }).beacon).toBeNull();
});

it('shortens only an equal group including the recalled cube and honours stasis, ice, Joker and Critical Mass', () => {
    const pair = [piece(4,0,2), piece(4,1,2)];
    const precision = { id: pair[1].id, limit: 3 };
    const f = (blocks=pair, relics=[], hazards=[], p=precision) => findFusions(blocks,'down',relics,hazards,p);
    expect(f()[0]).toMatchObject({ isPrecision: true, val: 2 });
    expect(f(pair,[],[],{ ...precision,id:'other' })).toEqual([]);
    expect(f(pair,[],[{type:'stasis',r:4,c:0}])).toEqual([]);
    const ice = [{...pair[0],isFrozen:true},pair[1]];
    expect(f(ice)).toEqual([]);
    expect(f(ice,[{id:'permafrost'}])).toHaveLength(1);
    expect(f([{...pair[0],val:0},pair[1]])).toEqual([]);
    expect(f(pair,[{id:'critical_mass'}])).toEqual([]);
    expect(f([...pair,piece(4,2,2)],[{id:'critical_mass'}])[0].isPrecision).toBe(true);
    expect(f([...pair,piece(4,2,2)])[0].isPrecision).toBeUndefined();
});

it('promotes only an eligible beacon hit and credits its charge once per window', () => {
    const cube=piece(3,2,2), ice={...piece(3,1,4),isFrozen:true}, diagonal={...piece(2,1,3),isFrozen:true};
    const args={piece:cube,blocks:[ice,diagonal],selectedCore:'core_cartographer',
        activeRelics:[{id:'survey_tracker',level:2},{id:'survey_coil'},{id:'parallax_recall'}],
        navigation:{...INITIAL_NAVIGATION,captures:1}};
    const hit=signal(args);
    expect(hit).toMatchObject({gold:5,refill:true,recall:3,promoted:true,navigation:{captures:2,lastBeacon:0}});
    expect(ice.isFrozen).toBe(false);
    expect(diagonal.isFrozen).toBe(true);
    for(const invalid of [{val:0},{val:2,isDestroyed:true}]) expect(signal({...args,piece:invalid}).captured).toBe(false);
    expect(signal({...args,plan:{beacon:2,cycle:0,claimed:true}}).gold).toBe(0);
});

it('caps Parallax frost at two of its own cubes and protects successful windows', () => {
    const old={...piece(4,0,3),isFrozen:true,parallaxFrost:2}, newer={...piece(4,1,3),isFrozen:true,parallaxFrost:5};
    const other={...piece(3,0,2),isFrozen:true};
    const args={activeAnomaly:{id:'parallax'},lane:0,moveCounter:8,blocks:[old,newer,other]};
    expect(signal({...args,plan:{beacon:2,remaining:2}}).frozen).toBe(false);
    expect(signal({...args,plan:{beacon:2,remaining:1,claimed:true}}).frozen).toBe(false);
    expect(signal(args).frozen).toBe(true);
    expect([old,newer,other].map(b=>b.isFrozen)).toEqual([false,true,true]);
});

it('grants one breach per window only on a surviving numerical contact', () => {
    const args={stop:piece(4,2,-2),activeRelics:[{id:'breach_bit'}]};
    const hit=signal(args);
    expect(hit.wallHit).toBe(true);
    expect(signal({...args,navigation:hit.navigation}).wallHit).toBe(false);
    expect(signal({...args,piece:{val:0}}).wallHit).toBe(false);
    expect(signal({...args,stop:piece(4,2,3)}).wallHit).toBe(false);
});

it('gives both cores their advertised loadout and keeps their relics in the 18-item pool', () => {
    for(const [core,gadget,ids] of [['core_caliber','dark_matter',['precision_chuck','counterweight']],['core_cartographer','disruptor',['survey_tracker','survey_coil']]]) {
        expect(getInitialPhaseGadgets([],core)).toEqual([gadget]);
        for(let seed=1;seed<=40;seed++) {
            const pool=buildCuratedRelicPool(RELICS_DB,RELICS_DB.map(r=>r.id),createSeededRng(seed),core);
            expect(new Set(pool).size).toBe(18);
            expect(pool).toEqual(expect.arrayContaining(ids));
        }
    }
    for (const level of [1,2,3]) {
        expect(precisionLimit('core_caliber',[{id:'precision_chuck',level}])).toBe(3+level);
        expect(precisionLimit('core_standard',[{id:'precision_chuck',level}])).toBe(1+level);
    }
    expect(restoreNavigation({captures:-100,lastBeacon:'2'})).toEqual(INITIAL_NAVIGATION);
});

it('reserves the two signature rewards for their own boss', () => {
    for (const boss of ['parallax','gatekeeper','kinetic']) for(let seed=0;seed<30;seed++) {
        const draft=buildRareDraftChoices(RARE_RELICS_DB,[],createSeededRng(seed),boss);
        expect(draft.choices.every(r=>!r.originBoss || r.originBoss===boss)).toBe(true);
        if(boss!=='kinetic') expect(draft.choices[0].originBoss).toBe(boss);
    }
});
