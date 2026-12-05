import {describe,it,expect} from 'vitest';
import {RELICS_DB,RARE_RELICS_DB} from '../../../utils/constants';
import {admittedRelicIds} from '../coverage.js';
import {buildResearchSnapshot,validResearchSnapshot,researchPrice,researchOffer,researchRareDraft,MARKET_NORMAL_IDS,MARKET_RARE_IDS} from '../marketResearch.js';
const configurationId='core_standard:equilibrium',unlockedRelics=RELICS_DB.filter(r=>r.isUnlockable).map(r=>r.id);
describe('Full-catalog research and seeded acquisition foundation',()=>{
    it('classifies all 58 supported original relics exactly once, including the two origin-bound rares',()=>{
        expect(MARKET_NORMAL_IDS).toHaveLength(47);expect(MARKET_RARE_IDS).toHaveLength(11);
        expect([...MARKET_NORMAL_IDS,...MARKET_RARE_IDS].sort()).toEqual([...admittedRelicIds].sort());
        expect(MARKET_RARE_IDS).toEqual(expect.arrayContaining(['parallax_recall','breach_bit']));
    });
    it('keeps research unlocks immutable, excludes locked relics and never exceeds tier quotas',()=>{
        for(let i=0;i<60;i++){
            const seed='research-'+i;
            const beginner=buildResearchSnapshot({seed,configurationId}),veteran=buildResearchSnapshot({seed,configurationId,unlockedRelics});
            expect(beginner.pool.every(id=>!RELICS_DB.find(r=>r.id===id).isUnlockable)).toBe(true);
            expect(validResearchSnapshot(veteran,seed,configurationId)).toBe(true);
            expect(veteran.pool).toHaveLength(18);expect(new Set(veteran.pool).size).toBe(18);
            for(const [tier,cap] of [[1,8],[2,6],[3,4]])expect(veteran.pool.filter(id=>RELICS_DB.find(r=>r.id===id).tier===tier)).toHaveLength(cap);
            const forged={...veteran,pool:[...veteran.pool].reverse()};expect(validResearchSnapshot(forged,seed,configurationId)).toBe(false);
        }
        const seed='kit',cart='core_cartographer:tracker';
        const s=buildResearchSnapshot({seed,configurationId:cart,unlockedRelics});expect(s.pool).toEqual(expect.arrayContaining(['survey_tracker','survey_coil']));
        expect(buildResearchSnapshot({seed,configurationId:cart,unlockedRelics:[...unlockedRelics].reverse()})).toEqual(s);
    });
    it('honors future encounter phase, owned level, wallet, slot limit, and V2 discounts without mutating snapshot',()=>{
        for(let i=0;i<30;i++){
            const seed='offers-'+i,research=buildResearchSnapshot({seed,configurationId,unlockedRelics}),before=JSON.stringify(research);
            for(const nextPhase of [2,3,4,6,9,12])for(const rerolls of [0,1,2]){
                const args={seed,configurationId,research,nextPhase,rerolls,relics:[],wallet:0};
                const offers=researchOffer(args);expect(offers).toEqual(researchOffer(args));
                expect(offers.length).toBeLessThanOrEqual(3);
                for(const o of offers){
                    expect(research.pool).toContain(o.id);expect(RELICS_DB.find(r=>r.id===o.id).minPhase??1).toBeLessThanOrEqual(nextPhase);
                    expect(o.level).toBe(1);expect(o.available).toBe(false);
                }
            }
            expect(JSON.stringify(research)).toBe(before);
        }
        expect(researchPrice('multiplier',1,'core_greedy:merchant')).toBe(32);
        expect(researchPrice('multiplier',2,'core_greedy:transmuter')).toBe(39);
        expect(()=>researchPrice('giroscopio',2,configurationId)).toThrow();
    });
    it('drafts anomaly affinity, never another exclusive boss relic, excludes owned and caps rare slots',()=>{
        for(const [anomalyId,affinity] of [['parallax','parallax_recall'],['gatekeeper','breach_bit'],['kinetic','time_stasis'],['photonic','temporal_echo'],['event_horizon','controlled_paradox'],['mutant','supernova']]){
            const args={seed:'rare-audit',phase:3,anomalyId,relics:[]},choices=researchRareDraft(args);
            if(anomalyId!=='mutant')expect(choices[0]).toBe(affinity);
            expect(choices).toEqual(researchRareDraft(args));expect(new Set(choices).size).toBe(choices.length);
            for(const id of choices){const item=RARE_RELICS_DB.find(r=>r.id===id);expect(!item.originBoss||item.originBoss===anomalyId).toBe(true);}
            expect(researchRareDraft({...args,relics:choices.map(id=>({id,level:1}))}).some(id=>choices.includes(id))).toBe(false);
            expect(researchRareDraft({...args,relics:MARKET_RARE_IDS.slice(0,4).map(id=>({id,level:1}))})).toEqual([]);
        }
    });
});
