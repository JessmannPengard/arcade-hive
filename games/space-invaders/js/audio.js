export function createAudioEngine() {
  let audioCtx = null;

  function initAudio() {
    if (!audioCtx) {
      const ACtx = window.AudioContext || window.webkitAudioContext;
      if (!ACtx) return;
      audioCtx = new ACtx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }

  function playSynth(options) {
    if (!audioCtx) return;

    const {
      freq = 440,
      wave = "square",
      volume = 0.05,
      attack = 0.005,
      decay = 0.04,
      sustain = 0.35,
      release = 0.06,
      slide = 0,
      detune = 0,
      filter = 6000,
    } = options;

    const now = audioCtx.currentTime;
    const duration = attack + decay + release;

    const oscA = audioCtx.createOscillator();
    const oscB = audioCtx.createOscillator();
    const filterNode = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();

    oscA.type = wave;
    oscB.type = wave;
    oscA.frequency.setValueAtTime(freq, now);
    oscB.frequency.setValueAtTime(freq, now);
    oscB.detune.value = detune;

    if (slide !== 0) {
      oscA.frequency.exponentialRampToValueAtTime(Math.max(50, freq + slide), now + duration);
      oscB.frequency.exponentialRampToValueAtTime(Math.max(50, freq + slide), now + duration);
    }

    filterNode.type = "lowpass";
    filterNode.frequency.setValueAtTime(filter, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + attack);
    gain.gain.linearRampToValueAtTime(volume * sustain, now + attack + decay);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    oscA.connect(filterNode);
    oscB.connect(filterNode);
    filterNode.connect(gain);
    gain.connect(audioCtx.destination);

    oscA.start(now);
    oscB.start(now);
    oscA.stop(now + duration + 0.02);
    oscB.stop(now + duration + 0.02);
  }

  function sfxShoot() {
    playSynth({ freq: 860, wave: "square", volume: 0.024, attack: 0.001, decay: 0.02, sustain: 0.3, release: 0.04, slide: -220, detune: 7, filter: 5000 });
  }

  function sfxHitEnemy() {
    playSynth({ freq: 220, wave: "sawtooth", volume: 0.038, attack: 0.002, decay: 0.03, sustain: 0.45, release: 0.07, slide: 260, detune: -5, filter: 3200 });
  }

  function sfxHitPlayer() {
    playSynth({ freq: 160, wave: "triangle", volume: 0.055, attack: 0.001, decay: 0.08, sustain: 0.35, release: 0.15, slide: -90, detune: -9, filter: 1800 });
  }

  function sfxLevelUp() {
    playSynth({ freq: 420, wave: "square", volume: 0.03, attack: 0.002, decay: 0.04, sustain: 0.5, release: 0.08, slide: 140, detune: 4, filter: 5200 });
    setTimeout(() => {
      playSynth({ freq: 620, wave: "square", volume: 0.03, attack: 0.002, decay: 0.04, sustain: 0.55, release: 0.1, slide: 180, detune: 6, filter: 5400 });
    }, 85);
  }

  function sfxUfo() {
    playSynth({ freq: 360, wave: "square", volume: 0.028, attack: 0.002, decay: 0.03, sustain: 0.4, release: 0.07, slide: 70, detune: 4, filter: 3000 });
  }

  function sfxUfoHum() {
    playSynth({ freq: 285, wave: "square", volume: 0.014, attack: 0.002, decay: 0.028, sustain: 0.42, release: 0.06, slide: 24, detune: 2, filter: 2400 });
  }

  function sfxEnd(victory) {
    if (victory) {
      playSynth({ freq: 520, wave: "triangle", volume: 0.045, attack: 0.004, decay: 0.07, sustain: 0.5, release: 0.11, slide: 100, detune: 3, filter: 4200 });
      setTimeout(() => {
        playSynth({ freq: 740, wave: "triangle", volume: 0.05, attack: 0.004, decay: 0.07, sustain: 0.52, release: 0.12, slide: 90, detune: 5, filter: 4600 });
      }, 120);
    } else {
      playSynth({ freq: 190, wave: "sawtooth", volume: 0.058, attack: 0.002, decay: 0.1, sustain: 0.35, release: 0.2, slide: -130, detune: -10, filter: 1600 });
    }
  }

  return {
    initAudio,
    sfxShoot,
    sfxHitEnemy,
    sfxHitPlayer,
    sfxLevelUp,
    sfxUfo,
    sfxUfoHum,
    sfxEnd,
  };
}
