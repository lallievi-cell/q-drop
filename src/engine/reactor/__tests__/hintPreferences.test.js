import {describe,it,expect} from 'vitest';
import {HINT_PREF_KEY,readHintPreferences,nextHintPreferences,saveHintPreferences} from '../hintPreferences.js';
const db=()=>{const map=new Map([['qdrop_meta_save','original'],['qdrop_reactor_v5_draft_m1','draft']]);return {map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};};
const locks={request:async(key,options,fn)=>{expect(key).toBe(HINT_PREF_KEY);expect(options.mode).toBe('exclusive');return fn();}};
describe('Genesis hint preferences',()=>{
    it('persists explicit opt-out and acknowledged IDs without touching player storage',async()=>{
        const s=db();
        expect(readHintPreferences(s)).toEqual({ok:true,state:{version:1,enabled:true,seen:[]}});
        await saveHintPreferences(s,locks,{kind:'ack',id:'portal'});
        await saveHintPreferences(s,locks,{kind:'ack',id:'launch'});
        await saveHintPreferences(s,locks,{kind:'ack',id:'portal'});
        await saveHintPreferences(s,locks,{kind:'enabled',value:false});
        expect(readHintPreferences(s).state).toEqual({version:1,enabled:false,seen:['launch','portal']});
        await saveHintPreferences(s,locks,{kind:'enabled',value:true});
        expect(readHintPreferences(s).state.seen).toEqual(['launch','portal']);
        expect([...s.map].filter(([k])=>k!==HINT_PREF_KEY)).toEqual([...db().map]);
    });
    it('preserves invalid or unsupported bytes and fails safely without locks',async()=>{
        const s=db();
        for(const raw of ['{broken',JSON.stringify({version:2,enabled:true,seen:[]}),JSON.stringify({version:1,enabled:true,seen:['unknown']}),JSON.stringify({version:1,enabled:true,seen:['portal','launch']})]){
            s.map.set(HINT_PREF_KEY,raw);
            expect(readHintPreferences(s).ok).toBe(false);
            expect((await saveHintPreferences(s,locks,{kind:'enabled',value:false})).ok).toBe(false);
            expect(s.map.get(HINT_PREF_KEY)).toBe(raw);
        }
        expect((await saveHintPreferences(db(),null,{kind:'ack',id:'launch'})).ok).toBe(false);
        expect(nextHintPreferences(readHintPreferences(db()).state,{kind:'ack',id:'__proto__'})).toBeNull();
    });
});
