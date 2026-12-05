import {describe,it,expect} from 'vitest';
import {atlasDestinations,atlasFrontier,routeAdmitted,SEEDED_ATLAS} from '../atlas.js';
import {PILOT_BOSS_ANOMALIES} from '../anomalyLoadout.js';
import {buildResearchSnapshot} from '../marketResearch.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,readDraft,validDraft} from '../saveDraft.js';
import {resolvePhaseTwoEntry} from '../phaseEntry.js';
import {projectReactorRun} from '../runProjection.js';
const configurationId='core_standard:equilibrium';
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const cube=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
const shot={kind:'launch',lane:2,rotation:null};
const stage=(db,r,command)=>stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});
function act(db,r,c){const p=stage(db,r,c);expect(p.ok,p.error).toBe(true);const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveEntry:resolvePhaseTwoEntry});expect(done.ok,done.error).toBe(true);return done;}
function high(s){s.board.blocks=[cube('a',4,0,10),cube('b',4,1,10)];s.board.angle=0;s.board.nextPiece=10;s.board.maxBlock=10;return s;}
function clear(seed){
    const research=buildResearchSnapshot({seed,configurationId}),s=high(createInitialReactorDraft({runId:'atlas-test',seed,configurationId,research,atlasMode:SEEDED_ATLAS}));
    s.encounter.wallet=500;
    const db=storage(),shop=act(db,act(db,initializeDraft(db,s),shot),{kind:'extract'});
    return {db,shop};
}
describe('Versioned deterministic curated Atlas',()=>{
    it('always offers central Transit and two distinct side routes, two distinct bosses and covers all identities across 1000 seeds',()=>{
        const ordinary=new Map(),bosses=new Map();
        for(let i=0;i<1000;i++){
            const seed='atlas-'+i,research=buildResearchSnapshot({seed,configurationId}),opts={mode:SEEDED_ATLAS,research};
            const normal=atlasDestinations(seed,2,opts),boss=atlasDestinations(seed,3,opts);
            expect(normal).toEqual(atlasDestinations(seed,2,opts));expect(boss).toEqual(atlasDestinations(seed,3,opts));
            expect(normal.map(r=>r.lane)).toEqual([-1,0,1]);expect(normal[1].type).toBe('transit');expect(new Set(normal.map(r=>r.nodeId)).size).toBe(3);
            expect(boss.map(r=>r.lane)).toEqual([-1,1]);expect(new Set(boss.map(r=>r.anomalyId)).size).toBe(2);
            for(const r of normal)ordinary.set(r.type,(ordinary.get(r.type)??0)+1);
            for(const r of boss)bosses.set(r.anomalyId,(bosses.get(r.anomalyId)??0)+1);
        }
        expect([...ordinary.keys()].sort()).toEqual(['drift','overload','shelter','transit']);
        expect([...bosses.keys()].sort()).toEqual([...PILOT_BOSS_ANOMALIES].sort());
        expect(ordinary.get('transit')).toBe(1000);
        for(const [id,n] of ordinary)if(id!=='transit')expect(n).toBeGreaterThan(500);
        for(const n of bosses.values())expect(n).toBeGreaterThan(140);
    });
    it('freezes routes through actual buy/reroll/reload and rejects unoffered destinations, including forged current contract',()=>{
        const {db,shop}=clear('atlas-actual'),before=projectReactorRun(shop.snapshot),routes=before.routeOffers;
        expect(routes).toHaveLength(3);expect(before.atlas.unknown).toEqual([{phase:3,kind:'boss'}]);
        expect(before.atlas.next).toHaveLength(3);expect(before.atlas.visited).toEqual([{phase:1,type:'transit',anomalyId:null,cleared:true}]);
        const forbidden=['shelter','overload','drift'].find(type=>!routes.some(r=>r.type===type));
        expect(stage(db,shop,{kind:'enter',type:forbidden,maintenance:[]}).ok).toBe(false);
        const bought=act(db,shop,{kind:'buy',id:before.shop.offers.find(o=>o.available).id}),rerolled=act(db,bought,{kind:'reroll'});
        expect(projectReactorRun(rerolled.snapshot).routeOffers).toEqual(routes);
        expect(atlasFrontier(readDraft(db).snapshot)).toEqual(before.atlas);
        // Keep the forced triple-ten P2 fixture neutral. The purchased item may
        // change group size or promotion rules; its acquisition and resale
        // are still real committed transactions in the tested history.
        const sold=act(db,rerolled,{kind:'sell',id:bought.snapshot.market.find(a=>a.kind==='buy').id});
        expect(projectReactorRun(sold.snapshot).routeOffers).toEqual(routes);
        const entry=act(db,sold,{kind:'enter',type:'transit',maintenance:[]});
        expect(entry.snapshot.encounter.contract.type).toBe('transit');
        expect(routeAdmitted(entry.snapshot,2,forbidden)).toBe(false);
        const db2=storage(),p2=act(db2,act(db2,initializeDraft(db2,high(entry.snapshot)),shot),{kind:'extract'});
        const bossOffers=projectReactorRun(p2.snapshot).routeOffers;expect(bossOffers).toHaveLength(2);
        const omitted=PILOT_BOSS_ANOMALIES.find(id=>!bossOffers.some(r=>r.anomalyId===id));
        expect(stage(db2,p2,{kind:'enter',type:'boss',anomalyId:omitted,maintenance:[]}).ok).toBe(false);
        const boss=act(db2,p2,{kind:'enter',type:'boss',anomalyId:bossOffers[0].anomalyId,maintenance:[]});
        expect(validDraft(boss.snapshot)).toBe(true);expect(atlasFrontier(boss.snapshot).visited.map(v=>v.type)).toEqual(['transit','transit','boss']);
        // Use the authentic alternate contract in an open fixture, then
        // change only atlas mode; a structurally valid but unoffered route
        // must not become a valid seeded history.
        const open=structuredClone(p2.snapshot);open.atlasMode='open';
        const db3=storage(),alternate=act(db3,initializeDraft(db3,open),{kind:'enter',type:'boss',anomalyId:omitted,maintenance:[]});
        expect(validDraft({...alternate.snapshot,atlasMode:SEEDED_ATLAS})).toBe(false);
    });
    it('keeps the restricted comparison and open curated fixtures exhaustive',()=>{
        const research=buildResearchSnapshot({seed:'open',configurationId});
        expect(atlasDestinations('open',2)).toHaveLength(3);
        expect(atlasDestinations('open',2,{research})).toHaveLength(4);
        expect(atlasDestinations('open',3)).toHaveLength(9);
        expect(()=>atlasDestinations('open',2,{mode:SEEDED_ATLAS})).toThrow();
    });
});
