import {describe,it,expect} from 'vitest';
import {reactorNextPiece,normalSlotLimit,normalRelicCount,canFitNormalPurchase} from '../utilityRelics.js';
import {drawNextPiece} from '../../turnRules';
import {createSeededRng} from '../../prng';
import {createInitialReactorDraft,resolveReactorBoard,resolveReserve} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,validDraft} from '../saveDraft.js';
import {consumeGadget} from '../gadgets.js';
const fresh=relics=>createInitialReactorDraft({runId:'utility-fixture',seed:'utility-fixture',relics});
const cube=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const stage=(db,r,command)=>{const p=stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});expect(p.ok).toBe(true);return p;};
const commit=(db,p)=>{const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveReserve});expect(done.ok).toBe(true);expect(validDraft(done.snapshot)).toBe(true);return done;};
const launch=(db,r,lane)=>commit(db,stage(db,r,{kind:'launch',lane,rotation:null}));
describe('Utility relics and authoritative accounting',()=>{
    it('uses exact rare distribution on one uniform draw per generated piece',()=>{
        for(const lv of [1,2,3]){
            const counts=Array(8).fill(0);
            for(let i=0;i<10000;i++){
                let draws=0;
                const piece=reactorNextPiece(4,[{id:'quantum_infuser',level:lv}],()=>{draws++;return (i+.5)/10000;});
                expect(draws).toBe(1);counts[piece]++;
            }
            expect(counts.slice(5)).toEqual(lv===1?[800,0,0]:lv===2?[600,400,0]:[600,400,200]);
        }
    });
    it('preserves ordinary draw and RNG state when not owned, and uses Infuser on first hold only',()=>{
        for(let i=0;i<200;i++){
            const a=createSeededRng(i),b=createSeededRng(i);
            expect(reactorNextPiece(4,[],a)).toBe(drawNextPiece(4,[],b));
            expect(a.getState()).toBe(b.getState());
        }
        const s=fresh([{id:'quantum_infuser',level:3}]);
        let seed=0;while(createSeededRng(seed)()>=.06)seed++;
        s.board.rngState=seed;const expected=createSeededRng(seed);expected();
        const db=storage(),held=commit(db,stage(db,initializeDraft(db,s),{kind:'reserve'}));
        expect(held.snapshot.board.nextPiece).toBe(5);expect(held.snapshot.board.rngState).toBe(expected.getState());
        const swapped=commit(db,stage(db,held,{kind:'reserve'}));expect(swapped.snapshot.board.rngState).toBe(expected.getState());
        const t=fresh([{id:'quantum_infuser',level:3}]);t.board.rngState=seed;
        const other=storage(),done=launch(other,initializeDraft(other,t),2);
        expect(done.snapshot.board.nextPiece).toBe(5);expect(done.snapshot.board.rngState).toBe(expected.getState());
    });
    it('applies owned modular capacity including its own slot, excludes rare rewards and caps total',()=>{
        const base=['multiplier','recycler','gravity_bounce','combustion_engine'].map(id=>({id,level:1}));
        expect(normalSlotLimit(base)).toBe(4);expect(canFitNormalPurchase(base,'discount')).toBe(false);
        expect(canFitNormalPurchase(base,'modular_interface')).toBe(true);
        for(const lv of [1,2,3]){
            const build=[...base,{id:'modular_interface',level:lv},{id:'temporal_echo',level:1}];
            expect(normalSlotLimit(build)).toBe(5+lv);expect(normalSlotLimit(build,9)).toBe(10);expect(normalRelicCount(build)).toBe(5);
            expect(canFitNormalPurchase(build,'discount')).toBe(true);
            const full=[...build,...['discount','magnet','mirror'].slice(0,lv).map(id=>({id,level:1}))];
            expect(normalRelicCount(full)).toBe(normalSlotLimit(full));expect(canFitNormalPurchase(full,'scavenger')).toBe(false);expect(canFitNormalPurchase(full,'multiplier')).toBe(true);
        }
    });
    it('initializes owned Laser charges and rejects inconsistent charge ownership',()=>{
        for(const lv of [1,2,3]){
            const s=fresh([{id:'phase_tuner',level:lv}]);
            expect(s.gadgets.charges.disruptor).toBe(lv===1?2:3);expect(validDraft(s)).toBe(true);
            s.gadgets.charges.disruptor=0;expect(validDraft(s)).toBe(false);
        }
    });
    it('recharges one actual Laser from three high-value groups on a committed launch, not low groups',()=>{
        const s=fresh([{id:'phase_tuner',level:3}]);s.gadgets=consumeGadget(s.gadgets,{id:'disruptor',kind:'gadget'});
        for(let c=0;c<3;c++)for(let r=2;r<5;r++)s.board.blocks.push(cube('b'+r+c,r,c,4+c));
        const db=storage(),done=launch(db,initializeDraft(db,s),4);
        expect(done.feedback.laserRecharge).toBe(1);expect(done.snapshot.gadgets.charges.disruptor).toBe(3);
        expect(done.snapshot.gadgets.recharges.tuner).toBe(1);expect(done.snapshot.gadgets.tunerProgress).toBe(0);
        const t=fresh([{id:'phase_tuner',level:3}]);t.board.blocks=[cube('a',4,0,1),cube('b',4,1,1)];
        const d=storage(),quiet=launch(d,initializeDraft(d,t),2);expect(quiet.snapshot.gadgets.tunerProgress).toBe(0);
    });
    it('does not recharge from free Laser even at progress two, and respects phase caps',()=>{
        const s=fresh([{id:'phase_tuner',level:3}]);s.gadgets.tunerProgress=2;s.board.blocks=[cube('a',4,0,4),cube('b',4,1,4),cube('c',4,2,4),cube('target',4,4,8)];
        const db=storage(),done=commit(db,stage(db,initializeDraft(db,s),{kind:'gadget',id:'disruptor',r:4,c:4}));
        expect(done.snapshot.gadgets.tunerProgress).toBe(2);expect(done.snapshot.gadgets.charges.disruptor).toBe(2);expect(done.feedback.laserRecharge).toBe(0);
        s.gadgets.recharges.tuner=3;expect(validDraft(s)).toBe(false);
    });
});
