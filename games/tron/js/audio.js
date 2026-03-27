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
    sfxMove() { beep(280, 0.03, "square", 0.03); },
    sfxCrash() { beep(90, 0.1, "sawtooth", 0.06); },
    sfxWin() { beep(620, 0.12, "triangle", 0.06); },
  };
}
