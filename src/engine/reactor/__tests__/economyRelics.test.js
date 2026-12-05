import {describe,it,expect} from 'vitest';
import {scavengerRoll,bulldozerReward} from '../economyRelics.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,validDraft,readDraft} from '../saveDraft.js';
import {createSeededRng} from '../../prng';
const fresh=relics=>createInitialReactorDraft({runId:'economy-fixture',seed:'economy-fixture',relics});
const cube=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const stage=(db,r,command)=>stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});
const commit=(db,p)=>commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});
const launch=(db,r,lane)=>{const p=stage(db,r,{kind:'launch',lane,rotation:null});expect(p.ok).toBe(true);const done=commit(db,p);expect(done.ok).toBe(true);return done;};
const rngOf=(...values)=>()=>{if(!values.length)throw Error('Unexpected RNG draw');return values.shift();};
describe('Economy fixture relics',()=>{
    it('uses exactly 20/40/40% and caps gold; conditional fragment roll continues even at cap',()=>{
        expect(scavengerRoll(1,0,rngOf(.2))).toEqual({gold:0,fragment:0});
        expect(scavengerRoll(1,0,rngOf(.199))).toEqual({gold:5,fragment:0});
        expect(scavengerRoll(2,34,rngOf(.39))).toEqual({gold:1,fragment:0});
        expect(scavengerRoll(3,40,rngOf(.39,.099))).toEqual({gold:5,fragment:1});
        expect(scavengerRoll(3,45,rngOf(0,0))).toEqual({gold:0,fragment:1});
        expect(scavengerRoll(3,0,rngOf(0,0),{overrun:true})).toEqual({gold:15,fragment:0});
        expect(scavengerRoll(3,0,rngOf(),{opening:true})).toEqual({gold:0,fragment:0});
    });
    it('credits real scavenger fusion from seeded roll and cannot pay for an ordinary nonfusion',()=>{
        const s=fresh([{id:'scavenger',level:3}]);
        let state=0;while(createSeededRng(state)()>=.4)state++;
        s.board.rngState=state;s.board.blocks=[cube('a',4,0,1),cube('b',4,1,1)];
        const db=storage(),done=launch(db,initializeDraft(db,s),2);
        expect(done.snapshot.board.scavengerGold).toBe(15);expect(done.snapshot.encounter.wallet).toBe(15);
        const quiet=storage();s.board.blocks=[];expect(launch(quiet,initializeDraft(quiet,s),2).snapshot.board.scavengerGold).toBe(0);
    });
    it('awards Golden Contract only at actual extraction with bound receipt level, exactly once',()=>{
        for(const lv of [1,2,3]){
            const s=fresh([{id:'golden_contract',level:lv}]);s.board.nextPiece=6;
            s.board.blocks=[cube('a',4,0,6),cube('b',4,1,6)];
            const db=storage(),done=launch(db,initializeDraft(db,s),2);
            expect(done.snapshot.encounter.wallet).toBe(0);expect(done.snapshot.encounter.portal).not.toBeNull();
            const p=stage(db,done,{kind:'extract'});expect(p.ok).toBe(true);const result=commit(db,p);expect(result.ok).toBe(true);
            expect(result.snapshot.encounter.reward.breakdown.relic).toBe([0,12,25,45][lv]);
            expect(result.snapshot.encounter.reward.breakdown.fragments).toBe(Number(lv===3));
            expect(result.snapshot.encounter.reward.inputs.contractLevel).toBe(lv);
            expect(commit(db,readDraft(db)).ok).toBe(false);expect(validDraft(result.snapshot)).toBe(true);
        }
    });
    it('bounds wall rewards, excludes non-strike and opening sources, but preserves spawn at cap',()=>{
        for(const [lv,cap] of [[1,45],[2,60],[3,75]]){
            expect(bulldozerReward(lv,cap-2,true,'fusion')).toEqual({gold:2,spawn:lv===3});
            expect(bulldozerReward(lv,0,false,'breach_bit')).toEqual({gold:lv>=2?5:0,spawn:false});
            for(const source of ['laser','singularity','combustion_engine','shield','maintenance'])expect(bulldozerReward(lv,0,true,source)).toEqual({gold:0,spawn:false});
        }
        expect(bulldozerReward(3,75,true,'fusion')).toEqual({gold:0,spawn:true});
        expect(bulldozerReward(3,0,true,'fusion',{opening:true})).toEqual({gold:0,spawn:false});
    });
    it('pays exactly one wall layer and materializes L3 replacement after real breach destruction',()=>{
        for(const lv of [1,2,3]){
            const s=fresh([{id:'bulldozer',level:lv},{id:'breach_bit',level:1}]);
            s.board.blocks=[cube('wall',4,2,-2)];
            const db=storage(),done=launch(db,initializeDraft(db,s),2);
            expect(done.snapshot.board.blocks.find(b=>b.id==='wall').val).toBe(-1);
            expect(done.snapshot.encounter.wallet).toBe(lv===1?0:5);
            s.board.blocks=[cube('wall',4,2,-1)];const d=storage(),result=launch(d,initializeDraft(d,s),2);
            expect(result.snapshot.board.blocks.some(b=>b.id==='wall')).toBe(false);
            expect(result.snapshot.encounter.wallet).toBe(15);expect(result.snapshot.encounter.eventFragments).toBe(1);
            expect(result.snapshot.board.blocks.length).toBe(lv===3?2:1);
            if(lv===3)expect([1,2]).toContain(result.snapshot.board.blocks.find(b=>b.id.includes('-bulldozer-')).val);
            expect(validDraft(result.snapshot)).toBe(true);
        }
    });
    it('rejects forged economy counters from unowned relics',()=>{
        for(const key of ['scavengerGold','bulldozerGold']){const s=fresh([]);s.board[key]=1;expect(validDraft(s)).toBe(false);}
    });
});
