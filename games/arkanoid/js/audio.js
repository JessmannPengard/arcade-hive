export function createAudioEngine() {
  let audioCtx = null;

  function initAudio() {
    if (audioCtx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx = new Ctx();
  }

  function tone({ freq = 440, duration = 0.05, type = "square", gain = 0.045, slideTo = null }) {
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
    sfxWall: () => tone({ freq: 280, duration: 0.03 }),
    sfxPaddle: () => tone({ freq: 455, duration: 0.035 }),
    sfxBrick: () => tone({ freq: 650, duration: 0.03, slideTo: 520 }),
    sfxCapsuleCatch: () => {
      tone({ freq: 540, duration: 0.045, type: "triangle" });
      setTimeout(() => tone({ freq: 780, duration: 0.05, type: "triangle" }), 45);
    },
    sfxLaser: () => tone({ freq: 900, duration: 0.03, type: "sawtooth", slideTo: 640 }),
    sfxLoseLife: () => tone({ freq: 230, duration: 0.24, type: "triangle", slideTo: 90 }),
    sfxLevelClear: () => {
      tone({ freq: 460, duration: 0.08, type: "triangle" });
      setTimeout(() => tone({ freq: 610, duration: 0.09, type: "triangle" }), 80);
      setTimeout(() => tone({ freq: 810, duration: 0.11, type: "triangle" }), 160);
    },
    sfxGameOver: () => tone({ freq: 220, duration: 0.45, type: "sawtooth", slideTo: 65 }),
  };
}

