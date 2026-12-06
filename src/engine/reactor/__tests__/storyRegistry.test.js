import {describe,it,expect} from 'vitest';
import {PROLOGUE,SCENES,SPEAKERS,eligibleStoryScenes,nextStoryScene,isStorySceneId} from '../storyRegistry.js';
const receipt=(cleared,outcome='lost',campaignId='reactor-p14-ascent-e-v1')=>({version:2,cleared,outcome,campaignId});
const input=(receipts,extra={})=>({progress:{ok:true,receipts},stationKind:'new',...extra});
describe('Genesis story registry',()=>{
    it('has unique stable IDs, valid speaker keys and short original bilingual lines',()=>{
        expect(PROLOGUE).toHaveLength(3);
        expect(new Set(SCENES.map(s=>s.id)).size).toBe(SCENES.length);
        for(const s of SCENES){
            expect(isStorySceneId(s.id)).toBe(true);
            expect(s.lines.length).toBeGreaterThan(0);expect(s.lines.length).toBeLessThanOrEqual(3);
            for(const l of s.lines){expect(SPEAKERS[l.speaker]).toBeDefined();for(const lang of ['it','en']){expect(l[lang].length).toBeGreaterThan(5);expect(l[lang].split(/\s+/).length).toBeLessThanOrEqual(26);}}
        }
    });
    it('never reveals a future act or final answer before its actual claimed evidence',()=>{
        expect(eligibleStoryScenes(input([]))).toEqual([]);
        expect(nextStoryScene(input([receipt(0)]))?.id).toBe('return-first');
        expect(nextStoryScene(input([receipt(1)]))?.id).toBe('fracture-contact');
        expect(eligibleStoryScenes(input([receipt(1)])).map(s=>s.id)).toEqual(['fracture-contact','return-first']);
        expect(nextStoryScene(input([receipt(3)]))?.id).toBe('fracture-contact');
        expect(eligibleStoryScenes(input([receipt(6)])).map(s=>s.id)).toEqual(['fracture-contact','fracture-trace','fracture-memory','fracture-seal','forge-origin','return-first']);
        expect(eligibleStoryScenes(input([receipt(10)])).some(s=>s.id==='entropy-answer')).toBe(false);
        expect(nextStoryScene(input([receipt(14,'victory')],{seen:['fracture-contact','fracture-trace','fracture-memory','fracture-seal','forge-origin','probability-memory']}))?.id).toBe('entropy-answer');
        expect(eligibleStoryScenes(input([receipt(14,'victory')])).map(s=>s.id)).toEqual(['fracture-contact','fracture-trace','fracture-memory','fracture-seal','forge-origin','probability-memory','entropy-answer']);
        expect(eligibleStoryScenes(input([receipt(14,'victory','reactor-p14-finale-v1')]))).toEqual([]);
    });
    it('never plays while an existing run, claim, result, recovery or Echo needs attention',()=>{
        for(const stationKind of ['resume','claim','result','recover','echo'])expect(nextStoryScene(input([receipt(3)],{stationKind}))).toBeNull();
        for(const extra of [{busy:true},{error:true},{echo:true},{progress:{ok:false}}])expect(nextStoryScene(input([receipt(3)],extra))).toBeNull();
    });
    it('defers lower priorities and omits acknowledged/dismissed scenes without mutating input',()=>{
        const x=input([receipt(6),receipt(0)],{seen:['fracture-memory'],dismissed:['return-first']});
        const before=JSON.stringify(x);
        expect(eligibleStoryScenes(x).map(s=>s.id)).toEqual(['fracture-contact','fracture-trace','fracture-seal','forge-origin','return-vela']);
        expect(JSON.stringify(x)).toBe(before);
        expect(eligibleStoryScenes(input([receipt(0),receipt(0),receipt(0)])).map(s=>s.id)).toEqual(['return-first','return-vela','return-third']);
    });
});
