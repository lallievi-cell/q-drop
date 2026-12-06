import {describe,it,expect} from 'vitest';
import {createTrainingSession,LESSON_IDS} from '../trainingRuntime.js';
import {validDraft} from '../saveDraft.js';
import {terminalReceipt} from '../progressionReceipts.js';
const shot=(lane,joker=false)=>({kind:'launch',lane,rotation:null,...(joker?{joker:true}:{})});
const scripts={
    launch:[shot(1)],
    merge:[shot(2)],
    reserve:[{kind:'reserve'},{kind:'reserve'}],
    rotation:[shot(3)],
    laser:[{kind:'gadget',id:'disruptor',r:4,c:2}],
    joker:[shot(2,true)],
    portal:[shot(2),{kind:'extract'}],
};
describe('Genesis isolated training',()=>{
    for(const id of LESSON_IDS)it('completes '+id+' with the real committed V2 resolver',()=>{
        const t=createTrainingSession(id),start=t.read();
        expect(validDraft(start.snapshot)).toBe(true);
        expect(start.snapshot.encounter.contract.campaignId).toBe('reactor-p14-ascent-e-v1');
        expect(start.snapshot.progressionMode).toBe('practice');
        expect(t.dispatch({kind:'buy',id:'recycler'}).ok).toBe(false);
        expect(t.read()).toEqual(start);
        for(const command of scripts[id]){
            const before=t.read(),r=t.dispatch(command);
            expect(r.ok,JSON.stringify({id,command,error:r.error})).toBe(true);
            expect(validDraft(r.snapshot)).toBe(true);
            expect(r.snapshot.revision).toBe(before.snapshot.revision+1);
            expect(r.snapshot.pending).toBeNull();
            expect(terminalReceipt(r.snapshot)).toBeNull();
            expect(Object.values(r.snapshot.mastery).every(n=>n===0)).toBe(true);
        }
        expect(t.read().complete).toBe(true);
        const done=t.read();
        expect(t.dispatch(scripts[id][0]).ok).toBe(false);
        expect(t.read()).toEqual(done);
        t.retry();expect(t.read()).toEqual(start);
        for(const command of scripts[id])expect(t.dispatch(command).ok).toBe(true);
        expect(t.read()).toEqual(done);
    });
    it('does not expose mutable state or a way to inject a real save',()=>{
        const a=createTrainingSession('merge'),b=createTrainingSession('merge'),first=a.read();
        const external=a.read();external.snapshot.encounter.score=999999;external.snapshot.board.blocks.length=0;
        expect(a.read()).toEqual(first);
        expect(a.dispatch(shot(0)).ok).toBe(false);expect(a.read()).toEqual(first);
        expect(a.dispatch(shot(2)).ok).toBe(true);
        expect(b.read()).toEqual(first);
        expect(()=>createTrainingSession('unknown')).toThrow();
    });
});