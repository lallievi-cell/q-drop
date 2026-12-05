import {describe,it,expect} from 'vitest';
import {relicActivations} from '../relicFeedback.js';
const owned=['sequencer','recycler','resonance','counterweight','dimensional_pocket','sniper','investor'].map(id=>({id,level:1}));
describe('Committed relic feedback',()=>{
    it('uses the entire action, deduplicates actual contributions, and excludes passive ownership',()=>{
        const events=[{type:'fusion',relics:['sequencer','unknown']},{type:'straight',values:{relic:'sequencer'}},{type:'gold-offer',source:'resonance',amount:20},{type:'fragment-offer',source:'resonance',amount:1},{type:'reserve-copy'},{type:'reserve-growth'},{type:'wall-destroyed',source:'sniper'},{type:'laser',values:{core:'investor'}}];
        const records=[{sourceId:'recycler',accepted:0},{sourceId:'recycler',accepted:1},{sourceId:'recycler',accepted:1},{sourceId:'core_standard',accepted:1}];
        const raw=JSON.stringify([owned,events,records]);
        expect(relicActivations(owned,events,records,'launch')).toEqual([
            {id:'sequencer',events:['fusion','effect'],energy:0},{id:'resonance',events:['offer'],energy:0},
            {id:'counterweight',events:['reserve'],energy:0},{id:'dimensional_pocket',events:['reserve'],energy:0},
            {id:'sniper',events:['destruction'],energy:0},{id:'recycler',events:['refund'],energy:2}]);
        expect(JSON.stringify([owned,events,records])).toBe(raw);
    });
    it('does not call rejected refunds or an opening/shop action a relic activation',()=>{
        expect(relicActivations(owned,[],[{sourceId:'recycler',accepted:0}],'launch')).toEqual([]);
        expect(relicActivations(owned,[{type:'fusion',relics:['sequencer']}],[],'enter')).toEqual([]);
        expect(relicActivations(owned,[{type:'fusion',relics:['sequencer']}],[],'buy')).toEqual([]);
    });
});
