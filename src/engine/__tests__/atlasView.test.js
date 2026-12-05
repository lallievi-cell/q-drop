import {describe,it,expect} from 'vitest';
import {buildAtlasView} from '../atlasView';
import {createExpeditionRoute,clearExpeditionPhase,prepareRouteIntent,commitRouteIntent,bindNextBoss} from '../routeProgress';
const enter=(s,id)=>{const a=prepareRouteIntent(s,{nodeId:id,expectedRevision:s.revision,quarryFeasible:true,fingerprint:'test',rngState:1});return commitRouteIntent(a,a.pendingIntent.txId);};
describe('Atlas visual projection',()=>{
    it('never reveals an unbound future anomaly or enables a future node',()=>{
        const s=clearExpeditionPhase(createExpeditionRoute('ATLAS','test'),1);
        const v=buildAtlasView(s);
        expect(v.rows.length).toBe(3);
        expect(v.nodes.filter(n=>n.type==='boss').every(n=>n.anomalyId===null&&n.status==='future')).toBe(true);
        expect(v.nodes.filter(n=>n.status==='available').every(n=>n.p===2)).toBe(true);
        expect(v.edges.filter(e=>e.status==='available').length).toBe(3);
    });
    it('binds exact alternate boss and shows cross-sector connection with blocked quarry',()=>{
        let s=clearExpeditionPhase(createExpeditionRoute('ATLAS','test'),1);
        s=clearExpeditionPhase(enter(s,buildAtlasView(s).nodes.find(n=>n.p===2&&n.type==='transit').id),2);
        s=bindNextBoss(s,['kinetic','gatekeeper']);
        expect(buildAtlasView(s).nodes.filter(n=>n.type==='boss').map(n=>n.anomalyId)).toEqual(['kinetic','gatekeeper']);
        s=clearExpeditionPhase(enter(s,buildAtlasView(s).nodes.find(n=>n.slot===1).id),3);
        const v=buildAtlasView(s);
        expect(v.theme).toBe('forge');expect(v.rows.length).toBe(4);
        expect(v.rows[0][0].status).toBe('current');
        expect(v.nodes.find(n=>n.type==='quarry').status).toBe('blocked');
        expect(buildAtlasView(s,true).nodes.find(n=>n.type==='quarry').status).toBe('available');
    });
});