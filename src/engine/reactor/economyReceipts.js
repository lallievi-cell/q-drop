import {add,count,requireThat} from './rules.js';
import {reactorCoreRules} from './coreLoadout.js';
import {wallDestructionPolicy} from './economyRelics.js';

// Offered gold is distinct from settled wallet income. These receipts are
// action-local, independent of bounded motion frames. The encounter owns
// the shared overrun cap and actual credited amount.
const sources=Object.freeze({
    gravity_bounce:{counter:'bounceGoldEvents',unit:10,minLevel:3,max:10},
    dimensional_pocket:{counter:'pocketGoldEvents',unit:15,minLevel:3,max:15},
    survey_tracker:{counter:'surveyGold',unit:1,minLevel:1,max:7},
    diagonal:{counter:'diagonalGold',unit:1,minLevel:2,max:20},
    scavenger:{counter:'scavengerGold',unit:1,minLevel:1,max:15},
    bulldozer:{counter:'bulldozerGold',unit:1,minLevel:1,max:15},
    thermal_core:{counter:'thermalGold',unit:1,minLevel:1,max:70},
    resonance:{counter:'resonanceGold',unit:1,minLevel:1,max:25},
});
const owned=(relics,id)=>relics.find(r=>r.id===id)?.level??0;
const fragmentSources=new Set(['wall','large-fusion','scavenger','resonance']);
export function validateEconomyReceipts(before,after,relics,result,{kind,overrun=false,configurationId}){
    const events=result.events??[],opening=kind==='opening';
    requireThat(Array.isArray(events),'Invalid economy event stream');
    const totals={};let gold=0,fragments=0;
    const heavy=reactorCoreRules(configurationId);
    for(const event of events){
        if(event.type==='gold-offer'){
            const {source,amount}=event;
            requireThat(count(amount)&&amount>0,'Invalid gold offer');
            if(source==='terrain'){
                requireThat(amount%10===0&&amount<=250,'Invalid terrain gold');
            }else if(source==='heavy_recycler'){
                requireThat(!opening&&heavy.wallGold===12&&amount===12,'Invalid Heavy gold offer');
                totals[source]=add(totals[source]??0,amount);
            }else{
                const rule=Object.hasOwn(sources,source)?sources[source]:null;
                requireThat(rule&&!opening&&owned(relics,source)>=rule.minLevel&&amount%rule.unit===0&&amount<=rule.max,'Invalid relic gold offer');
                if(['gravity_bounce','dimensional_pocket','survey_tracker'].includes(source))requireThat(kind==='launch','Gold source requires launch');
                totals[source]=add(totals[source]??0,amount);
            }
            gold=add(gold,amount);
        }else if(event.type==='fragment-offer'){
            requireThat(!opening&&!overrun&&fragmentSources.has(event.source)&&event.amount===1,'Invalid fragment offer');
            if(['scavenger','resonance'].includes(event.source))requireThat(owned(relics,event.source)===3,'Unowned fragment source');
            fragments=add(fragments,1);
        }
    }
    for(const [id,rule] of Object.entries(sources)){
        const delta=after[rule.counter]-(opening?0:before[rule.counter]);
        requireThat(count(delta)&&delta*rule.unit===(totals[id]??0),'Invalid gold source counter: '+id);
    }
    const wallIds=new Set(events.filter(e=>e.type==='wall-destroyed'&&wallDestructionPolicy(e.source,{kind}).crusher).map(e=>e.id));
    const previous=opening?0:before.coreWallGold??0,expected=opening?0:Math.min(heavy.wallGold*wallIds.size,heavy.wallGoldCap-previous);
    requireThat(count(expected)&&(after.coreWallGold??0)-previous===expected&&(totals.heavy_recycler??0)===expected,'Invalid Heavy destruction gold receipt');
    requireThat(gold===(result.evidence.eventGold??0)&&fragments===(result.evidence.eventFragments??0),'Invalid economic receipt total');
}
