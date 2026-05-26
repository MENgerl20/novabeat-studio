/* NovaBeat Studio — Synthesizer & Audio DSP Engine */

export class AudioEngine {
    constructor() {
        this.ctx = null;
        
        // Volume controls
        this.masterGain = null;
        this.masterAnalyser = null;
        
        // BPM / Clock variables
        this.bpm = 120;
        this.isPlaying = false;
        
        this.lookahead = 25.0; // Check scheduling queue every 25ms
        this.scheduleAheadTime = 0.1; // Schedule notes 100ms in advance
        this.nextNoteTime = 0.0;
        this.current16thNote = 0; // Active step index (0-15)
        this.timerId = null;
        
        // Metronome setting
        this.metronomeEnabled = false;
        
        // Callback to notify app.js of active step changes (to sync UI)
        this.onStepCallback = null;
        
        // Synth custom params
        this.synthWaveform = 'triangle';
        this.synthDecay = 0.3; // seconds
        this.delayFeedback = 0.3; // 0 to 1
        
        // Synthesized Noise Buffer (cached for high performance snare, hihat, claps)
        this.noiseBuffer = null;
        
        // Channel mixer gains
        this.channelGains = {
            kick: 0.8,
            snare: 0.7,
            hat: 0.6,
            clap: 0.7,
            tom: 0.7,
            ride: 0.6,
            cowbell: 0.7,
            subbass: 0.7
        };
        
        this.channelMutes = {
            kick: false,
            snare: false,
            hat: false,
            clap: false,
            tom: false,
            ride: false,
            cowbell: false,
            subbass: false
        };
        
        // Track visualizer callbacks for UI channels
        this.onChannelLevelCallback = null;
    }

    init() {
        if (this.ctx) return;
        
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContextClass();
        
        // Master routing
        this.masterAnalyser = this.ctx.createAnalyser();
        this.masterAnalyser.fftSize = 256;
        
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.8; // Default 80% volume
        
        this.masterGain.connect(this.masterAnalyser);
        this.masterAnalyser.connect(this.ctx.destination);
        
        // Pre-generate standard white noise buffer
        this.generateNoiseBuffer();
    }

    generateNoiseBuffer() {
        const bufferSize = this.ctx.sampleRate * 2; // 2 seconds of noise
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buffer;
    }

    setMasterVolume(percentage) {
        if (!this.masterGain) return;
        const val = Math.max(0, Math.min(100, percentage)) / 100;
        this.masterGain.gain.value = val;
    }

    // Precise Scheduler Clock Loop
    scheduler() {
        while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadTime) {
            this.scheduleNote(this.current16thNote, this.nextNoteTime);
            this.advanceNote();
        }
        
        this.timerId = setTimeout(() => this.scheduler(), this.lookahead);
    }

    advanceNote() {
        // Advance to next 16th note step
        const secondsPerBeat = 60.0 / this.bpm;
        const secondsPer16thNote = secondsPerBeat / 4.0;
        
        this.nextNoteTime += secondsPer16thNote;
        
        this.current16thNote = (this.current16thNote + 1) % 32;
    }

    scheduleNote(step, time) {
        // Trigger UI callback
        if (this.onStepCallback) {
            // Schedule the visual flash to align exactly with audio scheduling
            const delay = (time - this.ctx.currentTime) * 1000;
            setTimeout(() => {
                if (this.isPlaying) {
                    this.onStepCallback(step);
                }
            }, Math.max(0, delay));
        }

        // Trigger active sound generators for this step
        if (this.onTriggerSoundCheck) {
            this.onTriggerSoundCheck(step, time);
        }

        // Schedule metronome click
        if (this.metronomeEnabled && step % 4 === 0) {
            this.playMetronome(time, step === 0);
        }
    }

    // Procedural drum synthesizer engines!
    
    // 1. KICK: Fast pitch sweep oscillator with exponential envelope
    playKick(time, pitchScale = 1.0, decayScale = 1.0) {
        if (this.channelMutes.kick) return;
        this.triggerLevelGlow('kick', 1.0);
        
        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        
        osc.connect(gainNode);
        gainNode.connect(this.masterGain);
        
        osc.type = 'sine';
        
        const baseHz = 150 * pitchScale;
        const endHz = 40;
        const decay = 0.12 * decayScale;
        
        osc.frequency.setValueAtTime(baseHz, time);
        osc.frequency.exponentialRampToValueAtTime(endHz, time + decay);
        
        gainNode.gain.setValueAtTime(this.channelGains.kick, time);
        gainNode.gain.exponentialRampToValueAtTime(0.01, time + decay);
        
        osc.start(time);
        osc.stop(time + decay);
    }

    // 2. SNARE: Low tone oscillator mixed with white noise snap
    playSnare(time, pitchScale = 1.0, decayScale = 1.0) {
        if (this.channelMutes.snare) return;
        this.triggerLevelGlow('snare', 0.85);

        // Low snare head tone
        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();
        osc.connect(oscGain);
        oscGain.connect(this.masterGain);
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(180 * pitchScale, time);
        osc.frequency.linearRampToValueAtTime(100, time + 0.1);
        
        oscGain.gain.setValueAtTime(this.channelGains.snare * 0.4, time);
        oscGain.gain.exponentialRampToValueAtTime(0.01, time + 0.12);
        
        osc.start(time);
        osc.stop(time + 0.12);

        // White noise rattle
        const noiseSource = this.ctx.createBufferSource();
        noiseSource.buffer = this.noiseBuffer;
        
        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = 'highpass';
        noiseFilter.frequency.setValueAtTime(1000, time);
        
        const noiseGain = this.ctx.createGain();
        
        noiseSource.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.masterGain);
        
        const snareDecay = 0.22 * decayScale;
        noiseGain.gain.setValueAtTime(this.channelGains.snare * 0.6, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, time + snareDecay);
        
        noiseSource.start(time);
        noiseSource.stop(time + snareDecay);
    }

    // 3. HI-HAT: Super fast bandpass filtered noise sweep
    playHat(time, pitchScale = 1.0, decayScale = 1.0) {
        if (this.channelMutes.hat) return;
        this.triggerLevelGlow('hat', 0.7);

        const noiseSource = this.ctx.createBufferSource();
        noiseSource.buffer = this.noiseBuffer;
        
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(10000 * pitchScale, time);
        
        const gainNode = this.ctx.createGain();
        
        noiseSource.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.masterGain);
        
        const hatDecay = 0.05 * decayScale;
        gainNode.gain.setValueAtTime(this.channelGains.hat, time);
        gainNode.gain.exponentialRampToValueAtTime(0.01, time + hatDecay);
        
        noiseSource.start(time);
        noiseSource.stop(time + hatDecay);
    }

    // 4. CLAP: Three ultra fast micro-burst sweeps spaced 12ms apart
    playClap(time, pitchScale = 1.0, decayScale = 1.0) {
        if (this.channelMutes.clap) return;
        this.triggerLevelGlow('clap', 0.9);

        const burstInterval = 0.012; // 12ms
        const burstCount = 3;
        const mainDecay = 0.12 * decayScale;
        
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1500 * pitchScale, time);
        
        const gainNode = this.ctx.createGain();
        gainNode.connect(this.masterGain);
        filter.connect(gainNode);

        // Schedule pre-bursts
        for (let i = 0; i < burstCount; i++) {
            const burstTime = time + (i * burstInterval);
            const noise = this.ctx.createBufferSource();
            noise.buffer = this.noiseBuffer;
            noise.connect(filter);
            
            gainNode.gain.setValueAtTime(this.channelGains.clap * 0.4, burstTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, burstTime + 0.008);
            
            noise.start(burstTime);
            noise.stop(burstTime + 0.01);
        }

        // Schedule main tail
        const tailTime = time + (burstCount * burstInterval);
        const mainNoise = this.ctx.createBufferSource();
        mainNoise.buffer = this.noiseBuffer;
        mainNoise.connect(filter);
        
        gainNode.gain.setValueAtTime(this.channelGains.clap, tailTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, tailTime + mainDecay);
        
        mainNoise.start(tailTime);
        mainNoise.stop(tailTime + mainDecay);
    }

    // AETHER-SYNTH NODE PLAY: Soft envelope musical synthesizer
    playSynth(time, pitchHz, volume = 0.5) {
        if (this.channelMutes.kick) return; // linked to kick channel master for mute convenience

        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        const delayNode = this.ctx.createDelay();
        const feedbackNode = this.ctx.createGain();
        
        osc.connect(gainNode);
        gainNode.connect(this.masterGain);
        
        // Configure delay line feedback loop
        if (this.delayFeedback > 0) {
            delayNode.delayTime.setValueAtTime(0.25, time); // 1/4 note feel
            feedbackNode.gain.setValueAtTime(this.delayFeedback, time);
            
            gainNode.connect(delayNode);
            delayNode.connect(feedbackNode);
            feedbackNode.connect(delayNode); // feedback loop
            delayNode.connect(this.masterGain);
        }
        
        osc.type = this.synthWaveform;
        osc.frequency.setValueAtTime(pitchHz, time);
        
        // Attack/Release envelope
        gainNode.gain.setValueAtTime(0.0, time);
        gainNode.gain.linearRampToValueAtTime(volume * 0.4, time + 0.01); // 10ms attack
        gainNode.gain.setValueAtTime(volume * 0.4, time + 0.08);
        gainNode.gain.exponentialRampToValueAtTime(0.001, time + this.synthDecay);
        
        osc.start(time);
        osc.stop(time + this.synthDecay);
    }

    // 5. TOM: procedural synthetic tom-tom drum with a metallic pitch sweep
    playTom(time, pitchScale = 1.0, decayScale = 1.0) {
        if (this.channelMutes.tom) return;
        this.triggerLevelGlow('tom', 0.85);

        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        
        osc.connect(gainNode);
        gainNode.connect(this.masterGain);
        
        osc.type = 'triangle';
        
        const startHz = 160 * pitchScale;
        const endHz = 70;
        const decay = 0.18 * decayScale;
        
        osc.frequency.setValueAtTime(startHz, time);
        osc.frequency.exponentialRampToValueAtTime(endHz, time + decay);
        
        // Add metallic ring
        const ding = this.ctx.createOscillator();
        const dingGain = this.ctx.createGain();
        ding.connect(dingGain);
        dingGain.connect(this.masterGain);
        
        ding.type = 'sine';
        ding.frequency.setValueAtTime(450 * pitchScale, time);
        dingGain.gain.setValueAtTime(this.channelGains.tom * 0.15, time);
        dingGain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
        
        ding.start(time);
        ding.stop(time + 0.05);
        
        gainNode.gain.setValueAtTime(this.channelGains.tom * 0.75, time);
        gainNode.gain.exponentialRampToValueAtTime(0.01, time + decay);
        
        osc.start(time);
        osc.stop(time + decay);
    }

    // 6. RIDE: metallic cymbal bell using multiple oscillators (FM Synthesis)
    playRide(time, pitchScale = 1.0, decayScale = 1.0) {
        if (this.channelMutes.ride) return;
        this.triggerLevelGlow('ride', 0.8);
        
        const freqs = [350, 485, 620, 715, 890, 1050];
        const mainGain = this.ctx.createGain();
        mainGain.connect(this.masterGain);
        
        const rideDecay = 0.8 * decayScale;
        mainGain.gain.setValueAtTime(this.channelGains.ride * 0.45, time);
        mainGain.gain.exponentialRampToValueAtTime(0.001, time + rideDecay);
        
        const bandpass = this.ctx.createBiquadFilter();
        bandpass.type = 'bandpass';
        bandpass.frequency.setValueAtTime(5000 * pitchScale, time);
        bandpass.Q.setValueAtTime(1.5, time);
        bandpass.connect(mainGain);
        
        freqs.forEach(f => {
            const osc = this.ctx.createOscillator();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(f * pitchScale, time);
            
            const oscGain = this.ctx.createGain();
            oscGain.gain.setValueAtTime(0.2, time);
            
            osc.connect(oscGain);
            oscGain.connect(bandpass);
            
            osc.start(time);
            osc.stop(time + rideDecay);
        });
    }

    // 7. COWBELL: two square waves at 540Hz/800Hz with bandpass filter
    playCowbell(time, pitchScale = 1.0, decayScale = 1.0) {
        if (this.channelMutes.cowbell) return;
        this.triggerLevelGlow('cowbell', 0.9);
        
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        
        const gainNode = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        
        osc1.type = 'square';
        osc2.type = 'square';
        
        osc1.frequency.setValueAtTime(540 * pitchScale, time);
        osc2.frequency.setValueAtTime(800 * pitchScale, time);
        
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1000 * pitchScale, time);
        filter.Q.setValueAtTime(2.0, time);
        
        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.masterGain);
        
        const cowbellDecay = 0.16 * decayScale;
        gainNode.gain.setValueAtTime(this.channelGains.cowbell, time);
        gainNode.gain.exponentialRampToValueAtTime(0.001, time + cowbellDecay);
        
        osc1.start(time);
        osc2.start(time);
        osc1.stop(time + cowbellDecay);
        osc2.stop(time + cowbellDecay);
    }

    // 8. SUB-BASS / ACID RIFF: distorted sawtooth oscillator with sweeping filter
    playSubbass(time, pitchScale = 1.0, decayScale = 1.0) {
        if (this.channelMutes.subbass) return;
        this.triggerLevelGlow('subbass', 0.95);
        
        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(55 * pitchScale, time);
        
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(300, time);
        filter.frequency.exponentialRampToValueAtTime(1200 * pitchScale, time + 0.05);
        filter.frequency.exponentialRampToValueAtTime(100, time + 0.3 * decayScale);
        filter.Q.setValueAtTime(6.0, time);
        
        osc.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.masterGain);
        
        const subDecay = 0.35 * decayScale;
        gainNode.gain.setValueAtTime(this.channelGains.subbass * 0.7, time);
        gainNode.gain.exponentialRampToValueAtTime(0.001, time + subDecay);
        
        osc.start(time);
        osc.stop(time + subDecay);
    }

    // Metronome Click Node
    playMetronome(time, isFirstBeat = false) {
        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        
        osc.connect(gainNode);
        gainNode.connect(this.masterGain);
        
        osc.frequency.setValueAtTime(isFirstBeat ? 1200 : 800, time);
        
        gainNode.gain.setValueAtTime(0.12, time);
        gainNode.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
        
        osc.start(time);
        osc.stop(time + 0.05);
    }

    triggerLevelGlow(channel, peak) {
        if (this.onChannelLevelCallback) {
            this.onChannelLevelCallback(channel, peak);
        }
    }

    startPlayback() {
        this.init();
        if (this.isPlaying) return;
        
        this.ctx.resume();
        this.isPlaying = true;
        this.current16thNote = 0;
        this.nextNoteTime = this.ctx.currentTime + 0.05;
        
        this.scheduler();
    }

    stopPlayback() {
        if (!this.isPlaying) return;
        
        this.isPlaying = false;
        clearTimeout(this.timerId);
        this.timerId = null;
    }
}
