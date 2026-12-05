import {describe,it,expect} from 'vitest';
import {campaignLayout,CAMPAIGN_LENGTHS,PREFERRED_CAMPAIGN_LENGTH,referenceBoss,referencePreviousBosses,campaignForId,campaignPhase,campaignRoute,campaignBudget,REFERENCE_CAMPAIGN_ID,P14_CAMPAIGN_ID,P16_CAMPAIGN_ID,P14_TARGET_CAMPAIGN_ID,P14_GROWTH_CAMPAIGN_ID,P14_TARGET_PERCENT,P14_FINALE_CAMPAIGN_ID,P14_BALANCE_CAMPAIGN_ID,P14_BALANCE_PERCENT,P14_POWER_CAMPAIGN_ID,batteryRechargeBonus} from '../campaignLayout.js';
import {TARGETS,canonicalBudget,baseGold,pct,ROUTES} from '../rules.js';
import {createContract} from '../contract.js';
import {P14_ATLAS,P14_TARGET_ATLAS,P14_GROWTH_ATLAS,P14_FINALE_ATLAS,P14_BALANCE_ATLAS,P14_POWER_ATLAS,atlasDestinations} from '../atlas.js';
import {buildResearchSnapshot} from '../marketResearch.js';
import {createInitialReactorDraft} from '../boardResolver.js';
import {validDraft} from '../saveDraft.js';
import {createEncounter,validEncounter,settleEncounter,extractEncounter,nextEncounter,nextActionId} from '../encounter.js';
describe('Versioned comparison schedules',()=>{
    it('preserves every existing P12 target, boss, budget and gold anchor',()=>{
        const baseline=campaignLayout(12);expect(baseline.playable).toBe(true);
        expect(baseline.bossPhases).toEqual([3,6,9,12]);
        for(const p of baseline.phases){
            expect(p.target).toBe(TARGETS[p.phase]);expect(p.canonicalEnergy).toBe(canonicalBudget(p.phase));expect(p.baseGold).toBe(baseGold(p.phase));
            expect(referenceBoss(p.phase)).toBe(p.boss);expect(referencePreviousBosses(p.phase)).toEqual([3,6,9,12].filter(x=>x<p.phase));
        }
    });
    it('adds encounters between anchors without shifting early bosses in preferred P14',()=>{
        expect(PREFERRED_CAMPAIGN_LENGTH).toBe(14);
        const plan=campaignLayout(14);expect(plan.bossPhases).toEqual([3,6,10,14]);expect(plan.masteryCheckpoint).toBe(6);
        expect(plan.phases.filter(p=>p.inserted).map(p=>p.phase)).toEqual([9,13]);
        expect(plan.ordinaryShops).toBe(10);expect(plan.playable).toBe(false);
        expect(plan.phases.slice(0,6)).toEqual(campaignLayout(12).phases.slice(0,6));
    });
    it('keeps four unique boss milestones, monotone targets and identical endpoint anchors in all candidates',()=>{
        const base=campaignLayout(12);
        for(const length of CAMPAIGN_LENGTHS){
            const plan=campaignLayout(length);expect(plan.phases.length).toBe(length);expect(plan.rareDrafts).toBe(4);
            expect(plan.phases.filter(p=>!p.inserted).map(p=>p.target)).toEqual(base.phases.map(p=>p.target));
            expect(plan.phases.filter(p=>p.boss).map(p=>[p.target,p.photonicEnergy,p.photonicMultiplier])).toEqual(base.phases.filter(p=>p.boss).map(p=>[p.target,p.photonicEnergy,p.photonicMultiplier]));
            expect(plan.phases.every((p,i)=>!i||p.target>plan.phases[i-1].target)).toBe(true);
        }
        expect(campaignLayout(16).bossPhases).toEqual([4,8,12,16]);expect(campaignLayout(16).masteryCheckpoint).toBe(8);expect(campaignLayout(16).ordinaryShops).toBe(12);
        expect(()=>campaignLayout(15)).toThrow();
    });
});

describe('M6b1 schedule-aware isolated encounter domain',()=>{
    it('keeps reference contract byte shape and all old numeric anchors',()=>{
        for(const phase of campaignLayout(12).phases){
            const types=phase.boss?['boss']:phase.phase===1?['transit']:['transit','shelter','overload','drift',...(phase.phase===4?['quarry']:[])];
            for(const type of types){
                const anomalyId=phase.boss?'photonic':null;
                const c=createContract({phase:phase.phase,type,anomalyId});
                expect(Object.hasOwn(c,'campaignId')).toBe(false);
                expect(c).toEqual(createContract({phase:phase.phase,type,anomalyId,campaignId:REFERENCE_CAMPAIGN_ID}));
                expect(c.target).toBe(pct(TARGETS[phase.phase],ROUTES[type].targetPercent,true));
                expect(c.energy.base).toBe(canonicalBudget(phase.phase,anomalyId));
                expect(c.baseGold).toBe(pct(baseGold(phase.phase),ROUTES[type].baseGoldPercent));
            }
        }
    });
    it('rejects invalid identities, phases, boss positions and quarry positions',()=>{
        for(const id of ['p14','constructor','__proto__',null,14])expect(()=>campaignForId(id)).toThrow();
        for(const phase of [0,15,2.5,'9'])expect(()=>campaignPhase(phase,P14_CAMPAIGN_ID)).toThrow();
        expect(()=>campaignRoute(9,'boss','photonic',P14_CAMPAIGN_ID)).toThrow();
        expect(()=>campaignRoute(10,'transit',null,P14_CAMPAIGN_ID)).toThrow();
        expect(()=>campaignRoute(4,'quarry',null,P16_CAMPAIGN_ID)).toThrow();
        expect(campaignRoute(5,'quarry',null,P16_CAMPAIGN_ID).extraWalls).toBe(2);
        expect(()=>campaignBudget(9,'photonic',P14_CAMPAIGN_ID)).toThrow();
    });
    it.each([P14_CAMPAIGN_ID,P16_CAMPAIGN_ID])('preserves canonical identity, four boss budgets and terminal extraction for %s',campaignId=>{
        const layout=campaignForId(campaignId);
        let encounter=createEncounter({campaignId}),fragments=0;
        for(const row of layout.phases){
            expect(encounter.contract.phase).toBe(row.phase);
            expect(encounter.contract.campaignId).toBe(campaignId);
            expect(encounter.contract.target).toBe(row.target);
            expect(encounter.contract.energy.base).toBe(row.boss?row.photonicEnergy:row.canonicalEnergy);
            expect(encounter.contract.baseGold).toBe(row.baseGold);
            expect(validEncounter(encounter)).toBe(true);
            expect(validEncounter({...encounter,contract:{...encounter.contract,target:row.target+1}})).toBe(false);
            expect(validEncounter({...encounter,contract:{...encounter.contract,campaignId:'invalid'}})).toBe(false);
            // Synthetic domain evidence, deliberately not a board-playthrough.
            encounter=settleEncounter(encounter,{expectedRevision:encounter.revision,actionId:nextActionId(encounter),kind:'opening',score:0,hasLegalEntry:true}).encounter;
            encounter=settleEncounter(encounter,{expectedRevision:encounter.revision,actionId:nextActionId(encounter),kind:'launch',score:row.target,hasLegalEntry:true}).encounter;
            encounter=extractEncounter(encounter,{expectedRevision:encounter.revision});
            fragments+=encounter.reward.breakdown.fragments;
            expect(encounter.status).toBe(row.phase===layout.length?'victory':'shop');
            expect(validEncounter(JSON.parse(JSON.stringify(encounter)))).toBe(true);
            if(row.phase===layout.length){
                expect(()=>nextEncounter(encounter,{expectedRevision:encounter.revision,type:'transit'})).toThrow();
                expect(()=>extractEncounter(encounter,{expectedRevision:encounter.revision})).toThrow();
            }else{
                const next=layout.phases[row.phase];
                encounter=nextEncounter(encounter,{expectedRevision:encounter.revision,type:next.boss?'boss':'transit',anomalyId:next.boss?'photonic':null});
            }
        }
        expect(fragments).toBe(10+5*(layout.length-layout.bossPhases[0]));
    });
});

describe('Immutable P14 target-only experiment',()=>{
    it('changes only the late target curve, preserving initial challenge, budgets, gold and anchors',()=>{
        const base=campaignForId(P14_CAMPAIGN_ID),candidate=campaignForId(P14_TARGET_CAMPAIGN_ID);
        expect(candidate.bossPhases).toEqual(base.bossPhases);
        for(const [i,row] of candidate.phases.entries()){
            expect({...row,target:base.phases[i].target}).toEqual(base.phases[i]);
            expect(row.target).toBe(Math.round(base.phases[i].target*P14_TARGET_PERCENT[i]/100));
            if(i<4)expect(row).toEqual(base.phases[i]);
            if(i)expect(row.target).toBeGreaterThan(candidate.phases[i-1].target);
            const args={phase:row.phase,type:row.boss?'boss':'transit',anomalyId:row.boss?'photonic':null};
            const a=createContract({...args,campaignId:P14_CAMPAIGN_ID}),b=createContract({...args,campaignId:P14_TARGET_CAMPAIGN_ID});
            expect({...b,target:a.target,campaignId:a.campaignId}).toEqual(a);
        }
        expect(Object.isFrozen(candidate.phases)).toBe(true);
    });
    it('preserves matched route draws and binds old and candidate saves to different identities',()=>{
        const seed='target-a',configurationId='core_standard:equilibrium',research=buildResearchSnapshot({seed,configurationId});
        const strip=routes=>routes.map(({type,anomalyId,lane})=>({type,anomalyId,lane}));
        for(let phase=2;phase<=14;phase++)expect(strip(atlasDestinations(seed,phase,{mode:P14_TARGET_ATLAS,research}))).toEqual(strip(atlasDestinations(seed,phase,{mode:P14_ATLAS,research})));
        const opts={runId:'target-a',seed,configurationId,research,progressionMode:'random'};
        const a=createInitialReactorDraft({...opts,atlasMode:P14_ATLAS}),b=createInitialReactorDraft({...opts,atlasMode:P14_TARGET_ATLAS});
        expect(validDraft(a)).toBe(true);expect(validDraft(b)).toBe(true);
        expect(a.encounter.contract.campaignId).toBe(P14_CAMPAIGN_ID);expect(b.encounter.contract.campaignId).toBe(P14_TARGET_CAMPAIGN_ID);
        expect(validDraft({...a,atlasMode:P14_TARGET_ATLAS})).toBe(false);expect(validDraft({...b,atlasMode:P14_ATLAS})).toBe(false);
    });
});

describe('Immutable sustained battery contract experiment',()=>{
    it('changes only equipped battery energy after the first boss, with strict capacity',()=>{
        expect(campaignForId(P14_GROWTH_CAMPAIGN_ID)).toEqual(campaignForId(P14_TARGET_CAMPAIGN_ID));
        for(const row of campaignForId(P14_GROWTH_CAMPAIGN_ID).phases)for(const initialBoost of [0,1,2])for(const carryIn of row.phase===1?[0]:[0,4,8]){
            for(const type of row.boss?['boss']:row.phase===1?['transit']:['transit','shelter','overload','drift']){
                for(const anomalyId of row.boss?['photonic','kinetic']:[null]){
                    const args={phase:row.phase,type,anomalyId,carryIn,modifiers:{initialBoost}};
                    const old=createContract({...args,campaignId:P14_TARGET_CAMPAIGN_ID}),candidate=createContract({...args,campaignId:P14_GROWTH_CAMPAIGN_ID});
                    const bonus=row.phase>=4?initialBoost*(anomalyId==='photonic'?1:2):0;
                    expect(candidate.energy.start).toBe(Math.min(48,old.energy.start+bonus));
                    expect(candidate.energy.recharge).toBe(old.energy.recharge+bonus);
                    expect({...candidate,energy:old.energy,campaignId:old.campaignId}).toEqual(old);
                    expect(candidate.energy.maximum).toBeLessThanOrEqual(48);
                }
            }
        }
    });
    it('admits only the explicit new campaign identity without reinterpreting earlier saves',()=>{
        const seed='growth-contract',configurationId='core_standard:equilibrium',research=buildResearchSnapshot({seed,configurationId});
        const opts={runId:'growth-contract',seed,configurationId,research,progressionMode:'random',preparation:'prep_energy_2'};
        const old=createInitialReactorDraft({...opts,atlasMode:P14_TARGET_ATLAS}),candidate=createInitialReactorDraft({...opts,atlasMode:P14_GROWTH_ATLAS});
        expect(validDraft(old)).toBe(true);expect(validDraft(candidate)).toBe(true);
        expect(validDraft({...old,atlasMode:P14_GROWTH_ATLAS})).toBe(false);
        expect(validDraft({...candidate,atlasMode:P14_TARGET_ATLAS})).toBe(false);
        expect(candidate.encounter.energy.start).toBe(27);
    });
});

describe('Late curve B: isolated target-only adjustment',()=>{
    it('keeps the first five encounters identical, preserves all non-target mechanics and has a strictly increasing curve',()=>{
        const base=campaignForId(P14_FINALE_CAMPAIGN_ID),candidate=campaignForId(P14_BALANCE_CAMPAIGN_ID);
        expect(candidate.bossPhases).toEqual([3,6,10,14]);expect(candidate.masteryCheckpoint).toBe(6);
        expect(candidate.phases.map(row=>row.target)).toEqual([1000,2000,3000,4000,6750,10710,17680,30938,38955,45500,68250,108900,120093,143055]);
        for(const row of candidate.phases){
            const old=base.phases[row.phase-1];expect({...row,target:old.target}).toEqual(old);
            expect(row.target).toBe(Math.round(old.target*P14_BALANCE_PERCENT[row.phase-1]/100));
            if(row.phase>1)expect(row.target).toBeGreaterThan(candidate.phases[row.phase-2].target);
            for(const type of row.boss?['boss']:row.phase===1?['transit']:['transit','shelter','overload','drift'])for(const anomalyId of row.boss?['kinetic','photonic']:[null]){
                const args={phase:row.phase,type,anomalyId,modifiers:{initialBoost:2}};
                const a=createContract({...args,campaignId:P14_FINALE_CAMPAIGN_ID}),b=createContract({...args,campaignId:P14_BALANCE_CAMPAIGN_ID});
                expect({...b,target:a.target,campaignId:a.campaignId}).toEqual(a);
                if(row.phase<=5)expect(b.target).toBe(a.target);
            }
        }
        const seed='balance-smoke',configurationId='core_standard:equilibrium',research=buildResearchSnapshot({seed,configurationId});
        const opts={runId:'balance-smoke',seed,configurationId,research,progressionMode:'random'};
        const a=createInitialReactorDraft({...opts,atlasMode:P14_FINALE_ATLAS}),b=createInitialReactorDraft({...opts,atlasMode:P14_BALANCE_ATLAS});
        expect(validDraft(a)).toBe(true);expect(validDraft(b)).toBe(true);
        expect(validDraft({...b,atlasMode:P14_FINALE_ATLAS})).toBe(false);
    });
});

describe('Immutable Power C battery curve',()=>{
    it('changes only the equipped battery recharge and capacity, preserving the absolute cap',()=>{
        expect(campaignForId(P14_POWER_CAMPAIGN_ID)).toEqual(campaignForId(P14_BALANCE_CAMPAIGN_ID));
        for(const row of campaignForId(P14_POWER_CAMPAIGN_ID).phases)for(const level of [0,1,2]){
            const phase=row.phase,factor=phase===1?0:phase<=3?1:phase<=6?2:phase<=10?3:4;
            for(const anomalyId of row.boss?['kinetic','photonic']:[null]){
                const photonic=anomalyId==='photonic',args={phase,type:row.boss?'boss':'transit',anomalyId,modifiers:{initialBoost:level}};
                const a=createContract({...args,campaignId:P14_BALANCE_CAMPAIGN_ID}),b=createContract({...args,campaignId:P14_POWER_CAMPAIGN_ID});
                const boost=photonic?Math.floor(level*factor/2):level*factor,old=phase>=4?level*(photonic?1:2):0;
                expect(batteryRechargeBonus(P14_POWER_CAMPAIGN_ID,phase,level,photonic)).toBe(boost);
                expect(b.energy.recharge-a.energy.recharge).toBe(boost-old);
                expect(b.energy.start).toBeGreaterThanOrEqual(a.energy.start);expect(b.energy.maximum).toBeLessThanOrEqual(48);
                expect(b.target).toBe(a.target);expect(b.baseGold).toBe(a.baseGold);expect(b.extraWalls).toBe(a.extraWalls);
                if(level===0)expect(b.energy).toEqual(a.energy);
            }
        }
    });
    it('binds the new identity to its own saved contracts',()=>{
        const seed='power-c-contract',configurationId='core_standard:equilibrium',research=buildResearchSnapshot({seed,configurationId,unlockedRelics:[]});
        const opts={runId:'power-c',seed,configurationId,research,progressionMode:'random',preparation:'prep_energy_2'};
        const a=createInitialReactorDraft({...opts,atlasMode:P14_BALANCE_ATLAS}),b=createInitialReactorDraft({...opts,atlasMode:P14_POWER_ATLAS});
        expect(validDraft(a)).toBe(true);expect(validDraft(b)).toBe(true);
        expect(validDraft({...b,atlasMode:P14_BALANCE_ATLAS})).toBe(false);
    });
});
