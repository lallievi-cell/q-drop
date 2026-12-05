import {describe,it,expect} from 'vitest';
import {signatureEncounter,planSignaturePulse} from '../signatureEncounters.js';
import {P14_SIGNATURE_CAMPAIGN_ID,P14_MISSION_CAMPAIGN_ID} from '../campaignLayout.js';
import {validTerrain} from '../terrain.js';
import {mapBoardToVisualCoords,mapVisualToBoardCoords} from '../../grid';
const id=P14_SIGNATURE_CAMPAIGN_ID;
const cube=(r,c,val=1)=>({id:r+':'+c,r,c,val,isFrozen:false});
describe('Deterministic signature chambers',()=>{
    it('restricts signature chambers to explicit transit choices before later bosses',()=>{
        for(let phase=1;phase<=14;phase++){
            expect(Boolean(signatureEncounter('transit',phase,id))).toBe([5,9,13].includes(phase));
            expect(signatureEncounter('shelter',phase,id)).toBeNull();
            expect(signatureEncounter('transit',phase,P14_MISSION_CAMPAIGN_ID)).toBeNull();
        }
    });
    it('places exact gravity-relative patterns and distinct optional instant exchange',()=>{
        for(const angle of [0,90,180,270,-90]){
            for(const [phase,pattern,instant] of [
                [5,[['hotzone',3,1],['hotzone',3,3],['corrosive',2,2]],null],
                [9,[['prism',2,2],['hotzone',3,2]],'portal'],
                [13,[['blackhole',2,1],['whitehole',2,3],['hotzone',3,2]],null]
            ]){
                const result=planSignaturePulse(signatureEncounter('transit',phase,id),[],angle);
                expect(result).toEqual({fields:pattern.map(([type,r,c])=>({type,...mapVisualToBoardCoords(c,r,angle)})),instant});
                expect(validTerrain(result.fields)).toBe(true);
            }
        }
    });
    it('preserves permanent fields and excludes occupied cells and entry row with deterministic fallback',()=>{
        const blocks=[cube(2,2,-2),cube(3,1)],permanent=[{type:'hotzone',r:3,c:3}];
        const before=JSON.stringify({blocks,permanent});
        for(const phase of [5,9,13])for(const angle of [0,90,180,270]){
            const chamber=signatureEncounter('transit',phase,id),result=planSignaturePulse(chamber,blocks,angle,permanent);
            expect(result).toEqual(planSignaturePulse(chamber,blocks,angle,permanent));expect(validTerrain(result.fields)).toBe(true);
            expect(result.fields[0]).toEqual(permanent[0]);
            expect(result.fields.slice(1).every(q=>mapBoardToVisualCoords(q.r,q.c,angle).r>0&&!blocks.some(b=>b.r===q.r&&b.c===q.c))).toBe(true);
        }
        expect(JSON.stringify({blocks,permanent})).toBe(before);
    });
    it('never creates half of the hole pair under saturated geometry',()=>{
        const chamber=signatureEncounter('transit',13,id),blocks=Array.from({length:25},(_,i)=>cube(Math.floor(i/5),i%5));
        expect(planSignaturePulse(chamber,blocks,0).fields).toEqual([]);
        expect(planSignaturePulse(chamber,blocks.slice(0,-1),0).fields.map(f=>f.type)).toEqual(['hotzone']);
        expect(planSignaturePulse(chamber,blocks.slice(0,-2),0).fields.map(f=>f.type)).toEqual(['blackhole','whitehole']);
    });
});
