import { describe,expect,it } from 'vitest';
import { decodeExpeditionSave,CLASSIC_ROUTE,emptyPhaseJournal,normalizePhaseReceipt } from '../expeditionSave';
import { createExpeditionRoute } from '../routeProgress';
import { createMasteryRun,recordMasteryEvent } from '../mastery';
const loadout={coreId:'core_standard',configurationId:'core_standard:synthesis',rulesVersion:1,mode:'random'};
export function fixture(){
    return {version:4,gameState:'playing',phase:1,score:400,targetScore:1000,baseMoves:25,movesLeft:22,gold:0,
        blocks:[{id:'one',r:4,c:0,val:2}],boardAngle:0,rngState:123,runSeed:'QD-TEST',activeRelics:[],shopOffer:[],
        runLoadout:loadout,masteryRun:createMasteryRun('core_standard','run-1',true),
        runRoute:createExpeditionRoute('QD-TEST','run-1'),phaseJournal:emptyPhaseJournal()};
}
describe('isolated V4 migration codec',()=>{
    it('preserves V3 alternatives, shop, quarry, RNG and mastery',()=>{
        const s={...fixture(),version:3,gameState:'shop',phase:3,quarryRoute:true,
            pendingRareDraft:{choices:['a','b']},rngState:77,corePhaseState:{beaconRefunds:1},runRoute:undefined,phaseJournal:undefined};
        const d=decodeExpeditionSave(s);
        expect(d.ok).toBe(true);
        expect(d.snapshot).toMatchObject({version:4,runLoadout:loadout,runRoute:CLASSIC_ROUTE,phaseJournal:null,
            phase:3,quarryRoute:true,pendingRareDraft:s.pendingRareDraft,rngState:77,masteryRun:s.masteryRun,corePhaseState:{beaconRefunds:1}});
    });
    it('migrates old unversioned, V1 and V2 without inventing progression',()=>{
        for(const version of [undefined,1,2]){
            const d=decodeExpeditionSave({version,gameState:'playing',selectedCore:'core_caliber',blocks:[{id:'old',r:4,c:0,val:2}],rngState:77});
            expect(d.snapshot).toMatchObject({version:4,runRoute:CLASSIC_ROUTE,runLoadout:{configurationId:'core_caliber:mandrel',mode:'legacy'},masteryRun:null,rngState:77});
        }
    });
    it('retains terminal V3 receipts and rejects future versions',()=>{
        const run=recordMasteryEvent(fixture().masteryRun,{type:'finish'});
        expect(decodeExpeditionSave({version:3,gameState:'gameover',runLoadout:loadout,masteryRun:run}).snapshot.masteryRun.completed).toBe(true);
        expect(decodeExpeditionSave({...fixture(),version:5})).toEqual({ok:false,error:'version'});
    });
    it('validates actual expedition snapshots and rejects mismatched state',()=>{
        const s=fixture();
        expect(decodeExpeditionSave(s).ok).toBe(true);
        for(const patch of [{phase:2},{targetScore:900},{movesLeft:26},{runSeed:'different'},{rngState:-1},
            {activeAnomaly:{id:'photonic'}},{blocks:[...s.blocks,{id:'two',r:4,c:0,val:1}]},
            {runLoadout:{...loadout,mode:'daily'}},{phaseJournal:{version:1,sequence:1,receipt:{runId:'other',sequence:1,fragments:5,statsMax:{},statsAdd:{}}}}]){
            expect(decodeExpeditionSave({...s,...patch}).ok).toBe(false);
        }
        expect(normalizePhaseReceipt({runId:'__proto__',sequence:1,fragments:1,statsMax:{},statsAdd:{}})).toBeNull();
        expect(normalizePhaseReceipt({runId:'run-1',sequence:1,fragments:1,statsMax:{gold:100},statsAdd:{}})).toBeNull();
    });
});
