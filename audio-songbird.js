/**
 * Delicate melodic songbird / nightingale Web Audio synthesizer
 * tailored for the Victorian Aristocrat Bird Live2D studio.
 */
class SongbirdAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(style = "chirp") {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (style === "pet") {
      // Soft affectionate dual-note warble
      [0, 0.11].forEach((offset, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        const f0 = i === 0 ? 1560 : 1840;
        osc.frequency.setValueAtTime(f0, now + offset);
        osc.frequency.exponentialRampToValueAtTime(f0 * 1.28, now + offset + 0.08);
        g.gain.setValueAtTime(0.001, now + offset);
        g.gain.linearRampToValueAtTime(0.08, now + offset + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.13);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.14);
      });
    } else if (style === "feather") {
      // Quick delicate playful squeak
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(2100, now);
      osc.frequency.exponentialRampToValueAtTime(2950, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(2350, now + 0.13);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.07, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (style === "aria") {
      // Baroque songbird melody trill
      const melody = [
        [1760, 0.00, 0.13],
        [2093, 0.14, 0.13],
        [2349, 0.28, 0.16],
        [2637, 0.45, 0.20],
        [2349, 0.67, 0.11],
        [2093, 0.80, 0.12],
        [2637, 0.95, 0.24],
        [3136, 1.22, 0.28],
      ];
      melody.forEach(([freq, delay, dur]) => {
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoG = ctx.createGain();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq * 0.96, now + delay);
        osc.frequency.exponentialRampToValueAtTime(freq, now + delay + 0.04);
        lfo.frequency.value = 24;
        lfoG.gain.value = 35;
        lfo.connect(lfoG);
        lfoG.connect(osc.frequency);
        g.gain.setValueAtTime(0.001, now + delay);
        g.gain.linearRampToValueAtTime(0.085, now + delay + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + delay);
        lfo.start(now + delay);
        osc.stop(now + delay + dur + 0.02);
        lfo.stop(now + delay + dur + 0.02);
      });
    } else {
      // Crisp cheerful songbird chirp
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(1650, now);
      osc.frequency.exponentialRampToValueAtTime(2480, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(1920, now + 0.14);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    }
  }

  playCrunch() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufLen = Math.floor(ctx.sampleRate * 0.065);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.35));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = "bandpass";
    flt.frequency.value = 2600;
    flt.Q.value = 2.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    src.connect(flt);
    flt.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }
}

window.SongbirdAudio = SongbirdAudio;
