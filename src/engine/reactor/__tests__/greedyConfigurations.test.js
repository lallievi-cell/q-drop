import {describe,it,expect} from 'vitest';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,validDraft,readDraft} from '../saveDraft.js';
import {resolvePhaseTwoEntry} from '../phaseEntry.js';
import {shopPrice,readMarket,marketOffer,SHOP_CATALOG} from '../market.js';
import {projectReactorRun} from '../runProjection.js';
import {carryLimit,exitCarry} from '../energyLedger.js';
const config=name=>'core_greedy:'+name;
const fresh=(name,relics=[],seed='greedy-test')=>createInitialReactorDraft({runId:'greedy-test',seed,configurationId:config(name),relics});
const cube=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const act=(db,r,command)=>{
    const p=stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});expect(p.ok,p.error).toBe(true);
    const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveEntry:resolvePhaseTwoEntry});expect(done.ok,done.error).toBe(true);return done;
};
function clear(s,wallet){
    s.encounter.wallet=wallet;s.board.nextPiece=10;s.board.maxBlock=10;s.board.blocks=[cube('a',4,0,10),cube('b',4,1,10)];
    const db=storage(),r=act(db,initializeDraft(db,s),{kind:'launch',lane:2,rotation:null});
    return {db,shop:act(db,r,{kind:'extract'})};
}
describe('Greedy V2 economy and real shop receipts',()=>{
    it('uses the approved exact V2 price percentages and two-stage rounding for every pilot offer',()=>{
        for(const [name,newP,upgradeP] of [['merchant',80,80],['investor',85,85],['transmuter',100,65]])for(const [id,{cost}] of Object.entries(SHOP_CATALOG))for(const lv of [1,2,3]){
            const gross=Math.ceil(cost*[0,100,150,220][lv]/100);
            expect(shopPrice(id,lv,config(name))).toBe(Math.ceil(gross*(lv===1?newP:upgradeP)/100));
            expect(shopPrice(id,lv)).toBe(gross);
        }
    });
    it('limits Merchant carry at extraction and next route preview/entry',()=>{
        for(const name of ['merchant','investor','transmuter']){
            const s=fresh(name),{db,shop}=clear(s,0),cap=name==='merchant'?7:8;
            expect(carryLimit(shop.snapshot.encounter.contract.modifiers)).toBe(cap);
            expect(shop.snapshot.encounter.reward.breakdown.carry).toBe(cap);
            expect(exitCarry(1,shop.snapshot.encounter.contract.modifiers)).toBe(0);
            const route=projectReactorRun(shop.snapshot).routeOffers.find(x=>x.type==='transit');
            const entered=act(db,shop,{kind:'enter',type:'transit',maintenance:[]});
            expect(entered.snapshot.encounter.contract.energy.carryIn).toBe(cap);
            expect(entered.snapshot.encounter.energy.start).toBe(route.startEnergy);
            expect(entered.snapshot.encounter.contract.energy.carryUsed).toBe(cap);
        }
    });
    it('credits Investor exactly once on pre-reward wallet with floor and cap25',()=>{
        for(const name of ['merchant','investor','transmuter'])for(const wallet of [0,19,249,250,1000]){
            const {db,shop}=clear(fresh(name),wallet),e=shop.snapshot.encounter,r=e.reward;
            expect(r.breakdown.interest).toBe(name==='investor'?Math.min(25,Math.floor(r.walletBefore/10)):0);
            expect(e.wallet).toBe(r.walletBefore+r.breakdown.gold);
            expect(readDraft(db).snapshot).toEqual(shop.snapshot);
            expect(stageDraft(db,{expectedRaw:shop.raw,expectedRevision:shop.snapshot.revision,command:{kind:'extract'}}).ok).toBe(false);
        }
    });
    it('charges actual configured new and upgrade prices, keeps rerolls undiscounted, and reconciles route wallet',()=>{
        for(const name of ['merchant','investor','transmuter'])for(const level of [0,1,2]){
            const seed='greedy-shop',id=marketOffer(seed,1,0)[0],s=fresh(name,level?[{id,level}]:[],seed);
            const {db,shop}=clear(s,500),before=readMarket(shop.snapshot),price=shopPrice(id,level+1,config(name));
            expect(before.offers.find(x=>x.id===id).price).toBe(price);
            const bought=act(db,shop,{kind:'buy',id});
            expect(bought.snapshot.relics).toContainEqual({id,level:level+1});
            expect(readMarket(bought.snapshot).wallet).toBe(before.wallet-price);
            expect(bought.snapshot.encounter.reward).toEqual(shop.snapshot.encounter.reward);
            const rerolled=act(db,bought,{kind:'reroll'}),projection=projectReactorRun(rerolled.snapshot);
            expect(projection.spentGold).toBe(price+10);
            expect(projection.wallet).toBe(before.wallet-price-10);
            expect(projection.grossGold).toBe(before.wallet);
            const next=act(db,rerolled,{kind:'enter',type:'transit',maintenance:[]});
            expect(next.snapshot.encounter.wallet).toBe(projection.wallet);
            expect(next.snapshot.configurationId).toBe(config(name));
        }
    });
    it('rejects forged Merchant modifier and Investor receipt even if the forged arithmetic is self-consistent',()=>{
        const s=fresh('merchant');s.configurationId=config('transmuter');expect(validDraft(s)).toBe(false);
        const {shop}=clear(fresh('investor'),500),forged=structuredClone(shop.snapshot),e=forged.encounter;
        e.reward.inputs.investor=false;e.wallet-=e.reward.breakdown.interest;e.reward.breakdown.gold-=e.reward.breakdown.interest;e.reward.breakdown.interest=0;
        expect(validDraft(forged)).toBe(false);
    });
});

describe('Restricted resale provenance and wallet reconciliation',()=>{
    it('sells only a real owned normal shop relic, free acquisition yields zero',()=>{
        const id='multiplier',s=fresh('transmuter',[{id,level:3},{id:'precision_chuck',level:1}]);
        const {db,shop}=clear(s,100),before=readMarket(shop.snapshot);
        expect(before.saleOffers).toContainEqual({id,level:3,paid:0,price:0});
        for(const command of [{kind:'sell',id:'precision_chuck'},{kind:'sell',id:'temporal_echo'},{kind:'sell',id,price:1000}]){
            expect(stageDraft(db,{expectedRaw:shop.raw,expectedRevision:shop.snapshot.revision,command}).ok).toBe(false);
        }
        const sold=act(db,shop,{kind:'sell',id});
        expect(sold.snapshot.relics.some(r=>r.id===id)).toBe(false);
        expect(readMarket(sold.snapshot).wallet).toBe(before.wallet);
        expect(stageDraft(db,{expectedRaw:sold.raw,expectedRevision:sold.snapshot.revision,command:{kind:'sell',id}}).ok).toBe(false);
    });
    it('binds paid prices to actual purchases and separates gross gameplay gold, spend and sale across entry',()=>{
        for(const name of ['merchant','investor','transmuter'])for(const level of [0,1,2]){
            const seed='sale-test',id=marketOffer(seed,1,0)[0],s=fresh(name,level?[{id,level}]:[],seed);
            const {db,shop}=clear(s,500),before=readMarket(shop.snapshot),price=shopPrice(id,level+1,config(name));
            const bought=act(db,shop,{kind:'buy',id}),offer=readMarket(bought.snapshot).saleOffers.find(x=>x.id===id);
            expect(offer.paid).toBe(price);expect(offer.price).toBe(Math.min(Math.floor(SHOP_CATALOG[id].cost/2),Math.floor(price/2)));
            const sold=act(db,bought,{kind:'sell',id}),p=projectReactorRun(sold.snapshot);
            expect(p.wallet).toBe(before.wallet-price+offer.price);expect(p.grossGold).toBe(before.wallet);expect(p.spentGold).toBe(price);expect(p.salesGold).toBe(offer.price);
            expect(sold.snapshot.encounter.reward).toEqual(shop.snapshot.encounter.reward);
            expect(stageDraft(db,{expectedRaw:sold.raw,expectedRevision:sold.snapshot.revision,command:{kind:'buy',id}}).ok).toBe(false);
            expect(readDraft(db).snapshot).toEqual(sold.snapshot);
            const entered=act(db,sold,{kind:'enter',type:'transit',maintenance:[]}),q=projectReactorRun(entered.snapshot);
            expect(entered.snapshot.encounter.wallet).toBe(p.wallet);
            expect(q.grossGold).toBe(p.grossGold);expect(q.salesGold).toBe(p.salesGold);
            expect(validDraft(entered.snapshot)).toBe(true);
        }
    });
});
