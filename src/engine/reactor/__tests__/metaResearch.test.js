import {describe,it,expect} from 'vitest';
import {RELICS_DB} from '../../../utils/constants';
import {researchGroups,getMetaProject,readMetaResearch,metaProjectState,purchaseMetaResearch,RESEARCH_JOURNAL_KEY} from '../metaResearch.js';
import {RECEIPT_PREFIX} from '../progressionReceipts.js';
import {prepareProfileRun} from '../profileBridge.js';
import {DRAFT_KEY,validDraft} from '../saveDraft.js';
import {createInitialReactorDraft} from '../boardResolver.js';
import {createContract} from '../contract.js';
import {createReactorRuntime} from '../runtime.js';
const configurationId='core_standard:equilibrium';
function db(fragments=10,legacy=[]){
    const m=new Map([['qdrop_meta_save',JSON.stringify({unlockedRelics:legacy})]]);
    if(fragments)m.set(RECEIPT_PREFIX+'earned',JSON.stringify({version:1,runId:'earned',seed:'earned',revision:30,configurationId,outcome:'sector-clear',cleared:3,score:6000,paidLaunches:20,fragments,discoveries:[]}));
    return {get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
}
function serialized(){let tail=Promise.resolve();return {request:(name,options,fn)=>{expect(name).toBe('qdrop-reactor-research-v1');expect(options.mode).toBe('exclusive');const next=tail.then(fn);tail=next.catch(()=>{});return next;}};}
describe('V2 research economy candidate',()=>{
    it('covers all original research nodes and preserves their prerequisite paths with lower candidate prices',()=>{
        const all=researchGroups.flatMap(g=>[...g.nodes,...g.special]);expect(all.map(x=>x.id).sort()).toEqual(RELICS_DB.filter(r=>r.isUnlockable).map(r=>r.id).sort());
        expect(getMetaProject('discount').cost).toBe(2);expect(getMetaProject('architect').requires).toBe('discount');
        for(const x of all)expect(x.cost).toBeGreaterThanOrEqual(2);
    });
    it('buys once, rejects missing prerequisite, preserves V1 and freezes unlocks in later research snapshot',async()=>{
        const s=db(),locks=serialized(),legacy=s.getItem('qdrop_meta_save');
        expect(metaProjectState(readMetaResearch(s),'architect')).toBe('locked');
        expect((await purchaseMetaResearch(s,locks,'architect')).error).toBe('locked');
        const result=await purchaseMetaResearch(s,locks,'discount');expect(result.ok).toBe(true);
        expect(result.state.balance).toBe(8);expect((await purchaseMetaResearch(s,locks,'discount')).replayed).toBe(true);
        const first=prepareProfileRun(s,{seed:'meta-one',configurationId});expect(first.options.research.unlockedRelics).toEqual(['discount']);
        expect((await purchaseMetaResearch(s,locks,'architect')).ok).toBe(true);
        expect(first.options.research.unlockedRelics).toEqual(['discount']);
        expect(prepareProfileRun(s,{seed:'meta-two',configurationId}).options.research.unlockedRelics).toEqual(['architect','discount']);
        expect(s.getItem('qdrop_meta_save')).toBe(legacy);
    });
    it('serializes competing purchases, never spends V1 currency or permits an active draft',async()=>{
        const s=db(10),locks=serialized();
        // Four parallel purchases of first nodes; duplicate still costs once.
        const results=await Promise.all(['discount','discount','recycler','condensatore','permafrost','precision_chuck','survey_tracker'].map(id=>purchaseMetaResearch(s,locks,id)));
        expect(results.filter(x=>x.ok&&x.replayed).length).toBe(1);
        const state=readMetaResearch(s);expect(state.balance).toBeGreaterThanOrEqual(0);expect(state.spent+state.balance).toBe(10);expect(results.some(x=>x.error==='unaffordable')).toBe(true);
        s.setItem(DRAFT_KEY,'active');expect((await purchaseMetaResearch(s,locks,'architect')).error).toBe('active-draft');
        expect((await purchaseMetaResearch(s,null,'architect')).error).toBe('lock-unavailable');
    });
    it('honors inherited prerequisite without repurchase and recovers failed writes',async()=>{
        const s=db(10,['discount']),locks=serialized(),before=s.getItem('qdrop_meta_save'),write=s.setItem;
        expect((await purchaseMetaResearch(s,locks,'discount')).replayed).toBe(true);expect(readMetaResearch(s).balance).toBe(10);
        s.setItem=(k,v)=>{if(k===RESEARCH_JOURNAL_KEY)throw Error('quota');write(k,v);};
        expect((await purchaseMetaResearch(s,locks,'architect')).error).toBe('research-write');expect(readMetaResearch(s).balance).toBe(10);
        s.setItem=write;expect((await purchaseMetaResearch(s,locks,'architect')).ok).toBe(true);
        expect(readMetaResearch(s).journal.purchases[0].legacyPrerequisite).toBe(true);expect(s.getItem('qdrop_meta_save')).toBe(before);
        s.setItem(RESEARCH_JOURNAL_KEY,'{');expect(readMetaResearch(s).ok).toBe(false);expect(prepareProfileRun(s,{seed:'bad',configurationId}).ok).toBe(false);
    });
});

describe('Bounded permanent starting preparation',()=>{
    it('uses the same fragment journal, respects prerequisites and never grants multiple bonuses',async()=>{
        const s=db(),locks=serialized();
        expect((await purchaseMetaResearch(s,locks,'prep_energy_2')).error).toBe('locked');
        expect(prepareProfileRun(s,{seed:'locked',configurationId,preparation:'prep_energy_1'}).error).toBe('preparation-locked');
        for(const id of ['prep_energy_1','prep_energy_2','prep_supply'])expect((await purchaseMetaResearch(s,locks,id)).ok).toBe(true);
        expect(readMetaResearch(s)).toMatchObject({balance:0,unlocks:[],protocols:['prep_energy_1','prep_energy_2','prep_supply']});
        for(const [preparation,energy,gold] of [['none',25,0],['prep_energy_1',26,0],['prep_energy_2',27,0],['prep_supply',25,10]]){
            const args=prepareProfileRun(s,{seed:'prepared',configurationId,preparation});expect(args.ok).toBe(true);
            expect(args.options.research.unlockedRelics).toEqual([]);
            const draft=createInitialReactorDraft({runId:'prep-run',seed:'prepared',...args.options,progressionMode:'random'});
            expect(validDraft(draft)).toBe(true);expect(draft.encounter.energy.start).toBe(energy);expect(draft.encounter.wallet).toBe(gold);
            const mods=draft.encounter.contract.modifiers;
            expect(createContract({phase:2,type:'transit',carryIn:0,modifiers:mods}).energy.start).toBe(createContract({phase:2,type:'transit'}).energy.start);
            if(preparation==='prep_energy_2'){const forged=structuredClone(draft);forged.preparation='none';expect(validDraft(forged)).toBe(false);}
        }
        expect(prepareProfileRun(s,{seed:'bad',configurationId,preparation:['prep_energy_1','prep_supply']}).ok).toBe(false);
    });
    it('never applies a protocol to the restricted comparison pilot or silently accepts an excessive energy boost',()=>{
        expect(()=>createInitialReactorDraft({runId:'invalid-prep',seed:'bad',preparation:'prep_energy_2'})).toThrow();
        expect(()=>createContract({phase:1,type:'transit',modifiers:{initialBoost:3}})).toThrow();
    });
});

describe('Mastery-funded permanent research',()=>{
    it('credits V2 rank entitlements only once, funds actual purchases and never draws from legacy currency',async()=>{
        const s=db(10),locks=serialized(),key=RECEIPT_PREFIX+'earned',old=JSON.parse(s.getItem(key));
        s.setItem(key,JSON.stringify({...old,mastery:{fusions:110,precisionFusions:0,beaconCaptures:0,wallsDestroyed:0,productiveRotations:0,validPurchases:0}}));
        expect(readMetaResearch(s)).toMatchObject({earned:25,balance:25,masteryEarned:15});
        expect((await purchaseMetaResearch(s,locks,'prep_energy_1')).ok).toBe(true);
        expect((await purchaseMetaResearch(s,locks,'prep_energy_2')).ok).toBe(true);
        expect(readMetaResearch(s)).toMatchObject({earned:25,balance:18,masteryEarned:15});
        expect((await purchaseMetaResearch(s,locks,'prep_energy_2')).replayed).toBe(true);
        expect(readMetaResearch(s).balance).toBe(18);
        s.setItem(RECEIPT_PREFIX+'second',JSON.stringify({...old,runId:'second',mastery:{fusions:5,precisionFusions:0,beaconCaptures:0,wallsDestroyed:0,productiveRotations:0,validPurchases:0}}));
        expect(readMetaResearch(s)).toMatchObject({earned:35,balance:28,masteryEarned:15});
    });
});

describe('Permanent logistics branch, exclusive starting capital',()=>{
    it('requires actual paid prerequisites and applies only the selected tier',async()=>{
        const s=db(10),locks=serialized(),legacy=s.getItem('qdrop_meta_save');
        const receipt=JSON.parse(s.getItem(RECEIPT_PREFIX+'earned'));
        for(const runId of ['earned-two','earned-three'])s.setItem(RECEIPT_PREFIX+runId,JSON.stringify({...receipt,runId}));
        expect(readMetaResearch(s).earned).toBe(30);
        const options={runId:'logistics',seed:'logistics',configurationId,progressionMode:'random'};
        const initial=prepareProfileRun(s,{seed:options.seed,configurationId});
        expect(createReactorRuntime(s).initialize({...options,...initial.options,preparation:'prep_supply_3'}).error).toBe('preparation-locked');
        expect((await purchaseMetaResearch(s,locks,'prep_supply_2')).error).toBe('locked');
        expect((await purchaseMetaResearch(s,locks,'prep_supply_3')).error).toBe('locked');
        for(const id of ['prep_supply','prep_supply_2','prep_supply_3'])expect((await purchaseMetaResearch(s,locks,id)).ok).toBe(true);
        expect(readMetaResearch(s)).toMatchObject({spent:21,balance:9,unlocks:[],protocols:['prep_supply','prep_supply_2','prep_supply_3']});
        expect((await purchaseMetaResearch(s,locks,'prep_supply_3')).replayed).toBe(true);
        for(const [preparation,gold] of [['prep_supply',10],['prep_supply_2',40],['prep_supply_3',80]]){
            const args=prepareProfileRun(s,{seed:options.seed,configurationId,preparation});expect(args.ok).toBe(true);
            const started=createReactorRuntime(s).initialize({...options,...args.options});expect(started.ok).toBe(true);
            expect(started.snapshot.encounter.wallet).toBe(gold);expect(started.snapshot.encounter.energy.start).toBe(25);
            expect(createReactorRuntime(s).restore().snapshot).toEqual(started.snapshot);s.removeItem(DRAFT_KEY);
        }
        expect(s.getItem('qdrop_meta_save')).toBe(legacy);expect(readMetaResearch(s).balance).toBe(9);
    });
});

describe('Earned quantum control preparation',()=>{
    it('requires both purchases, excludes bonus energy/gold and binds the ledger to the selected protocol',async()=>{
        const s=db(10),locks=serialized(),receipt=JSON.parse(s.getItem(RECEIPT_PREFIX+'earned'));
        s.setItem(RECEIPT_PREFIX+'control-funds',JSON.stringify({...receipt,runId:'control-funds'}));
        const seed='control-test',base=prepareProfileRun(s,{seed,configurationId});
        expect(createReactorRuntime(s).initialize({runId:'locked-control',seed,...base.options,preparation:'prep_control_2'}).error).toBe('preparation-locked');
        expect((await purchaseMetaResearch(s,locks,'prep_control_2')).error).toBe('locked');
        for(const id of ['prep_control_1','prep_control_2'])expect((await purchaseMetaResearch(s,locks,id)).ok).toBe(true);
        expect(readMetaResearch(s).balance).toBe(8);
        for(const core of ['core_standard:equilibrium','core_caliber:mandrel','core_cartographer:tracker']){
            const args=prepareProfileRun(s,{seed,configurationId:core,preparation:'prep_control_2'});expect(args.ok).toBe(true);
            const r=createReactorRuntime(s).initialize({runId:'control',seed,...args.options,progressionMode:'random'});expect(r.ok).toBe(true);
            expect(r.snapshot.gadgets.controlLevel).toBe(2);expect(r.snapshot.encounter.wallet).toBe(0);
            expect(validDraft({...r.snapshot,preparation:'none'})).toBe(false);
            expect(createReactorRuntime(s).restore().snapshot).toEqual(r.snapshot);s.removeItem(DRAFT_KEY);
        }
    });
});
