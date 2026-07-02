/* ----------------------------------------------------
   NEO-CHAOS // APPLICATION ENGINE
   ---------------------------------------------------- */

// App State
let audioContext = null;
let masterGain = null;
let analyserNode = null;
let isAudioInitialized = false;

// Settings & Configs
let vibrationEnabled = true;
let currentSynthType = 'triangle'; // sine, triangle, sawtooth, square
let visualizerMode = 'particles'; // particles, waveform, quantum
let particleGravity = 0;

// Canvas setup
const canvas = document.getElementById('visualizer-canvas');
const ctx = canvas.getContext('2d');
let particles = [];
let mouse = { x: null, y: null, isPressed: false };

// Audio generators state
let droneOscillators = [];
let droneGain = null;
let isDroneActive = false;

let beatInterval = null;
let isBeatActive = false;
let tempoBpm = 120;
let beatStep = 0;

let chaosModeInterval = null;
let isChaosModeActive = false;
let chaosLevel = 0;

// UI Elements
const audioStatusEl = document.getElementById('audio-status');
const vibeStatusEl = document.getElementById('vibe-status');
const chaosValEl = document.getElementById('chaos-val');
const clickPromptEl = document.getElementById('click-prompt');
const appContainer = document.getElementById('app');

/* ----------------------------------------------------
   1. CORE INITIALIZATION
   ---------------------------------------------------- */

function initAudioEngine() {
    if (isAudioInitialized) return;

    try {
        // Create Audio Context
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        audioContext = new AudioContextClass();
        
        // Master Gain (Volume limit for safety)
        masterGain = audioContext.createGain();
        masterGain.gain.setValueAtTime(0.6, audioContext.currentTime);
        
        // Analyser Node for visualizer
        analyserNode = audioContext.createAnalyser();
        analyserNode.fftSize = 256;
        
        // Connect nodes
        masterGain.connect(analyserNode);
        analyserNode.connect(audioContext.destination);
        
        isAudioInitialized = true;
        audioStatusEl.textContent = "ONLINE";
        audioStatusEl.classList.remove("text-red");
        audioStatusEl.style.color = "var(--neon-green)";
        
        console.log("Web Audio Engine Initialized successfully.");
        
        // Fade out overlay
        const overlay = document.getElementById('audio-overlay');
        overlay.style.opacity = 0;
        setTimeout(() => overlay.style.display = 'none', 500);

        // Warmup vibration
        triggerVibration([100, 50, 100]);
        triggerScreenShake(200);
        
    } catch (e) {
        console.error("Audio Context could not be started", e);
        alert("Web Audio API is not supported in this browser. Audio features will be disabled.");
    }
}

// Attach to Overlay button
document.getElementById('init-audio-btn').addEventListener('click', initAudioEngine);

/* ----------------------------------------------------
   2. SYNTH SOUND ENGINES (WEB AUDIO API)
   ---------------------------------------------------- */

// Helper to create an oscillator with safe envelope
function playSynthTone(freq, duration, type = currentSynthType) {
    if (!isAudioInitialized || audioContext.state === 'suspended') return;

    const osc = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioContext.currentTime);
    
    // Envelope (Attack & Release to prevent popping)
    gainNode.gain.setValueAtTime(0, audioContext.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.25, audioContext.currentTime + 0.02); // 20ms attack
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration); // decay

    osc.connect(gainNode);
    gainNode.connect(masterGain);

    osc.start();
    osc.stop(audioContext.currentTime + duration);
}

// FX Sound Synthesizers
const FX_SYNTHS = {
    laser: () => {
        if (!isAudioInitialized) return;
        const now = audioContext.currentTime;
        const osc = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        osc.type = 'sawtooth';
        // Frequency sweep from 1200Hz down to 80Hz in 0.3s
        osc.frequency.setValueAtTime(1200, now);
        osc.frequency.exponentialRampToValueAtTime(80, now + 0.3);

        gainNode.gain.setValueAtTime(0.3, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

        osc.connect(gainNode);
        gainNode.connect(masterGain);
        
        osc.start(now);
        osc.stop(now + 0.35);
        
        triggerVibration(80);
        triggerScreenShake(100);
    },

    subdrop: () => {
        if (!isAudioInitialized) return;
        const now = audioContext.currentTime;
        const osc = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        osc.type = 'sine';
        // Low frequency sub bass sweep from 150Hz to 30Hz
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(30, now + 0.8);

        gainNode.gain.setValueAtTime(0.5, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.9);

        osc.connect(gainNode);
        gainNode.connect(masterGain);

        osc.start(now);
        osc.stop(now + 0.9);

        triggerVibration(300);
        triggerScreenShake(300);
    },

    zap: () => {
        if (!isAudioInitialized) return;
        const now = audioContext.currentTime;
        const osc = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.linearRampToValueAtTime(100, now + 0.08);

        gainNode.gain.setValueAtTime(0.2, now);
        gainNode.gain.linearRampToValueAtTime(0.001, now + 0.08);

        osc.connect(gainNode);
        gainNode.connect(masterGain);

        osc.start(now);
        osc.stop(now + 0.08);

        triggerVibration(50);
        triggerScreenShake(50);
    },

    noise: () => {
        if (!isAudioInitialized) return;
        const now = audioContext.currentTime;
        
        // Generate white noise buffer
        const bufferSize = audioContext.sampleRate * 0.25; // 0.25 seconds
        const buffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noiseNode = audioContext.createBufferSource();
        noiseNode.buffer = buffer;

        // Bandpass filter to make it sound like a cool burst
        const filter = audioContext.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1000, now);
        filter.frequency.exponentialRampToValueAtTime(300, now + 0.25);

        const gainNode = audioContext.createGain();
        gainNode.gain.setValueAtTime(0.25, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

        noiseNode.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(masterGain);

        noiseNode.start(now);
        noiseNode.stop(now + 0.25);

        triggerVibration([80, 40, 80]);
        triggerScreenShake(150);
    },

    warp: () => {
        if (!isAudioInitialized) return;
        const now = audioContext.currentTime;
        const notes = [200, 300, 450, 600, 900, 1200];
        
        notes.forEach((freq, idx) => {
            const toneTime = now + (idx * 0.05);
            const osc = audioContext.createOscillator();
            const gainNode = audioContext.createGain();

            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, toneTime);
            
            gainNode.gain.setValueAtTime(0, toneTime);
            gainNode.gain.linearRampToValueAtTime(0.15, toneTime + 0.01);
            gainNode.gain.exponentialRampToValueAtTime(0.001, toneTime + 0.08);

            osc.connect(gainNode);
            gainNode.connect(masterGain);

            osc.start(toneTime);
            osc.stop(toneTime + 0.08);
        });

        triggerVibration([40, 40, 40, 40, 40, 40]);
        triggerScreenShake(200);
    },

    alien: () => {
        if (!isAudioInitialized) return;
        const now = audioContext.currentTime;
        const osc = audioContext.createOscillator();
        const feedback = audioContext.createGain();
        const delay = audioContext.createDelay();
        const mainGain = audioContext.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        // Frequency modulation (vibrato)
        osc.frequency.linearRampToValueAtTime(300, now + 0.15);
        osc.frequency.linearRampToValueAtTime(600, now + 0.3);

        mainGain.gain.setValueAtTime(0.2, now);
        mainGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

        delay.delayTime.setValueAtTime(0.15, now); // 150ms echo
        feedback.gain.setValueAtTime(0.4, now); // 40% feedback

        // Connect Synth with Echo Loop
        osc.connect(mainGain);
        mainGain.connect(masterGain);

        mainGain.connect(delay);
        delay.connect(feedback);
        feedback.connect(delay); // loop back
        delay.connect(masterGain);

        osc.start(now);
        osc.stop(now + 0.4);

        triggerVibration([60, 150, 60]);
        triggerScreenShake(120);
    }
};

/* ----------------------------------------------------
   3. SEQUENCERS & DRONE (GENERATIVE AUDIO)
   ---------------------------------------------------- */

// Toggle background ambient synth drone
function toggleAmbientDrone() {
    if (!isAudioInitialized) {
        initAudioEngine();
        return;
    }

    const btn = document.getElementById('drone-toggle');

    if (isDroneActive) {
        // Turn off
        droneOscillators.forEach(osc => {
            try { osc.stop(); } catch(e){}
        });
        droneOscillators = [];
        if (droneGain) {
            droneGain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.5);
        }
        isDroneActive = false;
        btn.classList.remove('active');
    } else {
        // Start drone
        droneGain = audioContext.createGain();
        droneGain.gain.setValueAtTime(0.001, audioContext.currentTime);
        droneGain.gain.linearRampToValueAtTime(0.35, audioContext.currentTime + 1.0); // 1 second fade-in
        droneGain.connect(masterGain);

        // Three deep detuned oscillators for fat synth texture
        const freqs = [55, 55.4, 110]; // A1, slightly detuned A1, A2
        const types = ['sawtooth', 'triangle', 'sine'];

        freqs.forEach((freq, idx) => {
            const osc = audioContext.createOscillator();
            osc.type = types[idx];
            osc.frequency.setValueAtTime(freq, audioContext.currentTime);

            // Filter out harsh high frequencies on the sawtooth
            if (osc.type === 'sawtooth') {
                const lowpass = audioContext.createBiquadFilter();
                lowpass.type = 'lowpass';
                lowpass.frequency.setValueAtTime(150, audioContext.currentTime);
                osc.connect(lowpass);
                lowpass.connect(droneGain);
            } else {
                osc.connect(droneGain);
            }

            osc.start();
            droneOscillators.push(osc);
        });

        isDroneActive = true;
        btn.classList.add('active');
        triggerVibration(100);
    }
}

// Techno Beat Loop (Kick, Snare, Hihat, Synth bass line)
function playSequencerStep() {
    if (!isAudioInitialized) return;

    const now = audioContext.currentTime;

    // Step 0, 4, 8, 12: Synth Kick
    if (beatStep % 4 === 0) {
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(45, now + 0.12);
        gain.gain.setValueAtTime(0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.15);
        
        // Minor vibe on kicks
        if (beatStep === 0) triggerVibration(30);
    }

    // Step 2, 6, 10, 14: Hi-Hat/Snare (Synthesized noise)
    if (beatStep % 4 === 2) {
        // High frequency triangle chip or short noise burst
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(8000, now);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.05);
    }

    // Every step: Generative Bass/Melody note
    // Creates a classic 16-step retro pattern
    const scale = [110, 123.47, 130.81, 146.83, 164.81, 196.00, 220]; // A minor pentatonic scale
    const noteIndices = [0, 2, 4, 3, 5, 4, 2, 1, 0, 3, 5, 7, 4, 3, 2, 5];
    const freq = scale[noteIndices[beatStep % scale.length] % scale.length];

    if (beatStep % 2 === 0 || Math.random() > 0.4) {
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        
        // Add random slides
        if (Math.random() > 0.7) {
            osc.frequency.linearRampToValueAtTime(freq * 1.5, now + 0.1);
        }

        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.15);

        // Spawn rhythm particle
        spawnBeatParticle(freq);
    }

    beatStep = (beatStep + 1) % 16;
}

function spawnBeatParticle(frequency) {
    const radius = Math.max(10, (frequency / 220) * 20);
    const color = `hsl(${(frequency * 1.5) % 360}, 100%, 65%)`;
    
    // Spawn from center, push outward
    const angle = Math.random() * Math.PI * 2;
    const speed = 2 + Math.random() * 4;

    particles.push(new Particle(
        canvas.width / 2, 
        canvas.height / 2, 
        Math.cos(angle) * speed, 
        Math.sin(angle) * speed, 
        color, 
        radius
    ));
}

function toggleTechnoBeat() {
    if (!isAudioInitialized) {
        initAudioEngine();
        return;
    }

    const btn = document.getElementById('beat-toggle');

    if (isBeatActive) {
        clearInterval(beatInterval);
        isBeatActive = false;
        btn.classList.remove('active');
    } else {
        const stepDurationMs = (60 / tempoBpm) * 1000 / 4; // 16th notes
        beatInterval = setInterval(playSequencerStep, stepDurationMs);
        isBeatActive = true;
        btn.classList.add('active');
        triggerVibration(80);
    }
}

// Update tempo slider changes
document.getElementById('beat-tempo').addEventListener('input', (e) => {
    tempoBpm = parseInt(e.target.value);
    document.getElementById('tempo-val').textContent = `${tempoBpm} BPM`;
    
    if (isBeatActive) {
        // Restart sequencer timer with new BPM
        clearInterval(beatInterval);
        const stepDurationMs = (60 / tempoBpm) * 1000 / 4;
        beatInterval = setInterval(playSequencerStep, stepDurationMs);
    }
});

/* ----------------------------------------------------
   4. CHAOS MODE & PHYSICS VIBRATION API
   ---------------------------------------------------- */

// Physical Vibration Wrapper
function triggerVibration(pattern) {
    if (!vibrationEnabled) return;
    
    if (navigator.vibrate) {
        navigator.vibrate(pattern);
    }
}

// Screen shake wrapper for visual desktop feedback
function triggerScreenShake(durationMs = 200) {
    appContainer.classList.add('shake');
    setTimeout(() => {
        appContainer.classList.remove('shake');
    }, durationMs);
}

// Chaos Overload System
function toggleChaosMode() {
    if (!isAudioInitialized) {
        initAudioEngine();
    }

    const btn = document.getElementById('chaos-trigger');

    if (isChaosModeActive) {
        // Terminate Chaos
        clearInterval(chaosModeInterval);
        isChaosModeActive = false;
        chaosLevel = 0;
        chaosValEl.textContent = "0%";
        appContainer.classList.remove('chaos-active');
        btn.classList.remove('critical');
        btn.querySelector('.main-text').textContent = "ACTIVATE CHAOS";
        
        // Reset gravity and theme
        document.documentElement.style.setProperty('--accent', 'var(--neon-blue)');
        document.documentElement.style.setProperty('--accent-glow', 'rgba(0, 242, 254, 0.4)');
        document.documentElement.style.setProperty('--accent-dark', 'rgba(0, 242, 254, 0.1)');
        
        triggerVibration(100);
    } else {
        // Ignite Chaos
        isChaosModeActive = true;
        appContainer.classList.add('chaos-active');
        btn.querySelector('.main-text').textContent = "OVERLOAD ACTIVE";
        
        // Override theme colors to hot crimson red
        document.documentElement.style.setProperty('--accent', 'var(--neon-red)');
        document.documentElement.style.setProperty('--accent-glow', 'rgba(255, 51, 51, 0.5)');
        document.documentElement.style.setProperty('--accent-dark', 'rgba(255, 51, 51, 0.15)');

        // Chaos engine timer (runs extremely fast random synthesizers, particle bursts, screen shakes, vibrations)
        chaosModeInterval = setInterval(() => {
            if (chaosLevel < 100) {
                chaosLevel += 2;
                chaosValEl.textContent = `${chaosLevel}%`;
            }

            // 1. Synthesize random harsh glitched frequency
            const randomFreq = 50 + Math.random() * 800;
            const waveTypes = ['sawtooth', 'square'];
            const randomWave = waveTypes[Math.floor(Math.random() * waveTypes.length)];
            playSynthTone(randomFreq, 0.1, randomWave);

            // 2. High intensity rhythmic mobile vibration
            triggerVibration([50, 30]);

            // 3. Screen shake
            if (Math.random() > 0.4) {
                triggerScreenShake(80);
            }

            // 4. Heavy particle bursts
            for (let i = 0; i < 4; i++) {
                const angle = Math.random() * Math.PI * 2;
                const speed = 5 + Math.random() * 8;
                particles.push(new Particle(
                    Math.random() * canvas.width,
                    Math.random() * canvas.height,
                    Math.cos(angle) * speed,
                    Math.sin(angle) * speed,
                    `hsl(${Math.random() * 60 + 340}, 100%, 50%)`, // flashing orange/red/pinks
                    2 + Math.random() * 6
                ));
            }

            // Randomly flash custom colors
            const customHue = (Math.random() * 360);
            document.documentElement.style.setProperty('--accent', `hsl(${customHue}, 100%, 55%)`);
            document.documentElement.style.setProperty('--accent-glow', `hsla(${customHue}, 100%, 55%, 0.4)`);

        }, 120);
    }
}

// Bind Button Listeners
document.getElementById('chaos-trigger').addEventListener('click', toggleChaosMode);
document.getElementById('drone-toggle').addEventListener('click', toggleAmbientDrone);
document.getElementById('beat-toggle').addEventListener('click', toggleTechnoBeat);

// Soundboard FX Buttons
document.querySelectorAll('.fx-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        if (!isAudioInitialized) {
            initAudioEngine();
            // Wait slightly for browser context to lock
            setTimeout(() => {
                const soundType = btn.getAttribute('data-sound');
                if (FX_SYNTHS[soundType]) FX_SYNTHS[soundType]();
            }, 100);
            return;
        }
        const soundType = btn.getAttribute('data-sound');
        if (FX_SYNTHS[soundType]) FX_SYNTHS[soundType]();
        
        // Add active glowing class briefly
        btn.style.boxShadow = `0 0 15px var(--accent)`;
        setTimeout(() => btn.style.boxShadow = '', 200);
    });
});

/* ----------------------------------------------------
   5. INTERACTIVE PARTICLES & VISUALIZER ENGINE
   ---------------------------------------------------- */

class Particle {
    constructor(x, y, vx, vy, color, radius) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.color = color;
        this.radius = radius;
        this.alpha = 1;
        this.decay = 0.01 + Math.random() * 0.015;
    }

    update() {
        this.vy += particleGravity; // Apply gravity slider
        this.x += this.vx;
        this.y += this.vy;
        this.alpha -= this.decay;

        // Friction
        this.vx *= 0.98;
        this.vy *= 0.98;
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        
        // Neon Glow effect
        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        
        ctx.fill();
        ctx.restore();
    }
}

// Resize Canvas to fit its layout wrapper
function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas(); // trigger initial layout setup

// Interactive Mouse & Touch Drawing
function handleInteraction(clientX, clientY, isNewClick = false) {
    if (!isAudioInitialized) return;

    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    mouse.x = x;
    mouse.y = y;

    // Remove text instructions overlay on first draw
    if (clickPromptEl.style.opacity !== '0') {
        clickPromptEl.style.opacity = '0';
    }

    // Play Synth Notes based on mouse grid location (X is Pitch, Y is Volume)
    if (isNewClick || Math.random() > 0.85) {
        // Map X position to minor pentatonic frequency scale
        const pctX = x / canvas.width;
        const lowFreq = 130.81; // C3
        const highFreq = 523.25; // C5
        const calculatedFreq = lowFreq + (pctX * (highFreq - lowFreq));
        
        // Map Y position to duration (longer note at bottom)
        const pctY = y / canvas.height;
        const duration = 0.15 + (pctY * 0.4);

        playSynthTone(calculatedFreq, duration);
        
        // Small click vibration
        triggerVibration(isNewClick ? 25 : 10);
    }

    // Spawn colorful exploding interactive particles
    const burstCount = isNewClick ? 15 : 2;
    const hue = (x / canvas.width) * 360;
    
    for (let i = 0; i < burstCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        // Explode outward on click, slow slide on drag
        const speed = isNewClick ? (2 + Math.random() * 5) : (0.5 + Math.random() * 2);
        
        particles.push(new Particle(
            x, 
            y, 
            Math.cos(angle) * speed, 
            Math.sin(angle) * speed, 
            `hsl(${hue}, 100%, 60%)`, 
            (isNewClick ? 4 : 2) + Math.random() * 4
        ));
    }
}

// Mouse Listeners
canvas.addEventListener('mousedown', (e) => {
    mouse.isPressed = true;
    handleInteraction(e.clientX, e.clientY, true);
});

canvas.addEventListener('mousemove', (e) => {
    if (mouse.isPressed) {
        handleInteraction(e.clientX, e.clientY, false);
    }
});

window.addEventListener('mouseup', () => {
    mouse.isPressed = false;
});

// Mobile Touch Listeners
canvas.addEventListener('touchstart', (e) => {
    mouse.isPressed = true;
    if (e.touches.length > 0) {
        handleInteraction(e.touches[0].clientX, e.touches[0].clientY, true);
    }
    e.preventDefault(); // Stop mobile scroll while drawing
}, { passive: false });

canvas.addEventListener('touchmove', (e) => {
    if (mouse.isPressed && e.touches.length > 0) {
        handleInteraction(e.touches[0].clientX, e.touches[0].clientY, false);
    }
    e.preventDefault();
}, { passive: false });

canvas.addEventListener('touchend', () => {
    mouse.isPressed = false;
});

// Clear canvas button
document.getElementById('clear-canvas-btn').addEventListener('click', () => {
    particles = [];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
});

/* ----------------------------------------------------
   6. RENDER LOOP (VISUALIZER & WAVEFORMS)
   ---------------------------------------------------- */

function render() {
    // Clear screen with a slight trail (produces premium glow lines)
    ctx.fillStyle = 'rgba(5, 5, 8, 0.15)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Get waveform modes
    const mode = visualizerMode;

    if (isAudioInitialized && (mode === 'waveform' || mode === 'quantum')) {
        // Draw real-time synthesized audio waveform
        const bufferLength = analyserNode.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        analyserNode.getByteTimeDomainData(dataArray);

        ctx.lineWidth = 2;
        ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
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
        
        // Add double lines glow
        ctx.shadowBlur = 15;
        ctx.shadowColor = ctx.strokeStyle;
        ctx.stroke();
        ctx.shadowBlur = 0; // reset
    }

    if (mode === 'particles' || mode === 'quantum') {
        // Draw and update active particles
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.update();
            p.draw();

            // Connect nearby particles for a cool neural mesh effect
            if (mode === 'particles') {
                for (let j = i - 1; j >= 0; j--) {
                    const p2 = particles[j];
                    const dist = Math.hypot(p.x - p2.x, p.y - p2.y);
                    if (dist < 80) {
                        ctx.beginPath();
                        ctx.strokeStyle = p.color;
                        ctx.globalAlpha = (1 - dist / 80) * p.alpha * p2.alpha * 0.25;
                        ctx.lineWidth = 0.5;
                        ctx.moveTo(p.x, p.y);
                        ctx.lineTo(p2.x, p2.y);
                        ctx.stroke();
                    }
                }
            }

            // Clean up dead particles
            if (p.alpha <= 0) {
                particles.splice(i, 1);
            }
        }
    }

    // Limit particles density to prevent browser lagging
    const maxParticles = isChaosModeActive ? 400 : 150;
    if (particles.length > maxParticles) {
        particles.splice(0, particles.length - maxParticles);
    }

    requestAnimationFrame(render);
}

// Start visualizer loop
requestAnimationFrame(render);

/* ----------------------------------------------------
   7. SETTING INPUT LISTENERS
   ---------------------------------------------------- */

// Particle Gravity Slider
document.getElementById('particle-gravity').addEventListener('input', (e) => {
    particleGravity = parseFloat(e.target.value);
});

// Visualizer mode selector
document.getElementById('visualizer-mode').addEventListener('change', (e) => {
    visualizerMode = e.target.value;
});

// Synth Waveform Type Selector
document.getElementById('synth-waveform').addEventListener('change', (e) => {
    currentSynthType = e.target.value;
});

// Physical Vibration toggle
const vibrateToggle = document.getElementById('vibrate-toggle');
vibrateToggle.addEventListener('change', (e) => {
    vibrationEnabled = e.target.checked;
    vibeStatusEl.textContent = vibrationEnabled ? "READY" : "DISABLED";
    if (vibrationEnabled) {
        vibeStatusEl.style.color = "var(--neon-green)";
        triggerVibration(60);
    } else {
        vibeStatusEl.style.color = "var(--text-muted)";
    }
});
