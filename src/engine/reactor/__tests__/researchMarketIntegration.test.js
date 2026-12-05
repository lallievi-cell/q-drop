import {describe,it,expect} from 'vitest';
import {RELICS_DB} from '../../../utils/constants';
import {buildResearchSnapshot} from '../marketResearch.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {readMarket} from '../market.js';
import {initializeDraft,stageDraft,commitDraft,readDraft,validDraft} from '../saveDraft.js';
import {resolvePhaseTwoEntry} from '../phaseEntry.js';
const configurationId='core_standard:equilibrium',unlockedRelics=RELICS_DB.filter(r=>r.isUnlockable).map(r=>r.id);
const cube=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const command=(db,r,c)=>{
    const p=stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command:c});expect(p.ok,p.error).toBe(true);
    const result=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveEntry:resolvePhaseTwoEntry});expect(result.ok,result.error).toBe(true);return result;
};
function clear(seed,relics=[],unlocks=unlockedRelics){
    const research=buildResearchSnapshot({seed,configurationId,unlockedRelics:unlocks});
    const s=createInitialReactorDraft({runId:'research-test',seed,configurationId,research,relics});
    s.board.nextPiece=10;s.board.maxBlock=10;s.board.blocks=[cube('a',4,0,10),cube('b',4,1,10)];s.encounter.wallet=500;
    const db=storage(),r=command(db,initializeDraft(db,s),{kind:'launch',lane:2,rotation:null});
    return {db,shop:command(db,r,{kind:'extract'})};
}
describe('Real curated market journal',()=>{
    it('freezes batches through buy, sell and reload, replays actual paid ownership, activates only on next phase',()=>{
        const found=new Set();
        for(let i=0;i<80;i++){
            const {db,shop}=clear('market-'+i),offers=readMarket(shop.snapshot).offers;
            const candidate=offers.find(o=>['thermal_core','condensatore','golden_contract','precision_chuck','twin_drop'].includes(o.id));
            if(!candidate||found.has(candidate.id))continue;found.add(candidate.id);
            const before=readMarket(shop.snapshot),bought=command(db,shop,{kind:'buy',id:candidate.id});
            expect(bought.snapshot.encounter).toEqual(shop.snapshot.encounter);expect(bought.snapshot.gadgets).toEqual(shop.snapshot.gadgets);
            expect(readMarket(bought.snapshot).offers.map(o=>o.id)).toEqual(before.offers.filter(o=>o.id!==candidate.id).map(o=>o.id));
            expect(readDraft(db).snapshot).toEqual(bought.snapshot);
            const entered=command(db,bought,{kind:'enter',type:'transit',maintenance:[]});
            expect(entered.snapshot.relics).toContainEqual({id:candidate.id,level:1});expect(validDraft(entered.snapshot)).toBe(true);
            expect(entered.snapshot.history[0].reward).toEqual(shop.snapshot.encounter.reward);
            if(candidate.id==='thermal_core')expect(entered.snapshot.board.fields).toContainEqual({type:'hotzone',r:2,c:2});
            if(candidate.id==='condensatore')expect(entered.snapshot.gadgets.condensatoreLevel).toBe(1);
            const forged=structuredClone(entered.snapshot);forged.research.pool.reverse();expect(validDraft(forged)).toBe(false);
        }
        expect(found.size).toBe(5);
    });
    it('uses the frozen old loadout when selling phase-specific relics and resets the next field/gadget state',()=>{
        const {db,shop}=clear('sale',[{id:'thermal_core',level:3},{id:'condensatore',level:2}]);
        const sold=command(db,shop,{kind:'sell',id:'thermal_core'}),sold2=command(db,sold,{kind:'sell',id:'condensatore'});
        expect(sold2.snapshot.board.fields).toEqual(shop.snapshot.board.fields);expect(sold2.snapshot.gadgets.condensatoreLevel).toBe(2);
        expect(readMarket(sold2.snapshot).wallet).toBe(readMarket(shop.snapshot).wallet);
        const entered=command(db,sold2,{kind:'enter',type:'transit',maintenance:[]});
        expect(entered.snapshot.board.fields).toEqual([]);expect(entered.snapshot.gadgets.condensatoreLevel).toBe(0);
        expect(validDraft(entered.snapshot)).toBe(true);
    });
    it('does not expose locked research in a beginner run or accept a stale sold-upgrade offer',()=>{
        const {db,shop}=clear('beginner',[],[]),market=readMarket(shop.snapshot);
        expect(market.offers.every(o=>!RELICS_DB.find(r=>r.id===o.id).isUnlockable)).toBe(true);
        const locked=RELICS_DB.find(r=>r.isUnlockable&&!market.offers.some(o=>o.id===r.id));
        expect(stageDraft(db,{expectedRaw:shop.raw,expectedRevision:shop.snapshot.revision,command:{kind:'buy',id:locked.id}}).ok).toBe(false);
    });
});
