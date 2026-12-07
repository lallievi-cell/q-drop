import {describe,it,expect} from 'vitest';
import {SPEAKERS} from '../storyRegistry.js';
import {storyCue} from '../storyAudio.js';
describe('Original optional dialogue audio',()=>{
    it('provides a distinct short bounded motif for every voice',()=>{
        const signatures=[];
        for(const speaker of Object.keys(SPEAKERS)){
            const cue=storyCue(speaker);
            expect(cue.length).toBeGreaterThan(0);
            expect(cue.length).toBeLessThanOrEqual(3);
            expect(Object.isFrozen(cue)).toBe(true);
            for(const p of cue){
                expect(p.freq).toBeGreaterThanOrEqual(80);
                expect(p.freq).toBeLessThanOrEqual(800);
                expect(p.to).toBeGreaterThanOrEqual(80);
                expect(p.volume).toBeLessThanOrEqual(.05);
                expect(p.offset+p.duration).toBeLessThanOrEqual(.6);
                expect(['sine','triangle']).toContain(p.type);
                expect(Object.isFrozen(p)).toBe(true);
            }
            signatures.push(JSON.stringify(cue));
        }
        expect(new Set(signatures).size).toBe(Object.keys(SPEAKERS).length);
        expect(storyCue('unknown')).toEqual([]);
        expect(storyCue('__proto__')).toEqual([]);
    });
});
