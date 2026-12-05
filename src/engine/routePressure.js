// Presentation only. Required points per available move is a comparison of
// the route contract, not a prediction of success, scoring per shot or refunds.
export function routePressure(spec){
    for(const k of ['target','moves','canonicalTarget','canonicalMoves']){
        if(!Number.isSafeInteger(spec?.[k])||spec[k]<=0)throw new RangeError('Invalid route contract');
    }
    const ratio=spec.target/spec.moves;
    const canonical=spec.canonicalTarget/spec.canonicalMoves;
    const change=(ratio/canonical-1)*100;
    return Object.freeze({pointsPerMove:Math.ceil(ratio),canonicalPointsPerMove:Math.ceil(canonical),
        pressurePercent:Math.round(change*10)/10,targetPercent:Math.round((spec.target/spec.canonicalTarget-1)*1000)/10,
        movesPercent:Math.round((spec.moves/spec.canonicalMoves-1)*1000)/10});
}
