import { describe,it,expect } from 'vitest';
import { CORE_CONFIGURATIONS, getCoreConfigurations, canEquipConfiguration, normalizeEquippedConfigurations, createRunLoadout, normalizeRunLoadout, legacyRunLoadout } from '../coreConfigurations';
import { resolveCoreRules, getPrecisionRules, applyConfigurationScore, rotationInterval, comboOffset, configurationPrice, phaseInterest,cappedResale } from '../coreRules';
import { emptyCorePhaseState, normalizeCorePhaseState, explorerPromotion, beaconRefund, wallRemovalReward, impactOpportunity, rotationCompletion, initialConfigurationWalls } from '../coreEffects';
import { resolveSignalLanding,INITIAL_NAVIGATION } from '../navigation';
import { getPhaseWallCount } from '../phaseBoard';
import { MASTERY_RULES,emptyMastery } from '../mastery';
const cores=Object.keys(MASTERY_RULES);
const rules=(core,name)=>resolveCoreRules('core_'+core,'core_'+core+':'+name);
function profile(rank) {
    const coreMastery=emptyMastery();
    for(const id of cores) {
        const rule=MASTERY_RULES[id];
        coreMastery.cores[id]={bestPhase:rank>0?3:0,lifetime:{[rule.metric]:rank>=2?rule.target:0},tier3:rank===3,claimedRewards:[]};
    }
    return {unlockedCores:cores,coreMastery};
}
describe('core specializations contract',()=>{
    it('has 18 unique IDs, three per core, no reward-claim dependency',()=>{
        expect(new Set(CORE_CONFIGURATIONS.map(c=>c.id)).size).toBe(18);
        for(const id of cores) {
            const configs=getCoreConfigurations(id);
            expect(configs.map(c=>c.requiredMastery)).toEqual([0,2,3]);
            for(const rank of [0,1,2,3]) expect(configs.map(c=>canEquipConfiguration(profile(rank),c.id))).toEqual([true,rank>=2,rank>=3]);
        }
    });
    it('rejects locked, foreign, malformed and future rules; daily/tutorial use original',()=>{
        const p=profile(2), id='core_caliber', alternative=id+':frequency';
        expect(createRunLoadout({coreId:id,requested:alternative,profile:p}).configurationId).toBe(alternative);
        for(const mode of ['daily','tutorial']) expect(createRunLoadout({coreId:id,requested:alternative,profile:p,mode}).configurationId).toBe(id+':mandrel');
        expect(createRunLoadout({coreId:id,requested:id+':compression',profile:p}).configurationId).toBe(id+':mandrel');
        expect(createRunLoadout({coreId:'__proto__',profile:p})).toBeNull();
        expect(normalizeRunLoadout({...legacyRunLoadout(id),rulesVersion:9})).toBeNull();
        expect(normalizeRunLoadout({...legacyRunLoadout(id),configurationId:alternative})).toBeNull();
        expect(normalizeEquippedConfigurations({[id]:'core_standard:synthesis'},p)[id]).toBe(id+':mandrel');
        expect(canEquipConfiguration({...p,unlockedCores:[]},alternative)).toBe(false);
    });
    it.each([2,3,4,5,6,25])('synthesis group %i',n=>{
        const f={group:Array.from({length:n},()=>({val:2}))};
        const factor=n<4?95:n===4?120:n===5?130:140;
        expect(applyConfigurationScore(1001,rules('standard','synthesis'),f,1,false)).toBe(Math.floor(1001*factor/100));
        for(const flag of ['isSequential','isAssimilation','isPrecision']) expect(applyConfigurationScore(1001,rules('standard','synthesis'),{...f,[flag]:true},1,false)).toBe(1001);
        f.group[0].val=0;
        expect(applyConfigurationScore(1001,rules('standard','synthesis'),f,1,false)).toBe(1001);
    });
    it('resonance uses actual wave, not combo, and inversion only penalizes nonrotation',()=>{
        expect([1,2,3,8].map(w=>applyConfigurationScore(1001,rules('standard','resonance'),{},w,false))).toEqual([950,1301,1501,1501]);
        expect(applyConfigurationScore(1001,rules('chaotic','inversion'),{},1,true)).toBe(1001);
        expect(applyConfigurationScore(1001,rules('chaotic','inversion'),{},1,false)).toBe(950);
    });
    it.each([0,1,2,3])('precision chuck level %i',level=>{
        expect(getPrecisionRules(rules('caliber','frequency'),level)).toEqual({limit:2+level,cooldown:2});
        expect(getPrecisionRules(rules('caliber','mandrel'),level)).toEqual({limit:3+level,cooldown:3});
        expect(getPrecisionRules(rules('caliber','compression'),level)).toEqual({limit:4+level,cooldown:4});
    });
    it('geometer caps refunds and rejects free, full or failed actions',()=>{
        const r=rules('cartographer','geometer');let s=emptyCorePhaseState();
        const e={captured:true,captures:3,spentMoves:1,movesAfter:23,baseMoves:25};
        for(const patch of [{captured:false},{captures:1},{spentMoves:0},{movesAfter:25}]) expect(beaconRefund(s,r,{...e,...patch}).refund).toBe(0);
        for(const captures of [3,6,9]) {const result=beaconRefund(s,r,{...e,captures});expect(result.refund).toBe(captures===9?0:1);s=result.state;}
        expect(s.beaconRefunds).toBe(2);
    });
    it('explorer promotes exactly once in first launch of cycle',()=>{
        const r=rules('cartographer','explorer');
        expect([0,1,2,3,4,5].map(m=>explorerPromotion(r,2,m,false))).toEqual([3,2,2,3,2,2]);
        expect(explorerPromotion(r,2,0,true)).toBe(2);
        expect(explorerPromotion(r,3,0,false)).toBe(3);
        expect(explorerPromotion(r,0,0,false)).toBe(0);
    });
    it('recycler rejects non-action, partial damage and duplicate walls, caps at 36',()=>{
        let s=emptyCorePhaseState();const r=rules('heavy','recycler');
        for(const patch of [{removed:false},{fromAction:false}]) expect(wallRemovalReward(s,r,{id:'a',removed:true,fromAction:true,...patch}).gold).toBe(0);
        const rewards=[];
        for(const id of ['a','a','b','c','d']) {const result=wallRemovalReward(s,r,{id,removed:true,fromAction:true});rewards.push(result.gold);s=result.state;}
        expect(rewards).toEqual([12,0,12,12,0]);expect(s.wallGold).toBe(36);
        expect(initialConfigurationWalls(r)).toMatchObject([{r:4,c:2,val:-1}]);
    });
    it('titan shares breach opportunity and never damages two times on one contact',()=>{
        const r=rules('heavy','titan');const s=emptyCorePhaseState();
        expect(initialConfigurationWalls(r)).toMatchObject([{r:4,c:1,val:-1},{r:4,c:3,val:-1}]);
        expect(impactOpportunity(s,r,{cycle:0,primary:true,validWall:false}).hit).toBe(false);
        const result=impactOpportunity(s,r,{cycle:0,primary:true,validWall:true,breachReady:true});
        expect(result).toMatchObject({hit:true,consumeBreach:true,state:{lastImpactCycle:0}});
        expect(impactOpportunity(result.state,r,{cycle:0,primary:true,validWall:true}).hit).toBe(false);
    });
    it('pendulum alternates and respects time warp and kinetic; refund capped at 3',()=>{
        const r=rules('chaotic','pendulum');let s=emptyCorePhaseState(), intervals=[],refunds=[];
        for(let i=0;i<8;i++) {const interval=rotationInterval(r,[],null,s.intervalIndex);intervals.push(interval.moves);
            const result=rotationCompletion(s,r,{delta:90,productive:true,interval,spentMoves:1,movesAfter:20,baseMoves:25});
            refunds.push(result.refund);s=result.state;}
        expect(intervals).toEqual([2,4,2,4,2,4,2,4]);expect(refunds).toEqual([1,0,1,0,1,0,0,0]);
        for(const anomaly of [null,{id:'kinetic'}]) {const interval=rotationInterval(r,[{id:'time_warp',level:3}],anomaly,0);
            expect(interval.moves).toBe(anomaly?5:8);
            expect(rotationCompletion(emptyCorePhaseState(),r,{delta:90,productive:true,interval,spentMoves:1,movesAfter:20,baseMoves:25}).refund).toBe(0);}
        expect(rotationCompletion(s,r,{delta:0,interval:rotationInterval(r)})).toMatchObject({refund:0,state:{intervalIndex:s.intervalIndex+1}});
        expect(comboOffset(r,false)).toBe(0);expect(comboOffset(r,true)).toBe(2);
    });
    it('economy uses gross level price, interest floor/cap and safe resale',()=>{
        const a=rules('greedy','merchant'),b=rules('greedy','investor'),c=rules('greedy','transmuter');
        expect([100,150,221].map((p,i)=>configurationPrice(p,i+1,a))).toEqual([70,105,155]);
        expect([100,150,221].map((p,i)=>configurationPrice(p,i+1,b))).toEqual([80,120,177]);
        expect([100,150,221].map((p,i)=>configurationPrice(p,i+1,c))).toEqual([100,90,133]);
        expect([0,50,100,233,234,1000].map(g=>phaseInterest(g,b))).toEqual([0,7,15,34,35,35]);
        expect(cappedResale(100,91,c)).toBe(45);expect(cappedResale(100,0,c)).toBe(0);expect(cappedResale(100,0,a)).toBe(100);
    });
    it('connects explorer and geometer to actual signal resolution without extra promotion or laser',()=>{
        for(const [name,relics,moveCounter,expected] of [['explorer',[],0,3],['explorer',[{id:'survey_coil',level:1}],0,3],['explorer',[],1,2],['geometer',[],0,2]]) {
            const piece={id:'p',r:4,c:2,val:2};
            const signal=resolveSignalLanding({piece,lane:2,plan:{beacon:2,claimed:false,cycle:0,remaining:3-moveCounter},
                navigation:{...INITIAL_NAVIGATION,captures:1},blocks:[piece],activeRelics:relics,selectedCore:'core_cartographer',moveCounter,coreRules:rules('cartographer',name)});
            expect(signal.captured).toBe(true);expect(signal.refill).toBe(false);expect(piece.val).toBe(expected);
        }
    });
    it('keeps titan phase-one walls but uses standard later wall count',()=>{
        const r=rules('heavy','titan');
        expect(getPhaseWallCount(4,'core_heavy',null,r)).toBe(2);
        expect(getPhaseWallCount(4,'core_heavy',{id:'petrifying'},r)).toBe(0);
    });
    it('normalizes corrupt phase counters',()=>{
        expect(normalizeCorePhaseState({beaconRefunds:99,wallGold:999,lastImpactCycle:-8,rotationRefunds:-1,destroyedWallIds:['a','a',null]})).toEqual({beaconRefunds:2,wallGold:36,destroyedWallIds:['a'],lastImpactCycle:-1,intervalIndex:0,rotationRefunds:0,interestRewarded:false,interestAmount:0,scoreBonus:0,scorePenalty:0,boostedGroups:0,penalizedGroups:0,configEvents:0});
    });
});
