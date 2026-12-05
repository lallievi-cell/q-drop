import {describe,it,expect} from 'vitest';
import {RELICS_DB} from '../../../utils/constants';
import {buildResearchSnapshot} from '../marketResearch.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {readMarket,readRareDraft} from '../market.js';
import {projectReactorRun} from '../runProjection.js';
import {PILOT_BOSS_ANOMALIES} from '../anomalyLoadout.js';
import {reactorLanePlan} from '../navigation.js';
import {RARE_RELICS_DB} from '../../../utils/constants';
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

describe('Curated market consolidation and actual boss rare receipts',()=>{
    it('never reshuffles the current batch after a sale, rejects stale upgrades and preserves actual paid value after reroll',()=>{
        let tested=false;
        for(let i=0;i<100&&!tested;i++){
            const seed='upgrade-sale-'+i,{db,shop}=clear(seed,[{id:'multiplier',level:1}]);
            const rerolled=command(db,shop,{kind:'enter',type:'transit',maintenance:[]});
            const s=structuredClone(rerolled.snapshot);s.board.blocks=[cube('a2',4,0,10),cube('b2',4,1,10)];s.board.angle=0;s.board.nextPiece=10;s.board.maxBlock=10;
            const db2=storage(),ready=command(db2,command(db2,initializeDraft(db2,s),{kind:'launch',lane:2,rotation:null}),{kind:'extract'});
            const offer=readMarket(ready.snapshot).offers.find(o=>o.id==='multiplier'&&o.level===2);
            if(!offer)continue;
            const before=readMarket(ready.snapshot),sold=command(db2,ready,{kind:'sell',id:'multiplier'}),after=readMarket(sold.snapshot);
            expect(after.offers.map(({id,level,price})=>({id,level,price}))).toEqual(before.offers.map(({id,level,price})=>({id,level,price})));
            expect(after.offers.find(o=>o.id==='multiplier').available).toBe(false);
            expect(stageDraft(db2,{expectedRaw:sold.raw,expectedRevision:sold.snapshot.revision,command:{kind:'buy',id:'multiplier'}}).ok).toBe(false);
            const reroll=command(db2,sold,{kind:'reroll'}),newOffer=readMarket(reroll.snapshot).offers.find(o=>o.available);
            if(newOffer){
                const bought=command(db2,reroll,{kind:'buy',id:newOffer.id}),sale=readMarket(bought.snapshot).saleOffers.find(o=>o.id===newOffer.id),final=command(db2,bought,{kind:'sell',id:newOffer.id});
                expect(sale.paid).toBe(newOffer.price);expect(sale.price).toBeLessThanOrEqual(Math.floor(newOffer.price/2));
                expect(projectReactorRun(final.snapshot).grossGold).toBe(projectReactorRun(ready.snapshot).grossGold);
                expect(readDraft(db2).raw).toBe(final.raw);
            }
            tested=true;
        }
        expect(tested).toBe(true);
    });
    it('does not sell occupied modular capacity or treat origin-bound rares as normal slots',()=>{
        const owned=['modular_interface','multiplier','recycler','discount','gravity_bounce','combustion_engine'].map(id=>({id,level:1}));
        const {db,shop}=clear('modular-sale',[...owned,{id:'parallax_recall',level:1},{id:'breach_bit',level:1}]);
        expect(readMarket(shop.snapshot).saleOffers.find(x=>x.id==='modular_interface').available).toBe(false);
        for(const id of ['modular_interface','parallax_recall','breach_bit'])expect(stageDraft(db,{expectedRaw:shop.raw,expectedRevision:shop.snapshot.revision,command:{kind:'sell',id}}).ok).toBe(false);
        const a=command(db,shop,{kind:'sell',id:'multiplier'}),b=command(db,a,{kind:'sell',id:'recycler'});
        expect(readMarket(b.snapshot).saleOffers.find(x=>x.id==='modular_interface').available).toBe(true);
        expect(command(db,b,{kind:'sell',id:'modular_interface'}).snapshot.relics).toHaveLength(5);
    });
    it('claims every boss-affinity rare from actual extraction, preserves old gadget ledger, never grants another boss-exclusive rare',()=>{
        const affinity={parallax:['parallax_recall'],gatekeeper:['breach_bit'],kinetic:['time_stasis'],entropic:['entropic_shield'],petrifying:['unstable_core'],photonic:['temporal_echo'],event_horizon:['controlled_paradox'],seismic:['wormhole','big_bang'],mutant:['supernova','ritual_sacrifice']};
        const obtained=new Set();
        for(const anomalyId of PILOT_BOSS_ANOMALIES){
            for(let seedIndex=0;seedIndex<8;seedIndex++){
                const {db,shop}=clear('rare-claim-'+seedIndex);
                const p2=command(db,shop,{kind:'enter',type:'transit',maintenance:[]});
                const high=s=>{const t=structuredClone(s);t.board.blocks=[cube('x',4,0,10),cube('y',4,1,10)];t.board.angle=0;t.board.nextPiece=10;t.board.maxBlock=10;return t;};
                const secondDb=storage(),second=command(secondDb,initializeDraft(secondDb,high(p2.snapshot)),{kind:'launch',lane:2,rotation:null}),ready=command(secondDb,second,{kind:'extract'});
                const boss=command(secondDb,ready,{kind:'enter',type:'boss',anomalyId,maintenance:[]});
                const bossDb=storage(),s=high(boss.snapshot);
                // Pick a legal lane for the real high-value fusion; if gated
                // use adjacent pair aligned along the legal landing row.
                const plan=reactorLanePlan(s.board,s.seed,3,s.relics);
                if(plan.gate===2||anomalyId==='event_horizon'){s.board.blocks=[cube('x',4,2,10),cube('y',4,3,10)];}
                const lane=plan.gate===2||anomalyId==='event_horizon'?4:2;
                const opened=command(bossDb,initializeDraft(bossDb,s),{kind:'launch',lane,rotation:null}),extracted=command(bossDb,opened,{kind:'extract'});
                const draft=readRareDraft(extracted.snapshot),id=draft.offers[0];
                expect(affinity[anomalyId]).toContain(id);
                for(const offer of draft.offers){const meta=RARE_RELICS_DB.find(r=>r.id===offer);expect(!meta.originBoss||meta.originBoss===anomalyId).toBe(true);}
                expect(readRareDraft(readDraft(bossDb).snapshot)).toEqual(draft);
                const claimed=command(bossDb,extracted,{kind:'claim-rare',id});
                expect(claimed.snapshot.relics).toContainEqual({id,level:1});expect(claimed.snapshot.gadgets).toEqual(extracted.snapshot.gadgets);
                expect(claimed.snapshot.encounter).toEqual(extracted.snapshot.encounter);
                expect(readRareDraft(claimed.snapshot)).toEqual({selected:id,offers:[]});expect(validDraft(claimed.snapshot)).toBe(true);
                expect(stageDraft(bossDb,{expectedRaw:claimed.raw,expectedRevision:claimed.snapshot.revision,command:{kind:'claim-rare',id}}).ok).toBe(false);
                obtained.add(id);
                if(affinity[anomalyId].every(x=>obtained.has(x)))break;
            }
        }
        expect([...obtained].sort()).toEqual(RARE_RELICS_DB.map(x=>x.id).sort());
    });
});
