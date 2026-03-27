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
    sfxJump: () => beep({ freq: 650, duration: 0.06, type: "triangle", slideTo: 480 }),
    sfxStep: () => beep({ freq: 380, duration: 0.02, type: "square", gain: 0.02 }),
    sfxBarrel: () => beep({ freq: 270, duration: 0.03, type: "square", gain: 0.02 }),
    sfxHit: () => beep({ freq: 260, duration: 0.28, type: "sawtooth", slideTo: 70 }),
    sfxGoal: () => {
      beep({ freq: 520, duration: 0.08, type: "triangle" });
      setTimeout(() => beep({ freq: 760, duration: 0.1, type: "triangle" }), 80);
    },
  };
}

