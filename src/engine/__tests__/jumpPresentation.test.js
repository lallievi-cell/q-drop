import {describe,it,expect} from 'vitest';
import {jumpTiming} from '../jumpPresentation';
describe('Expedition jump presentation budget',()=>{
    it('uses one bounded cinematic timeline',()=>{
        expect(jumpTiming()).toEqual({duration:560,animated:true,audio:true});
        expect(jumpTiming({turboMode:true})).toEqual({duration:110,animated:true,audio:true});
    });
    it('does not animate reduced motion or disabled visual effects',()=>{
        expect(jumpTiming({}, {reducedMotion:true})).toEqual({duration:80,animated:false,audio:true});
        expect(jumpTiming({vfxEnabled:false,turboMode:true})).toEqual({duration:80,animated:false,audio:true});
    });
    it('recovery and hidden tab never repeat cinematic audio',()=>{
        expect(jumpTiming({}, {recovering:true})).toEqual({duration:80,animated:false,audio:false});
        expect(jumpTiming({}, {hidden:true})).toEqual({duration:80,animated:false,audio:false});
    });
});
