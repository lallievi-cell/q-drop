// Candidate permanent preparation. Exactly one protocol is equipped per run.
export const PREPARATIONS=Object.freeze([
    Object.freeze({id:'prep_energy_1',cost:2,requires:null,energy:1,gold:0,art:'condensatore',it:'Batteria ausiliaria I',en:'Auxiliary battery I'}),
    Object.freeze({id:'prep_energy_2',cost:5,requires:'prep_energy_1',energy:2,gold:0,art:'condensatore',it:'Batteria ausiliaria II',en:'Auxiliary battery II'}),
    Object.freeze({id:'prep_supply',cost:3,requires:null,energy:0,gold:10,art:'discount',it:'Dotazione orbitale I',en:'Orbital supplies I'}),
    Object.freeze({id:'prep_supply_2',cost:6,requires:'prep_supply',energy:0,gold:40,art:'discount',it:'Dotazione orbitale II',en:'Orbital supplies II'}),
    Object.freeze({id:'prep_supply_3',cost:12,requires:'prep_supply_2',energy:0,gold:80,art:'discount',it:'Dotazione orbitale III',en:'Orbital supplies III'}),
    Object.freeze({id:'prep_control_1',cost:4,requires:null,energy:0,gold:0,control:1,art:'disruptor',it:'Controllo quantico I',en:'Quantum control I'}),
    Object.freeze({id:'prep_control_2',cost:8,requires:'prep_control_1',energy:0,gold:0,control:2,art:'disruptor',it:'Controllo quantico II',en:'Quantum control II'})
]);
const none=Object.freeze({id:'none',energy:0,gold:0});
export const preparationFor=id=>id==='none'?none:PREPARATIONS.find(p=>p.id===id)??null;
export const preparationAllowed=(id,owned)=>id==='none'||Boolean(preparationFor(id)&&owned.includes(id));
