import {describe,it,expect} from 'vitest';
import {createEnergy,settleEnergy,validEnergy,validOwnedRefunds,REFUND_SOURCES} from '../energyLedger.js';
import {createSeededRng} from '../../prng';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {resolvePhaseTwoEntry} from '../phaseEntry.js';
import {phaseReset,PHASE_ZERO_COUNTERS,validPhaseBoundary} from '../phaseCounters.js';
import {initializeDraft,stageDraft,commitDraft,readDraft,validDraft} from '../saveDraft.js';
import {marketOffer} from '../market.js';
const fresh=(relics,seed='phase-economy')=>createInitialReactorDraft({runId:'phase-economy',seed,relics});
const cube=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const stage=(db,r,command)=>{const p=stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});expect(p.ok,p.error).toBe(true);return p;};
const commit=(db,p)=>{const r=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveEntry:resolvePhaseTwoEntry});expect(r.ok,r.error).toBe(true);expect(validDraft(r.snapshot)).toBe(true);return r;};
const act=(db,r,c)=>commit(db,stage(db,r,c));
const launch=lane=>({kind:'launch',lane,rotation:null});
describe('Energy ledger ownership and phase boundary audit',()=>{
    it('stress tests mixed refunds with stable ordering, shared caps and conservation',()=>{
        let checked=0;
        const ids=Object.keys(REFUND_SOURCES);
        for(let seed=0;seed<512;seed++){
            const rng=createSeededRng(seed),levels=Object.fromEntries(ids.map(id=>[id,1+Math.floor(rng()*REFUND_SOURCES[id].caps.length)]));
            let e=createEnergy(1+Math.floor(rng()*48));
            for(let step=0;step<24&&e.current>0;step++){
                const kind=step===0?'opening':step%5===0?'gadget':'launch',actionId='a-'+seed+'-'+step,proposals=[];
                for(const id of ids){
                    if(rng()<.5)continue;
                    const level=levels[id],amount=id==='combustion_engine'&&level===3?1+Math.floor(rng()*2):1;
                    proposals.push({sourceId:id,actionId,eventId:'e-'+id,amount,eligible:rng()<.85,level});
                    if(rng()<.2)proposals.push({...proposals.at(-1),eventId:'f-'+id});
                }
                const r=settleEnergy(e,{actionId,kind,proposals}),reverse=settleEnergy(e,{actionId,kind,proposals:[...proposals].reverse()});
                expect(r).toEqual(reverse);
                const accepted=r.records.filter(x=>x.accepted>0),sum=accepted.reduce((n,x)=>n+x.accepted,0);
                expect(sum).toBeLessThanOrEqual(kind==='launch'?2:0);
                expect(new Set(accepted.map(x=>x.sourceId)).size).toBe(accepted.length);
                expect(accepted.filter(x=>REFUND_SOURCES[x.sourceId].group!=='fusion').length).toBeLessThanOrEqual(1);
                expect(r.energy.current).toBe(e.current-Number(kind==='launch')+sum);
                expect(r.energy.used).toBe(e.used+sum);expect(validEnergy(r.energy)).toBe(true);
                expect(validOwnedRefunds(r.energy,ids.map(id=>({id,level:levels[id]})))).toBe(true);
                e=r.energy;checked++;
            }
        }
        expect(checked).toBeGreaterThan(5000);
    });
    it('rejects unowned or over-level historical credits even when the arithmetic balances',()=>{
        const e={...createEnergy(25),spent:4,used:4,current:25,refundBySource:{gravity_bounce:4}};
        expect(validEnergy(e)).toBe(true);
        expect(validOwnedRefunds(e,[])).toBe(false);
        expect(validOwnedRefunds(e,[{id:'gravity_bounce',level:1}])).toBe(false);
        expect(validOwnedRefunds(e,[{id:'gravity_bounce',level:3}])).toBe(true);
        for(const lv of [1,3]){
            const s=fresh([{id:'gravity_bounce',level:lv}]);s.encounter.energy=e;s.board.launchCount=4;
            expect(validDraft(s)).toBe(lv===3);
        }
    });
    it('uses the historical level before a shop upgrade, not the current upgraded level',()=>{
        let seed='upgrade-0',n=0;
        while(!marketOffer(seed,1,0).includes('gravity_bounce'))seed='upgrade-'+(++n);
        const s=fresh([{id:'gravity_bounce',level:1}],seed);s.board.nextPiece=10;s.board.maxBlock=10;
        s.board.blocks=[cube('a',4,0,10),cube('b',4,1,10)];
        // Seed prior honest low-level paid credits, with arithmetic intact.
        s.encounter.energy={...s.encounter.energy,spent:3,used:2,current:s.encounter.energy.start-1,refundBySource:{gravity_bounce:2}};
        s.board.launchCount=3;s.encounter.wallet=200;
        const db=storage(),cleared=act(db,initializeDraft(db,s),launch(2));
        const shop=act(db,cleared,{kind:'extract'}),bought=act(db,shop,{kind:'buy',id:'gravity_bounce'});
        expect(bought.snapshot.relics).toContainEqual({id:'gravity_bounce',level:2});
        const entered=act(db,bought,{kind:'enter',type:'transit',maintenance:[]});
        expect(entered.snapshot.encounter.energy.refundBySource).toEqual({});
        expect(entered.snapshot.history[0].energy.refundBySource).toEqual({gravity_bounce:2});
        const forged=structuredClone(entered.snapshot),old=forged.history[0].energy;
        old.refundBySource.gravity_bounce++;old.used++;old.current++;
        // Keep historical extraction receipt unchanged: it is independently
        // checked as well. The level binding alone must reject this ledger.
        expect(validOwnedRefunds(old,[{id:'gravity_bounce',level:2}])).toBe(true);
        expect(validOwnedRefunds(old,[{id:'gravity_bounce',level:1}])).toBe(false);
        expect(validDraft(forged)).toBe(false);
    });
    it('resets all phase-local counters and preserves actual run progression through extraction',()=>{
        const relics=['gravity_bounce','combustion_engine','dimensional_pocket','survey_tracker','diagonal','scavenger','bulldozer','thermal_core','resonance','mirror','phoenix','apocalypse','overdrive','superconduttore','metronomo','sbriciolatore','phase_tuner','condensatore'].map(id=>({id,level:3}));
        const s=fresh(relics);s.board.nextPiece=10;s.board.maxBlock=10;s.board.runMultiplier=2;s.board.crusherWalls=5;
        s.board.reservedPiece=7;s.board.reservePromoted=true;s.board.blocks=[cube('a',4,0,10),cube('b',4,1,10)];
        const db=storage(),cleared=act(db,initializeDraft(db,s),launch(2));
        const shop=act(db,cleared,{kind:'extract'}),old=shop.snapshot.board;
        const p=stage(db,shop,{kind:'enter',type:'transit',maintenance:[]});
        for(const key of PHASE_ZERO_COUNTERS.filter(k=>k!=='launchCount')){
            const bad=commitDraft(db,{expectedRaw:p.raw,resolveEntry:(snapshot,command,next)=>{
                const r=resolvePhaseTwoEntry(snapshot,command,next);r.board[key]=1;return r;
            }});
            expect(bad.ok,key).toBe(false);expect(readDraft(db).raw).toBe(p.raw);
        }
        const entered=commit(db,p),b=entered.snapshot.board,reset=phaseReset(relics,null);
        expect(b).toMatchObject(reset);
        expect(b).toMatchObject({crusherWalls:old.crusherWalls,runMultiplier:old.runMultiplier,angle:old.angle,reservedPiece:old.reservedPiece,reservePromoted:old.reservePromoted});
        expect(entered.snapshot.gadgets).toMatchObject({charges:{disruptor:3,dark_matter:1},recharges:{tuner:0,condensatore:0,tracker:0},tunerProgress:0});
        expect(entered.snapshot.encounter.energy).toMatchObject({spent:0,used:0,refundBySource:{}});
        expect(validPhaseBoundary(old,{...b,crusherWalls:old.crusherWalls+1},relics,null)).toBe(false);
    });
});
