// Race-start sounds, synthesised with Web Audio so there are no files to load or license.
// An AudioContext may only start after a tap, so `unlock()` is called from the Start button.

let ctx: AudioContext | null = null;

export function unlock() {
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** One light coming on: the short square-ish tone of the broadcast start sequence. */
export function lightBeep(n: number) {
  const c = unlock();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'square';
  osc.frequency.value = 880;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 2400;
  // the light's tone only: a high-pass removes the low thump the hard square-wave onset makes
  const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 300;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.11 + n * 0.008, t + 0.008);
  g.gain.setValueAtTime(0.11 + n * 0.008, t + 0.16);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
  osc.connect(f).connect(hp).connect(g).connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.26);
}

function noiseBuffer(c: AudioContext, seconds: number) {
  const b = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

/**
 * Lights out: the grid launching. Several detuned "engines" climb through the revs
 * with a gear change, plus a burst of filtered noise for wheelspin, then fade into the distance.
 */
export function lightsOut() {
  const c = unlock();
  if (!c) return;
  const t = c.currentTime;
  const master = c.createGain();
  master.gain.setValueAtTime(0, t);
  master.gain.linearRampToValueAtTime(0.5, t + 0.06);
  master.gain.setValueAtTime(0.5, t + 1.4);
  master.gain.exponentialRampToValueAtTime(0.0001, t + 3.6);
  const comp = c.createDynamicsCompressor();
  master.connect(comp).connect(c.destination);

  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(900, t);
  lp.frequency.linearRampToValueAtTime(2600, t + 1.2);
  lp.frequency.exponentialRampToValueAtTime(500, t + 3.6); // cars pull away
  lp.Q.value = 2;
  lp.connect(master);

  const engines = 6;
  for (let i = 0; i < engines; i++) {
    const delay = i * 0.045 + Math.random() * 0.03;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sawtooth';
    const base = 95 + Math.random() * 18;
    const f = osc.frequency;
    f.setValueAtTime(base, t + delay);
    f.exponentialRampToValueAtTime(base * 2.6, t + delay + 0.85); // first gear
    f.exponentialRampToValueAtTime(base * 1.9, t + delay + 0.95); // upshift
    f.exponentialRampToValueAtTime(base * 2.9, t + delay + 1.9);
    f.exponentialRampToValueAtTime(base * 2.2, t + delay + 2.0);
    f.exponentialRampToValueAtTime(base * 2.6, t + delay + 3.6);
    osc.detune.value = (Math.random() - 0.5) * 40;
    g.gain.value = 0.9 / engines;
    osc.connect(g).connect(lp);
    osc.start(t + delay);
    osc.stop(t + 3.7);
  }

  const n = c.createBufferSource();
  n.buffer = noiseBuffer(c, 1.4);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1800;
  bp.Q.value = 0.8;
  const ng = c.createGain();
  ng.gain.setValueAtTime(0.0001, t);
  ng.gain.exponentialRampToValueAtTime(0.35, t + 0.05);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
  n.connect(bp).connect(ng).connect(master);
  n.start(t);
}

/** Team radio: the click and hiss of a channel opening, then a short tone. */
export function radioChirp(urgent = false) {
  const c = unlock();
  if (!c) return;
  const t = c.currentTime;
  const n = c.createBufferSource();
  n.buffer = noiseBuffer(c, 0.35);
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 1.4;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  n.connect(bp).connect(g).connect(c.destination); n.start(t);
  const o = c.createOscillator(); const og = c.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(urgent ? 1320 : 990, t + 0.05);
  if (urgent) o.frequency.setValueAtTime(990, t + 0.15);
  og.gain.setValueAtTime(0.0001, t + 0.05); og.gain.exponentialRampToValueAtTime(0.08, t + 0.07); og.gain.exponentialRampToValueAtTime(0.0001, t + (urgent ? 0.3 : 0.2));
  o.connect(og).connect(c.destination); o.start(t + 0.05); o.stop(t + 0.35);
}

/** Car coming to a stop: engine note falling away. */
export function engineDie() {
  const c = unlock();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator(); o.type = 'sawtooth';
  o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(30, t + 2.2);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(1200, t); lp.frequency.exponentialRampToValueAtTime(200, t + 2.2);
  const g = c.createGain(); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
  o.connect(lp).connect(g).connect(c.destination); o.start(t); o.stop(t + 2.5);
}

/** Cork pop for the podium. */
export function corkPop() {
  const c = unlock();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(600, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.08);
  const g = c.createGain(); g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.15);
  const n = c.createBufferSource(); n.buffer = noiseBuffer(c, 1.2);
  const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3000;
  const ng = c.createGain(); ng.gain.setValueAtTime(0.0001, t + 0.05); ng.gain.exponentialRampToValueAtTime(0.08, t + 0.15); ng.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
  n.connect(hp).connect(ng).connect(c.destination); n.start(t + 0.05);
}

/** Wheel gun: a short, rattly burst, like the real pneumatic guns. */
export function wheelGun(pan = 0) {
  const c = unlock();
  if (!c) return;
  const t = c.currentTime;
  const n = c.createBufferSource(); n.buffer = noiseBuffer(c, 0.32);
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 2.5;
  const am = c.createGain(); // 60 Hz rattle
  const lfo = c.createOscillator(); lfo.frequency.value = 62; const lg = c.createGain(); lg.gain.value = 0.5;
  lfo.connect(lg).connect(am.gain); am.gain.value = 0.5;
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  const p = c.createStereoPanner ? c.createStereoPanner() : null;
  if (p) p.pan.value = pan;
  n.connect(bp).connect(am).connect(g);
  (p ? g.connect(p).connect(c.destination) : g.connect(c.destination));
  n.start(t); lfo.start(t); lfo.stop(t + 0.32);
}

/** Jack lowering: a soft mechanical thud. */
export function jackThud() {
  const c = unlock();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
  const g = c.createGain(); g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.25);
}

/** Pit lane: engine on the limiter (arrival) or a full-throttle launch (release). */
export function pitEngine(kind: 'limiter' | 'launch') {
  const c = unlock();
  if (!c) return;
  const t = c.currentTime;
  const dur = kind === 'launch' ? 1.6 : 1.5;
  const o = c.createOscillator(); o.type = 'sawtooth';
  const f = o.frequency;
  if (kind === 'launch') { f.setValueAtTime(110, t); f.exponentialRampToValueAtTime(380, t + 1.2); }
  else { f.setValueAtTime(150, t); f.linearRampToValueAtTime(140, t + 1.1); f.exponentialRampToValueAtTime(70, t + 1.5); }
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = kind === 'launch' ? 2400 : 1100;
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.05); g.gain.setValueAtTime(0.2, t + dur - 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(lp).connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
}

/** Paper tearing: a burst of crackly, high-passed noise. `amount` 0..1 scales loudness. */
export function paperTear(amount = 0.5) {
  const c = unlock();
  if (!c) return;
  const t = c.currentTime;
  const len = 0.07 + amount * 0.05;
  const b = c.createBuffer(1, Math.floor(c.sampleRate * len), c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.25 ? 1 : 0.25); // crackle
  const n = c.createBufferSource(); n.buffer = b;
  const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800 + Math.random() * 1500;
  const g = c.createGain(); g.gain.setValueAtTime(0.06 + amount * 0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  n.connect(hp).connect(g).connect(c.destination); n.start(t);
}

/** Rubber stamp landing on paper. */
export function stampThud() {
  const c = unlock();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.09);
  const g = c.createGain(); g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.16);
  paperTear(0.2);
}

/** Envelope flap: a soft paper swish. */
export function paperSwish() {
  const c = unlock();
  if (!c) return;
  const t = c.currentTime;
  const n = c.createBufferSource(); n.buffer = noiseBuffer(c, 0.35);
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7;
  bp.frequency.setValueAtTime(900, t); bp.frequency.exponentialRampToValueAtTime(3500, t + 0.3);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.08, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
  n.connect(bp).connect(g).connect(c.destination); n.start(t);
}

/** Turnstile scanner: two quick high blips, the second higher, as the barcode reads. */
export function scanBeep() {
  const c = unlock();
  if (!c) return;
  const t = c.currentTime;
  [[1568, 0], [2093, 0.11]].forEach(([f, dt]) => {
    const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3800;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t + dt); g.gain.linearRampToValueAtTime(0.05, t + dt + 0.005);
    g.gain.setValueAtTime(0.05, t + dt + 0.07); g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.1);
    o.connect(lp).connect(g).connect(c.destination); o.start(t + dt); o.stop(t + dt + 0.12);
  });
}

/**
 * Grandstand crowd. Two layers, both kept to the voice band (no hiss above ~3 kHz):
 * - the murmur: noise through two voice-band filters, its level wobbling at syllable rate from a slow random
 *   signal, which is what turns static into "many people talking";
 * - cheers: a swell of detuned "aah" voices (sawtooth through vowel formants, with vibrato) over a voiced roar.
 * Returns a handle to cheer and to fade out, e.g. after lights out.
 */
export function crowd(level = 0.6) {
  const c = unlock();
  if (!c) return null;
  const t = c.currentTime;
  const out = c.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.17 * level, t + 2.5); // a bed under everything else
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -18; comp.ratio.value = 3;
  const master = c.createGain(); // fades both layers at the end
  const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 140; // a grandstand has no sub-bass
  out.connect(comp);
  comp.connect(hp).connect(master).connect(c.destination);

  // murmur
  const src = c.createBufferSource(); src.buffer = noiseBuffer(c, 4); src.loop = true;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
  const b1 = c.createBiquadFilter(); b1.type = 'bandpass'; b1.frequency.value = 520; b1.Q.value = 0.9;
  const b2 = c.createBiquadFilter(); b2.type = 'bandpass'; b2.frequency.value = 1350; b2.Q.value = 1.2;
  const g2 = c.createGain(); g2.gain.value = 0.6;
  const babble = c.createGain(); babble.gain.value = 0.7;
  src.connect(lp); lp.connect(b1).connect(babble); lp.connect(b2).connect(g2).connect(babble);
  // syllable-rate wobble: a second noise, low-passed to ~7 Hz, rides the murmur's level
  const mod = c.createBufferSource(); mod.buffer = noiseBuffer(c, 4); mod.loop = true;
  const modLp = c.createBiquadFilter(); modLp.type = 'lowpass'; modLp.frequency.value = 7;
  const modG = c.createGain(); modG.gain.value = 3.5;
  mod.connect(modLp).connect(modG).connect(babble.gain);
  babble.connect(out);
  src.start(t); mod.start(t);

  const cheer = (strength = 1) => {
    const n = c.currentTime;
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, n);
    env.gain.exponentialRampToValueAtTime(0.42 * strength * level, n + 0.45);
    env.gain.setValueAtTime(0.42 * strength * level, n + 0.9);
    env.gain.exponentialRampToValueAtTime(0.0001, n + 3.2);
    env.connect(comp); // cheers ride over the murmur rather than through its fader
    // vowel "aah": formants near 750 Hz and 1200 Hz
    const f1 = c.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 750; f1.Q.value = 4;
    const f2 = c.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1200; f2.Q.value = 5;
    const voices = c.createGain(); voices.gain.value = 0.9;
    f1.connect(voices); f2.connect(voices); voices.connect(env);
    const vib = c.createOscillator(); vib.frequency.value = 5.2;
    const vibG = c.createGain(); vibG.gain.value = 7;
    vib.connect(vibG);
    for (let i = 0; i < 10; i++) {
      const o = c.createOscillator(); o.type = 'sawtooth';
      const f0 = 170 + Math.random() * 260; // men's and women's voices
      o.frequency.setValueAtTime(f0 * 0.92, n); o.frequency.linearRampToValueAtTime(f0 * 1.06, n + 0.6); o.frequency.linearRampToValueAtTime(f0 * 0.97, n + 2.8);
      vibG.connect(o.frequency);
      const og = c.createGain(); og.gain.value = 0.06;
      o.connect(og); og.connect(f1); og.connect(f2);
      o.start(n + Math.random() * 0.25); o.stop(n + 3.3);
    }
    vib.start(n); vib.stop(n + 3.3);
    // the roar under it: voice-band noise
    const r = c.createBufferSource(); r.buffer = noiseBuffer(c, 3.4);
    const rlp = c.createBiquadFilter(); rlp.type = 'lowpass'; rlp.frequency.value = 2400;
    const rbp = c.createBiquadFilter(); rbp.type = 'bandpass'; rbp.frequency.value = 950; rbp.Q.value = 0.8;
    const rg = c.createGain(); rg.gain.value = 0.8;
    r.connect(rlp).connect(rbp).connect(rg).connect(env); r.start(n);
  };
  return {
    cheer,
    stop: (fade = 1.5) => {
      const n = c.currentTime;
      master.gain.cancelScheduledValues(n); master.gain.setValueAtTime(1, n); master.gain.exponentialRampToValueAtTime(0.0001, n + fade);
      setTimeout(() => { try { src.stop(); mod.stop(); } catch { /* already stopped */ } }, fade * 1000 + 100);
    },
  };
}
