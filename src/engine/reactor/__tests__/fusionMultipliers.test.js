import {describe,it,expect} from 'vitest';
import {fusionMultipliers} from '../fusionMultipliers.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft} from '../saveDraft.js';

describe('live fusion multiplier',()=>{
    it('matches the points awarded by the paid launch',()=>{
        const s=createInitialReactorDraft({runId:'flight-factor',seed:'flight-factor',relics:[{id:'multiplier',level:2}]});
        s.board.streak=2;s.board.runMultiplier=2;
        s.board.blocks=[1,3].map(c=>({id:'side-'+c,r:4,c,val:1,isFrozen:false}));
        const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
        const r=initializeDraft(storage,s),command={kind:'launch',lane:2,rotation:null};
        const pending=stageDraft(storage,{expectedRaw:r.raw,expectedRevision:s.revision,command});
        const terms=fusionMultipliers(s);
        expect(terms).toMatchObject({base:2,streak:1.5,run:2,total:6});
        expect(resolveReactorBoard(pending.snapshot,command).evidence.score).toBe(75*terms.total);
    });
    it('locks energy, Overdrive and wallet bonuses at launch, and updates pressure for the settled wave',()=>{
        const s=createInitialReactorDraft({runId:'mix',seed:'mix'});
        s.relics=['last_breath','overdrive','capitalist','extreme_pressure'].map(id=>({id,level:1}));
        s.encounter.wallet=80;s.encounter.energy.current=2;s.board.overdriveTurns=1;
        const wave={...s.board,overdriveTurns:0,blocks:Array.from({length:16},()=>({}))};
        expect(fusionMultipliers(s,wave)).toMatchObject({pressure:.5,capital:.2,drive:2,breath:1.5,total:5.1});
        expect(fusionMultipliers(s,wave,false)).toMatchObject({drive:1,breath:1});
        s.encounter.portal={};expect(fusionMultipliers(s,wave).breath).toBe(1);
    });
});
