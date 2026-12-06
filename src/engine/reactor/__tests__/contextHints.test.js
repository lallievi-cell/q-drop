import {describe,it,expect} from 'vitest';
import {HINTS,projectContextHint} from '../contextHints.js';
const snapshot={runId:'new-run',progressionMode:'random',configurationId:'core_standard:equilibrium',pending:null,board:{launchCount:0},mastery:{fusions:0},encounter:{status:'playing',contract:{phase:1,anomalyId:null}}};
const project={bossPhases:[3,6,10,14],shop:null,routeOffers:[],rareDraft:null};
const progress={ok:true,receipts:[]};
const hint=(options={})=>projectContextHint({snapshot,project,progress,screen:'arena',...options});
describe('Genesis read-only contextual hints',()=>{
    it('has concise bilingual text and no internal jargon',()=>{
        for(const text of Object.values(HINTS))for(const lang of ['it','en']){
            expect(text[lang].length).toBeGreaterThan(15);
            expect(text[lang].split(/\s+/).length).toBeLessThanOrEqual(24);
        }
    });
    it('teaches only a first launch or standard merge, not a trained or returning player',()=>{
        expect(hint()).toBe('launch');
        expect(hint({training:{state:{status:'completed'}}})).toBeNull();
        expect(hint({seen:['launch']})).toBeNull();
        expect(hint({snapshot:{...snapshot,board:{launchCount:1}}})).toBe('merge');
        expect(hint({snapshot:{...snapshot,configurationId:'core_caliber:precision',board:{launchCount:1}}})).toBeNull();
        expect(hint({snapshot:{...snapshot,board:{launchCount:1},mastery:{fusions:1}}})).toBeNull();
        expect(hint({progress:{ok:true,receipts:[{runId:'old',cleared:0}]}})).toBeNull();
    });
    it('uses actual current portal, workshop, route and boss evidence',()=>{
        const portal={...snapshot,encounter:{...snapshot.encounter,status:'portal',portal:{}}};
        const shop={...snapshot,encounter:{...snapshot.encounter,status:'shop'}};
        expect(hint({snapshot:portal})).toBe('portal');
        expect(hint({snapshot:{...portal,encounter:{...portal.encounter,portal:null}}})).toBeNull();
        expect(hint({snapshot:shop,screen:'workshop',project:{...project,shop:{offers:[]}}})).toBe('workshop');
        expect(hint({snapshot:shop,screen:'atlas',project:{...project,routeOffers:[{type:'transit'}]}})).toBe('atlas');
        expect(hint({snapshot:shop,screen:'atlas'})).toBeNull();
        const boss={...snapshot,encounter:{status:'playing',contract:{phase:3,anomalyId:'gatekeeper'}}};
        expect(hint({snapshot:boss})).toBe('boss');
        expect(hint({snapshot:boss,progress:{ok:true,receipts:[{runId:'old',cleared:3}]}})).toBeNull();
        expect(hint({snapshot:{...boss,encounter:{...boss.encounter,status:'shop'}},screen:'seal',project:{...project,rareDraft:{offers:['rare']}}})).toBe('seal');
    });
    it('never invents a loss cause or reward and respects hint priority',()=>{
        const lost={...snapshot,encounter:{...snapshot.encounter,status:'gameover',reason:'grid'}};
        expect(hint({snapshot:lost,screen:'recap',receiptState:'pending'})).toBe('lossGrid');
        expect(hint({snapshot:lost,screen:'recap',receiptState:'pending',seen:['lossGrid']})).toBe('claim');
        expect(hint({snapshot:lost,screen:'recap',receiptState:'claimed',seen:['lossGrid']})).toBeNull();
        expect(hint({snapshot:{...lost,encounter:{...lost.encounter,reason:'unknown'}},screen:'recap'})).toBeNull();
        expect(hint({screen:'research'})).toBe('research');
    });
    it('is pure and remains silent while resolving, recovering or practicing',()=>{
        const before=JSON.stringify({snapshot,project,progress});
        for(const options of [{enabled:false},{busy:true},{error:true},{echo:true},{modal:true},{autoClear:true},{progress:{ok:false}},{snapshot:{...snapshot,pending:{command:{}}}},{snapshot:{...snapshot,progressionMode:'practice'}}])expect(hint(options)).toBeNull();
        expect(JSON.stringify({snapshot,project,progress})).toBe(before);
    });
});
