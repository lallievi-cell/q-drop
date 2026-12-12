import {describe,it,expect} from 'vitest';
import {STORY_SCENES,eligibleStoryScenes} from '../storyRegistry.js';
import {STORY_KEY,readStoryProgress,nextStoryProgress,saveStoryProgress,projectStoryJournal,shouldOfferPrologue,groupStoryJournal,storyChapter} from '../storyProgress.js';
const db=()=>{const map=new Map([['qdrop_meta_save','original'],['qdrop_reactor_v5_draft_m1','draft']]);return {map,get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};};
const locks={request:async(key,options,fn)=>{expect(key).toBe(STORY_KEY);expect(options.mode).toBe('exclusive');return fn();}};
const evidence=(cleared,outcome='lost')=>({ok:true,receipts:[{campaignId:'reactor-p14-ascent-e-v1',version:2,cleared,outcome}]});
describe('Genesis isolated story journal',()=>{
    it('offers an unseen prologue on a new expedition, and preserves a read intro',async()=>{
        const s=db(),fresh=readStoryProgress(s);
        expect(shouldOfferPrologue({state:fresh.state,stationKind:'first',validProgress:true})).toBe(true);
        expect(shouldOfferPrologue({state:fresh.state,stationKind:'new',validProgress:true})).toBe(true);
        for(const extra of [{validProgress:false},{stationKind:'resume'},{stationKind:'claim'},{stationKind:'recover'},{stationKind:'echo'}])
            expect(shouldOfferPrologue({state:fresh.state,stationKind:'first',validProgress:true,...extra})).toBe(false);
        let r=await saveStoryProgress(s,locks,{kind:'intro-skip'});
        expect(r.state.intro).toBe('skipped');
        expect(projectStoryJournal({progress:evidence(0),state:r.state})).toHaveLength(3);
        r=await saveStoryProgress(s,locks,{kind:'intro-seen'});
        expect(r.state.intro).toBe('seen');
        expect((await saveStoryProgress(s,locks,{kind:'intro-skip'})).state.intro).toBe('seen');
        expect([...s.map].filter(([k])=>k!==STORY_KEY)).toEqual([...db().map]);
    });
    it('unlocks a live transmission at extraction and can archive it before a terminal receipt',()=>{
        const progress={ok:true,receipts:[]},state=readStoryProgress(db()).state;
        const flight={progressionMode:'random',history:[],encounter:{status:'shop',reward:{},contract:{campaignId:'reactor-p14-ascent-e-v1'}}};
        const cmd={kind:'scene-seen',id:'fracture-contact'};
        expect(nextStoryProgress(state,cmd,progress,{...flight,progressionMode:'practice'})).toBeNull();
        expect(nextStoryProgress(state,cmd,progress,{...flight,encounter:{...flight.encounter,status:'portal',reward:null}})).toBeNull();
        const seen=nextStoryProgress(state,cmd,progress,flight);
        expect(projectStoryJournal({progress,state:seen,flight}).map(e=>e.scene.id)).toEqual([cmd.id]);
        expect(nextStoryProgress(state,{...cmd,id:'entropy-answer'},progress,flight)).toBeNull();
    });
    it('only acknowledges actual eligible story beats and supports idempotent replay',()=>{
        const state=readStoryProgress(db()).state;
        expect(nextStoryProgress(state,{kind:'scene-seen',id:'entropy-answer'},evidence(10))).toBeNull();
        expect(nextStoryProgress(state,{kind:'scene-seen',id:'unknown'},evidence(14,'victory'))).toBeNull();
        const dismissed=nextStoryProgress(state,{kind:'scene-dismiss',id:'fracture-memory'},evidence(3));
        expect(dismissed.dismissed).toEqual(['fracture-memory']);
        const seen=nextStoryProgress(dismissed,{kind:'scene-seen',id:'fracture-memory'},evidence(3));
        expect(seen).toMatchObject({seen:['fracture-memory'],dismissed:[]});
        expect(nextStoryProgress(seen,{kind:'scene-seen',id:'fracture-memory'},evidence(3))).toEqual(seen);
        expect(nextStoryProgress(seen,{kind:'scene-dismiss',id:'fracture-memory'},evidence(3))).toEqual(seen);
        expect(projectStoryJournal({progress:evidence(3),state:seen}).map(x=>x.scene.id)).toEqual(['fracture-memory']);
        expect(projectStoryJournal({progress:evidence(0),state:seen})).toEqual([]);
    });
    it('fits a complete campaign archive inside the bounded existing journal and replays in narrative order',()=>{
        const s=db();
        const progress={ok:true,receipts:[...Array.from({length:5},()=>({...evidence(6).receipts[0],mastery:{beaconCaptures:1}})),...Array.from({length:2},()=>evidence(14,'victory').receipts[0])]};
        let state=readStoryProgress(s).state;
        for(let i=0;i<STORY_SCENES.length;i++){
            const [scene]=eligibleStoryScenes({progress,stationKind:'new',seen:state.seen});
            expect(scene).toBeDefined();
            state=nextStoryProgress(state,{kind:'scene-seen',id:scene.id},progress);
        }
        expect(state.seen).toHaveLength(45);
        const raw=JSON.stringify(state);expect(raw.length).toBeLessThan(2048);
        s.setItem(STORY_KEY,raw);expect(readStoryProgress(s).ok).toBe(true);
        expect(projectStoryJournal({progress,state}).map(x=>x.scene.id)).toEqual(eligibleStoryScenes({progress,stationKind:'new',readScenes:state.seen}).map(s=>s.id));
    });
    it('remembers beacon surveys across expeditions and waits for the pilot to hear each witness',()=>{
        const run=(runId,captures,cleared=3)=>({...evidence(cleared).receipts[0],runId,mastery:{beaconCaptures:captures}});
        const progress={ok:true,receipts:[run('first',5)]};
        let state=readStoryProgress(db()).state;
        const read=id=>nextStoryProgress(state,{kind:'scene-seen',id},progress);
        const first='return-nadir-tape',second='return-nadir-sign',last='return-nadir-bread';
        state=nextStoryProgress(state,{kind:'scene-dismiss',id:first},progress);
        expect(read(second)).toBeNull();
        expect(nextStoryProgress(state,{kind:'scene-seen',id:second},
            {ok:true,receipts:[run('first',5),run('second',1)]})).toBeNull();
        state=read(first);
        expect(read(second)).toBeNull();
        progress.receipts.push(run('second',0,10),{...run('practice-campaign',2),campaignId:'reactor-p14-finale-v1'});
        expect(read(second)).toBeNull();
        progress.receipts.push(run('third',1));
        state=read(second);
        expect(read(last)).toBeNull();
        state=read('sea-name');
        state=read(last);
        expect(projectStoryJournal({progress,state}).map(e=>e.scene.id)).toContain(last);
        const noSurveys={ok:true,receipts:[run('no-surveys',0,10)]};
        expect(projectStoryJournal({progress:noSurveys,state}).map(e=>e.scene.id)).toEqual(['sea-name']);
    });
    it('groups only verified archived scenes by act without adding locked chapters',()=>{
        const initial=readStoryProgress(db()).state;
        expect(groupStoryJournal(projectStoryJournal({progress:evidence(0),state:initial}))).toEqual([]);
        let state=nextStoryProgress(initial,{kind:'scene-seen',id:'fracture-contact'},evidence(1));
        state=nextStoryProgress(state,{kind:'scene-dismiss',id:'return-first'},evidence(1));
        const projection=projectStoryJournal({progress:evidence(1),state});
        const grouped=groupStoryJournal(projection);
        expect(grouped.map(g=>g.id)).toEqual(['returns','fracture']);
        expect(grouped.flatMap(g=>g.items).map(x=>x.scene.id)).toEqual(['return-first','fracture-contact']);
        expect(grouped[0].items[0].status).toBe('dismissed');
        expect(STORY_SCENES.every(s=>storyChapter(s))).toBe(true);
        expect(storyChapter({gate:'intro'})).toBeNull();
        expect(storyChapter({gate:'clear-99'})).toBeNull();
        expect(groupStoryJournal(projectStoryJournal({progress:evidence(0,'victory'),state}))).toEqual([]);
    });
    it('verifies real durable receipts again before accepting a persisted scene acknowledgement',async()=>{
        const s=db();
        expect(await saveStoryProgress(s,locks,{kind:'scene-seen',id:'entropy-answer'})).toEqual({ok:false,error:'invalid-transition'});
        expect(s.map.has(STORY_KEY)).toBe(false);
    });
    it('preserves invalid or future data, fails closed on unsupported storage, never fabricates rewards',async()=>{
        const s=db(),initial=readStoryProgress(s).state;
        for(const raw of ['{broken',JSON.stringify({...initial,version:2}),JSON.stringify({...initial,seen:['entropy-answer'],dismissed:['entropy-answer']}),JSON.stringify({...initial,seen:['unknown']}),JSON.stringify({...initial,fragments:100})]){
            s.map.set(STORY_KEY,raw);
            expect(readStoryProgress(s).ok).toBe(false);
            expect((await saveStoryProgress(s,locks,{kind:'intro-seen'})).ok).toBe(false);
            expect(s.map.get(STORY_KEY)).toBe(raw);
        }
        expect((await saveStoryProgress(db(),null,{kind:'intro-seen'})).error).toBe('locks-unavailable');
        expect((await saveStoryProgress({...db(),setItem(){throw Error('quota');}},locks,{kind:'intro-seen'})).error).toBe('write-failed');
    });
});
