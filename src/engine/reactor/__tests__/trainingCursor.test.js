import {describe,it,expect} from 'vitest';
import {TRAINING_KEY,readTrainingCursor,nextTrainingCursor,commitTrainingCursor,shouldOfferTraining} from '../trainingCursor.js';
import {LESSON_IDS} from '../trainingRuntime.js';
const db=()=>{const map=new Map([['qdrop_meta_save','original'],['qdrop_reactor_v5_draft_m1','draft'],['echo','echo']]);return {map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};};
const locks={request:async(key,options,fn)=>{expect(key).toBe(TRAINING_KEY);expect(options.mode).toBe('exclusive');return fn();}};
describe('Genesis presentation-only training cursor',()=>{
    it('resumes canonical lesson indices and completes only in sequence',async()=>{
        const s=db();
        let r=readTrainingCursor(s);
        expect(r.state.status).toBe('new');
        expect(shouldOfferTraining({stationKind:'first',cursor:r})).toBe(true);
        r=await commitTrainingCursor(s,locks,r.raw,{kind:'begin'});
        for(let i=0;i<LESSON_IDS.length;i++){
            const resumed=readTrainingCursor(s);
            expect(resumed.state.index).toBe(i);
            expect(nextTrainingCursor(resumed.state,{kind:'advance',index:i,lesson:'invalid'})).toBeNull();
            r=await commitTrainingCursor(s,locks,resumed.raw,{kind:'advance',index:i,lesson:LESSON_IDS[i]});
            expect(r.ok).toBe(true);
        }
        expect(r.state.status).toBe('completed');
        expect(shouldOfferTraining({stationKind:'first',cursor:r})).toBe(false);
        expect([...s.map].filter(([k])=>k!==TRAINING_KEY)).toEqual([...db().map]);
        r=await commitTrainingCursor(s,locks,r.raw,{kind:'restart'});
        expect(r.state).toMatchObject({status:'active',index:0});
    });
    it('rejects stale writes and never rewrites corrupt or future state',async()=>{
        const s=db(),r=await commitTrainingCursor(s,locks,null,{kind:'begin'});
        expect(r.ok).toBe(true);
        expect(await commitTrainingCursor(s,locks,null,{kind:'skip'})).toEqual({ok:false,error:'stale'});
        for(const raw of ['{broken',JSON.stringify({version:2,status:'active',index:1,revision:1}),JSON.stringify({...r.state,index:7}),JSON.stringify({...r.state,coins:99})]){
            s.map.set(TRAINING_KEY,raw);
            expect(readTrainingCursor(s).ok).toBe(false);
            expect((await commitTrainingCursor(s,locks,raw,{kind:'restart'})).ok).toBe(false);
            expect(s.map.get(TRAINING_KEY)).toBe(raw);
        }
    });
    it('allows skip and replay but protects existing saves and returning players',async()=>{
        const s=db(),fresh=readTrainingCursor(s);
        for(const stationKind of ['resume','claim','result','recover','echo','new'])
            expect(shouldOfferTraining({stationKind,cursor:fresh})).toBe(false);
        expect(shouldOfferTraining({stationKind:'first',returning:true,cursor:fresh})).toBe(false);
        expect(shouldOfferTraining({stationKind:'first',legacy:true,cursor:fresh})).toBe(false);
        const skipped=await commitTrainingCursor(s,locks,null,{kind:'skip'});
        expect(skipped.state.status).toBe('skipped');
        expect(shouldOfferTraining({stationKind:'first',cursor:skipped})).toBe(false);
        expect((await commitTrainingCursor(s,locks,skipped.raw,{kind:'restart'})).state.status).toBe('active');
    });
    it('fails closed without locks, on denied reads or quota errors',async()=>{
        const s=db();
        expect((await commitTrainingCursor(s,null,null,{kind:'begin'})).error).toBe('locks-unavailable');
        expect(s.map.has(TRAINING_KEY)).toBe(false);
        expect(readTrainingCursor({getItem(){throw Error('denied');}}).ok).toBe(false);
        expect((await commitTrainingCursor({...s,setItem(){throw Error('quota');}},locks,null,{kind:'begin'})).error).toBe('write-failed');
        expect(s.map.has(TRAINING_KEY)).toBe(false);
    });
});
