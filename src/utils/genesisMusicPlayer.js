import {renderMusic,MUSIC_THEMES} from '../engine/reactor/genesisMusic.js';
// Separate, opt-in Web Audio transport. Never calls the legacy BGM or SFX
// engine. Buffers are generated lazily, cached at most two at a time.
export class GenesisMusicPlayer {
    constructor(createContext=()=>{const C=window.AudioContext||window.webkitAudioContext;return C?new C():null;}){
        this.createContext=createContext;this.ctx=null;this.desired=null;this.active=null;this.fading=null;this.buffers=new Map();this.disposed=false;
    }
    async unlock(){
        if(this.disposed)return false;
        try{
            if(!this.ctx){this.ctx=this.createContext();if(!this.ctx)return false;}
            const ctx=this.ctx;if(ctx.state!=='running')await ctx.resume();
            if(this.disposed||ctx!==this.ctx||ctx.state!=='running')return false;
            this.reconcile();return true;
        }catch{return false;}
    }
    select(id){
        this.desired=Object.hasOwn(MUSIC_THEMES,id)?id:null;
        if(!this.desired){this.stop();return;}
        this.reconcile();
    }
    buffer(id){
        if(this.buffers.has(id)){const b=this.buffers.get(id);this.buffers.delete(id);this.buffers.set(id,b);return b;}
        const pcm=renderMusic(id),b=this.ctx.createBuffer(1,pcm.length,22050);
        b.copyToChannel(pcm,0);this.buffers.set(id,b);
        while(this.buffers.size>2)this.buffers.delete(this.buffers.keys().next().value);
        return b;
    }
    release(voice){
        if(!voice)return;
        voice.source.onended=null;
        try{voice.source.stop();}catch{/* ended */}
        try{voice.source.disconnect();voice.gain.disconnect();}catch{/* ended */}
    }
    reconcile(){
        if(this.disposed||!this.desired||this.ctx?.state!=='running'||this.active?.id===this.desired)return;
        try{
            const ctx=this.ctx,now=ctx.currentTime,source=ctx.createBufferSource(),gain=ctx.createGain(),id=this.desired;
            source.buffer=this.buffer(id);source.loop=true;source.connect(gain);gain.connect(ctx.destination);
            gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.22,now+.65);
            this.release(this.fading);this.fading=null;
            if(this.active){
                const old=this.active;this.fading=old;
                old.gain.gain.cancelScheduledValues(now);
                old.gain.gain.setValueAtTime(old.gain.gain.value,now);
                old.gain.gain.linearRampToValueAtTime(0,now+.65);
                old.source.onended=()=>{if(this.fading===old)this.fading=null;try{old.source.disconnect();old.gain.disconnect();}catch{/* ended */}};
                old.source.stop(now+.66);
            }
            this.active={id,source,gain};source.start();
        }catch{this.stop();}
    }
    stop(){this.desired=null;this.release(this.active);this.release(this.fading);this.active=null;this.fading=null;}
    dispose(){this.disposed=true;this.stop();this.buffers.clear();try{this.ctx?.close()?.catch(()=>{});}catch{/* unavailable */}this.ctx=null;}
}
