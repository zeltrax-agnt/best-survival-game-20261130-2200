// Emberfall — sound: tiny WebAudio oscillator bleeps, no audio files.
// Silent until the first key or click (browsers demand a gesture), and a
// mute key (M) for anyone who would rather play quiet.
export function makeAudio() {
  let ctx = null, muted = false;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, vol, slide) {
    if (muted) return;
    const c = ensure(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, c.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.06, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination);
    o.start(); o.stop(c.currentTime + dur);
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    chop() { tone(180, 0.07, 'square', 0.05, 120); },
    fell() { tone(120, 0.25, 'sawtooth', 0.06, 50); },
    craft() { tone(523, 0.09, 'triangle', 0.07); setTimeout(() => tone(784, 0.12, 'triangle', 0.07), 90); },
    eat() { tone(660, 0.08, 'sine', 0.07, 880); },
    hit() { tone(90, 0.2, 'sawtooth', 0.09, 55); },
    wolfDown() { tone(392, 0.12, 'triangle', 0.07, 196); },
    night() { tone(220, 0.5, 'sine', 0.04, 110); },
    dawn() { tone(330, 0.4, 'sine', 0.05, 660); },
  };
}
