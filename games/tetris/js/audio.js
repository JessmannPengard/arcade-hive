export function createAudioEngine() {
  let audioCtx = null;

  function initAudio() {
    if (audioCtx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx = new Ctx();
  }

  function beep({ freq = 440, duration = 0.05, type = "square", gain = 0.04, slideTo = null }) {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const amp = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(amp).connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  return {
    initAudio,
    sfxMove: () => beep({ freq: 520, duration: 0.02, type: "square", gain: 0.025 }),
    sfxRotate: () => beep({ freq: 680, duration: 0.025, type: "square", gain: 0.03 }),
    sfxDrop: () => beep({ freq: 260, duration: 0.05, type: "triangle", slideTo: 120 }),
    sfxLock: () => beep({ freq: 180, duration: 0.04, type: "square", gain: 0.03 }),
    sfxLine(count) {
      const table = { 1: 560, 2: 660, 3: 760, 4: 920 };
      const f = table[count] ?? 560;
      beep({ freq: f, duration: 0.08, type: "triangle", gain: 0.05 });
      setTimeout(() => beep({ freq: f * 1.25, duration: 0.1, type: "triangle", gain: 0.045 }), 70);
    },
    sfxGameOver: () => beep({ freq: 320, duration: 0.4, type: "sawtooth", slideTo: 70 }),
  };
}

