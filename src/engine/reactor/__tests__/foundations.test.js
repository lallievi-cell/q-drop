import {describe,it,expect} from 'vitest';
import {entryEnergy,exitCarry,createEnergy,settleEnergy,validEnergy,shieldEnergy,REFUND_SOURCES} from '../energyLedger.js';
import {createContract,extractionReward} from '../contract.js';
import {createEncounter,settleEncounter,extractEncounter,nextActionId,settleShield,validEncounter,nextEncounter} from '../encounter.js';

const proposal=(sourceId,actionId,eventId,level,amount=1,eligible=true)=>({sourceId,actionId,eventId,level,amount,eligible});
const act=(s,patch={})=>settleEncounter(s,{expectedRevision:s.revision,actionId:nextActionId(s),kind:s.openingResolved?'launch':'opening',score:s.score,hasLegalEntry:true,...patch}).encounter;
const opened=()=>act(createEncounter());
describe('V2 candidate contract, energy and carry',()=>{
    it('matches GDD examples and does not reset a depleted run to the same budget as a healthy run',()=>{
        expect(entryEnergy({phase:4,type:'transit',carryIn:0}).start).toBe(24);
        expect(entryEnergy({phase:4,type:'shelter',carryIn:0}).start).toBe(27);
        expect(entryEnergy({phase:4,type:'transit',carryIn:6}).start).toBe(30);
        expect(entryEnergy({phase:4,type:'shelter',carryIn:6}).start).toBe(32);
        expect(entryEnergy({phase:2,type:'transit',carryIn:7}).start).toBe(27);
        expect(entryEnergy({phase:2,type:'shelter',carryIn:0}).start).toBe(23);
        expect(entryEnergy({phase:1,type:'transit'}).start).toBe(25);
        expect(entryEnergy({phase:3,type:'boss',anomalyId:'photonic',carryIn:8})).toMatchObject({base:10,recharge:9,carryUsed:2,start:11});
        expect(exitCarry(20)).toBe(8);expect(exitCarry(24,{accumulatorLevel:3,merchant:true})).toBe(10);
        expect(createContract({phase:2,type:'shelter'})).toMatchObject({target:1900,baseGold:22});
        expect(createContract({phase:2,type:'overload'})).toMatchObject({target:2240,baseGold:35});
    });
    it('rejects invalid phase routes, overflow and impossible carry',()=>{
        for(const x of [{phase:0,type:'transit'},{phase:13,type:'transit'},{phase:3,type:'transit'},
            {phase:2,type:'boss',anomalyId:'photonic'},{phase:5,type:'quarry'},{phase:1,type:'transit',carryIn:1},
            {phase:2,type:'transit',carryIn:12},{phase:2,type:'transit',modifiers:{accumulatorLevel:4}}])expect(()=>entryEnergy(x)).toThrow();
    });
    it('settles free-cost proposals only once and limits all refund sources to two units',()=>{
        let e=createEnergy(28);
        e=settleEnergy(e,{kind:'launch',actionId:'a0'}).energy;
        const p=[proposal('recycler','a1','f1',3),proposal('gravity_bounce','a1','b1',3),proposal('temporal_echo','a1','t1',1),proposal('pendulum','a1','r1',1)];
        const a=settleEnergy(e,{kind:'launch',actionId:'a1',proposals:p});
        expect(a.energy).toMatchObject({current:28,spent:2,used:2,refundBySource:{temporal_echo:1,recycler:1}});
        expect(a.records.find(x=>x.sourceId==='gravity_bounce').reason).toBe('cost-already-refunded');
        expect(a.records.find(x=>x.sourceId==='pendulum').accepted).toBe(0);
        expect(settleEnergy(e,{kind:'launch',actionId:'a1',proposals:[...p].reverse()})).toEqual(a);
        expect(e.current).toBe(27);
    });
    it('cannot pay refunds on opening or free gadgets and rejects duplicate events',()=>{
        const e=createEnergy(25),p=proposal('combustion_engine','a','f',3,2);
        for(const kind of ['opening','gadget'])expect(settleEnergy(e,{kind,actionId:'a',proposals:[p]})).toMatchObject({energy:e,records:[{accepted:0,reason:'no-launch'}]});
        expect(()=>settleEnergy(e,{kind:'launch',actionId:'a',proposals:[p,p]})).toThrow();
        expect(()=>settleEnergy(e,{kind:'launch',actionId:'a',proposals:[{...p,actionId:'b'}]})).toThrow();
    });
    it('bounds total paid launches even with maximal stacked refunds and one shield',()=>{
        let e=createEnergy(28),shield=false;
        for(let i=0;i<100;i++){
            if(!e.current){if(shield)break;e=shieldEnergy(e);shield=true;}
            const id='a'+i;
            const proposals=Object.entries(REFUND_SOURCES).map(([sourceId,r])=>proposal(sourceId,id,sourceId,r.caps.length,r.max));
            const r=settleEnergy(e,{kind:'launch',actionId:id,proposals});
            expect(r.records.reduce((n,x)=>n+x.accepted,0)).toBeLessThanOrEqual(2);e=r.energy;
        }
        expect(e.current).toBe(0);expect(e.used).toBe(e.budget);expect(e.spent).toBeLessThanOrEqual(28+9+6);expect(validEnergy(e)).toBe(true);
    });
});
describe('Portal and extraction state machine',()=>{
    it('opens without awarding a clear and extracts only once',()=>{
        const s=act(opened(),{score:1000});
        expect(s.status).toBe('portal');expect(s.wallet).toBe(0);expect(s.reward).toBeNull();
        expect(s.portal.extraTarget).toBe(1400);
        const t=extractEncounter(s,{expectedRevision:s.revision});
        expect(t).toMatchObject({status:'shop',wallet:45,reward:{breakdown:{gold:45,carry:8}}});
        expect(()=>extractEncounter(t,{expectedRevision:t.revision})).toThrow();
        expect(()=>extractEncounter(s,{expectedRevision:s.revision-1})).toThrow();
    });
    it('requires an extra action and a higher threshold after a huge opening cascade',()=>{
        let s=act(opened(),{score:2000});
        expect(s.portal.extraTarget).toBe(2150);expect(s.portal.bonusEarned).toBe(false);
        s=act(s,{score:2149,eventGold:17,eventFragments:1});
        expect(s.portal.bonusEarned).toBe(false);expect(s.eventFragments).toBe(0);
        s=act(s,{score:2150,eventGold:100});
        expect(s.wallet).toBe(20);expect(s.portal.bonusEarned).toBe(true);
        const t=extractEncounter(s,{expectedRevision:s.revision});
        expect(t.reward.breakdown.overrun).toBe(15);expect(t.wallet).toBe(80);
    });
    it('auto extracts after four extra launches or two gadgets, even if a launch was refunded',()=>{
        const s=act(opened(),{score:1000});
        let t=s;
        for(let i=0;i<4;i++)t=act(t,{proposals:[proposal('gravity_bounce',nextActionId(t),'bounce',3)]});
        expect(t.status).toBe('extract');expect(t.portal.launchesUsed).toBe(4);
        expect(()=>act(t)).toThrow();
        t=act(act(s,{kind:'gadget'}),{kind:'gadget'});
        expect(t.status).toBe('extract');expect(t.portal.gadgetsUsed).toBe(2);
    });
    it('success outranks exhaustion and blocked board, shield cannot undo a won phase',()=>{
        let s=opened();for(let i=0;i<24;i++)s=act(s);
        s=act(s,{score:1000,hasLegalEntry:false,shieldAvailable:true});
        expect(s).toMatchObject({status:'extract',shieldUsed:false,energy:{current:0}});
        expect(extractEncounter(s,{expectedRevision:s.revision}).status).toBe('shop');
    });
    it('uses the emergency shield once, no reward for purge and no retry loop',()=>{
        let s=act(opened(),{hasLegalEntry:false,shieldAvailable:true});
        expect(s.status).toBe('shield');expect(s.shieldUsed).toBe(true);
        s=settleShield(s,{expectedRevision:s.revision,hasLegalEntry:true,removed:2});
        expect(s.status).toBe('playing');expect(s.wallet).toBe(0);
        s=act(s,{hasLegalEntry:false,shieldAvailable:true});
        expect(s.status).toBe('gameover');
    });
    it('validates reward breakdown and rejects invalid persisted evidence',()=>{
        const c=createContract({phase:4,type:'quarry'});
        const r=extractionReward(c,{energy:3,portal:{bonusEarned:true},markedWalls:2,contractLevel:3,investor:true,wallet:200,baseGadgets:2,baseGadgetsConsumed:2});
        expect(r).toMatchObject({base:45,route:30,relic:45,courage:10,interest:20,overrun:15,gold:165,fragments:6,carry:1});
        const s=extractEncounter(act(opened(),{score:1000}),{expectedRevision:2});
        expect(validEncounter(JSON.parse(JSON.stringify(s)))).toBe(true);
        expect(validEncounter({...s,wallet:s.wallet+1})).toBe(false);
        expect(validEncounter({...s,contract:{...s.contract,target:999}})).toBe(false);
    });
    it('cannot repeat opening, skip a revision or exceed cascade safety limit',()=>{
        const s=opened();expect(()=>act(s,{kind:'opening'})).toThrow();
        expect(()=>act(s,{expectedRevision:0})).toThrow();expect(()=>act(s,{waves:129})).toThrow();
    });
});

describe('Cross-encounter continuity',()=>{
    it('transfers actual extraction carry, wallet and used shield into the next phase',()=>{
        let healthy=act(opened(),{score:1000});
        healthy=extractEncounter(healthy,{expectedRevision:healthy.revision});
        let depleted=opened();
        for(let i=0;i<24;i++)depleted=act(depleted);
        depleted=act(depleted,{score:1000});
        depleted=extractEncounter(depleted,{expectedRevision:depleted.revision});
        const fast=nextEncounter(healthy,{expectedRevision:healthy.revision,type:'transit'});
        const slow=nextEncounter(depleted,{expectedRevision:depleted.revision,type:'transit'});
        const recovery=nextEncounter(depleted,{expectedRevision:depleted.revision,type:'shelter'});
        expect(fast).toMatchObject({score:0,wallet:45,energy:{current:28},contract:{phase:2}});
        expect(slow.energy.current).toBe(20);expect(recovery.energy.current).toBe(23);
        expect(()=>nextEncounter(fast,{expectedRevision:fast.revision,type:'transit'})).toThrow();
        let shield=act(opened(),{hasLegalEntry:false,shieldAvailable:true});
        shield=settleShield(shield,{expectedRevision:shield.revision,hasLegalEntry:true,removed:1});
        shield=act(shield,{score:1000});shield=extractEncounter(shield,{expectedRevision:shield.revision});
        expect(nextEncounter(shield,{expectedRevision:shield.revision,type:'transit'}).shieldUsed).toBe(true);
    });
    it('ends a twelve-phase domain expedition with an explicit victory and no thirteenth encounter',()=>{
        let s=createEncounter();
        for(let p=1;p<=12;p++){
            s=act(s,{score:s.contract.target});
            s=extractEncounter(s,{expectedRevision:s.revision});
            if(p<12)s=nextEncounter(s,{expectedRevision:s.revision,type:(p+1)%3===0?'boss':'transit',anomalyId:(p+1)%3===0?'photonic':null});
        }
        expect(s.status).toBe('victory');expect(s.contract.phase).toBe(12);
        expect(()=>nextEncounter(s,{expectedRevision:s.revision,type:'transit'})).toThrow();
    });
});
