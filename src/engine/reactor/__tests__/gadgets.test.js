import {describe,it,expect} from 'vitest';
import {createGadgetLedger,consumeGadget,canActivate,realRotation,rechargeGadgets,baseGadgetUse,validGadgets} from '../gadgets.js';
const fresh=opts=>createGadgetLedger({coreId:'core_standard',...opts});
describe('Reactor candidate gadget accounting',()=>{
    it('uses core-specific base charges and tracks courage independently of bonus charges',()=>{
        let g=fresh({phaseTunerLevel:3});expect(g.charges).toEqual({disruptor:3,dark_matter:1});
        g=consumeGadget(g,{id:'disruptor',kind:'gadget'});
        g=consumeGadget(g,{id:'dark_matter',kind:'launch'});
        expect(baseGadgetUse(g)).toEqual({baseGadgets:2,baseGadgetsConsumed:2});
        expect(g.charges.disruptor).toBe(2);
        expect(fresh({coreId:'core_caliber'}).charges).toEqual({disruptor:0,dark_matter:1});
        expect(fresh({coreId:'core_cartographer'}).charges).toEqual({disruptor:1,dark_matter:0});
        expect(()=>consumeGadget(g,{id:'dark_matter',kind:'gadget'})).toThrow();
    });
    it('caps laser and joker recharge, and never recharges from gadget or opening',()=>{
        let g=fresh({phaseTunerLevel:3,condensatoreLevel:3});
        for(let i=0;i<3;i++)g=consumeGadget(g,{id:'disruptor',kind:'gadget'});
        g=consumeGadget(g,{id:'dark_matter',kind:'launch'});
        for(const kind of ['opening','gadget'])expect(rechargeGadgets(g,{kind,bigFusions:10,jokerTriggered:true}).ledger).toEqual(g);
        const first=rechargeGadgets(g,{kind:'launch',bigFusions:10,jokerTriggered:true});
        expect(first.credited).toEqual({tuner:2,condensatore:1,tracker:0});
        g=consumeGadget(first.ledger,{id:'dark_matter',kind:'launch'});
        g=rechargeGadgets(g,{kind:'launch',bigFusions:100,jokerTriggered:true}).ledger;
        g=consumeGadget(g,{id:'dark_matter',kind:'launch'});
        expect(rechargeGadgets(g,{kind:'launch',bigFusions:10,jokerTriggered:true}).credited).toEqual({tuner:0,condensatore:0,tracker:0});
    });
    it('requires actual tracker eligibility and a depleted laser',()=>{
        let g=fresh({coreId:'core_cartographer'});g=consumeGadget(g,{id:'disruptor',kind:'gadget'});
        expect(rechargeGadgets(g,{kind:'launch',trackerTriggered:true}).ledger).toEqual(g);
        g=rechargeGadgets(g,{kind:'launch',trackerTriggered:true,trackerEligible:true}).ledger;
        expect(g.charges.disruptor).toBe(1);
        expect(rechargeGadgets(g,{kind:'launch',trackerTriggered:true,trackerEligible:true}).credited.tracker).toBe(0);
    });
    it('shares wormhole charge between swap and placement, and respects rare ownership and real rotation',()=>{
        let g=fresh({rareOwned:['unstable_core','wormhole','supernova','big_bang','time_stasis']});
        g=consumeGadget(g,{id:'wormhole',kind:'launch'});
        expect(canActivate(g,'wormhole','gadget')).toBe(false);
        g=consumeGadget(g,{id:'unstable_core',kind:'gadget'});
        expect(canActivate(realRotation(g,0),'unstable_core','gadget')).toBe(false);
        g=realRotation(realRotation(g,90),180);expect(canActivate(g,'unstable_core','gadget')).toBe(true);
        g=consumeGadget(g,{id:'unstable_core',kind:'gadget'});
        expect(canActivate(realRotation(realRotation(g,90),90),'unstable_core','gadget')).toBe(false);
        g=consumeGadget(g,{id:'supernova',kind:'gadget'});
        expect(canActivate(fresh({rareOwned:['supernova'],supernovaUsed:g.supernovaUsed}),'supernova','gadget')).toBe(false);
        expect(canActivate(fresh(),'supernova','gadget')).toBe(false);
        expect(validGadgets({...g,charges:{...g.charges,disruptor:4}})).toBe(false);
    });
});
