import { unlock } from './sound';

/**
 * Race soundscape, synthesised live with Web Audio (no recordings, works offline).
 *
 * Onboard: a 1.6-litre V6. A four-stroke V6 fires three times per crank turn, so the main note sits at
 * rpm / 20 Hz (≈550 Hz at 11,000 rpm). Layers: the firing note through a waveshaper for rasp, a sub
 * at half order, the turbo's whistle, and wind that grows with speed. Throttle opens the filter; lifting
 * drops the gain and adds the odd crackle; gear changes cut the note for a few milliseconds.
 *
 * Trackside: crowd murmur and cars passing the grandstand with a Doppler drop.
 */
export type AudioMode = 'off' | 'onboard' | 'trackside';

interface Frame { rpm: number; speed: number; throttle: number; gear: number; active: boolean }

export class RaceAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private nodes: AudioNode[] = [];
  private osc: OscillatorNode[] = [];
  private eng: { main: OscillatorNode; sub: OscillatorNode; turbo: OscillatorNode; lp: BiquadFilterNode; gain: GainNode; wind: GainNode; windBp: BiquadFilterNode } | null = null;
  private crowd: GainNode | null = null;
  private lastGear = 0;
  private nextPass = 0;
  mode: AudioMode = 'off';

  setMode(mode: AudioMode) {
    if (mode === this.mode) return;
    this.stop();
    this.mode = mode;
    if (mode === 'off') return;
    const c = unlock();
    if (!c) return;
    this.ctx = c;
    this.master = c.createGain();
    this.master.gain.value = 0;
    this.master.gain.linearRampToValueAtTime(0.9, c.currentTime + 0.6);
    const comp = c.createDynamicsCompressor();
    this.master.connect(comp).connect(c.destination);
    this.nodes.push(this.master, comp);
    if (mode === 'onboard') this.buildEngine(c);
    else this.buildTrackside(c);
  }

  private noise(c: AudioContext, seconds = 2) {
    const b = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = c.createBufferSource();
    n.buffer = b; n.loop = true; n.start();
    this.nodes.push(n);
    return n;
  }

  private buildEngine(c: AudioContext) {
    const shaper = c.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; curve[i] = Math.tanh(x * 3.2) * 0.9; }
    shaper.curve = curve;
    const main = c.createOscillator(); main.type = 'sawtooth';
    const sub = c.createOscillator(); sub.type = 'square';
    const turbo = c.createOscillator(); turbo.type = 'sine';
    const mg = c.createGain(); mg.gain.value = 0.55;
    const sg = c.createGain(); sg.gain.value = 0.28;
    const tg = c.createGain(); tg.gain.value = 0.025;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3; lp.frequency.value = 1800;
    const gain = c.createGain(); gain.gain.value = 0.18;
    main.connect(mg).connect(shaper); sub.connect(sg).connect(shaper);
    shaper.connect(lp).connect(gain).connect(this.master!);
    turbo.connect(tg).connect(this.master!);
    const wind = c.createGain(); wind.gain.value = 0;
    const windBp = c.createBiquadFilter(); windBp.type = 'bandpass'; windBp.frequency.value = 700; windBp.Q.value = 0.6;
    this.noise(c).connect(windBp).connect(wind).connect(this.master!);
    [main, sub, turbo].forEach(o => o.start());
    this.osc.push(main, sub, turbo);
    this.nodes.push(shaper, mg, sg, tg, lp, gain, wind, windBp);
    this.eng = { main, sub, turbo, lp, gain, wind, windBp };
  }

  private buildTrackside(c: AudioContext) {
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    const g = c.createGain(); g.gain.value = 0.05;
    this.noise(c, 3).connect(lp).connect(g).connect(this.master!);
    this.crowd = g;
    this.nodes.push(lp, g);
  }

  /** A car passing the grandstand: engine note rising then falling (Doppler), loud then fading. */
  private passBy(c: AudioContext) {
    const t = c.currentTime, dur = 1.7;
    const o = c.createOscillator(); o.type = 'sawtooth';
    const base = 520 + Math.random() * 80;
    o.frequency.setValueAtTime(base * 1.12, t);
    o.frequency.setValueAtTime(base * 1.1, t + dur * 0.45);
    o.frequency.exponentialRampToValueAtTime(base * 0.86, t + dur * 0.58);
    o.frequency.exponentialRampToValueAtTime(base * 0.8, t + dur);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(1500, t); lp.frequency.linearRampToValueAtTime(4200, t + dur * 0.5); lp.frequency.linearRampToValueAtTime(900, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const pan = c.createStereoPanner(); pan.pan.setValueAtTime(-0.9, t); pan.pan.linearRampToValueAtTime(0.9, t + dur);
    o.connect(lp).connect(g).connect(pan).connect(this.master!);
    o.start(t); o.stop(t + dur + 0.05);
  }

  update(f: Frame) {
    const c = this.ctx;
    if (!c || !this.master) return;
    const t = c.currentTime;
    if (this.mode === 'onboard' && this.eng) {
      const e = this.eng;
      const on = f.active ? 1 : 0;
      const fire = (f.rpm / 60) * 3;
      e.main.frequency.setTargetAtTime(fire, t, 0.03);
      e.sub.frequency.setTargetAtTime(fire / 2, t, 0.03);
      e.turbo.frequency.setTargetAtTime(2600 + f.rpm * 0.35, t, 0.2);
      e.lp.frequency.setTargetAtTime(f.throttle ? 3600 : 1100, t, f.throttle ? 0.05 : 0.12);
      e.gain.gain.setTargetAtTime(on * (f.throttle ? 0.2 : 0.08), t, 0.06);
      e.wind.gain.setTargetAtTime(on * Math.min(0.12, (f.speed / 330) ** 2 * 0.12), t, 0.2);
      if (f.gear !== this.lastGear && this.lastGear) {
        // the shift: a few milliseconds of cut, then the note picks up again
        e.gain.gain.setValueAtTime(on * 0.03, t);
        e.gain.gain.setTargetAtTime(on * (f.throttle ? 0.2 : 0.08), t + 0.04, 0.03);
      }
      this.lastGear = f.gear;
    } else if (this.mode === 'trackside' && this.crowd) {
      this.crowd.gain.setTargetAtTime(f.active ? 0.05 : 0.025, t, 0.4);
      if (f.active && t > this.nextPass) { this.passBy(c); this.nextPass = t + 1.6 + Math.random() * 3.5; }
    }
  }

  stop() {
    const c = this.ctx;
    if (c && this.master) { const m = this.master; m.gain.setTargetAtTime(0, c.currentTime, 0.08); }
    const osc = this.osc, nodes = this.nodes;
    window.setTimeout(() => {
      osc.forEach(o => { try { o.stop(); } catch { /* already stopped */ } });
      nodes.forEach(n => { try { (n as AudioScheduledSourceNode).stop?.(); } catch { /* */ } try { n.disconnect(); } catch { /* */ } });
    }, 300);
    this.osc = []; this.nodes = []; this.eng = null; this.crowd = null; this.master = null; this.lastGear = 0;
    this.mode = 'off';
  }
}
