import {describe,it,expect} from 'vitest';
import {LEGACY_PROFILE_KEY,projectLegacyProfile,readReactorProfile,prepareProfileRun} from '../profileBridge.js';
import {createInitialReactorDraft} from '../boardResolver.js';
import {createReactorRuntime} from '../runtime.js';
import {validDraft} from '../saveDraft.js';
import {DEFAULT_META} from '../../../utils/storage';
const profile=()=>({...structuredClone(DEFAULT_META),quantumFragments:630,unlockedCores:['core_standard','core_heavy','core_greedy'],
    selectedCore:'core_heavy',equippedConfigurations:{core_heavy:'core_heavy:titan'},unlockedRelics:['thermal_core','recycler','unknown','thermal_core'],discoveredRelics:['mirror','breach_bit'],
    metaUpgrades:{shopSlots:5,startingGoldLevel:3,gadgetSlots:4,relicSlots:7},
    coreMastery:{version:1,cores:{core_heavy:{bestPhase:6,lifetime:{wallsDestroyed:30},tier3:true,claimedRewards:[1,2,3]}},receipts:{}}});
const readOnly=raw=>({getItem:key=>key===LEGACY_PROFILE_KEY?raw:null,setItem:()=>{throw Error('Legacy profile write forbidden');},removeItem:()=>{throw Error('Legacy profile delete forbidden');}});
describe('M3.8 read-only V1 profile bridge',()=>{
    it('recognizes the three free cores, all earned unlocks and rank-III configuration without changing the saved object',()=>{
        const saved=profile(),before=JSON.stringify(saved),p=projectLegacyProfile(saved);
        expect(p.unlockedCores).toEqual(['core_standard','core_caliber','core_cartographer','core_heavy','core_greedy']);
        expect(p.unlockedRelics).toEqual(['recycler','thermal_core']);expect(p.discoveredRelics).toEqual(['breach_bit','mirror','recycler','thermal_core']);
        expect(p.selectedConfiguration).toBe('core_heavy:titan');expect(p.fragments).toBe(630);
        expect(p.legacyUpgrades).toEqual(saved.metaUpgrades);expect(p.configurations).toHaveLength(18);
        expect(p.configurations.filter(c=>c.available).map(c=>c.id)).toContain('core_heavy:titan');
        expect(p.configurations.find(c=>c.id==='core_greedy:transmuter').available).toBe(false);
        expect(p.configurations.find(c=>c.id==='core_chaotic:vortex').lockedCore).toBe(true);
        expect(JSON.stringify(saved)).toBe(before);
    });
    it('builds a frozen research snapshot only from researched relics, never from mere discoveries',()=>{
        const prepared=prepareProfileRun(readOnly(JSON.stringify(profile())),{seed:'profile-test'});
        expect(prepared.ok).toBe(true);expect(prepared.options.configurationId).toBe('core_heavy:titan');
        expect(prepared.options.research.unlockedRelics).toEqual(['recycler','thermal_core']);
        expect(prepared.options.research.pool).not.toContain('mirror');
        const draft=createInitialReactorDraft({runId:'bridge-run',seed:'profile-test',...prepared.options});
        expect(validDraft(draft)).toBe(true);expect(draft.board.blocks).toHaveLength(2);
        expect(draft.relics).toEqual([]);expect(draft.encounter.wallet).toBe(0);
        // Existing upgrades are retained as read-only data, not silently granted.
        expect(draft.gadgets.initial.disruptor).toBe(1);
    });
    it('rejects locked configurations and corrupt/unavailable profiles without replacing their storage',()=>{
        expect(readReactorProfile(readOnly(null)).status).toBe('missing');
        const beginner=prepareProfileRun(readOnly(null),{seed:'new',configurationId:'core_cartographer:tracker'});expect(beginner.ok).toBe(true);
        for(const id of ['core_chaotic:vortex','core_greedy:transmuter','unknown'])expect(prepareProfileRun(readOnly(JSON.stringify(profile())),{seed:'locked',configurationId:id}).error).toBe('configuration-locked');
        for(const raw of ['{','null','[]','{"unlockedRelics":7}','{"coreMastery":false}']){
            const db=readOnly(raw);expect(readReactorProfile(db).status).toBe('invalid');expect(prepareProfileRun(db,{seed:'bad'}).error).toBe('profile-unavailable');
        }
        expect(readReactorProfile({getItem:()=>{throw Error('blocked');}}).status).toBe('unavailable');
    });
    it('does not reselect or reroll a saved run when the legacy profile later changes',()=>{
        const m=new Map([[LEGACY_PROFILE_KEY,JSON.stringify(profile())],['qdrop_active_run','original-run-raw'],['qdrop_stats_save','original-stats-raw']]);
        const db={getItem:k=>m.get(k)??null,setItem:(k,v)=>{if(!k.startsWith('qdrop_reactor_'))throw Error('Legacy mutation');m.set(k,v);}};
        const before=m.get(LEGACY_PROFILE_KEY),prepared=prepareProfileRun(db,{seed:'persisted'});
        const runtime=createReactorRuntime(db),started=runtime.initialize({runId:'frozen-bridge',seed:'persisted',...prepared.options});
        expect(started.ok).toBe(true);expect(m.get(LEGACY_PROFILE_KEY)).toBe(before);
        m.set(LEGACY_PROFILE_KEY,JSON.stringify(DEFAULT_META));
        const restored=createReactorRuntime(db).restore();expect(restored.ok).toBe(true);expect(restored.snapshot).toEqual(started.snapshot);
        expect(m.get('qdrop_active_run')).toBe('original-run-raw');expect(m.get('qdrop_stats_save')).toBe('original-stats-raw');expect(m.get(LEGACY_PROFILE_KEY)).toBe(JSON.stringify(DEFAULT_META));
    });
});
