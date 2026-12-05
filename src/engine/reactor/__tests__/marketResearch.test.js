import {describe,it,expect} from 'vitest';
import {RELICS_DB,RARE_RELICS_DB} from '../../../utils/constants';
import {admittedRelicIds} from '../coverage.js';
import {buildResearchSnapshot,validResearchSnapshot,researchPrice,researchOffer,researchRareDraft,MARKET_NORMAL_IDS,MARKET_RARE_IDS,buildPartners,BUILD_PAIRS,researchNormalLimit,researchCanFit} from '../marketResearch.js';
import {campaignForId,P14_CAMPAIGN_ID,P16_CAMPAIGN_ID,P14_POWER_CAMPAIGN_ID,P14_SYNERGY_CAMPAIGN_ID,P14_ASCENT_CAMPAIGN_ID,batteryRechargeBonus} from '../campaignLayout.js';
import {P14_ATLAS,P16_ATLAS,FULL_ATLAS,P14_SYNERGY_ATLAS,P14_ASCENT_ATLAS} from '../atlas.js';
import {createContract} from '../contract.js';
import {readMarket,readRareDraft,planMarketAction,planRareClaim,replayMarket} from '../market.js';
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


describe('M6b3 schedule-aware acquisition and market ledger (isolated fixtures)',()=>{
    it.each([P14_CAMPAIGN_ID,P16_CAMPAIGN_ID])('matches original offer and rare streams for every original anchor in %s',campaignId=>{
        const layout=campaignForId(campaignId);
        for(let i=0;i<30;i++){
            const seed='market-length-'+i,research=buildResearchSnapshot({seed,configurationId,unlockedRelics});
            const relics=[{id:'multiplier',level:1}];
            for(const row of layout.phases.slice(1)){
                for(const rerolls of [0,1,2]){
                    const args={seed,configurationId,research,nextPhase:row.phase,rerolls,relics,wallet:500,campaignId};
                    const offers=researchOffer(args);
                    expect(offers).toEqual(researchOffer(args));
                    for(const o of offers){
                        const item=RELICS_DB.find(r=>r.id===o.id);
                        const offset=item.tier===1?[0,0,2,5][o.level]:(o.level-1)*3;
                        expect((item.minPhase??1)+offset).toBeLessThanOrEqual(Math.floor(row.anchor));
                    }
                    if(!row.inserted)expect(offers).toEqual(researchOffer({...args,campaignId:undefined,nextPhase:row.anchor}));
                }
                if(row.boss){
                    const args={seed,phase:row.phase,anomalyId:'photonic',relics,campaignId};
                    expect(researchRareDraft(args)).toEqual(researchRareDraft({...args,campaignId:undefined,phase:row.anchor}));
                }else expect(()=>researchRareDraft({seed,phase:row.phase,anomalyId:'photonic',campaignId})).toThrow();
            }
        }
        expect(()=>researchOffer({seed:'x',configurationId,research:buildResearchSnapshot({seed:'x',configurationId}),nextPhase:layout.length+1,campaignId})).toThrow();
    });
    it.each([[P14_CAMPAIGN_ID,P14_ATLAS],[P16_CAMPAIGN_ID,P16_ATLAS],[P14_SYNERGY_CAMPAIGN_ID,P14_SYNERGY_ATLAS],[P14_ASCENT_CAMPAIGN_ID,P14_ASCENT_ATLAS]])('replays all ordinary shops, four actual boss drafts, late purchases and terminal closure in %s',(campaignId,atlasMode)=>{
        const seed='market-length-ledger',layout=campaignForId(campaignId),research=buildResearchSnapshot({seed,configurationId,unlockedRelics});
        const bosses=['parallax','gatekeeper','kinetic','photonic'];
        // Explicit economic fixtures: generated canonical contracts with
        // synthetic extracted wallets; not saved games or board runs.
        const clears=layout.phases.map(row=>({contract:createContract({campaignId,phase:row.phase,type:row.boss?'boss':'transit',anomalyId:row.boss?bosses[row.sectorIndex-1]:null}),wallet:1000,status:row.phase===layout.length?'victory':'shop'}));
        let market=[],relics=[],shops=0,rares=0;
        for(const [i,encounter] of clears.entries()){
            const phase=i+1,row=layout.phases[i],state={seed,configurationId,research,atlasMode,initialRelics:[],relics,market,encounter,history:clears.slice(0,i)};
            if(row.boss){
                expect(readMarket(state)).toBeNull();
                expect(()=>planMarketAction(state,{kind:'reroll'})).toThrow();
                const draft=readRareDraft(state);expect(draft.offers.length).toBeGreaterThan(0);
                const next=planRareClaim(state,{kind:'claim-rare',id:draft.offers[0]});
                expect(readRareDraft({...state,...next})).toEqual({selected:draft.offers[0],offers:[]});
                expect(()=>planRareClaim({...state,...next},{kind:'claim-rare',id:draft.offers[0]})).toThrow();
                ({market,relics}=next);rares++;
            }else{
                expect(readRareDraft(state)).toBeNull();
                expect(()=>planRareClaim(state,{kind:'claim-rare',id:'temporal_echo'})).toThrow();
                const before=readMarket(state),o=before.offers.find(x=>x.available);expect(o).toBeDefined();
                const bought=planMarketAction(state,{kind:'buy',id:o.id}),after=readMarket({...state,...bought});
                expect(after.wallet).toBe(before.wallet-o.price);
                expect(after.offers.map(x=>x.id)).toEqual(before.offers.filter(x=>x.id!==o.id).map(x=>x.id));
                const sale=after.saleOffers.find(x=>x.id===o.id);
                expect(sale.paid).toBe(o.price);expect(sale.price).toBeLessThanOrEqual(Math.floor(o.price/2));
                const sold=planMarketAction({...state,...bought},{kind:'sell',id:o.id});
                const rerolled=planMarketAction({...state,...sold},{kind:'reroll'});
                expect(readMarket({...state,...rerolled}).wallet).toBe(before.wallet-o.price+sale.price-10);
                ({market,relics}=rerolled);shops++;
            }
            const ledger=replayMarket(seed,[],market,clears.slice(0,phase),configurationId,research,campaignId);
            expect(ledger.relics).toEqual(relics);
        }
        expect(shops).toBe(layout.ordinaryShops);expect(rares).toBe(4);
        const ledger=replayMarket(seed,[],market,clears,configurationId,research,campaignId);
        expect(Object.keys(ledger.rareChoices).map(Number)).toEqual(layout.bossPhases);
        expect(ledger.rareChoice).toBe(ledger.rareChoices[layout.bossPhases[0]]);
        expect(relics).toHaveLength(4);expect(new Set(relics.map(r=>r.id)).size).toBe(4);
        expect(ledger.spent[layout.length]).toBe(0);
        expect(ledger.spent[layout.length-1]).toBeGreaterThan(0);
        const final={seed,configurationId,research,atlasMode,initialRelics:[],relics,market,encounter:clears.at(-1),history:clears.slice(0,-1)};
        expect(readRareDraft(final).offers).toEqual([]);expect(readMarket(final)).toBeNull();
        expect(()=>readMarket({...final,atlasMode:FULL_ATLAS})).toThrow();
        expect(()=>replayMarket(seed,[],market,clears,configurationId,research)).toThrow();
        expect(()=>replayMarket(seed,[],market,[{...clears[0],contract:{...clears[0].contract,campaignId:undefined}},...clears.slice(1)],configurationId,research,campaignId)).toThrow();
        expect(()=>replayMarket(seed,[],[...market,{kind:'reroll',phase:layout.length}],clears,configurationId,research,campaignId)).toThrow();
    });
});

describe('Synergy D stock constraints',()=>{
    it('keeps Power C contracts and first empty-build shop unchanged, biases at most one slot',()=>{
        expect(campaignForId(P14_SYNERGY_CAMPAIGN_ID)).toEqual(campaignForId(P14_POWER_CAMPAIGN_ID));
        for(let phase=1;phase<=14;phase++)for(const level of [0,1,2])for(const photonic of [false,true])
            expect(batteryRechargeBonus(P14_SYNERGY_CAMPAIGN_ID,phase,level,photonic)).toBe(batteryRechargeBonus(P14_POWER_CAMPAIGN_ID,phase,level,photonic));
        expect(BUILD_PAIRS.flat().every(id=>MARKET_NORMAL_IDS.includes(id))).toBe(true);
        expect(buildPartners('metronomo',[{id:'superconduttore',level:1}])).toEqual(['superconduttore']);
        expect(buildPartners('superconduttore',[{id:'metronomo',level:1}])).toEqual(['metronomo']);
        let changes=0;
        for(let i=0;i<30;i++){
            const seed='synergy-offer-'+i,research=buildResearchSnapshot({seed,configurationId,unlockedRelics});
            for(const relics of [[],[{id:'metronomo',level:1}],[{id:'bulldozer',level:1},{id:'thermal_core',level:1}]])for(const nextPhase of [2,5,8,11,14])for(const rerolls of [0,1,2]){
                const args={seed,configurationId,research,nextPhase,rerolls,relics,wallet:500};
                const a=researchOffer({...args,campaignId:P14_POWER_CAMPAIGN_ID}),b=researchOffer({...args,campaignId:P14_SYNERGY_CAMPAIGN_ID});
                expect(b.slice(0,2)).toEqual(a.slice(0,2));expect(b.length).toBe(a.length);expect(new Set(b.map(o=>o.id)).size).toBe(b.length);
                expect(b.map(o=>o.id)).toEqual(researchOffer({...args,wallet:0,campaignId:P14_SYNERGY_CAMPAIGN_ID}).map(o=>o.id));
                if(!relics.length)expect(b).toEqual(a);
                if(a[2]?.id!==b[2]?.id){changes++;expect(b[2].level>1||buildPartners(b[2].id,relics).length>0).toBe(true);}
                for(const o of b){
                    const item=RELICS_DB.find(r=>r.id===o.id),offset=item.tier===1?[0,0,2,5][o.level]:(o.level-1)*3;
                    expect(research.pool).toContain(o.id);expect(o.price).toBe(researchPrice(o.id,o.level,configurationId));
                    expect((item.minPhase??1)+offset).toBeLessThanOrEqual(Math.floor(campaignForId(P14_SYNERGY_CAMPAIGN_ID).phases[nextPhase-1].anchor));
                }
            }
        }
        expect(changes).toBeGreaterThan(0);
    });
});

describe('Ascent E earned sector capacity',()=>{
    it('preserves old limits, grants slots only after boss phase and caps Modular Interface stacking',()=>{
        const id=P14_ASCENT_CAMPAIGN_ID,base=[{id:'multiplier',level:1},{id:'metronomo',level:1},{id:'bulldozer',level:1},{id:'combustion_engine',level:1}];
        expect(Array.from({length:14},(_,i)=>researchNormalLimit([],id,i+1))).toEqual([4,4,4,5,5,5,6,6,6,6,7,7,7,7]);
        expect(researchCanFit(base,'magnet',id,3)).toBe(false);expect(researchCanFit(base,'magnet',id,4)).toBe(true);
        expect(researchCanFit(base,'magnet',P14_SYNERGY_CAMPAIGN_ID,14)).toBe(false);
        expect(researchNormalLimit([{id:'modular_interface',level:3}],id,14)).toBe(10);
        expect(researchNormalLimit([{id:'modular_interface',level:3}],P14_SYNERGY_CAMPAIGN_ID,14)).toBe(8);
        expect(researchNormalLimit([{id:'modular_interface',level:1}],id,7)).toBe(8);
    });
});
