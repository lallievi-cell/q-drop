import {describe,it,expect} from 'vitest';
import process from 'node:process';
import {writeFileSync} from 'node:fs';
import {createMasteryRun} from '../mastery';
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
it('builds validated controlled visual fixtures for the four sectors',()=>{
    const fixtures=[];
    let route=createExpeditionRoute('ATLAS-VISUAL','visual-run');
    const masteryRun=createMasteryRun('core_standard','visual-run',false);
    for(let p=1;p<=12;p++){
        if([1,4,7,10].includes(p))fixtures.push({route,masteryRun,kind:'arena'});
        const shop=clearExpeditionPhase(route,p);
        let s=shop;
        if((p+1)%3===0)s=bindNextBoss(s,['kinetic','gatekeeper']);
        if([1,3,6,9].includes(p))fixtures.push({route:s,masteryRun,kind:'atlas'});
        if(p<12){
            const node=buildAtlasView(s,true).nodes.find(n=>n.status==='available'&&(n.type==='transit'||n.type==='boss'&&n.slot===0));
            expect(node).toBeTruthy();route=enter(s,node.id);
        }
    }
    expect(fixtures).toHaveLength(8);
    if(process.env.QDROP_ATLAS_FIXTURES)writeFileSync(process.env.QDROP_ATLAS_FIXTURES,JSON.stringify(fixtures));
});
