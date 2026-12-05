import {describe,it,expect} from 'vitest';
import {advanceBossProgress,bossMission,validBossProgress,projectBossMission} from '../bossMissions.js';
import {ANOMALIES} from '../rules.js';
import {createEncounter} from '../encounter.js';
const create=id=>createEncounter({phase:3,type:'boss',anomalyId:id});
const fusion=(wave=1,extra={})=>({type:'fusion',wave,size:3,value:3,rotation:false,...extra});
const shot=lane=>({kind:'launch',lane,rotation:null});
const step=(e,command,events,index)=>({...e,revision:index,bossProgress:advanceBossProgress(e,command,events,'p3:a'+index)});
describe('GDD boss missions and distinct receipts',()=>{
    it('declares all nine, each worth exactly ten gold and with a bilingual label',()=>{
        for(const id of ANOMALIES){const m=bossMission(id);expect(m.gold).toBe(10);expect(m.target).toBeGreaterThan(0);expect(m.it&&m.en).toBeTruthy();expect(validBossProgress(create(id))).toBe(true);}
    });
    it('counts unique paid lanes, beacons and productive rotations, not reserve or repeated lane',()=>{
        let g=create('gatekeeper');
        for(const [i,lane] of [1,1,3,4,0,2].entries())g=step(g,shot(lane),[],i+2);
        expect(g.bossProgress).toEqual([1,3,4,0]);expect(validBossProgress(g)).toBe(true);
        let p=create('parallax');p=step(p,shot(2),[{type:'beacon'}],2);p=step(p,{kind:'reserve'},[{type:'beacon'}],3);expect(p.bossProgress).toEqual(['p3:a2']);
        let k=create('kinetic');k=step(k,shot(2),[{type:'rotation',delta:0},fusion(1,{rotation:true})],2);expect(k.bossProgress).toEqual([]);
        k=step(k,shot(2),[{type:'rotation',delta:90},fusion(1,{rotation:true}),fusion(2,{rotation:true})],3);expect(k.bossProgress).toEqual(['p3:a3']);
    });
    it('counts real fusion, distinct destroyed walls, center adjacency, cascades and created rank',()=>{
        const e=step(create('entropic'),shot(0),[fusion(),fusion(2)],2);expect(e.bossProgress).toHaveLength(2);
        let w=step(create('petrifying'),{kind:'gadget'},[{type:'wall-destroyed',id:'w',source:'laser'},{type:'wall-destroyed',id:'w',source:'laser'},{type:'wall-destroyed',id:'fake',source:'shield'}],2);
        expect(w.bossProgress).toEqual(['w']);w=step(w,shot(1),[{type:'wall-destroyed',id:'other',source:'fusion'}],3);expect(w.bossProgress).toEqual(['w','other']);
        let h=step(create('event_horizon'),shot(2),[fusion(1,{cells:[{r:0,c:0}]}),fusion(2,{cells:[{r:2,c:1}]})],2);expect(h.bossProgress).toEqual(['p3:a2:f1']);
        let s=step(create('seismic'),shot(0),[fusion(),fusion()],2);expect(s.bossProgress).toEqual([]);s=step(s,shot(0),[fusion(),fusion(2),fusion(3)],3);expect(s.bossProgress).toEqual(['p3:a3']);
        let m=step(create('mutant'),shot(1),[fusion(1,{resultValue:3})],2);expect(m.bossProgress).toEqual([]);m=step(m,shot(1),[fusion(1,{resultValue:4})],3);expect(m.bossProgress).toEqual(['p3:a3']);
    });
    it('freezes progress at portal, refuses opening and validates token bounds',()=>{
        let e=step(create('entropic'),shot(1),[fusion()],2);e.portal={openedAtAction:'p3:a2'};
        expect(advanceBossProgress(e,shot(2),[fusion(),fusion(2)],'p3:a3')).toEqual(e.bossProgress);
        expect(advanceBossProgress(create('entropic'),{kind:'opening'},[fusion()],'p3:a1')).toEqual([]);
        expect(validBossProgress({...e,bossProgress:['p3:a3:f0']})).toBe(false);
        expect(validBossProgress({...e,bossProgress:['p3:a2:f0','p3:a2:f0']})).toBe(false);
        expect(projectBossMission(e)).toMatchObject({progress:1,locked:true,complete:false});
        const p=create('photonic');expect(projectBossMission(p)).toMatchObject({progress:2,atExtraction:true,complete:false});
        expect(advanceBossProgress(p,shot(1),[fusion()],'p3:a2')).toEqual([]);
    });
});
