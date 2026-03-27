export function createAudioEngine() {
  let ctx = null;

  function initAudio() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  }

  function beep(freq, dur, type = "square", vol = 0.05) {
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  return {
    initAudio,
    sfxPaddle() { beep(340, 0.05, "square", 0.05); },
    sfxWall() { beep(250, 0.04, "triangle", 0.04); },
    sfxScore() { beep(150, 0.09, "sawtooth", 0.06); },
    sfxWin() { beep(520, 0.13, "square", 0.06); },
  };
}
