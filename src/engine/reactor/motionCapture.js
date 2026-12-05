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
    let discard=EDGE;
    for(let i=EDGE+1;i<history.length-EDGE;i++){
        if(priority(history[i])<priority(history[discard]))discard=i;
    }
    history.splice(discard,1);
}
