import {describe,it,expect} from 'vitest';
import {inspectWorkshopOffer,workshopCapacity} from '../workshopPreview.js';
import {P14_ASCENT_CAMPAIGN_ID,P14_SYNERGY_CAMPAIGN_ID} from '../campaignLayout.js';
const offer=(id,level=1,price=20,available=true)=>({id,level,price,available});
const relic=(id,level=1)=>({id,level});
describe('Read-only workshop offer inspector',()=>{
    const full=['discount','recycler','condensatore','permafrost'].map(id=>relic(id));
    it('predicts actual normal slots, gold, and full-capacity purchases without mutation',()=>{
        for(const curated of [false,true]){
            const before=JSON.stringify(full);
            expect(inspectWorkshopOffer(offer('mirror',1,20,false),full,80,curated)).toMatchObject({reason:'capacity',walletAfter:null,before:{used:4,limit:4}});
            expect(inspectWorkshopOffer(offer('discount',2),full,80,curated)).toMatchObject({oldLevel:1,newLevel:2,after:{used:4,limit:4},walletAfter:60,reason:null});
            expect(inspectWorkshopOffer(offer('modular_interface'),full,80,curated)).toMatchObject({after:{used:5,limit:6},walletAfter:60,reason:null});
            expect(JSON.stringify(full)).toBe(before);
        }
    });
    it('handles the real Gyroscope jump from level I to III, zero cost and unavailable offers',()=>{
        const owned=[relic('giroscopio')];
        expect(inspectWorkshopOffer(offer('giroscopio',3,20),owned,20,true)).toMatchObject({oldLevel:1,newLevel:3,walletAfter:0,reason:null});
        expect(inspectWorkshopOffer(offer('giroscopio',2,20,false),owned,80,true).reason).toBe('level');
        expect(inspectWorkshopOffer(offer('discount',1,20,false),[],19,true).reason).toBe('gold');
        expect(inspectWorkshopOffer(offer('discount',1,20,false),[],30,true).reason).toBe('unavailable');
        expect(inspectWorkshopOffer(offer('discount',1,0),[],0,true).walletAfter).toBe(0);
        expect(inspectWorkshopOffer(null,[],0,true)).toBeNull();
    });
    it('excludes rare seals from normal capacity and projects modular upgrades',()=>{
        const owned=[...full,relic('modular_interface'),relic('temporal_echo')];
        expect(workshopCapacity(owned,true)).toEqual({used:5,limit:6});
        expect(inspectWorkshopOffer(offer('modular_interface',2),owned,80,true).after).toEqual({used:5,limit:7});
    });
});

describe('Sector capacity in the actual workshop inspector',()=>{
    it('predicts a fifth slot only after first boss and excludes rare seals',()=>{
        const owned=['discount','recycler','condensatore','permafrost','temporal_echo'].map(id=>relic(id));
        expect(workshopCapacity(owned,true,P14_ASCENT_CAMPAIGN_ID,3)).toEqual({used:4,limit:4});
        expect(workshopCapacity(owned,true,P14_ASCENT_CAMPAIGN_ID,4)).toEqual({used:4,limit:5});
        expect(inspectWorkshopOffer(offer('mirror'),owned,80,true,P14_ASCENT_CAMPAIGN_ID,4)).toMatchObject({after:{used:5,limit:5},walletAfter:60,reason:null});
        expect(inspectWorkshopOffer(offer('mirror',1,20,false),owned,80,true,P14_SYNERGY_CAMPAIGN_ID,4)).toMatchObject({reason:'capacity',walletAfter:null});
        expect(inspectWorkshopOffer(offer('modular_interface'),owned,80,true,P14_ASCENT_CAMPAIGN_ID,11).after).toEqual({used:5,limit:9});
    });
});
