import {describe,it,expect} from 'vitest';
import {P14_MISSION_CAMPAIGN_ID,P14_ASCENT_CAMPAIGN_ID,P14_SECTOR_CAMPAIGN_ID} from '../campaignLayout.js';
import {createEncounter,settleEncounter,extractEncounter,nextActionId,validEncounter} from '../encounter.js';
import {sectorMission} from '../sectorMissions.js';
import {advanceBossProgress} from '../bossMissions.js';
import {ordinaryRouteMission} from '../routeIdentity.js';
const id=P14_MISSION_CAMPAIGN_ID;
const cases=[
    [4,'forge-anneal',20,[{type:'fusion'},{type:'hotzone',cells:[{r:4,c:0}]}]],
    [7,'probability-interference',25,[{type:'exchange'}]],
    [11,'entropy-distortion',30,[{type:'repulse'}]]
];
function settle(e,kind,events,score=e.score){
    const actionId=nextActionId(e),bossProgress=advanceBossProgress(e,{kind},events,actionId);
    return settleEncounter(e,{expectedRevision:e.revision,actionId,kind,score,hasLegalEntry:true,bossProgress,mission:bossProgress.length===2}).encounter;
}
describe('Versioned sector objective evidence',()=>{
    it('requires a merge caused by a real turn before portal opening for the Phase 2 trial',()=>{
        const e=settle(createEncounter({phase:2,campaignId:P14_ASCENT_CAMPAIGN_ID}),'opening',[]);
        const spin={type:'rotation',delta:90},merge={type:'fusion',rotation:true};
        const credit=(state,kind,events)=>advanceBossProgress(state,{kind},events,nextActionId(state));
        expect(credit(e,'launch',[spin,{...merge,rotation:false}])).toEqual([]);
        expect(credit(e,'launch',[{...spin,delta:0},merge])).toEqual([]);
        expect(credit(e,'gadget',[spin,merge])).toEqual([]);
        const portal=settle(e,'launch',[],e.contract.target);
        expect(credit(portal,'launch',[spin,merge])).toEqual([]);
        expect(extractEncounter(portal,{expectedRevision:portal.revision}).reward.breakdown.route).toBe(0);
    });
    it.each(cases)('credits two paid distinct actions at P%i, never opening/gadget/overrun',(phase,name,gold,events)=>{
        const m=sectorMission('transit',phase,id);
        expect(m).toMatchObject({id:name,target:2,gold});
        expect(ordinaryRouteMission('transit',phase,id)).toEqual(m);
        expect(sectorMission('transit',phase,P14_SECTOR_CAMPAIGN_ID)).toBeNull();
        let e=createEncounter({phase,campaignId:id});
        e=settle(e,'opening',events);expect(e.bossProgress).toEqual([]);
        e=settle(e,'gadget',events);expect(e.bossProgress).toEqual([]);
        e=settle(e,'launch',[]);expect(e.bossProgress).toEqual([]);
        e=settle(e,'launch',[...events,...events]);expect(e.bossProgress).toHaveLength(1);
        const bad={...e,bossProgress:[e.bossProgress[0],e.bossProgress[0]],mission:true};expect(validEncounter(bad)).toBe(false);
        e=settle(e,'launch',events,e.contract.target);expect(e.mission).toBe(true);expect(e.bossProgress).toHaveLength(2);
        expect(advanceBossProgress(e,{kind:'launch'},events,nextActionId(e))).toEqual(e.bossProgress);
        e=extractEncounter(e,{expectedRevision:e.revision});expect(e.reward.breakdown.route).toBe(gold);
    });
    it('keeps early and boss routes intact and allows extraction with incomplete sector goal',()=>{
        for(const p of [1,2,3,6,10,14])expect(sectorMission('transit',p,id)).toBeNull();
        for(const type of ['quarry','drift','shelter','overload','boss'])expect(sectorMission(type,4,id)).toBeNull();
        let e=createEncounter({phase:4,campaignId:id});
        e=settle(e,'opening',[]);
        e=settle(e,'launch',[],e.contract.target);
        expect(e.mission).toBe(false);expect(advanceBossProgress(e,{kind:'launch'},cases[0][3],nextActionId(e))).toEqual([]);
        expect(extractEncounter(e,{expectedRevision:e.revision}).reward.breakdown.route).toBe(0);
    });
});
