import {describe,it,expect} from 'vitest';
import {createInitialReactorDraft,resolveReactorBoard,resolveReserve} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,validDraft,readDraft} from '../saveDraft.js';
import {resolvePhaseTwoEntry} from '../phaseEntry.js';
import {reactorPrecisionRules,precisionCandidate} from '../specialLaunch.js';
import {motionPlan} from '../motion.js';
import {createReactorRuntime} from '../runtime.js';
const configs=[['mandrel',3,3],['frequency',2,2],['compression',4,4]];
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const fresh=(name,relics=[])=>createInitialReactorDraft({runId:'caliber-test',seed:'caliber-test',configurationId:'core_caliber:'+name,relics});
const cube=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const shot=lane=>({kind:'launch',lane,rotation:null});
function act(db,r,command){
    const p=stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});expect(p.ok).toBe(true);
    const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveEntry:resolvePhaseTwoEntry,resolveReserve});
    expect(done.ok,JSON.stringify({command,error:done.error})).toBe(true);return done;
}
describe('Caliber configuration-aware precision, gadgets and journal',()=>{
    it('sets initial reserve, removes starter laser, and combines all Chuck levels with configuration limits',()=>{
        for(const [name,base,cooldown] of configs)for(let lv=0;lv<=3;lv++){
            const s=fresh(name,lv?[{id:'precision_chuck',level:lv}]:[]);
            expect(s.board.reservedPiece).toBe(2);expect(s.board.navigation.lastPrecision).toBe(-cooldown);
            expect(s.gadgets.base).toEqual({disruptor:0,dark_matter:1});
            expect(reactorPrecisionRules(s)).toEqual({limit:base+lv,cooldown});expect(validDraft(s)).toBe(true);
            const t=fresh(name,[{id:'phase_tuner',level:3}]);expect(t.gadgets.charges.disruptor).toBe(2);
        }
    });
    it('makes a real reserve swap and commits an innate precision pair with original visual event',()=>{
        for(const [name,,cooldown] of configs){
            const s=fresh(name);s.board.blocks=[cube('match',4,1,2)];
            const db=storage(),init=initializeDraft(db,s);
            expect(stageDraft(db,{expectedRaw:init.raw,expectedRevision:init.snapshot.revision,command:{kind:'gadget',id:'disruptor',r:4,c:1}}).ok).toBe(false);
            const held=act(db,init,{kind:'reserve'});
            expect(held.snapshot.board.nextPiece).toBe(2);expect(held.snapshot.board.reserveRecalled).toBe(true);
            expect(held.snapshot.encounter.energy).toEqual(init.snapshot.encounter.energy);
            const done=act(db,held,shot(2));
            expect(done.snapshot.board.navigation.lastPrecision).toBe(0);
            expect(done.snapshot.board.blocks).toHaveLength(1);expect(done.snapshot.board.blocks[0].val).toBe(3);
            expect(done.snapshot.encounter.energy.spent).toBe(1);
            expect(motionPlan(done.feedback.motion).flatMap(f=>f.originalEvents).some(e=>e.key==='precision')).toBe(true);
            expect(createReactorRuntime(db).restore().snapshot).toEqual(done.snapshot);
            const check=structuredClone(done.snapshot);check.board.reserveRecalled=true;
            for(let count=1;count<cooldown;count++){check.board.launchCount=count;expect(precisionCandidate(check,'x')).toBeNull();}
            check.board.launchCount=cooldown;expect(precisionCandidate(check,'x')).not.toBeNull();expect(precisionCandidate(check,'x',true)).toBeNull();
        }
    });
    it('enforces actual fusion limits, with or without Chuck, at all three base thresholds',()=>{
        for(const [name,base,cooldown] of configs)for(const lv of [0,3])for(const offset of [0,1]){
            const s=fresh(name,lv?[{id:'precision_chuck',level:lv}]:[]),value=base+lv+offset;
            s.board.nextPiece=value;s.board.reserveRecalled=true;s.board.blocks=[cube('match',4,1,value)];
            const db=storage(),done=act(db,initializeDraft(db,s),shot(2));
            expect(done.snapshot.board.navigation.lastPrecision).toBe(offset?-cooldown:0);
            expect(done.snapshot.board.blocks).toHaveLength(offset?2:1);
        }
    });
    it('resets the correct sentinel and base gadgets at a genuine phase boundary',()=>{
        for(const [name,,cooldown] of configs){
            const s=fresh(name);s.board.nextPiece=10;s.board.maxBlock=10;s.board.blocks=[cube('a',4,0,10),cube('b',4,1,10)];
            const db=storage(),cleared=act(db,initializeDraft(db,s),shot(2));
            const shop=act(db,cleared,{kind:'extract'}),entered=act(db,shop,{kind:'enter',type:'transit',maintenance:[]});
            expect(entered.snapshot.configurationId).toBe(s.configurationId);
            expect(entered.snapshot.board.navigation.lastPrecision).toBe(-cooldown);
            expect(entered.snapshot.board.reservedPiece).toBe(shop.snapshot.board.reservedPiece);
            expect(entered.snapshot.gadgets.charges).toEqual({disruptor:0,dark_matter:1});
        }
    });
    it('rejects forged cooldown, core mismatch and precision receipt changes without overwriting the journal',()=>{
        const s=fresh('frequency');const wrong=structuredClone(s);wrong.board.navigation.lastPrecision=-3;expect(validDraft(wrong)).toBe(false);
        const mismatch=structuredClone(s);mismatch.configurationId='core_standard:equilibrium';expect(validDraft(mismatch)).toBe(false);
        s.board.blocks=[cube('a',4,1,2)];const db=storage(),held=act(db,initializeDraft(db,s),{kind:'reserve'});
        const p=stageDraft(db,{expectedRaw:held.raw,expectedRevision:held.snapshot.revision,command:shot(2)});expect(p.ok).toBe(true);
        const forged=commitDraft(db,{expectedRaw:p.raw,resolve:(snapshot,command)=>{const r=resolveReactorBoard(snapshot,command);r.events=r.events.filter(e=>e.type!=='precision');return r;}});
        expect(forged.ok).toBe(false);expect(readDraft(db).raw).toBe(p.raw);
        expect(commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard}).ok).toBe(true);
    });
});

describe('Natural-study Caliber precision and Critical Mass interaction',()=>{
    it.each(configs)('commits a recalled triple with Critical Mass for %s, preserving the cooldown',(name,base,cooldown)=>{
        for(const discount of [false,true]){
            const value=discount?1:Math.min(base,3),relics=[{id:'critical_mass',level:1},...(discount?[{id:'discount',level:1}]:[])];
            const s=fresh(name,relics);s.board.nextPiece=value;s.board.reservedPiece=value;s.board.reserveRecalled=true;
            s.board.blocks=discount?[cube('a',4,1,value)]:[cube('a',4,0,value),cube('b',4,1,value)];
            const db=storage(),init=initializeDraft(db,s);expect(init.ok).toBe(true);
            const staged=stageDraft(db,{expectedRaw:init.raw,expectedRevision:init.snapshot.revision,command:shot(2)});expect(staged.ok).toBe(true);
            const resolved=resolveReactorBoard(staged.snapshot,shot(2)),fusion=resolved.events.find(e=>e.type==='fusion'&&e.precision);
            expect(fusion).toMatchObject({size:discount?2:3,value,wave:1,rotation:false});
            const bad=commitDraft(db,{expectedRaw:staged.raw,resolve:(snapshot,command)=>{
                const r=resolveReactorBoard(snapshot,command);
                r.events.find(e=>e.type==='fusion'&&e.precision).size=discount?3:2;
                return r;
            }});
            expect(bad.ok).toBe(false);expect(readDraft(db).raw).toBe(staged.raw);
            const done=commitDraft(db,{expectedRaw:staged.raw,resolve:resolveReactorBoard});
            expect(done.ok,done.error).toBe(true);expect(done.snapshot.board.navigation.lastPrecision).toBe(0);
            expect(done.snapshot.encounter.energy.spent).toBe(1);expect(done.snapshot.board.blocks).toHaveLength(1);
            expect(validDraft(done.snapshot)).toBe(true);
            expect(createReactorRuntime(db).restore().snapshot).toEqual(done.snapshot);
            expect(reactorPrecisionRules(done.snapshot).cooldown).toBe(cooldown);
        }
    });
});
