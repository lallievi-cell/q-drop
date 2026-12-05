import {describe,it,expect} from 'vitest';
import {choosePilotInvestment} from '../visiblePilot.js';
const state={relics:[]};
const shop=(overrides={})=>({wallet:100,rerolls:0,rerollPrice:10,offers:[],...overrides});
describe('Visible investment policy',()=>{
    it('prefers a valuable upgrade and never purchases unavailable stock',()=>{
        expect(choosePilotInvestment(state,shop({offers:[{id:'mirror',level:1,price:20,available:true},{id:'discount',level:2,price:60,available:true},{id:'multiplier',level:3,price:1,available:false}]}))).toEqual({kind:'buy',id:'discount'});
    });
    it('spends at most one real reroll while preserving purchase budget',()=>{
        expect(choosePilotInvestment(state,shop())).toEqual({kind:'reroll'});
        expect(choosePilotInvestment(state,shop({wallet:69}))).toBeNull();
        expect(choosePilotInvestment(state,shop({rerolls:1,rerollPrice:20}))).toBeNull();
        expect(choosePilotInvestment(state,null)).toBeNull();
    });
});
