import {describe,it,expect} from 'vitest';
import {MUSIC_THEMES,musicTheme,renderMusic} from '../genesisMusic.js';
import {GenesisMusicPlayer} from '../../../utils/genesisMusicPlayer.js';
describe('Genesis original soundtrack',()=>{
    it('selects only presentation themes, including boss and finale precedence',()=>{
        expect(musicTheme()).toBe('station');
        for(const sector of ['fracture','forge','probability','entropy'])expect(musicTheme({active:true,sector})).toBe(sector);
        expect(musicTheme({active:true,sector:'forge',boss:true})).toBe('boss');
        expect(musicTheme({active:true,boss:true,finale:true})).toBe('finale');
        expect(musicTheme({active:false,boss:true})).toBe('station');
    });
    it('creates seven distinct bounded, loop-safe original scores',()=>{
        const signatures=[];
        for(const [id,t] of Object.entries(MUSIC_THEMES)){
            const pcm=renderMusic(id,8000);expect(pcm.length).toBe(Math.round(8000*32*60/t.bpm));
            expect(Math.abs(pcm[0])).toBe(0);expect(Math.abs(pcm.at(-1))).toBe(0);
            let power=0,peak=0;
            for(const x of pcm){power+=x*x;peak=Math.max(peak,Math.abs(x));}
            expect(peak).toBeLessThan(.95);expect(Math.sqrt(power/pcm.length)).toBeGreaterThan(.02);
            signatures.push(JSON.stringify(Array.from(pcm.slice(100,120))));
        }
        expect(new Set(signatures).size).toBe(7);
        expect(()=>renderMusic('__proto__')).toThrow();expect(()=>renderMusic('station',100000)).toThrow();
        expect(renderMusic('station',8000).slice(0,150)).toEqual(renderMusic('station',8000).slice(0,150));
    });
    it('never plays before explicit unlock; switches with bounded voices and stops on mute/disposal',async()=>{
        const sources=[],gains=[];
        const ctx={state:'suspended',currentTime:1,destination:{},resume:async()=>{ctx.state='running';},close:async()=>{ctx.state='closed';},createBuffer:()=>({copyToChannel(){}}),
            createBufferSource:()=>{const s={connect(){},disconnect(){},start(){this.started=true;},stop(at){this.stopped=at??true;}};sources.push(s);return s;},
            createGain:()=>{const g={connect(){},disconnect(){},gain:{value:.22,setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){}}};gains.push(g);return g;}};
        const p=new GenesisMusicPlayer(()=>ctx);p.select('station');expect(sources).toHaveLength(0);
        expect(await p.unlock()).toBe(true);expect(sources).toHaveLength(1);expect(sources[0].started).toBe(true);
        p.select('station');expect(sources).toHaveLength(1);
        p.select('forge');expect(sources).toHaveLength(2);expect(sources[0].stopped).toBeGreaterThan(1);
        p.select('entropy');expect(sources).toHaveLength(3);expect(sources[0].stopped).toBe(true);expect(p.buffers.size).toBe(2);
        p.select(null);expect(sources[2].stopped).toBe(true);expect(sources[1].stopped).toBe(true);
        p.dispose();expect(ctx.state).toBe('closed');expect(p.buffers.size).toBe(0);expect(await p.unlock()).toBe(false);
    });
});
