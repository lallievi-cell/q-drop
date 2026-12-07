// Original instrumental Genesis score. Each theme uses eight bars, a bass
// bed, soft harmonic pads and a sparse melodic figure. No gameplay inputs,
// external music, network requests or random numbers.
const theme=(bpm,chords,melody,pulse,brightness)=>Object.freeze({bpm,chords:Object.freeze(chords.map(Object.freeze)),melody:Object.freeze(melody),pulse,brightness});
export const MUSIC_THEMES=Object.freeze({
    station:theme(64,[[45,52,55,60],[41,48,52,55],[48,55,59,64],[43,50,53,57]],[0,2,1,-1,2,3,2,-1],false,.22),
    fracture:theme(76,[[38,45,48,53],[34,41,45,48],[41,48,52,55],[36,43,46,50]],[0,2,-1,1,3,-1,2,1],true,.34),
    forge:theme(96,[[40,47,50,55],[43,50,53,57],[36,43,47,50],[38,45,48,52]],[0,1,2,-1,0,2,3,1],true,.66),
    probability:theme(84,[[47,54,57,62],[43,50,54,59],[45,52,56,60],[50,57,61,64]],[3,1,2,0,-1,2,1,3],false,.52),
    entropy:theme(60,[[36,43,46,49],[35,42,45,48],[32,39,43,46],[34,41,44,47]],[0,-1,1,2,-1,3,-1,1],true,.18),
    boss:theme(112,[[38,45,48,51],[37,44,47,50],[34,41,45,48],[36,43,46,49]],[0,2,1,3,0,1,2,3],true,.72),
    finale:theme(92,[[33,40,43,48],[41,48,52,55],[36,43,47,52],[43,50,53,57]],[0,2,3,1,2,3,1,0],true,.44)
});
export function musicTheme({active=false,sector,boss=false,finale=false}={}){
    if(!active)return 'station';
    if(finale)return 'finale';
    if(boss)return 'boss';
    return ['fracture','forge','probability','entropy'].includes(sector)?sector:'station';
}
const hz=midi=>440*Math.pow(2,(midi-69)/12);
const tau=2*Math.PI;
export function renderMusic(id,rate=22050){
    const t=MUSIC_THEMES[id];
    if(!Object.hasOwn(MUSIC_THEMES,id)||!Number.isInteger(rate)||rate<8000||rate>48000)throw Error('Invalid music theme');
    const beat=60/t.bpm,bar=beat*4,length=Math.round(rate*bar*8),pcm=new Float32Array(length);
    const add=(start,seconds,midi,volume,kind)=>{
        const offset=Math.round(start*rate),count=Math.round(seconds*rate),f=hz(midi);
        const attack=kind==='pad'?Math.min(.5,seconds*.2):.035,release=kind==='pad'?Math.min(.7,seconds*.3):Math.min(.25,seconds*.4);
        for(let i=0;i<count&&offset+i<length;i++){
            const time=i/rate,env=Math.min(1,time/attack,Math.max(0,(seconds-time)/release)),phase=tau*f*time;
            let v=Math.sin(phase);
            if(kind==='pad')v=.74*v+.18*Math.sin(phase*1.003)+.08*Math.sin(phase*2);
            else if(kind==='pluck')v=(.8*v+.2*t.brightness*Math.sin(phase*3))*Math.exp(-time*2.7);
            else if(kind==='pulse')v=(.85*v+.15*Math.sin(phase*2))*Math.exp(-time*7);
            pcm[offset+i]+=volume*env*v;
        }
    };
    for(let b=0;b<8;b++){
        const chord=t.chords[b%4],start=b*bar;
        add(start,bar,chord[0]-12,.15,'pad');
        for(const n of chord.slice(1))add(start,bar,n,.072,'pad');
        const step=t.melody[b];
        if(step>=0)add(start+beat*.5,beat*1.55,chord[step]+12,.14,'pluck');
        if(b%2===1)add(start+beat*2.5,beat*1.25,chord[(b+1)%4]+12,.08,'pluck');
        if(t.pulse)for(let k=0;k<4;k++)add(start+k*beat,beat*.68,chord[0]-12,k===0?.12:.07,'pulse');
    }
    // Zero-crossing loop seam and gentle saturation. No clipping, no spikes.
    const edge=Math.round(rate*.045);
    for(let i=0;i<length;i++)pcm[i]=Math.tanh(pcm[i]*1.15)*Math.min(1,i/edge,(length-1-i)/edge);
    return pcm;
}
