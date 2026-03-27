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
    sfxShoot: () => beep({ freq: 860, duration: 0.03, type: "sawtooth", slideTo: 620 }),
    sfxHit: () => beep({ freq: 520, duration: 0.06, type: "square", slideTo: 330 }),
    sfxPlayerHit: () => beep({ freq: 300, duration: 0.26, type: "triangle", slideTo: 90 }),
    sfxWave: () => {
      beep({ freq: 480, duration: 0.07, type: "triangle" });
      setTimeout(() => beep({ freq: 700, duration: 0.09, type: "triangle" }), 80);
    },
    sfxGameOver: () => beep({ freq: 230, duration: 0.45, type: "sawtooth", slideTo: 55 }),
  };
}

