import {REACTOR_RULES} from './rules.js';
import {campaignExitCarry} from './energyLedger.js';
// Presentation only: progress starts at the actual opening score.
export function portalReadout(encounter,feedback){
    const p=encounter.portal;
    const span=p.extraTarget-p.scoreAtOpen;
    const progress=Math.max(0,Math.min(span,encounter.score-p.scoreAtOpen));
    return {target:p.extraTarget,remaining:Math.max(0,p.extraTarget-encounter.score),
        percent:span>0?Math.floor(100*progress/span):100,bonus:p.bonusEarned,
        baseBonus:REACTOR_RULES.extraBonus,launches:REACTOR_RULES.extraLaunches-p.launchesUsed,
        gadgets:REACTOR_RULES.extraGadgets-p.gadgetsUsed,carry:campaignExitCarry(encounter.energy.current,encounter.contract),
        event:feedback?.portalOpened?'open':feedback?.portalBonusEarned&&p.bonusEarned?'bonus':null};
}
