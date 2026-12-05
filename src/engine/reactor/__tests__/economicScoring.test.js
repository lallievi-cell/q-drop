import {describe,it,expect} from 'vitest';
import {capitalistBonus,lastBreathFactor,resonanceReward} from '../economyRelics.js';
import {scoreFusion} from '../fusionRules.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,validDraft} from '../saveDraft.js';
import {motionPlan} from '../motion.js';
const fresh=relics=>createInitialReactorDraft({runId:'economic-scoring',seed:'economic-scoring',relics});
const cube=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const prepare=(db,s,lane)=>{const r=initializeDraft(db,s);expect(r.ok).toBe(true);const p=stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command:{kind:'launch',lane,rotation:null}});expect(p.ok).toBe(true);return p;};
const play=(s,lane)=>{const db=storage(),p=prepare(db,s,lane),done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});expect(done.ok).toBe(true);expect(validDraft(done.snapshot)).toBe(true);return done;};
const chain=()=>[cube('a',4,0,1),cube('b',3,0,2),cube('c',2,0,3)];
describe('Economic and positional scoring',()=>{
    it('uses exactly 40-gold steps and V2 caps',()=>{
        for(const lv of [1,2,3]){
            expect(capitalistBonus(lv,39)).toBe(0);
            expect(capitalistBonus(lv,40)).toBe([0,.1,.2,.3][lv]);
            expect(capitalistBonus(lv,800)).toBe(2*lv);
            expect(capitalistBonus(lv,5000)).toBe(2*lv);
        }
        const s=fresh([{id:'capitalist',level:3},{id:'multiplier',level:1}]);s.encounter.wallet=400;
        s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1)];
        const done=play(s,2);expect(done.snapshot.encounter.score).toBe(337);
        expect(done.snapshot.encounter.wallet).toBe(400);
    });
    it('keeps starting wealth fixed across the real action even when hotzone yields new gold',()=>{
        const s=fresh([{id:'capitalist',level:3},{id:'discount',level:3}]);s.encounter.wallet=39;
        s.board.blocks=chain();s.board.fields=[{type:'hotzone',r:4,c:0}];
        const without=structuredClone(s);without.relics=without.relics.filter(r=>r.id!=='capitalist');without.initialRelics=structuredClone(without.relics);
        const a=play(s,1),b=play(without,1);
        expect(a.feedback.waveCount).toBeGreaterThanOrEqual(2);
        expect(a.snapshot.encounter.wallet).toBeGreaterThan(39);
        expect(a.snapshot.encounter.score).toBe(b.snapshot.encounter.score);
    });
    it('uses Last Breath only at pre-launch energy and never at opening/gadget/overrun',()=>{
        const expected=[[1,1.5,1.5,1.5],[1,2,2.5,2.5],[1,2,3,4]];
        for(const lv of [1,2,3]){
            expect([6,5,3,1].map(e=>lastBreathFactor(lv,e,{launching:true}))).toEqual(expected[lv-1]);
            expect(lastBreathFactor(lv,1,{launching:true,overrun:true})).toBe(1);
            expect(lastBreathFactor(lv,1)).toBe(1);
        }
        const s=fresh([{id:'last_breath',level:3}]);
        s.encounter.energy.current=1;s.encounter.energy.spent=s.encounter.energy.start-1;s.board.launchCount=s.encounter.energy.spent;
        s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1)];
        const done=play(s,2);expect(done.snapshot.encounter.score).toBe(300);
    });
    it('applies exactly one Architect positional factor, original corner-only promotion, and no stacking with critical promotion',()=>{
        const group=[cube('a',4,0,1),cube('b',3,0,1),cube('c',2,0,1)];
        for(const lv of [1,2,3]){
            const relics=[{id:'architect',level:lv}];
            const f={group,val:1,center:group[0]};
            const corner=scoreFusion(f,relics,[]);expect(corner.points).toBe(225);expect(corner.rules.promotion).toBe(lv===3?3:1);
            const edge=scoreFusion({...f,center:group[1]},relics,[]);
            expect(edge.points).toBe(lv===1?75:lv===2?112:150);
            expect(edge.rules.promotion).toBe(1);
            const s=fresh(relics);s.board.blocks=group.slice(0,2);
            const done=play(s,0);expect(done.snapshot.encounter.score).toBe(225);expect(done.snapshot.board.blocks[0].val).toBe(lv===3?4:2);
            expect(motionPlan(done.feedback.motion).flatMap(f=>f.originalEvents).some(e=>e.key==='corner')).toBe(true);
        }
        const rules=scoreFusion({group,val:1,center:group[0]},[{id:'architect',level:3},{id:'critical_mass',level:3}],[]).rules;
        expect(rules.promotion).toBe(3);
    });
    it('does not confuse amplified combo with actual third wave; caps resonance gold and fragments separately',()=>{
        expect(resonanceReward(3,2,0,{heated:true})).toEqual({gold:0,fragment:0});
        expect(resonanceReward(1,3,25)).toEqual({gold:5,fragment:0});
        expect(resonanceReward(3,3,40,{heated:true})).toEqual({gold:10,fragment:1});
        expect(resonanceReward(3,4,50,{paid:true,heated:true,fragmentPaid:true})).toEqual({gold:0,fragment:0});
        expect(resonanceReward(3,3,0,{opening:true,heated:true})).toEqual({gold:0,fragment:0});
        expect(resonanceReward(3,3,0,{overrun:true,heated:true})).toEqual({gold:25,fragment:0});
        const s=fresh([{id:'resonance',level:3},{id:'cascade_amp',level:3}]);
        s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1)];
        const quiet=play(s,2);expect(quiet.snapshot.board.resonanceGold).toBe(0);expect(quiet.feedback.waveCount).toBe(1);
    });
    it('pays one actual third-wave resonance and persists the offered gold cap',()=>{
        const s=fresh([{id:'resonance',level:2},{id:'discount',level:3}]);
        s.board.blocks=chain();s.board.resonanceGold=45;
        const db=storage(),p=prepare(db,s,1),r=resolveReactorBoard(p.snapshot,p.snapshot.pending.command);
        expect(r.evidence.waves).toBe(3);expect(r.evidence.eventGold).toBe(5);
        expect(r.events.filter(e=>e.type==='resonance_gold')).toHaveLength(1);
        const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});expect(done.ok).toBe(true);
        expect(done.snapshot.board.resonanceGold).toBe(50);expect(done.snapshot.encounter.wallet).toBe(5);
        const forged=fresh([]);forged.board.resonanceGold=1;expect(validDraft(forged)).toBe(false);
    });
});
