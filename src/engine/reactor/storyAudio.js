// Original short transmission motifs, not voice acting or a soundtrack.
// Pure presentation descriptors, never tied to rewards, RNG, or physics.
const note=(freq,duration,offset,volume,type='sine',to=freq)=>Object.freeze({freq,to,duration,offset,volume,type});
const motifs=Object.freeze({
    ione:Object.freeze([note(196,.28,0,.045,'triangle'),note(293.66,.35,.08,.037),note(392,.38,.16,.026)]),
    vela:Object.freeze([note(220,.15,0,.045,'triangle'),note(330,.22,.07,.032,'triangle')]),
    nadir:Object.freeze([note(146.83,.32,0,.039),note(220,.32,.11,.033),note(329.63,.32,.20,.022)]),
    sera:Object.freeze([note(261.63,.36,0,.035,'sine',277.18),note(392,.38,.12,.028,'sine',415.3)]),
    signal:Object.freeze([note(740,.12,0,.025,'triangle',520),note(530,.14,.17,.020,'sine',680)]),
    core:Object.freeze([note(110,.40,0,.043,'triangle',82.41),note(164.81,.38,.09,.028,'sine',123.47)])
});
export const storyCue=speaker=>Object.hasOwn(motifs,speaker)?motifs[speaker]:[];
