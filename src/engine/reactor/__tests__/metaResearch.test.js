import {describe,it,expect} from 'vitest';
import {RELICS_DB} from '../../../utils/constants';
import {researchGroups,getMetaProject,readMetaResearch,metaProjectState,purchaseMetaResearch,RESEARCH_JOURNAL_KEY} from '../metaResearch.js';
import {RECEIPT_PREFIX} from '../progressionReceipts.js';
import {prepareProfileRun} from '../profileBridge.js';
import {DRAFT_KEY} from '../saveDraft.js';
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
