// Coverage is deliberately NOT a claim of parity. "restricted" means a
// candidate implementation exists but the full GDD/relic interaction audit
// remains open. "fixture" means not available in the ordinary run economy.
// Every original catalog ID must be listed; absence is a test failure.
export const RELIC_COVERAGE=Object.freeze({
    survey_coil:'fixture',survey_tracker:'fixture',counterweight:'fixture',precision_chuck:'fixture',
    multiplier:'restricted',golden_contract:'fixture',bulldozer:'fixture',discount:'fixture',scavenger:'fixture',
    twin_drop:'fixture',recycler:'restricted',permafrost:'fixture',condensatore:'missing',metronomo:'missing',
    dimensional_pocket:'fixture',thermal_core:'fixture',gravity_bounce:'restricted',architect:'missing',
    critical_mass:'fixture',combustion_engine:'restricted',quake:'missing',last_breath:'missing',ballast:'missing',
    time_warp:'missing',capitalist:'missing',giroscopio:'fixture',slingshot:'fixture',sniper:'missing',magnet:'missing',
    mirror:'missing',phase_tuner:'missing',cascade_amp:'missing',modular_interface:'missing',resonance:'missing',
    quantum_infuser:'missing',sequencer:'fixture',sbriciolatore:'missing',mobius_strip:'fixture',assimilation:'fixture',
    extreme_pressure:'fixture',diagonal:'fixture',phoenix:'missing',overdrive:'missing',eclipse:'missing',
    apocalypse:'missing',entanglement:'missing',superconduttore:'missing',
    parallax_recall:'fixture',breach_bit:'fixture',unstable_core:'missing',temporal_echo:'reward-only',
    entropic_shield:'reward-only',supernova:'missing',wormhole:'missing',big_bang:'missing',
    time_stasis:'missing',controlled_paradox:'missing',ritual_sacrifice:'missing',
});
export const CORE_COVERAGE=Object.freeze({
    core_standard:'restricted',core_caliber:'missing',core_cartographer:'missing',core_heavy:'missing',
    core_chaotic:'missing',core_greedy:'missing',
});
export const CONFIG_COVERAGE=Object.freeze({
    'core_standard:equilibrium':'restricted','core_standard:synthesis':'missing','core_standard:resonance':'missing',
    'core_caliber:mandrel':'missing','core_caliber:frequency':'missing','core_caliber:compression':'missing',
    'core_cartographer:tracker':'missing','core_cartographer:geometer':'missing','core_cartographer:explorer':'missing',
    'core_heavy:demolisher':'missing','core_heavy:recycler':'missing','core_heavy:titan':'missing',
    'core_chaotic:vortex':'missing','core_chaotic:inversion':'missing','core_chaotic:pendulum':'missing',
    'core_greedy:merchant':'missing','core_greedy:investor':'missing','core_greedy:transmuter':'missing',
});
export const ANOMALY_COVERAGE=Object.freeze({
    parallax:'missing',gatekeeper:'missing',kinetic:'restricted',entropic:'missing',petrifying:'missing',
    photonic:'restricted',event_horizon:'missing',seismic:'missing',mutant:'missing',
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
