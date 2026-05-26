/* NovaBeat Studio — Workspace Orchestrator & UI Bindings */
import { AudioEngine } from './audio.js';

// Instantiate core DSP Engine
const audio = new AudioEngine();

// Channels database state
const channels = [
    { id: 'kick', name: 'Kick Drum', colorClass: 'kick-text', accentColor: 'var(--accent-kick)', steps: Array(32).fill(false), pitch: 1.0, decay: 1.0, volume: 80, pan: 0.0, muted: false, soloed: false },
    { id: 'snare', name: 'Snare Snap', colorClass: 'snare-text', accentColor: 'var(--accent-snare)', steps: Array(32).fill(false), pitch: 1.0, decay: 1.0, volume: 70, pan: 0.0, muted: false, soloed: false },
    { id: 'hat', name: 'Hi-Hat Crisp', colorClass: 'hat-text', accentColor: 'var(--accent-hat)', steps: Array(32).fill(false), pitch: 1.0, decay: 1.0, volume: 60, pan: 0.0, muted: false, soloed: false },
    { id: 'clap', name: 'Clap Reverb', colorClass: 'clap-text', accentColor: 'var(--accent-clap)', steps: Array(32).fill(false), pitch: 1.0, decay: 1.0, volume: 70, pan: 0.0, muted: false, soloed: false },
    { id: 'tom', name: 'Metal Tom', colorClass: 'tom-text', accentColor: 'var(--accent-tom)', steps: Array(32).fill(false), pitch: 1.0, decay: 1.0, volume: 70, pan: 0.0, muted: false, soloed: false },
    { id: 'ride', name: 'Metal Ride', colorClass: 'ride-text', accentColor: 'var(--accent-ride)', steps: Array(32).fill(false), pitch: 1.0, decay: 1.0, volume: 60, pan: 0.0, muted: false, soloed: false },
    { id: 'cowbell', name: 'Metal Bell', colorClass: 'cowbell-text', accentColor: 'var(--accent-cowbell)', steps: Array(32).fill(false), pitch: 1.0, decay: 1.0, volume: 70, pan: 0.0, muted: false, soloed: false },
    { id: 'subbass', name: 'Acid Riff', colorClass: 'subbass-text', accentColor: 'var(--accent-subbass)', steps: Array(32).fill(false), pitch: 1.0, decay: 1.0, volume: 70, pan: 0.0, muted: false, soloed: false }
];

// Synth musical keyboard note layout (C major scale frequencies)
const synthNotes = [261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 493.88, 523.25];

document.addEventListener('DOMContentLoaded', () => {
    // Render timeline dots & channel rows
    initTimeline();
    renderChannelGrid();
    
    // Bind main studio faders and sliders
    bindTransportControls();
    
    // Start real-time audio visualizer drawing loop
    startVisualizerLoop();
    
    // Connect audio level trigger meter animations
    connectVUMeters();
    
    // Setup Lucide icons
    lucide.createIcons();
    
    updateStatus("NovaBeat Audio engine connected.");
});

// Render 32 step timeline beads above sequencer grid
function initTimeline() {
    const progressContainer = document.getElementById('playhead-progress-dots');
    progressContainer.innerHTML = '';
    for (let i = 0; i < 32; i++) {
        const dot = document.createElement('div');
        dot.className = 'playhead-dot';
        dot.id = `playhead-dot-${i}`;
        progressContainer.appendChild(dot);
    }
}

// Generate the 4 channel rows containing knobs, mixers, and mechanical step pads
function renderChannelGrid() {
    const listContainer = document.getElementById('channels-list');
    listContainer.innerHTML = '';
    
    channels.forEach(ch => {
        const row = document.createElement('div');
        row.className = 'channel-row';
        row.dataset.channel = ch.id;
        
        // Channel Meta Control panel (Left)
        row.innerHTML = `
            <div class="channel-meta">
                <!-- Glowing Level Meter -->
                <div class="channel-vu-meter">
                    <div class="channel-vu-fill" id="vu-${ch.id}"></div>
                </div>
                
                <!-- Knobs parameter modifiers -->
                <div class="channel-knobs">
                    <span class="channel-tag-title ${ch.colorClass}">${ch.name}</span>
                    <div class="knob-row">
                        <label title="Tune/Pitch">P <input type="range" min="5" max="20" value="10" class="knob-slider-small" id="pitch-${ch.id}"></label>
                        <label title="Sustain/Decay">D <input type="range" min="5" max="25" value="10" class="knob-slider-small" id="decay-${ch.id}"></label>
                    </div>
                </div>
                
                <!-- Local Channel Mixer (Vol/Pan/Mute/Solo) -->
                <div class="channel-mixer">
                    <button class="mixer-btn" id="mute-${ch.id}" title="Mute">M</button>
                    <button class="mixer-btn" id="solo-${ch.id}" title="Solo">S</button>
                    <input type="range" min="0" max="100" value="${ch.volume}" class="knob-slider-small" id="vol-${ch.id}" title="Volume" style="width: 40px;">
                </div>
            </div>
        `;
        
        // Steps sequencer mechanical grid (Right)
        const grid = document.createElement('div');
        grid.className = 'steps-grid';
        
        for (let s = 0; s < 32; s++) {
            const wrapper = document.createElement('div');
            wrapper.className = 'step-pad-wrapper';
            
            const pad = document.createElement('div');
            pad.className = 'step-pad';
            pad.id = `pad-${ch.id}-${s}`;
            
            if (ch.steps[s]) {
                pad.classList.add('active');
            }
            
            pad.addEventListener('click', () => {
                ch.steps[s] = !ch.steps[s];
                pad.classList.toggle('active', ch.steps[s]);
                
                // Play immediately on tap for instant sampler feedback feel!
                if (ch.steps[s]) {
                    audio.init();
                    triggerChannelSound(ch.id, audio.ctx.currentTime);
                }
            });
            
            wrapper.appendChild(pad);
            grid.appendChild(wrapper);
        }
        
        row.appendChild(grid);
        listContainer.appendChild(row);
        
        // Bind step modifiers event listeners
        bindChannelControls(ch);
    });
}

function bindChannelControls(ch) {
    // Pitch modifier
    document.getElementById(`pitch-${ch.id}`).addEventListener('input', (e) => {
        ch.pitch = parseFloat(e.target.value) / 10;
    });
    
    // Decay modifier
    document.getElementById(`decay-${ch.id}`).addEventListener('input', (e) => {
        ch.decay = parseFloat(e.target.value) / 10;
    });
    
    // Mixer Volume fader
    document.getElementById(`vol-${ch.id}`).addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        ch.volume = val;
        audio.channelGains[ch.id] = val / 100;
    });
    
    // Mute channel
    const muteBtn = document.getElementById(`mute-${ch.id}`);
    muteBtn.addEventListener('click', () => {
        ch.muted = !ch.muted;
        muteBtn.classList.toggle('muted', ch.muted);
        audio.channelMutes[ch.id] = ch.muted;
        updateStatus(`Muted channel ${ch.name}`);
    });
    
    // Solo channel
    const soloBtn = document.getElementById(`solo-${ch.id}`);
    soloBtn.addEventListener('click', () => {
        ch.soloed = !ch.soloed;
        soloBtn.classList.toggle('soloing', ch.soloed);
        
        // Calculate dynamic mixer mutes based on active solos
        const hasSolos = channels.some(c => c.soloed);
        channels.forEach(c => {
            if (hasSolos) {
                audio.channelMutes[c.id] = !c.soloed;
            } else {
                audio.channelMutes[c.id] = c.muted;
            }
        });
        updateStatus(ch.soloed ? `Soloed ${ch.name}` : `Unsoloed ${ch.name}`);
    });
}

function bindTransportControls() {
    const playBtn = document.getElementById('btn-play');
    const stopBtn = document.getElementById('btn-stop');
    const quickPlayBtn = document.getElementById('btn-quick-play');
    const metronomeBtn = document.getElementById('btn-metronome');
    const clearBtn = document.getElementById('btn-clear-sequencer');
    
    const bpmSlider = document.getElementById('slider-bpm');
    const masterVolSlider = document.getElementById('slider-master-vol');
    
    const synthWaveSelect = document.getElementById('synth-wave-type');
    const synthDecaySlider = document.getElementById('slider-synth-decay');
    const delayFeedbackSlider = document.getElementById('slider-delay-feedback');
    
    // Play button
    playBtn.addEventListener('click', togglePlayback);
    quickPlayBtn.addEventListener('click', togglePlayback);
    
    // Stop button
    stopBtn.addEventListener('click', () => {
        audio.stopPlayback();
        playBtn.classList.remove('playing');
        quickPlayBtn.classList.remove('playing');
        quickPlayBtn.querySelector('i').setAttribute('data-lucide', 'play');
        lucide.createIcons();
        resetUIProgressIndicators();
        updateStatus("Playback stopped.");
    });
    
    // Metronome click toggle
    metronomeBtn.addEventListener('click', () => {
        audio.metronomeEnabled = !audio.metronomeEnabled;
        metronomeBtn.classList.toggle('active', audio.metronomeEnabled);
        updateStatus(audio.metronomeEnabled ? "Metronome enabled" : "Metronome disabled");
    });
    
    // Clear whole beat grid
    clearBtn.addEventListener('click', () => {
        channels.forEach(ch => ch.steps.fill(false));
        document.querySelectorAll('.step-pad').forEach(pad => pad.classList.remove('active'));
        updateStatus("Sequencer grid reset.");
        
        // Toast Alert
        toasts.warn("Grid Reset", "Sequencer step grid cleared.");
    });

    // BPM Slider
    bpmSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        audio.bpm = val;
        document.getElementById('label-bpm').textContent = val;
        document.getElementById('bpm-badge-val').textContent = `${val} BPM`;
    });

    // Master Volume Slider
    masterVolSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        audio.setMasterVolume(val);
        document.getElementById('label-master-vol').textContent = `${val}%`;
    });

    // Synth Waveform selector
    synthWaveSelect.addEventListener('change', (e) => {
        audio.synthWaveform = e.target.value;
    });

    // Synth Decay envelope
    synthDecaySlider.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value) / 100;
        audio.synthDecay = val;
        document.getElementById('label-synth-decay').textContent = `${val}s`;
    });

    // Delay Feedback effect fader
    delayFeedbackSlider.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value) / 100;
        audio.delayFeedback = val;
        document.getElementById('label-delay-feedback').textContent = `${parseInt(val * 100)}%`;
    });

    // Native PyWebView saving/loading connectors
    document.getElementById('btn-save-project').addEventListener('click', async () => {
        if (typeof pywebview === 'undefined' || !pywebview.api) {
            toasts.error("Save Error", "Desktop API backend not loaded.");
            return;
        }
        
        const projectData = {
            bpm: audio.bpm,
            masterVolume: parseInt(masterVolSlider.value),
            synthWaveform: audio.synthWaveform,
            synthDecay: audio.synthDecay,
            delayFeedback: audio.delayFeedback,
            channels: channels.map(c => ({
                id: c.id,
                steps: c.steps,
                pitch: c.pitch,
                decay: c.decay,
                volume: c.volume
            }))
        };
        
        showStatusLED(true);
        updateStatus("Saving project file...");
        const res = await pywebview.api.save_project(JSON.stringify(projectData, null, 2));
        showStatusLED(false);
        
        if (res && res.status === 'success') {
            toasts.success("Project Saved", `Saved as "${res.filename}"`);
            updateStatus(`Project saved successfully to: ${res.filepath}`);
        } else if (res && res.error) {
            toasts.error("Save Failed", res.error);
        } else {
            updateStatus("Save cancelled.");
        }
    });

    document.getElementById('btn-load-project').addEventListener('click', async () => {
        if (typeof pywebview === 'undefined' || !pywebview.api) {
            toasts.error("Load Error", "Desktop API backend not loaded.");
            return;
        }
        
        showStatusLED(true);
        updateStatus("Opening project file...");
        const res = await pywebview.api.load_project();
        showStatusLED(false);
        
        if (res && res.status === 'success') {
            const data = JSON.parse(res.content);
            applyProjectData(data);
            toasts.success("Project Opened", `Loaded "${res.filename}"`);
            updateStatus(`Opened project: ${res.filepath}`);
        } else if (res && res.error) {
            toasts.error("Open Failed", res.error);
        } else {
            updateStatus("Open cancelled.");
        }
    });

    // Presets modal open
    document.getElementById('btn-presets').addEventListener('click', () => {
        document.getElementById('presets-overlay-wrapper').classList.remove('hidden');
    });
    
    // Presets modal close
    document.getElementById('btn-presets-close').addEventListener('click', () => {
        document.getElementById('presets-overlay-wrapper').classList.add('hidden');
    });
    document.getElementById('btn-presets-cancel').addEventListener('click', () => {
        document.getElementById('presets-overlay-wrapper').classList.add('hidden');
    });
    
    // Preset cards choice handlers
    document.getElementById('preset-chill').addEventListener('click', () => {
        applyPreset('chill');
    });
    document.getElementById('preset-bass').addEventListener('click', () => {
        applyPreset('bass');
    });
    document.getElementById('preset-metal').addEventListener('click', () => {
        applyPreset('metal');
    });
}

function togglePlayback() {
    const playBtn = document.getElementById('btn-play');
    const quickPlayBtn = document.getElementById('btn-quick-play');
    
    audio.init();
    
    if (audio.isPlaying) {
        audio.stopPlayback();
        playBtn.classList.remove('playing');
        quickPlayBtn.classList.remove('playing');
        quickPlayBtn.querySelector('i').setAttribute('data-lucide', 'play');
        lucide.createIcons();
        resetUIProgressIndicators();
        updateStatus("Playback paused.");
    } else {
        audio.startPlayback();
        playBtn.classList.add('playing');
        quickPlayBtn.classList.add('playing');
        quickPlayBtn.querySelector('i').setAttribute('data-lucide', 'pause');
        lucide.createIcons();
        updateStatus("Playing sequencer loop...");
    }
}

// Check which channel notes should trigger for current playhead step
audio.onTriggerSoundCheck = (step, time) => {
    channels.forEach(ch => {
        if (ch.steps[step]) {
            triggerChannelSound(ch.id, time);
        }
    });
};

function triggerChannelSound(channelId, time) {
    const ch = channels.find(c => c.id === channelId);
    if (!ch) return;
    
    if (channelId === 'kick') {
        audio.playKick(time, ch.pitch, ch.decay);
        
        // Also schedule a musical synth note tied on Kick beat for a rich sub-bass layer!
        const noteHz = synthNotes[parseInt(ch.pitch * 4) % synthNotes.length] / 2; // sub-octave C-scale base
        audio.playSynth(time, noteHz, audio.channelGains.kick);
    } else if (channelId === 'snare') {
        audio.playSnare(time, ch.pitch, ch.decay);
    } else if (channelId === 'hat') {
        audio.playHat(time, ch.pitch, ch.decay);
    } else if (channelId === 'clap') {
        audio.playClap(time, ch.pitch, ch.decay);
    } else if (channelId === 'tom') {
        audio.playTom(time, ch.pitch, ch.decay);
    } else if (channelId === 'ride') {
        audio.playRide(time, ch.pitch, ch.decay);
    } else if (channelId === 'cowbell') {
        audio.playCowbell(time, ch.pitch, ch.decay);
    } else if (channelId === 'subbass') {
        audio.playSubbass(time, ch.pitch, ch.decay);
    }
}

// Synchronize mechanical step pad and timeline progress flashes
audio.onStepCallback = (step) => {
    resetUIProgressIndicators();
    
    // Highlight timeline dot
    const dot = document.getElementById(`playhead-dot-${step}`);
    if (dot) dot.classList.add('active-step');
    
    // Highlight all mechanical pads on active beat
    channels.forEach(ch => {
        const pad = document.getElementById(`pad-${ch.id}-${step}`);
        if (pad) {
            pad.classList.add('playing-flash');
            
            // Add a little punch compression to the pad when playing
            if (pad.classList.contains('active')) {
                pad.style.transform = 'scale(0.9) translateY(1px)';
                setTimeout(() => pad.style.transform = '', 80);
            }
        }
    });
};

function resetUIProgressIndicators() {
    document.querySelectorAll('.playhead-dot').forEach(dot => dot.classList.remove('active-step'));
    document.querySelectorAll('.step-pad').forEach(pad => pad.classList.remove('playing-flash'));
}

// Apply loaded JSON project properties to GUI inputs
function applyProjectData(data) {
    if (data.bpm) {
        audio.bpm = data.bpm;
        document.getElementById('slider-bpm').value = data.bpm;
        document.getElementById('label-bpm').textContent = data.bpm;
        document.getElementById('bpm-badge-val').textContent = `${data.bpm} BPM`;
    }
    
    if (data.masterVolume !== undefined) {
        audio.setMasterVolume(data.masterVolume);
        document.getElementById('slider-master-vol').value = data.masterVolume;
        document.getElementById('label-master-vol').textContent = `${data.masterVolume}%`;
    }
    
    if (data.synthWaveform) {
        audio.synthWaveform = data.synthWaveform;
        document.getElementById('synth-wave-type').value = data.synthWaveform;
    }
    
    if (data.synthDecay !== undefined) {
        audio.synthDecay = data.synthDecay;
        document.getElementById('slider-synth-decay').value = parseInt(data.synthDecay * 100);
        document.getElementById('label-synth-decay').textContent = `${data.synthDecay}s`;
    }
    
    if (data.delayFeedback !== undefined) {
        audio.delayFeedback = data.delayFeedback;
        document.getElementById('slider-delay-feedback').value = parseInt(data.delayFeedback * 100);
        document.getElementById('label-delay-feedback').textContent = `${parseInt(data.delayFeedback * 100)}%`;
    }
    
    if (data.channels) {
        data.channels.forEach(loadedCh => {
            const ch = channels.find(c => c.id === loadedCh.id);
            if (ch) {
                if (loadedCh.steps.length < 32) {
                    ch.steps = loadedCh.steps.concat(Array(32 - loadedCh.steps.length).fill(false));
                } else {
                    ch.steps = loadedCh.steps.slice(0, 32);
                }
                ch.pitch = loadedCh.pitch;
                ch.decay = loadedCh.decay;
                ch.volume = loadedCh.volume;
                
                // Update sliders
                document.getElementById(`pitch-${ch.id}`).value = parseInt(ch.pitch * 10);
                document.getElementById(`decay-${ch.id}`).value = parseInt(ch.decay * 10);
                document.getElementById(`vol-${ch.id}`).value = ch.volume;
                audio.channelGains[ch.id] = ch.volume / 100;
            }
        });
        
        // Re-render UI grids to show loaded step pads
        renderChannelGrid();
    }
}

// 5. MASTER OSCILLOSCOPE DRAWING
function startVisualizerLoop() {
    const canvas = document.getElementById('visualizer-canvas');
    const ctx = canvas.getContext('2d');
    
    // Fit canvas width/height context
    function resizeCanvas() {
        canvas.width = canvas.parentElement.clientWidth;
        canvas.height = canvas.parentElement.clientHeight;
    }
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
    function draw() {
        requestAnimationFrame(draw);
        
        ctx.fillStyle = '#09090b';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        if (!audio.masterAnalyser || !audio.isPlaying) {
            // Render a flat, breathing glowing line if audio engine is inactive
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = '#321147';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#9d4edd';
            
            ctx.beginPath();
            const y = canvas.height / 2;
            ctx.moveTo(0, y);
            
            // Add a slow, relaxing breathing sine wave to idle line!
            const breath = Math.sin(Date.now() / 400) * 3;
            for (let x = 0; x < canvas.width; x++) {
                const waveY = y + Math.sin((x / canvas.width) * Math.PI * 4 + Date.now() / 150) * breath;
                ctx.lineTo(x, waveY);
            }
            ctx.stroke();
            ctx.shadowBlur = 0; // reset
            return;
        }
        
        const bufferLength = audio.masterAnalyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        audio.masterAnalyser.getByteTimeDomainData(dataArray);
        
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'var(--accent-kick)';
        ctx.shadowBlur = 12;
        ctx.shadowColor = 'var(--accent-kick)';
        
        ctx.beginPath();
        const sliceWidth = canvas.width / bufferLength;
        let x = 0;
        
        for (let i = 0; i < bufferLength; i++) {
            const v = dataArray[i] / 128.0;
            const y = (v * canvas.height) / 2;
            
            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
            
            x += sliceWidth;
        }
        
        ctx.lineTo(canvas.width, canvas.height / 2);
        ctx.stroke();
        ctx.shadowBlur = 0; // reset
    }
    
    draw();
}

// 6. DYNAMIC VU LEVEL CONTROLLERS
function connectVUMeters() {
    audio.onChannelLevelCallback = (channel, peak) => {
        const fill = document.getElementById(`vu-${channel}`);
        if (!fill) return;
        
        fill.style.transition = 'none';
        fill.style.height = `${peak * 100}%`;
        fill.style.opacity = '1';
        
        // Decay/fall-off smoothly
        setTimeout(() => {
            fill.style.transition = 'height 0.4s cubic-bezier(0.1, 0.8, 0.3, 1), opacity 0.4s';
            fill.style.height = '0%';
            fill.style.opacity = '0.3';
        }, 30);
    };
}

// General notifications & toast wrappers
const toasts = {
    show: (type, title, msg) => {
        const container = document.getElementById('toast-container');
        if (!container) return;
        
        const t = document.createElement('div');
        t.className = `toast toast-${type}`;
        
        let icon = 'info';
        if (type === 'success') icon = 'check-circle';
        else if (type === 'error') icon = 'x-circle';
        else if (type === 'warning') icon = 'alert-triangle';
        
        t.innerHTML = `
            <i data-lucide="${icon}"></i>
            <div class="toast-body">
                <strong>${title}</strong>
                <span>${msg}</span>
            </div>
        `;
        
        container.appendChild(t);
        lucide.createIcons();
        
        setTimeout(() => {
            t.classList.add('toast-fade-out');
            t.addEventListener('animationend', () => t.remove());
        }, 3500);
    },
    success: (title, msg) => toasts.show('success', title, msg),
    error: (title, msg) => toasts.show('error', title, msg),
    warn: (title, msg) => toasts.show('warning', title, msg),
    info: (title, msg) => toasts.show('info', title, msg)
};

// Standard general Dialog Overlay connector
let activeCallback = null;
function showDialog(title, description, defaultValue, callback, isConfirmOnly = false) {
    document.getElementById('dialog-title-text').textContent = title;
    document.getElementById('dialog-body-desc').textContent = description;
    
    const inputEl = document.getElementById('dialog-text-input');
    if (isConfirmOnly) {
        inputEl.classList.add('hidden');
    } else {
        inputEl.classList.remove('hidden');
        inputEl.value = defaultValue || '';
    }
    
    const overlay = document.getElementById('dialog-overlay-wrapper');
    overlay.classList.remove('hidden');
    
    if (!isConfirmOnly) inputEl.focus();
    
    activeCallback = (val) => {
        overlay.classList.add('hidden');
        if (isConfirmOnly) {
            callback(val !== null);
        } else {
            callback(val);
        }
    };
}

document.getElementById('btn-dialog-confirm').addEventListener('click', () => {
    if (activeCallback) {
        const inputEl = document.getElementById('dialog-text-input');
        if (inputEl.classList.contains('hidden')) {
            activeCallback(true);
        } else {
            activeCallback(inputEl.value);
        }
    }
});

document.getElementById('btn-dialog-cancel').addEventListener('click', () => {
    if (activeCallback) activeCallback(null);
    document.getElementById('dialog-overlay-wrapper').classList.add('hidden');
});

document.getElementById('btn-dialog-close').addEventListener('click', () => {
    if (activeCallback) activeCallback(null);
    document.getElementById('dialog-overlay-wrapper').classList.add('hidden');
});

function updateStatus(msg) {
    document.getElementById('status-message').textContent = msg;
}

function showStatusLED(isOn) {
    const led = document.getElementById('status-led');
    if (isOn) {
        led.classList.add('off');
    } else {
        led.classList.remove('off');
    }
}

// Global Presets Database
const presets = {
    chill: {
        name: "Chill Ambient Glow",
        bpm: 90,
        masterVolume: 75,
        synthWaveform: "triangle",
        synthDecay: 0.45,
        delayFeedback: 0.50,
        channels: {
            kick: [0, 10, 16, 26],
            snare: [8, 24],
            hat: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30],
            clap: [12, 28],
            tom: [30],
            ride: [],
            cowbell: [],
            subbass: [0, 4, 8, 12, 16, 20, 24, 28]
        }
    },
    bass: {
        name: "Heavy Bass Destroyer",
        bpm: 130,
        masterVolume: 85,
        synthWaveform: "sine",
        synthDecay: 0.20,
        delayFeedback: 0.20,
        channels: {
            kick: [0, 4, 8, 12, 16, 20, 24, 28],
            snare: [8, 24],
            hat: [2, 6, 10, 14, 18, 22, 26, 30],
            clap: [4, 12, 20, 28],
            tom: [],
            ride: [0, 8, 16, 24],
            cowbell: [6, 14, 22, 30],
            subbass: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30]
        }
    },
    metal: {
        name: "Cyber Metal Riff",
        bpm: 150,
        masterVolume: 80,
        synthWaveform: "sawtooth",
        synthDecay: 0.30,
        delayFeedback: 0.40,
        channels: {
            kick: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30],
            snare: [4, 12, 20, 28],
            hat: [],
            clap: [],
            tom: [14, 15, 30, 31],
            ride: [0, 2, 6, 8, 10, 14, 16, 18, 22, 24, 26, 30],
            cowbell: [0, 16],
            subbass: [0, 3, 6, 8, 11, 14, 16, 19, 22, 24, 27, 30]
        }
    }
};

// Apply factory presets to active workspace parameters
function applyPreset(presetKey) {
    const p = presets[presetKey];
    if (!p) return;
    
    // Set BPM
    audio.bpm = p.bpm;
    document.getElementById('slider-bpm').value = p.bpm;
    document.getElementById('label-bpm').textContent = p.bpm;
    document.getElementById('bpm-badge-val').textContent = `${p.bpm} BPM`;
    
    // Set Master Volume
    audio.setMasterVolume(p.masterVolume);
    document.getElementById('slider-master-vol').value = p.masterVolume;
    document.getElementById('label-master-vol').textContent = `${p.masterVolume}%`;
    
    // Set Synthesizer Waveform
    audio.synthWaveform = p.synthWaveform;
    document.getElementById('synth-wave-type').value = p.synthWaveform;
    
    // Set Synthesizer Decay
    audio.synthDecay = p.synthDecay;
    document.getElementById('slider-synth-decay').value = parseInt(p.synthDecay * 100);
    document.getElementById('label-synth-decay').textContent = `${p.synthDecay}s`;
    
    // Set Delay Feedback
    audio.delayFeedback = p.delayFeedback;
    document.getElementById('slider-delay-feedback').value = parseInt(p.delayFeedback * 100);
    document.getElementById('label-delay-feedback').textContent = `${parseInt(p.delayFeedback * 100)}%`;
    
    // Set Steps Grid
    channels.forEach(ch => {
        ch.steps.fill(false);
        const stepsToSet = p.channels[ch.id] || [];
        stepsToSet.forEach(stepIdx => {
            if (stepIdx >= 0 && stepIdx < 32) {
                ch.steps[stepIdx] = true;
            }
        });
        
        // Reset local adjustments to defaults for nice clean load
        ch.pitch = 1.0;
        ch.decay = 1.0;
        ch.volume = ch.id === 'kick' ? 80 : (ch.id === 'snare' ? 70 : 60);
        
        const pitchEl = document.getElementById(`pitch-${ch.id}`);
        if (pitchEl) pitchEl.value = 10;
        
        const decayEl = document.getElementById(`decay-${ch.id}`);
        if (decayEl) decayEl.value = 10;
        
        const volEl = document.getElementById(`vol-${ch.id}`);
        if (volEl) volEl.value = ch.volume;
        
        audio.channelGains[ch.id] = ch.volume / 100;
    });
    
    // Re-render UI grids to show loaded step pads
    renderChannelGrid();
    
    // Update Status
    updateStatus(`Preset loaded: ${p.name}`);
    toasts.success("Preset Loaded", `Applied "${p.name}" settings.`);
    
    // Close Presets Modal
    document.getElementById('presets-overlay-wrapper').classList.add('hidden');
}
