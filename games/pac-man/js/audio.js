export function createAudioEngine() {
  let audioCtx = null;
  let wakaFlip = false;

  function initAudio() {
    if (audioCtx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx = new Ctx();
  }

  function beep({ freq = 440, duration = 0.05, type = "square", gain = 0.045, slideTo = null }) {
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
    sfxWaka() {
      wakaFlip = !wakaFlip;
      beep({ freq: wakaFlip ? 680 : 740, duration: 0.03, type: "square", gain: 0.03 });
    },
    sfxPower: () => beep({ freq: 520, duration: 0.12, type: "triangle", slideTo: 860 }),
    sfxEatGhost: () => {
      beep({ freq: 350, duration: 0.05, type: "square" });
      setTimeout(() => beep({ freq: 520, duration: 0.07, type: "square" }), 50);
    },
    sfxDeath: () => beep({ freq: 440, duration: 0.45, type: "sawtooth", slideTo: 65 }),
    sfxLevelClear: () => {
      beep({ freq: 620, duration: 0.08, type: "triangle" });
      setTimeout(() => beep({ freq: 820, duration: 0.09, type: "triangle" }), 80);
      setTimeout(() => beep({ freq: 980, duration: 0.11, type: "triangle" }), 160);
    },
  };
}

