// Synthesized game sounds — no audio assets, just short Web Audio blips in
// the spirit of an 8-bit runner. The AudioContext is created lazily on the
// first real user gesture, since browsers block audio before that.

let ctx = null;
let muted = false;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone({ freq, endFreq, duration, type = "square", gain = 0.05, delay = 0 }) {
  const ac = audio();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq && endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t0 + duration);
  }

  // Quick attack, smooth decay — avoids the click a hard gate would make.
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

export const sfx = {
  jump() {
    tone({ freq: 520, endFreq: 900, duration: 0.1, gain: 0.04 });
  },
  point() {
    tone({ freq: 900, duration: 0.06, gain: 0.035 });
    tone({ freq: 1300, duration: 0.08, gain: 0.035, delay: 0.09 });
  },
  die() {
    // Descending two-tone — the classic "you lost" cadence.
    tone({ freq: 620, endFreq: 400, duration: 0.16, gain: 0.06 });
    tone({ freq: 380, endFreq: 150, duration: 0.34, gain: 0.06, delay: 0.15 });
  },
  setMuted(v) {
    muted = v;
  },
  isMuted() {
    return muted;
  },
};
