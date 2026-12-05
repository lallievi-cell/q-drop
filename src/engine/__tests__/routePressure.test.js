import {describe,it,expect} from 'vitest';
import {computePhaseSpec} from '../routeRules';
import {routePressure} from '../routePressure';
describe('Atlas contract comparison',()=>{
    it('uses the exact committed target and move budget, including rounding',()=>{
        expect(routePressure(computePhaseSpec({p:2,type:'transit'}))).toEqual({pointsPerMove:84,canonicalPointsPerMove:84,pressurePercent:0,targetPercent:0,movesPercent:0});
        expect(routePressure(computePhaseSpec({p:2,type:'shelter'}))).toMatchObject({pointsPerMove:75,pressurePercent:-10,targetPercent:-10});
        expect(routePressure(computePhaseSpec({p:2,type:'overload'}))).toMatchObject({pointsPerMove:96,pressurePercent:15,targetPercent:15});
        expect(routePressure(computePhaseSpec({p:2,type:'drift'}))).toMatchObject({pointsPerMove:100,pressurePercent:20,movesPercent:-16.7});
    });
    it('does not imply that quarry walls or boss anomalies are equal difficulty',()=>{
        expect(routePressure(computePhaseSpec({p:4,type:'quarry'})).pressurePercent).toBe(0);
        expect(routePressure(computePhaseSpec({p:3,type:'boss',anomalyId:'photonic'})).pressurePercent).toBe(0);
    });
    it('rejects invalid numbers',()=>expect(()=>routePressure({target:0})).toThrow());
});
