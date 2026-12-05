import {describe,it,expect} from 'vitest';
import {RELICS_DB,RARE_RELICS_DB,CORES_DB,ANOMALIES_DB,GADGETS_DB} from '../../../utils/constants';
import {CORE_CONFIGURATIONS} from '../../coreConfigurations';
import {RELIC_COVERAGE,CORE_COVERAGE,CONFIG_COVERAGE,ANOMALY_COVERAGE,GADGET_COVERAGE,admittedRelicIds} from '../coverage.js';
import {validPilotRelics,SHOP_CATALOG,PILOT_RARES} from '../market.js';
const ids=list=>list.map(x=>x.id).sort();
describe('Legacy feature parity inventory (not a parity claim)',()=>{
    it('covers exactly every original catalog entry and configuration',()=>{
        for(const [map,source] of [[RELIC_COVERAGE,[...RELICS_DB,...RARE_RELICS_DB]],[CORE_COVERAGE,CORES_DB],
            [CONFIG_COVERAGE,CORE_CONFIGURATIONS],[ANOMALY_COVERAGE,ANOMALIES_DB],[GADGET_COVERAGE,GADGETS_DB]]){
            expect(Object.keys(map).sort()).toEqual(ids(source));
            expect(Object.values(map).every(s=>['missing','fixture','restricted','reward-only','verified'].includes(s))).toBe(true);
        }
        expect(Object.keys(RELIC_COVERAGE)).toHaveLength(58);
        expect(Object.keys(CONFIG_COVERAGE)).toHaveLength(18);
    });
    it('does not silently sell an unimplemented relic or make fixtures ordinary offers',()=>{
        expect(Object.keys(SHOP_CATALOG).sort()).toEqual(Object.keys(RELIC_COVERAGE).filter(id=>RELIC_COVERAGE[id]==='restricted').sort());
        expect([...PILOT_RARES].sort()).toEqual(Object.keys(RELIC_COVERAGE).filter(id=>RELIC_COVERAGE[id]==='reward-only').sort());
        for(const [id,status] of Object.entries(RELIC_COVERAGE)){
            expect(validPilotRelics([{id,level:1}])).toBe(status!=='missing');
        }
        expect(admittedRelicIds).toHaveLength(10);
        expect(validPilotRelics([{id:'giroscopio',level:2}])).toBe(false);
    });
});
