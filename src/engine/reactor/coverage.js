// Coverage is deliberately NOT a claim of parity. "restricted" means a
// candidate implementation exists but the full GDD/relic interaction audit
// remains open. "fixture" means not available in the ordinary run economy.
// Every original catalog ID must be listed; absence is a test failure.
export const RELIC_COVERAGE=Object.freeze({
    survey_coil:'fixture',survey_tracker:'fixture',counterweight:'fixture',precision_chuck:'fixture',
    multiplier:'restricted',golden_contract:'fixture',bulldozer:'fixture',discount:'fixture',scavenger:'fixture',
    twin_drop:'fixture',recycler:'restricted',permafrost:'fixture',condensatore:'fixture',metronomo:'fixture',
    dimensional_pocket:'fixture',thermal_core:'fixture',gravity_bounce:'restricted',architect:'fixture',
    critical_mass:'fixture',combustion_engine:'restricted',quake:'fixture',last_breath:'fixture',ballast:'fixture',
    time_warp:'fixture',capitalist:'fixture',giroscopio:'fixture',slingshot:'fixture',sniper:'fixture',magnet:'fixture',
    mirror:'fixture',phase_tuner:'fixture',cascade_amp:'fixture',modular_interface:'fixture',resonance:'fixture',
    quantum_infuser:'fixture',sequencer:'fixture',sbriciolatore:'fixture',mobius_strip:'fixture',assimilation:'fixture',
    extreme_pressure:'fixture',diagonal:'fixture',phoenix:'fixture',overdrive:'fixture',eclipse:'fixture',
    apocalypse:'fixture',entanglement:'fixture',superconduttore:'fixture',
    parallax_recall:'fixture',breach_bit:'fixture',unstable_core:'fixture',temporal_echo:'reward-only',
    entropic_shield:'reward-only',supernova:'fixture',wormhole:'fixture',big_bang:'fixture',
    time_stasis:'fixture',controlled_paradox:'fixture',ritual_sacrifice:'fixture',
});
export const CORE_COVERAGE=Object.freeze({
    core_standard:'restricted',core_caliber:'fixture',core_cartographer:'fixture',core_heavy:'fixture',
    core_chaotic:'fixture',core_greedy:'fixture',
});
export const CONFIG_COVERAGE=Object.freeze({
    'core_standard:equilibrium':'restricted','core_standard:synthesis':'fixture','core_standard:resonance':'fixture',
    'core_caliber:mandrel':'fixture','core_caliber:frequency':'fixture','core_caliber:compression':'fixture',
    'core_cartographer:tracker':'fixture','core_cartographer:geometer':'fixture','core_cartographer:explorer':'fixture',
    'core_heavy:demolisher':'fixture','core_heavy:recycler':'fixture','core_heavy:titan':'fixture',
    'core_chaotic:vortex':'fixture','core_chaotic:inversion':'fixture','core_chaotic:pendulum':'fixture',
    'core_greedy:merchant':'fixture','core_greedy:investor':'fixture','core_greedy:transmuter':'fixture',
});
export const ANOMALY_COVERAGE=Object.freeze({
    parallax:'restricted',gatekeeper:'restricted',kinetic:'restricted',entropic:'restricted',petrifying:'restricted',
    photonic:'restricted',event_horizon:'restricted',seismic:'restricted',mutant:'restricted',
});
export const GADGET_COVERAGE=Object.freeze({disruptor:'restricted',dark_matter:'restricted'});
export const admittedRelicIds=Object.freeze(Object.keys(RELIC_COVERAGE).filter(id=>RELIC_COVERAGE[id]!=='missing'));

// Original special board material and floor-field inventory. These are
// independent of RELIC_COVERAGE: having a WebP is not a working effect.
export const FIELD_COVERAGE=Object.freeze({
    hotzone:'fixture',nebula:'fixture',blackhole:'fixture',portal:'fixture',
    whitehole:'fixture',corrosive:'fixture',stasis:'fixture',prism:'fixture',
    repulsor:'fixture',ice:'fixture',
});
export const BOARD_SPECIAL_COVERAGE=Object.freeze({
    joker:'restricted',wall_stone:'restricted',wall_armour:'fixture',wall_obsidian:'fixture',
    frozen_piece:'fixture',singularity:'restricted',beacon:'fixture',gate_shutter:'fixture',
    portal_a:'missing',portal_b:'missing',twin_drop:'fixture',precision_pair:'fixture',
});
