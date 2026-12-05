import { describe, expect, it } from 'vitest';
import { createExpeditionRoute,clearExpeditionPhase,bindNextBoss,prepareRouteIntent,commitRouteIntent,normalizeExpeditionRoute } from '../routeProgress';
import { availableNodes } from '../atlasGraph';
const seed='QD-ROUTE',runId='test-run';
const clone=s=>JSON.parse(JSON.stringify(s));
const restore=s=>normalizeExpeditionRoute(clone(s),{seed,runId});
const current=s=>availableNodes({seed,phase:s.activeNode.p,currentId:s.activeNode.id,quarryFeasible:true});
const prepare=(s,nodeId,extra={})=>prepareRouteIntent(s,{nodeId,expectedRevision:s.revision,fingerprint:'board-state-1',rngState:42,...extra});
const enter=(s,nodeId,extra)=>{const staged=prepare(s,nodeId,extra);return commitRouteIntent(staged,staged.pendingIntent.txId);};
describe('expedition route boundary reducer',()=>{
    it('does not allow route selection while playing, stale revisions or re-entry',()=>{
        const s=createExpeditionRoute(seed,runId);
        expect(restore(s)).toEqual(s);
        expect(()=>prepare(s,current(s)[0].id)).toThrow();
        const shop=clearExpeditionPhase(s,1);
        expect(clearExpeditionPhase(shop,1)).toBe(shop);
        expect(()=>prepare(shop,current(shop)[0].id,{expectedRevision:0})).toThrow();
        const staged=prepare(shop,current(shop)[0].id);
        expect(restore(staged)).toEqual(staged);
        expect(()=>prepare(staged,current(shop)[0].id)).toThrow();
        expect(()=>commitRouteIntent(staged,'wrong')).toThrow();
        const next=commitRouteIntent(staged,staged.pendingIntent.txId);
        expect(next.activeNode.p).toBe(2);
        expect(next.history).toHaveLength(1);
        expect(restore(next)).toEqual(next);
        expect(()=>commitRouteIntent(next,staged.pendingIntent.txId)).toThrow();
    });
    it('binds immutable actual boss choices and gates quarry after the boss',()=>{
        let s=clearExpeditionPhase(createExpeditionRoute(seed,runId),1);
        s=clearExpeditionPhase(enter(s,current(s)[1].id),2);
        const boss=current(s)[1];
        expect(()=>prepare(s,boss.id)).toThrow();
        s=bindNextBoss(s,['kinetic','gatekeeper']);
        expect(bindNextBoss(s,['kinetic','gatekeeper'])).toBe(s);
        expect(()=>bindNextBoss(s,['photonic','gatekeeper'])).toThrow();
        expect(restore(s)).toEqual(s);
        s=enter(s,boss.id);
        expect(s.activeNode.anomalyId).toBe('gatekeeper');
        expect(restore(s)).toEqual(s);
        s=clearExpeditionPhase(s,3);
        const quarry=current(s).find(n=>n.type==='quarry');
        expect(()=>prepare(s,quarry.id)).toThrow();
        s=enter(s,quarry.id,{quarryFeasible:true});
        expect(s.activeNode.spec.extraWalls).toBe(2);
        expect(restore(s)).toEqual(s);
        s=clearExpeditionPhase(s,4);
        expect(()=>prepare(s,current(s)[2].id)).toThrow();
    });
    it('rejects altered snapshots rather than silently changing the route',()=>{
        let s=clearExpeditionPhase(createExpeditionRoute(seed,runId),1);
        s=prepare(s,current(s)[1].id);
        for(const corrupt of [
            x=>{x.revision++;},x=>{x.version=2;},x=>{x.history=[];},
            x=>{x.pendingIntent.to.spec.routeGold=900;},
            x=>{x.pendingIntent.rngState=-1;},
            x=>{x.pendingIntent.from='fake';},
            x=>{x.activeNode.id='fake';},
        ]){
            const raw=clone(s);corrupt(raw);
            expect(normalizeExpeditionRoute(raw,{seed,runId})).toBeNull();
        }
        expect(normalizeExpeditionRoute(clone(s),{seed:'other',runId})).toBeNull();
    });
});
