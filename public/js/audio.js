const Audio8Bit = (() => {
    let ctxA = null, muted = localStorage.getItem('zebu_muted') === '1', musicMuted = localStorage.getItem('zebu_music_muted') === '1';
    let musicTimer = null, musicPlaying = false, stepIndex = 0, tempoFactor = 1.0;
    const MELODY = [392, 493.88, 587.33, 493.88, 698.46, 659.25, 587.33, 493.88, 523.25, 587.33, 659.25, 523.25, 587.33, 493.88, 392, 0, 698.46, 659.25, 587.33, 523.25, 587.33, 523.25, 440, 523.25, 587.33, 659.25, 587.33, 493.88, 392, 0, 392, 493.88];
    const BASS = [98, 0, 0, 146.83, 196, 0, 146.83, 0, 130.81, 0, 0, 146.83, 98, 0, 146.83, 0, 87.31, 0, 0, 130.81, 174.61, 0, 130.81, 0, 73.42, 0, 0, 110, 98, 0, 146.83, 0];

    function init() { if (!ctxA) { try { ctxA = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } if (ctxA && ctxA.state === 'suspended') ctxA.resume().catch(() => { }); }
    function playTone(f, fe, d, type = 'square', v = 0.14) {
        if (muted || !ctxA) return;
        try { const n = ctxA.currentTime, o = ctxA.createOscillator(), g = ctxA.createGain(); o.type = type; o.frequency.setValueAtTime(f, n); if (fe) o.frequency.exponentialRampToValueAtTime(Math.max(1, fe), n + d); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.001, n + d); o.connect(g); g.connect(ctxA.destination); o.start(n); o.stop(n + d); } catch (e) { }
    }
    function playMusicNote(freq, dur, type, vol) {
        if (!ctxA || muted || musicMuted || freq <= 0) return;
        try { const n = ctxA.currentTime, o = ctxA.createOscillator(), g = ctxA.createGain(); o.type = type; o.frequency.setValueAtTime(freq, n); g.gain.setValueAtTime(0.001, n); g.gain.linearRampToValueAtTime(vol, n + 0.015); g.gain.exponentialRampToValueAtTime(0.001, n + dur); o.connect(g); g.connect(ctxA.destination); o.start(n); o.stop(n + dur + 0.01); } catch (e) { }
    }
    function playHiHat() {
        if (!ctxA || muted || musicMuted) return;
        try {
            const bs = Math.floor(ctxA.sampleRate * 0.025), buf = ctxA.createBuffer(1, bs, ctxA.sampleRate), d = buf.getChannelData(0);
            for (let i = 0; i < bs; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / bs);
            const src = ctxA.createBufferSource(); src.buffer = buf;
            const flt = ctxA.createBiquadFilter(); flt.type = 'highpass'; flt.frequency.value = 5000;
            const g = ctxA.createGain(); g.gain.value = 0.022;
            src.connect(flt); flt.connect(g); g.connect(ctxA.destination); src.start();
        } catch (e) { }
    }
    function scheduleMusicStep() {
        if (!musicPlaying) return;
        if (!muted && !musicMuted && ctxA && ctxA.state === 'running') {
            const idx = stepIndex % MELODY.length;
            if (MELODY[idx] > 0) playMusicNote(MELODY[idx], 0.11, 'triangle', 0.055);
            if (BASS[idx] > 0) playMusicNote(BASS[idx], 0.14, 'square', 0.024);
            if (idx % 2 === 1) playHiHat();
            stepIndex = (stepIndex + 1) % MELODY.length;
        }
        musicTimer = setTimeout(scheduleMusicStep, Math.max(85, Math.round(118 / tempoFactor)));
    }
    function startMusic() { init(); if (musicPlaying) return; musicPlaying = true; scheduleMusicStep(); }
    return {
        init, isMuted: () => muted, isMusicMuted: () => musicMuted,
        toggle() { muted = !muted; try { localStorage.setItem('zebu_muted', muted ? '1' : '0'); } catch (e) { } return muted; },
        toggleMusic() { init(); musicMuted = !musicMuted; try { localStorage.setItem('zebu_music_muted', musicMuted ? '1' : '0'); } catch (e) { } if (!musicMuted && !musicPlaying) startMusic(); return musicMuted; },
        startMusic, setTempoFactor(f) { tempoFactor = Math.max(0.9, Math.min(1.35, f)); },
        jump() { init(); playTone(260, 620, 0.1); }, punch() { init(); playTone(140, 50, 0.08, 'sawtooth', 0.22); },
        moo() { init(); playTone(200, 110, 0.35, 'sawtooth', 0.14); },
        overtake() { init(); [523, 659, 783, 1046].forEach((f, i) => setTimeout(() => playTone(f, null, 0.07), i * 50)); },
        death() { init(); playTone(360, 60, 0.45, 'sawtooth', 0.18); },
        powerupTurbo() { init(); [320, 480, 640, 900].forEach((f, i) => setTimeout(() => playTone(f, f * 1.2, 0.07, 'sawtooth', 0.18), i * 40)); },
        powerupHat() { init(); [520, 650, 780].forEach((f, i) => setTimeout(() => playTone(f, null, 0.08), i * 50)); },
        shieldBlock() { init(); playTone(750, 180, 0.18, 'square', 0.22); },
        smashObstacle() { init(); playTone(160, 40, 0.14, 'sawtooth', 0.25); }
    };
})();
