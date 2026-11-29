// --- MOTORE AUDIO SINTETICO ORIGINALE ---
class SoundEngine {
    constructor() {
        this.ctx = null;
        this.masterVolume = 1.0;
        this.musicVolume = 0.6;
        this.sfxVolume = 1.0;
        this.bgm = null;
    }

    updateVolumes(master, music, sfx) {
        this.masterVolume = master;
        this.musicVolume = music;
        this.sfxVolume = sfx;
        if (this.bgm) {
            this.bgm.volume = this.masterVolume * this.musicVolume;
        }
    }

    init() {
        if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        if (this.ctx.state === 'suspended') this.ctx.resume();
    }

    // --- Background Music ---
    startBGM(audioFile) {
        if (this.bgm) {
            this.bgm.pause();
            this.bgm = null;
        }

        this.bgm = new Audio(audioFile);
        this.bgm.loop = true;
        this.bgm.volume = this.masterVolume * this.musicVolume;

        // Play only if not suspended/muted
        this.bgm.play().catch(e => console.log("Autoplay blocked or file missing:", e));
    }

    stopBGM() {
        if (this.bgm) {
            this.bgm.pause();
            this.bgm.currentTime = 0;
        }
    }

    setBGMVolume(vol) {
        this.musicVolume = vol;
        if (this.bgm) this.bgm.volume = this.masterVolume * this.musicVolume;
    }

    // --- Programmatic SFX ---
    playTone(freq, type, duration, vol = 0.1, slideFreq = null) {
        if (!this.ctx || (this.masterVolume === 0 || this.sfxVolume === 0)) return;
        const finalVol = vol * this.masterVolume * this.sfxVolume;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        if (slideFreq) osc.frequency.exponentialRampToValueAtTime(slideFreq, this.ctx.currentTime + duration);
        gain.gain.setValueAtTime(finalVol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }
    playClick() { this.playTone(600, 'sine', 0.1, 0.05); }
    playDrop() { this.playTone(150, 'triangle', 0.15, 0.1, 50); }
    playMerge(combo) {
        const baseFreq = 300;
        let freq = baseFreq * Math.pow(1.05946, combo * 4);
        if (freq > 3000) freq = 3000; // Cap di sicurezza per combo estreme
        this.playTone(freq, 'sine', 0.3, 0.15);
        this.playTone(freq * 1.5, 'triangle', 0.3, 0.1);
    }
    playRotate() { this.playTone(100, 'sawtooth', 0.6, 0.1, 50); }
    playCrash() { this.playTone(80, 'square', 0.3, 0.2, 40); }

    // SFX Hazards
    playBlackhole() { this.playTone(100, 'sawtooth', 0.8, 0.3, 10); }
    playNebula() { this.playTone(800, 'sine', 0.3, 0.1, 1200); }
    playPortal() { this.playTone(600, 'square', 0.2, 0.1, 300); }
    playWin() {
        this.playTone(400, 'sine', 0.2, 0.1);
        setTimeout(() => this.playTone(500, 'sine', 0.2, 0.1), 100);
        setTimeout(() => this.playTone(600, 'sine', 0.4, 0.1), 200);
    }
    playBuy() {
        this.playTone(350, 'sine', 0.1, 0.1);
        setTimeout(() => this.playTone(700, 'sine', 0.2, 0.1), 50);
    }
    playPowerup() {
        this.playTone(400, 'sine', 0.1, 0.1);
        setTimeout(() => this.playTone(600, 'sine', 0.1, 0.1), 50);
        setTimeout(() => this.playTone(800, 'sine', 0.2, 0.1), 100);
    }
    playBling() {
        this.playTone(800, 'sine', 0.1, 0.05);
        setTimeout(() => this.playTone(1200, 'sine', 0.15, 0.05), 40);
    }
    playIce() {
        this.playTone(1200, 'sine', 0.1, 0.05);
        this.playTone(1000, 'triangle', 0.2, 0.05);
    }
    toggleMute() {
        // Fallback or old UI logic
        this.masterVolume = this.masterVolume > 0 ? 0 : 1;
        if (this.bgm) {
            this.bgm.volume = this.masterVolume * this.musicVolume;
        }
        return this.masterVolume === 0;
    }
}

export const sfx = new SoundEngine();
