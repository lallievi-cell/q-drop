import {it,expect} from 'vitest';
import {createEnergy,settleEnergy,validEnergy,shieldEnergy,REFUND_SOURCES,entryEnergy,exitCarry} from '../energyLedger.js';
import {createEncounter,settleEncounter,extractEncounter,nextActionId,validEncounter,settleShield} from '../encounter.js';

// Independent deterministic generator, no production RNG or hidden future board.
// Exactly 100,000 accepted synthetic resolutions across two property families.
it('validates 100000 synthetic energy and portal transitions with bounded random traces',()=>{
    let rng=0x5eeda123;
    const draw=n=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng%n;};
    const sources=Object.entries(REFUND_SOURCES);
    let e=createEnergy(25),shield=false,maxPaid=0,energyCases=0;
    for(let i=0;i<50000;i++){
        if(!e.current){if(!shield&&draw(2)){e=shieldEnergy(e);shield=true;}else{e=createEnergy(8+draw(41));shield=false;}}
        const actionId='a'+i,kind=draw(5)===0?'gadget':'launch';
        const proposals=sources.flatMap(([sourceId,r],j)=>{
            const level=1+draw(r.caps.length);
            return draw(3)===0?[]:[{sourceId,actionId,eventId:'e'+j,level,amount:sourceId==='combustion_engine'&&level===3?2:1,eligible:draw(5)!==0}];
        });
        const before=e,settled=settleEnergy(e,{actionId,kind,proposals});e=settled.energy;
        const paid=settled.records.reduce((n,r)=>n+r.accepted,0);
        maxPaid=Math.max(maxPaid,paid);
        if(!validEnergy(e)||paid>2||e.used-before.used!==paid||e.spent-before.spent!==Number(kind==='launch')||
            e.current!==before.current-Number(kind==='launch')+paid||kind==='gadget'&&paid!==0)throw Error('Energy property failed at '+i);
        if(e.spent>e.start+e.budget+6)throw Error('Unbounded launch count');
        energyCases++;
    }
    let s=createEncounter(),portalCases=0,portals=0,extractions=0,overruns=0,losses=0;
    for(let i=0;i<50000;i++){
        if(['shop','victory','gameover'].includes(s.status)){
            if(s.status==='gameover')losses++;
            const phase=2+draw(11),boss=phase%3===0;
            const type=boss?'boss':phase===4&&draw(2)?'quarry':['transit','shelter','drift','overload'][draw(4)];
            const anomalyId=boss?(draw(2)?'photonic':'kinetic'):null;
            const carryIn=exitCarry(s.energy.current);
            const preview=entryEnergy({phase,type,anomalyId,carryIn});
            s=createEncounter({phase,type,anomalyId,carryIn});
            if(s.energy.current!==preview.start)throw Error('Carry mismatch');
        }
        if(s.status==='shield')s=settleShield(s,{expectedRevision:s.revision,hasLegalEntry:draw(3)!==0,removed:draw(4)});
        else if(s.status==='extract'||s.status==='portal'&&draw(4)===0){
            const before=s;s=extractEncounter(s,{expectedRevision:s.revision});extractions++;
            if(s.wallet-before.wallet!==s.reward.breakdown.gold)throw Error('Reward mismatch');
            if(s.portal.bonusEarned)overruns++;
        }else{
            const before=s,kind=!s.openingResolved?'opening':draw(5)===0?'gadget':'launch';
            const score=s.score+draw(Math.max(1,Math.floor(s.contract.target/3)));
            const evidence={expectedRevision:s.revision,actionId:nextActionId(s),kind,score,hasLegalEntry:draw(19)!==0,shieldAvailable:true,eventGold:draw(12),eventFragments:kind==='opening'?0:draw(2)};
            s=settleEncounter(s,evidence).encounter;
            if(!before.portal&&s.portal)portals++;
            if(before.portal&&s.status==='gameover')throw Error('Won encounter lost');
            if(s.portal&&s.reward!==null)throw Error('Premature clear reward');
        }
        if(!validEncounter(s))throw Error('Portal property failed at '+i);
        portalCases++;
    }
    expect(energyCases+portalCases).toBe(100000);expect(maxPaid).toBe(2);
    expect(portals).toBeGreaterThan(100);expect(extractions).toBeGreaterThan(100);expect(overruns).toBeGreaterThan(0);expect(losses).toBeGreaterThan(0);
    console.info('REACTOR M1 properties',JSON.stringify({energyCases,portalCases,maxPaid,portals,extractions,overruns,losses}));
},60000);
