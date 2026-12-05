import {describe,it,expect,vi} from 'vitest';
import {sfx} from '../../utils/soundEngine';

function fakeSound(){
    const engine=new sfx.constructor();
    const voices=[];
    const param=()=>({setValueAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn(),linearRampToValueAtTime:vi.fn()});
    const ctx={state:'running',currentTime:10,destination:{},
        createOscillator:()=>{const osc={frequency:param(),connect:vi.fn(),disconnect:vi.fn(),start:vi.fn(),stop:vi.fn()};voices.push(osc);return osc;},
        createGain:()=>({gain:param(),connect:vi.fn(),disconnect:vi.fn()})};
    engine.ctx=ctx;
    return {engine,ctx,voices};
}
describe('Original Atlas sound cues',()=>{
    it('schedules a short multi-voice cue without a JS timer or loop',()=>{
        const {engine,voices}=fakeSound();
        engine.playAtlasJump('transit',560);
        expect(voices).toHaveLength(4);
        expect(engine.atlasVoices.size).toBe(4);
        for(const v of voices){expect(v.start.mock.calls[0][0]).toBeGreaterThanOrEqual(10);expect(v.stop.mock.calls[0][0]).toBeLessThan(10.57);}
        engine.stopAtlasCue();
        expect(engine.atlasVoices.size).toBe(0);
        for(const v of voices)expect(v.disconnect).toHaveBeenCalled();
    });
    it('a selection cancels the preceding cue, and mute cancels both',()=>{
        const {engine,voices}=fakeSound();
        engine.playAtlasSelect('quarry');
        engine.playAtlasSelect('boss');
        expect(voices).toHaveLength(4);expect(engine.atlasVoices.size).toBe(2);
        expect(voices[0].disconnect).toHaveBeenCalled();
        engine.updateVolumes(0,.6,1);
        expect(engine.atlasVoices.size).toBe(0);
        engine.playAtlasJump('boss',560);
        expect(voices).toHaveLength(4);
    });
    it('respects muted SFX, hidden page and suspended audio context',()=>{
        const {engine,voices,ctx}=fakeSound();
        engine.sfxVolume=0;engine.playAtlasSelect('transit');
        engine.sfxVolume=1;ctx.state='suspended';engine.playAtlasJump('transit',560);
        ctx.state='running';
        vi.stubGlobal('document',{hidden:true});
        try{engine.playAtlasJump('transit',560);}finally{vi.unstubAllGlobals();}
        expect(voices).toHaveLength(0);
    });
});
