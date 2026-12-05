// Simulation policies only; this module never changes production route rules.
// Candidates are verified by the same preparation planner used by the game.
// No bot may inspect future draws or advance the engine RNG during selection.
export const STUDY_ROUTE_POLICIES=Object.freeze(['transit','random','balanced']);
export function routeUtility(candidate,{previousScore,previousShots,shotPolicy}){
    const s=candidate.spec;
    const projected=Math.max(0,previousScore)/Math.max(1,previousShots)*s.moves;
    const attainability=100*Math.min(1.5,projected/s.target);
    return attainability+.25*s.routeGold-(candidate.type==='quarry'?(shotPolicy==='specialist'?3:10):0);
}
export function chooseStudyRoute(candidates,policy,context,random){
    const feasible=candidates.filter(n=>n.available&&n.spec);
    const fallback=feasible.find(n=>n.type==='transit'||n.type==='boss'&&n.slot===0);
    if(!fallback)throw Error('Missing canonical transit/ordinary boss');
    if(policy==='transit')return fallback;
    if(policy==='random')return feasible[Math.min(feasible.length-1,Math.floor(random()*feasible.length))];
    if(policy==='balanced'){
        return [...feasible].sort((a,b)=>routeUtility(b,context)-routeUtility(a,context)||
            Number(b.id===fallback.id)-Number(a.id===fallback.id)||a.id.localeCompare(b.id))[0];
    }
    if(policy==='risk')return [...feasible].sort((a,b)=>b.spec.routeGold-a.spec.routeGold||
        Number(b.id===fallback.id)-Number(a.id===fallback.id)||a.id.localeCompare(b.id))[0];
    if(policy==='safety')return feasible.find(n=>n.type==='shelter')||fallback;
    if(policy.startsWith('force:'))return feasible.find(n=>n.type===policy.slice(6))||fallback;
    throw Error('Unknown route study policy '+policy);
}
