// Read-only action presentation. Attribution uses explicitly named evidence
// and actual accepted refund records, never merely ownership or a guessed
// share of the aggregate settled gold/fragment income.
export function relicActivations(relics,events,records,kind){
    if(!['launch','gadget'].includes(kind))return [];
    const owned=new Set(relics.map(r=>r.id)),hits=new Map();
    const add=(id,reason,amount=0)=>{
        if(!owned.has(id))return;
        const hit=hits.get(id)??{id,events:[],energy:0};
        if(!hit.events.includes(reason))hit.events.push(reason);
        if(reason==='refund')hit.energy+=amount;
        hits.set(id,hit);
    };
    for(const e of events){
        if(e.type==='fusion')for(const id of e.relics??[])add(id,'fusion');
        if(e.type==='gold-offer'||e.type==='fragment-offer'){add(e.source,'offer');continue;}
        if(e.type==='wall-destroyed')add(e.source,'destruction');
        if(e.type==='reserve-copy')add('counterweight','reserve');
        if(e.type==='reserve-growth')add('dimensional_pocket','reserve');
        add(e.values?.relic,e.type==='joker_ready'||e.type==='tuner-ready'?'recharge':'effect');
        add(e.relic,'effect');
    }
    for(const r of records)if(r.accepted>0)add(r.sourceId,'refund',r.accepted);
    return [...hits.values()];
}
