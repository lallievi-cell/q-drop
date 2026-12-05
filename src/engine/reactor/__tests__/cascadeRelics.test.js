import {describe,it,expect} from 'vitest';
import {condensatoreRoll,comboIncrement,metronomeEnd,cascadeEmission} from '../cascadeRelics.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,validDraft,readDraft} from '../saveDraft.js';
import {rechargeGadgets,consumeGadget,createGadgetLedger} from '../gadgets.js';
import {motionPlan} from '../motion.js';
const fresh=relics=>createInitialReactorDraft({runId:'cascade-relics',seed:'cascade-relics',relics});
const cube=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const launch=(db,r,lane,joker=false)=>{const p=stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command:{kind:'launch',lane,rotation:null,...(joker?{joker:true}:{})}});expect(p.ok).toBe(true);const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});expect(done.ok).toBe(true);return done;};
const noDraw=()=>{throw Error('Unexpected random draw');};
describe('Bounded cascade and charge relics',()=>{
    it('implements exact condenser thresholds and no random draw on guaranteed/ineligible groups',()=>{
        expect(condensatoreRoll(1,3,noDraw)).toBe(false);
        expect(condensatoreRoll(1,4,()=>.15)).toBe(false);
        expect(condensatoreRoll(1,4,()=>.149)).toBe(true);
        expect(condensatoreRoll(2,5,()=>.299)).toBe(true);
        expect(condensatoreRoll(2,5,()=>.3)).toBe(false);
        expect(condensatoreRoll(3,6,noDraw)).toBe(true);
    });
    it('consumes and recharges the actual Joker in the same committed six-cube launch, then reloads',()=>{
        const s=fresh([{id:'condensatore',level:3}]);
        s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1),cube('c',4,2,1),cube('d',4,3,1),cube('e',3,0,1)];
        const db=storage(),done=launch(db,initializeDraft(db,s),4,true);
        expect(done.feedback.maxMerge).toBe(6);
        expect(done.snapshot.gadgets.charges.dark_matter).toBe(1);
        expect(done.snapshot.gadgets.baseUsed.dark_matter).toBe(1);
        expect(done.snapshot.gadgets.recharges.condensatore).toBe(1);
        expect(done.feedback.jokerRecharge).toBe(1);
        expect(validDraft(readDraft(db).snapshot)).toBe(true);
        expect(motionPlan(done.feedback.motion).flatMap(f=>f.originalEvents).some(e=>e.key==='joker_ready')).toBe(true);
        const quiet=launch(db,done,4,true);
        expect(quiet.snapshot.gadgets.charges.dark_matter).toBe(0);
        expect(quiet.feedback.jokerRecharge).toBe(0);
    });
    it('caps recharge at one/two per phase and disallows free gadget/opening recharge',()=>{
        for(const lv of [1,2,3]){
            let g=createGadgetLedger({coreId:'core_standard',condensatoreLevel:lv});
            for(let i=0;i<(lv===1?1:2);i++){
                g=consumeGadget(g,{id:'dark_matter',kind:'launch'});
                g=rechargeGadgets(g,{kind:'launch',jokerTriggered:true}).ledger;expect(g.charges.dark_matter).toBe(1);
            }
            g=consumeGadget(g,{id:'dark_matter',kind:'launch'});
            for(const kind of ['opening','gadget','launch'])expect(rechargeGadgets(g,{kind,jokerTriggered:true}).ledger.charges.dark_matter).toBe(0);
        }
    });
    it('grows metronome only once per productive launch and consumes exactly one protection',()=>{
        const s=fresh([{id:'metronomo',level:3}]);s.board.streak=2;
        const db=storage(),first=launch(db,initializeDraft(db,s),0);
        expect(first.snapshot.board.streak).toBe(2);expect(first.snapshot.board.metronomeUsed).toBe(true);
        const second=launch(db,first,4);expect(second.snapshot.board.streak).toBe(1);
        expect(second.snapshot.board.metronomeUsed).toBe(true);
        expect(metronomeEnd(2,true,3,true)).toEqual({streak:3,used:true,shield:false});
        expect(metronomeEnd(3,false,3,true)).toEqual({streak:1,used:true,shield:false});
        const t=fresh([{id:'metronomo',level:1}]);t.board.streak=2;
        t.board.blocks=[cube('a',4,0,1),cube('b',4,1,1)];
        const d=storage(),result=launch(d,initializeDraft(d,t),2);
        expect(result.snapshot.encounter.score).toBe(135);expect(result.snapshot.board.streak).toBe(3);
        const forged=fresh([]);forged.board.metronomeUsed=true;expect(validDraft(forged)).toBe(false);
    });
    it('uses the real combo factor for score and original fusion feedback at all levels',()=>{
        for(const lv of [1,2,3]){
            const s=fresh([{id:'cascade_amp',level:lv}]);s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1)];
            const db=storage(),done=launch(db,initializeDraft(db,s),2);
            expect(done.snapshot.encounter.score).toBe(75*comboIncrement(lv));
            const wave=done.feedback.motion.find(f=>f.kind==='fusion');expect(wave.combo).toBe(comboIncrement(lv));
            expect(motionPlan([wave])[0].originalEvents[0].values.combo).toBe(comboIncrement(lv));
        }
    });
    it('emits only at real fifth wave and avoids occupied and blackhole cells',()=>{
        const blocks=[];for(let r=0;r<5;r++)for(let c=0;c<5;c++)if(r!==0||c>1)blocks.push(cube('b'+r+c,r,c,-3));
        const fields=[{type:'blackhole',r:0,c:0}];
        expect(cascadeEmission(blocks,fields,4,3,noDraw)).toBeNull();
        expect(cascadeEmission(blocks,fields,5,2,noDraw)).toBeNull();
        expect(cascadeEmission(blocks,fields,5,3,()=>.9)).toEqual({r:0,c:1});
        expect(cascadeEmission([...blocks,cube('last',0,1,1)],fields,5,3,noDraw)).toBeNull();
        expect(cascadeEmission(blocks,fields,6,3,noDraw)).toBeNull();
    });
});
