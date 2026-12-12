import {describe,it,expect} from 'vitest';
import {PROLOGUE,SCENES,SPEAKERS,STORY_TITLES,storyTitle,eligibleStoryScenes,nextStoryScene,storyOffers,isStorySceneId} from '../storyRegistry.js';
const receipt=(cleared,outcome='lost',campaignId='reactor-p14-ascent-e-v1')=>({version:2,cleared,outcome,campaignId});
const input=(receipts,extra={})=>({progress:{ok:true,receipts},stationKind:'new',...extra});
describe('Genesis story registry',()=>{
    it('has unique stable IDs, valid speaker keys and short original bilingual lines',()=>{
        expect(PROLOGUE).toHaveLength(3);
        expect(SCENES.length).toBe(48);
        expect(Object.keys(STORY_TITLES).sort()).toEqual(SCENES.map(s=>s.id).sort());
        expect(new Set(SCENES.map(s=>s.id)).size).toBe(SCENES.length);
        for(const s of SCENES){
            expect(isStorySceneId(s.id)).toBe(true);
            for(const lang of ['it','en'])expect(storyTitle(s,lang).length).toBeGreaterThan(2);
            expect(s.lines.length).toBeGreaterThan(0);expect(s.lines.length).toBeLessThanOrEqual(3);
            for(const l of s.lines){expect(SPEAKERS[l.speaker]).toBeDefined();for(const lang of ['it','en']){expect(l[lang].length).toBeGreaterThan(5);expect(l[lang].split(/\s+/).length).toBeLessThanOrEqual(26);}}
        }
    });
    it('never reveals a future act or final answer before its actual claimed evidence',()=>{
        expect(eligibleStoryScenes(input([]))).toEqual([]);
        expect(nextStoryScene(input([receipt(0)]))?.id).toBe('return-first');
        expect(nextStoryScene(input([receipt(1)]))?.id).toBe('fracture-contact');
        expect(eligibleStoryScenes(input([receipt(1)])).map(s=>s.id)).toEqual(['fracture-contact','fracture-response','return-first']);
        const gatePhase=g=>g==='victory'?14:g==='act-1'?3:g==='act-2'?6:g==='act-3'?10:g.startsWith('clear-')?Number(g.slice(6)):0;
        for(let phase=0;phase<14;phase++){
            const scenes=eligibleStoryScenes(input([receipt(phase)]));
            expect(scenes.every(s=>gatePhase(s.gate)<=phase)).toBe(true);
            expect(scenes.some(s=>s.gate==='victory')).toBe(false);
            expect(scenes.some(s=>s.lines.some(l=>l.speaker==='sera'))).toBe(phase>=10);
            expect(scenes.some(s=>s.lines.some(l=>l.speaker==='core'))).toBe(phase>=11);
        }
        const all=eligibleStoryScenes(input([receipt(14,'victory')]));
        const phases=all.map(s=>gatePhase(s.gate));
        expect(phases).toEqual([...phases].sort((a,b)=>a-b));
        expect(all.at(-4)?.id).toBe('entropy-answer');
        expect(all.at(-1)?.id).toBe('entropy-echo');
        expect(nextStoryScene(input([receipt(14,'victory')],{seen:all.slice(0,-4).map(s=>s.id)}))?.id).toBe('entropy-answer');
        expect(eligibleStoryScenes(input([receipt(14,'victory','reactor-p14-finale-v1')]))).toEqual([]);
    });
    it('never plays while an existing run, claim, result, recovery or Echo needs attention',()=>{
        for(const stationKind of ['resume','claim','recover','echo'])expect(nextStoryScene(input([receipt(3)],{stationKind}))).toBeNull();
        expect(nextStoryScene(input([receipt(3)],{stationKind:'result'}))?.id).toBe('fracture-contact');
        for(const extra of [{busy:true},{error:true},{echo:true},{progress:{ok:false}}])expect(nextStoryScene(input([receipt(3)],extra))).toBeNull();
    });
    it('separates crew conversations from transmissions and ties them to completed runs',()=>{
        const atHome=(receipts,extra)=>storyOffers(input(receipts,extra),true);
        expect(atHome([receipt(1)]).conversation.id).toBe('return-first');
        const known={seen:['return-first','entropy-home']};
        expect(atHome([receipt(5)],known).conversation).toBeUndefined();
        expect(atHome([receipt(6)],known).conversation.id).toBe('return-forge');
        expect(atHome([receipt(6)],{...known,dismissed:['return-forge']}).conversation).toBeUndefined();
        expect(storyOffers(input([receipt(6)],known),false).conversation).toBeUndefined();
        const win=receipt(14,'victory');
        expect(atHome([win],known).conversation).toBeUndefined();
        expect(atHome([win,win]).conversation).toBeUndefined();
        expect(atHome([win,win],known).conversation.id).toBe('return-coffee');
        expect(atHome([win,receipt(0)],known).conversation).toBeUndefined();
    });
    it('defers lower priorities and omits acknowledged/dismissed scenes without mutating input',()=>{
        const x=input([receipt(6),receipt(0)],{seen:['fracture-memory'],dismissed:['return-first']});
        const before=JSON.stringify(x);
        const result=eligibleStoryScenes(x).map(s=>s.id);
        expect(result).not.toContain('fracture-memory');expect(result).not.toContain('return-first');
        expect(result[0]).toBe('fracture-contact');expect(result.at(-1)).toBe('return-vela');
        expect(result).toContain('forge-origin');expect(result).not.toContain('probability-memory');
        expect(JSON.stringify(x)).toBe(before);
        expect(eligibleStoryScenes(input(Array.from({length:5},()=>receipt(0)))).map(s=>s.id)).toEqual(['return-first','return-vela','return-third','return-fourth','return-fifth']);
    });
});
