// Bounded chronological presentation history, not gameplay or journal state.
// Protect opening and closing snapshots. Between them favor actual rotation,
// field lifecycle and exceptional contacts over repetitive settling.
const LIMIT=12,EDGE=3;
const contacts=new Set(['mutation','corrode','erode','absorb','refract','repulse','emission','exchange','freeze','hotzone']);
const critical=new Set(['singularity','blast','big_bang','stasis_start','stasis_end','apocalypse','sacrifice','rare-upgrade','wall-destroyed','wall-damaged','tuner-ready','tracker-ready','joker_ready','streak_shield']);
function priority(frame){
    if(frame.kind==='rotation'&&frame.delta%360!==0)return 100;
    if(frame.kind==='terrain')return 90;
    if(frame.kind==='laser'||frame.effects?.some(e=>critical.has(e.type)))return 80;
    if(frame.effects?.some(e=>contacts.has(e.type)))return 70;
    if(frame.kind==='fusion')return 40+Math.min(20,frame.wave??1);
    return 0;
}
export function appendMotionFrame(history,frame){
    history.push(frame);
    if(history.length<=LIMIT)return;
    // The first real gravity pass after a turn is essential to reading it.
    const protectedGravity=new Set();let waiting=false;
    for(let i=0;i<history.length;i++){
        if(history[i].kind==='rotation'&&history[i].delta%360!==0)waiting=true;
        else if(waiting&&history[i].kind==='settle'){protectedGravity.add(i);waiting=false;}
    }
    const rank=i=>protectedGravity.has(i)?95:priority(history[i]);
    let discard=EDGE;
    for(let i=EDGE+1;i<history.length-EDGE;i++){
        if(rank(i)<rank(discard))discard=i;
    }
    history.splice(discard,1);
}
