// --- MOTORE AUDIO SINTETICO ORIGINALE ---
class SoundEngine {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.compressor = null;
        this.masterVolume = 1.0;
        this.musicVolume = 0.6;
        this.sfxVolume = 1.0;
        this.bgm = null;
        this.bgmUrl = null;
        this.bgmIntendedPlay = false;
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
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) {
                this.ctx = new AudioCtx();
                this.filter = this.ctx.createBiquadFilter();
                this.filter.type = 'lowpass';
                this.filter.frequency.setValueAtTime(8500, this.ctx.currentTime);
                this.filter.Q.setValueAtTime(0.7, this.ctx.currentTime);

                this.compressor = this.ctx.createDynamicsCompressor();
                this.compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
                this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
                this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);

                this.filter.connect(this.compressor);
                this.compressor.connect(this.ctx.destination);
            }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        if (this.bgm && this.bgmIntendedPlay && this.bgm.paused) {
            this.bgm.play().catch(() => {});
        }
    }

    // --- Background Music ---
    startBGM(audioFile) {
        if (this.bgm && this.bgmUrl === audioFile) {
            this.bgmIntendedPlay = true;
            if (this.bgm.paused) {
                this.bgm.play().catch(() => {});
            }
            return;
        }
        if (this.bgm) {
            this.bgm.pause();
            this.bgm = null;
        }

        this.bgmUrl = audioFile;
        this.bgmIntendedPlay = true;
        this.bgm = new Audio(audioFile);
        this.bgm.loop = true;
        this.bgm.volume = this.masterVolume * this.musicVolume;

        this.bgm.play().catch(() => {
            // Autoplay blocked until first user gesture; resumed automatically in init()
        });
    }

    stopBGM() {
        this.bgmIntendedPlay = false;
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
        if (!this.ctx || this.masterVolume === 0 || this.sfxVolume === 0) return;
        const finalVol = Math.max(0.001, vol * this.masterVolume * this.sfxVolume);
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (slideFreq) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideFreq), now + duration);
        }
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(finalVol, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        osc.connect(gain);
        gain.connect(this.filter || this.compressor || this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
    }

    playClick() { this.playTone(620, 'sine', 0.09, 0.05, 760); }
    playDrop() { this.playTone(170, 'triangle', 0.14, 0.1, 65); }

    playMerge(combo) {
        const baseFreq = 300;
        let freq = baseFreq * Math.pow(1.05946, combo * 4);
        if (freq > 3000) freq = 3000; // Cap di sicurezza per combo estreme
        this.playTone(freq, 'sine', 0.28, 0.14, freq * 1.06);
        this.playTone(freq * 1.5, 'triangle', 0.25, 0.09);
        if (combo >= 3) {
            setTimeout(() => this.playTone(Math.min(3200, freq * 2), 'sine', 0.22, 0.07), 55);
        }
        if (combo >= 5) {
            setTimeout(() => this.playTone(Math.min(3600, freq * 2.5), 'triangle', 0.24, 0.06), 110);
        }
    }

    playRotate() { this.playTone(110, 'sawtooth', 0.45, 0.09, 55); }
    playWallCrack() {
        this.playTone(190, 'triangle', 0.12, 0.12, 95);
        this.playTone(340, 'square', 0.06, 0.05, 160);
    }
    playCrash() {
        this.playTone(95, 'square', 0.25, 0.16, 38);
        this.playTone(140, 'sawtooth', 0.18, 0.08, 45);
    }
    playSingularity() {
        this.playTone(95, 'sawtooth', 0.95, 0.22, 28);
        setTimeout(() => this.playTone(523.25, 'sine', 0.45, 0.12, 1046.5), 140);
        setTimeout(() => this.playTone(783.99, 'triangle', 0.55, 0.1, 1567.98), 260);
    }

    // SFX Hazards
    playBlackhole() { this.playTone(100, 'sawtooth', 0.7, 0.22, 22); }
    playNebula() { this.playTone(760, 'sine', 0.28, 0.09, 1240); }
    playPortal() { this.playTone(600, 'square', 0.2, 0.09, 320); }

    playWin() {
        this.playTone(440, 'sine', 0.18, 0.1);
        setTimeout(() => this.playTone(554.37, 'sine', 0.18, 0.1), 90);
        setTimeout(() => this.playTone(659.25, 'sine', 0.35, 0.12), 180);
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

    playWhoosh() {
        this.playTone(320, 'sine', 0.28, 0.08, 90);
        this.playTone(540, 'triangle', 0.22, 0.05, 160);
    }

    toggleMute() {
        this.masterVolume = this.masterVolume > 0 ? 0 : 1;
        if (this.bgm) {
            this.bgm.volume = this.masterVolume * this.musicVolume;
        }
        return this.masterVolume === 0;
    }
}

export const sfx = new SoundEngine();
