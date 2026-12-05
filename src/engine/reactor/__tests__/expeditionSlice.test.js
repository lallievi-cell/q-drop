import {describe,it,expect} from 'vitest';
import {createReactorRuntime} from '../runtime.js';
import {marketOffer,shopPrice} from '../market.js';
import {PILOT_BOSS_ANOMALIES} from '../anomalyLoadout.js';
import {DRAFT_KEY} from '../saveDraft.js';
import {buildGrid,traceDrop,getDropVector} from '../../grid';
function storage(){
    const m=new Map();let writes=0,failAt=-1;
    return {getItem:k=>m.get(k)??null,setItem:(k,v)=>{writes++;if(writes===failAt)throw Error('quota');m.set(k,v);},failNextCommit:()=>{failAt=writes+2;}};
}
function lane(s){
    const b=s.board,grid=buildGrid(b.blocks),choices=[];
    for(let i=0;i<5;i++){
        const p=traceDrop(grid,getDropVector(b.angle,i));if(!p)continue;
        const same=[[0,1],[0,-1],[1,0],[-1,0]].map(([dr,dc])=>grid[p.r+dr]?.[p.c+dc]).filter(x=>x?.val===b.nextPiece);
        choices.push({i,score:same.length*10+p.cellsTraveled});
    }
    return choices.sort((a,b)=>b.score-a.score||a.i-b.i)[0]?.i;
}
function dispatch(rt,c){
    const r=rt.dispatch(c,rt.read().revision);
    if(!r.ok)throw Error('dispatch '+JSON.stringify(c)+': '+r.error);
    return r.snapshot;
}
function playPhase(rt){
    for(let step=0;step<80;step++){
        const s=rt.read(),e=s.encounter;
        if(['shop','gameover'].includes(e.status))return s;
        if(e.status==='portal'||e.status==='extract')dispatch(rt,{kind:'extract'});
        else if(e.status==='shield')dispatch(rt,{kind:'shield'});
        else dispatch(rt,{kind:'launch',lane:lane(s),rotation:null});
    }
    throw Error('Encounter did not terminate');
}
describe('Natural three-phase expedition and deterministic shop',()=>{
    it('replays a purchase and entry without changing a frozen extraction receipt or double spending',()=>{
        let db,rt;
        for(let i=0;i<100;i++){
            const seed='market-'+i;
            if(!marketOffer(seed,1,0).includes('multiplier'))continue;
            db=storage();rt=createReactorRuntime(db);rt.initialize({runId:'market-test',seed});
            if(playPhase(rt).encounter.status==='shop')break;
        }
        const clear=rt.read(),offer=rt.readMarket();
        expect(clear.encounter.status).toBe('shop');expect(offer.wallet).toBeGreaterThanOrEqual(40);
        expect(offer.offers.find(x=>x.id==='multiplier')).toMatchObject({level:1,price:40,available:true});
        const rev=clear.revision;
        db.failNextCommit();
        expect(rt.dispatch({kind:'buy',id:'multiplier'},rev).error).toBe('storage-write');
        const restored=createReactorRuntime(db),recovery=restored.restore();
        expect(recovery.ok).toBe(true);
        const bought=restored.read();
        expect(bought.encounter).toEqual(clear.encounter);expect(bought.board.rngState).toBe(clear.board.rngState);
        expect(bought.relics).toEqual([{id:'multiplier',level:1}]);
        expect(restored.readMarket().wallet).toBe(clear.encounter.wallet-40);
        expect(restored.project()).toMatchObject({wallet:clear.encounter.wallet-40,grossGold:clear.encounter.wallet,spentGold:40,cleared:1,sliceComplete:false});
        expect(restored.dispatch({kind:'buy',id:'multiplier'},bought.revision).ok).toBe(false);
        expect(restored.dispatch({kind:'buy',id:'slingshot'},bought.revision).ok).toBe(false);
        const entry=dispatch(restored,{kind:'enter',type:'transit',maintenance:[]});
        expect(entry.history[0]).toEqual(clear.encounter);expect(entry.encounter.wallet).toBe(clear.encounter.wallet-40);
        expect(restored.project()).toMatchObject({phase:2,spentGold:40,wallet:entry.encounter.wallet});
        expect(entry.revision).toBe(clear.revision+2);expect(entry.relics).toEqual(bought.relics);
        expect(createReactorRuntime(db).restore().snapshot).toEqual(entry);
        expect(shopPrice('multiplier',2)).toBe(60);expect(shopPrice('multiplier',3)).toBe(88);
    });
    it('runs 60 natural expeditions with shop purchases, three P2 routes and both real boss anomalies',()=>{
        const report={runs:0,p1:0,p2:0,p3:0,bossReached:{kinetic:0,photonic:0},bossCleared:{kinetic:0,photonic:0},purchases:0,spent:0};
        for(let i=0;i<60;i++){
            const db=storage();let rt=createReactorRuntime(db);
            expect(rt.initialize({runId:'natural-'+i,seed:'expedition-'+i}).ok).toBe(true);
            report.runs++;
            for(let p=1;p<=3;p++){
                const end=playPhase(rt),e=end.encounter;
                expect(e.contract.phase).toBe(p);
                if(e.status==='gameover')break;
                report['p'+p]++;
                if(p===3){report.bossCleared[e.contract.anomalyId]++;expect(e.reward.breakdown.fragments).toBe(10);expect(rt.readMarket()).toBeNull();
                    expect(rt.project()).toMatchObject({sliceComplete:true,cleared:3,routeOffers:[]});
                    expect(rt.project().fragments).toBeGreaterThanOrEqual(10);
                    const draft=rt.project().rareDraft;expect(draft.offers).toHaveLength(2);
                    expect(rt.dispatch({kind:'claim-rare',id:'supernova'},end.revision).ok).toBe(false);
                    if(i===1||i===2){
                        const choice=draft.offers[0];db.failNextCommit();
                        expect(rt.dispatch({kind:'claim-rare',id:choice},end.revision).error).toBe('storage-write');
                        rt=createReactorRuntime(db);expect(rt.restore().ok).toBe(true);
                    }else dispatch(rt,{kind:'claim-rare',id:draft.offers[0]});
                    const claimed=rt.read();expect(claimed.encounter).toEqual(e);expect(claimed.board).toEqual(end.board);
                    expect(rt.project().rareDraft).toEqual({selected:draft.offers[0],offers:[]});
                    expect(rt.dispatch({kind:'claim-rare',id:draft.offers[1]},claimed.revision).ok).toBe(false);
                    expect(createReactorRuntime(db).restore().snapshot).toEqual(claimed);break;}
                const choices=rt.readMarket().offers.filter(x=>x.available).sort((a,b)=>a.price-b.price);
                if(choices.length){
                    dispatch(rt,{kind:'buy',id:choices[0].id});report.purchases++;report.spent+=choices[0].price;
                }
                const spent=rt.readMarket().spent;
                const view=rt.project();expect(view.grossGold-view.spentGold).toBe(view.wallet);
                expect(view.routeOffers).toHaveLength(p===1?3:PILOT_BOSS_ANOMALIES.length);
                const command=p===1?{kind:'enter',type:['transit','shelter','overload'][i%3],maintenance:[]}:
                    {kind:'enter',type:'boss',anomalyId:i%2?'kinetic':'photonic',maintenance:[]};
                const next=dispatch(rt,command);
                expect(next.encounter.wallet).toBe(e.wallet-spent);
                expect(next.encounter.contract.energy.carryIn).toBe(e.reward.breakdown.carry);
                if(p===2){
                    report.bossReached[command.anomalyId]++;
                    expect(next.board.rotationRemaining).toBe(command.anomalyId==='kinetic'?2:5);
                    if(command.anomalyId==='photonic')expect(next.encounter.energy.start).toBeLessThanOrEqual(11);
                }
                const raw=db.getItem(DRAFT_KEY);rt=createReactorRuntime(db);
                expect(rt.restore().ok).toBe(true);expect(db.getItem(DRAFT_KEY)).toBe(raw);
            }
        }
        expect(report.runs).toBe(60);expect(report.purchases).toBeGreaterThan(0);
        expect(report.bossReached.kinetic).toBeGreaterThan(0);expect(report.bossReached.photonic).toBeGreaterThan(0);
        expect(report.bossCleared.kinetic).toBeGreaterThan(0);expect(report.bossCleared.photonic).toBeGreaterThan(0);
        console.info('Reactor natural P1-P3 expedition report',JSON.stringify(report));
    },90000);
});
