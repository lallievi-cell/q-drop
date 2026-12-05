// Pure presentation timing. No timing value may change the phase rules or RNG.
export function jumpTiming(settings={},environment={}){
    if(environment.recovering||environment.hidden)return {duration:80,animated:false,audio:false};
    if(settings.vfxEnabled===false||environment.reducedMotion)return {duration:80,animated:false,audio:true};
    if(settings.turboMode)return {duration:110,animated:true,audio:true};
    return {duration:560,animated:true,audio:true};
}
export function browserJumpEnvironment(recovering=false){
    return {recovering:Boolean(recovering),hidden:typeof document!=='undefined'&&document.hidden,
        reducedMotion:typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches};
}
