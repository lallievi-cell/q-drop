import {describe,it,expect} from 'vitest';
import {wallBonus,overdriveDuration,overdriveFactor,superconductorCharge,freeSpawnCell} from '../cascadeRelics.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,validDraft,readDraft} from '../saveDraft.js';
import {motionPlan} from '../motion.js';
import {mapVisualToBoardCoords} from '../../grid';
const fresh=relics=>createInitialReactorDraft({runId:'advanced-scoring',seed:'advanced-scoring',relics});
const cube=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const launch=(db,r,lane)=>{const p=stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command:{kind:'launch',lane,rotation:null}});expect(p.ok).toBe(true);const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});expect(done.ok).toBe(true);expect(validDraft(done.snapshot)).toBe(true);return done;};
const play=(s,lane)=>{const db=storage();return launch(db,initializeDraft(db,s),lane);};
describe('Advanced bounded scoring relics',()=>{
    it('caps crusher counts and only credits actual supported wall destruction',()=>{
        for(const lv of [1,2,3]){
            expect(wallBonus(lv,0)).toBe(0);
            expect(wallBonus(lv,100)).toBe(3*lv);
            const s=fresh([{id:'sbriciolatore',level:lv},{id:'breach_bit',level:1}]);
            s.board.blocks=[cube('wall',4,2,-2)];const hit=play(s,2);
            expect(hit.snapshot.board.crusherWalls).toBe(0);
            s.board.blocks[0].val=-1;const destroyed=play(s,2);
            expect(destroyed.snapshot.board.crusherWalls).toBe(1);
            expect(destroyed.snapshot.encounter.score).toBe(lv===3?500:0);
            s.board.crusherWalls=30;expect(play(s,2).snapshot.board.crusherWalls).toBe(30);
        }
    });
    it('applies crusher as additive base factor and distinct catalyst wall bonus',()=>{
        const s=fresh([{id:'sbriciolatore',level:3},{id:'multiplier',level:1}]);
        s.board.crusherWalls=10;s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1)];
        expect(play(s,2).snapshot.encounter.score).toBe(337);
        const t=fresh([{id:'sbriciolatore',level:3},{id:'multiplier',level:3},{id:'breach_bit',level:1}]);
        t.board.blocks=[cube('wall',4,2,-1)];expect(play(t,2).snapshot.encounter.score).toBe(1000);
    });
    it('activates after a real rotation and uses fixed duration without extra energy or stacking',()=>{
        for(const lv of [1,2,3]){
            const s=fresh([{id:'overdrive',level:lv}]);s.board.rotationRemaining=1;s.board.nextRotationDelta=90;
            const db=storage(),rotated=launch(db,initializeDraft(db,s),2);
            expect(rotated.snapshot.board.overdriveTurns).toBe(overdriveDuration(lv));
            expect(rotated.snapshot.encounter.energy.used).toBe(0);
            const quiet=launch(db,rotated,0);
            expect(quiet.snapshot.board.overdriveTurns).toBe(overdriveDuration(lv)-1);
            expect(quiet.snapshot.encounter.energy.spent).toBe(2);
            expect(quiet.snapshot.encounter.energy.used).toBe(0);
        }
    });
    it('scores the next paid action with the existing overdrive window and consumes one turn',()=>{
        for(const lv of [1,2,3]){
            const s=fresh([{id:'overdrive',level:lv}]);s.board.overdriveTurns=overdriveDuration(lv);
            s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1)];
            const done=play(s,2);
            expect(done.snapshot.encounter.score).toBe(75*overdriveFactor(lv,s.board.overdriveTurns,true));
            expect(done.snapshot.board.overdriveTurns).toBe(s.board.overdriveTurns-1);
            expect(motionPlan(done.feedback.motion).flatMap(f=>f.originalEvents).some(e=>e.key==='overdrive')).toBe(true);
        }
        expect(overdriveFactor(3,5,false)).toBe(1);
    });
    it('charges only productive launches at cap and generates one durable cube 10',()=>{
        expect(superconductorCharge(3,true,8,2,false,false)).toBe(3);
        expect(superconductorCharge(3,false,8,2,false,false)).toBe(0);
        expect(superconductorCharge(3,true,7.99,2,false,false)).toBe(0);
        expect(superconductorCharge(3,true,8,2,false,true)).toBe(0);
        expect(superconductorCharge(3,true,8,2,true,false)).toBe(0);
        const s=fresh([{id:'superconduttore',level:3}]);s.board.streak=28;s.board.superconductorTurns=2;
        s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1)];
        const db=storage(),done=launch(db,initializeDraft(db,s),2);
        expect(done.snapshot.encounter.score).toBe(600);
        expect(done.snapshot.board.superconductorUsed).toBe(true);expect(done.snapshot.board.superconductorTurns).toBe(0);
        expect(done.snapshot.board.blocks.filter(b=>b.val===10)).toHaveLength(1);
        expect(done.snapshot.board.maxBlock).toBe(10);expect(readDraft(db).raw).toBe(done.raw);
        expect(motionPlan(done.feedback.motion).flatMap(f=>f.originalEvents).some(e=>e.key==='overcharge')).toBe(true);
        const later=launch(db,done,4);expect(later.snapshot.board.superconductorUsed).toBe(true);
        expect(later.snapshot.board.blocks.filter(b=>b.val===10)).toHaveLength(1);
    });
    it('uses the elevated streak cap on real groups and preserves gravity orientation',()=>{
        for(const lv of [1,2,3])for(const angle of [0,90,180,270]){
            const s=fresh([{id:'superconduttore',level:lv}]);s.board.angle=angle;s.board.streak=40;
            s.board.blocks=[0,1].map(c=>({...cube('b'+c,0,0,1),...mapVisualToBoardCoords(c,4,angle)}));
            expect(play(s,2).snapshot.encounter.score).toBe(75*(lv===1?5:8));
        }
    });
    it('rejects forged unowned counters and has no spawn into a full or absorbing board',()=>{
        for(const [key,value] of [['crusherWalls',1],['overdriveTurns',1],['superconductorTurns',1],['superconductorUsed',true]]){
            const s=fresh([]);s.board[key]=value;expect(validDraft(s)).toBe(false);
        }
        const blocks=[];for(let r=0;r<5;r++)for(let c=0;c<5;c++)if(r!==0||c!==0)blocks.push(cube('b'+r+c,r,c,-3));
        expect(freeSpawnCell(blocks,[{type:'blackhole',r:0,c:0}],()=>{throw Error('Unexpected RNG');})).toBeNull();
    });
});
