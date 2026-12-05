// Identity is attached to stable wall IDs, not cell positions or visuals.
// No marked-wall reward on entry cleanup, shield purge or postportal play.
import {wallDestructionPolicy} from './economyRelics.js';
import {requireThat} from './rules.js';
import {campaignQuarryPhase} from './campaignLayout.js';
export const QUARRY_IDS=Object.freeze(['reactor-p4-quarry-0','reactor-p4-quarry-1']);
const P5_QUARRY_IDS=Object.freeze(['reactor-p5-quarry-0','reactor-p5-quarry-1']);
export function quarryIds(phase=4){requireThat(phase===4||phase===5,'Invalid Quarry phase');return phase===4?QUARRY_IDS:P5_QUARRY_IDS;}
export const isQuarryWall=id=>QUARRY_IDS.includes(id)||P5_QUARRY_IDS.includes(id);
export function quarrySurvivors(board){return board.blocks.filter(b=>isQuarryWall(b.id)&&b.val===-1);}
export function validQuarryBoard(s){
    const marked=s.board.blocks.filter(b=>isQuarryWall(b.id));
    if(s.encounter.contract.type!=='quarry')return !marked.length&&s.encounter.markedWalls===0;
    return s.encounter.contract.phase===campaignQuarryPhase(s.encounter.contract.campaignId)&&marked.every(b=>b.val===-1&&quarryIds(s.encounter.contract.phase).includes(b.id))&&
        s.encounter.markedWalls<=2-marked.length&&(!s.board.launchCount&&s.encounter.revision===1?marked.length===2:true);
}
export function quarryDestruction(s,command,after,events){
    const before=quarrySurvivors(s.board),remaining=after.blocks.filter(b=>isQuarryWall(b.id));
    requireThat(remaining.every(b=>b.val===-1&&before.some(a=>a.id===b.id)),'Invalid Quarry wall lineage');
    if(s.encounter.contract.type!=='quarry'||s.encounter.portal)return 0;
    const destroyed=before.filter(b=>!remaining.some(a=>a.id===b.id));
    return destroyed.filter(b=>events.some(e=>e.type==='wall-destroyed'&&e.id===b.id&&wallDestructionPolicy(e.source,{kind:command.kind}).crusher)).length;
}
