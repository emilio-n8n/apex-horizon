// Synthesised engine + tyre screech + wind using the Web Audio API.
export class EngineAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private engineGain!: GainNode;
  private filter!: BiquadFilterNode;
  private o1!: OscillatorNode;
  private o2!: OscillatorNode;
  private o3!: OscillatorNode;
  private o4!: OscillatorNode;
  private screechGain!: GainNode;
  private screechFilter!: BiquadFilterNode;
  private windGain!: GainNode;
  private windFilter!: BiquadFilterNode;
  private noise!: AudioBufferSourceNode;
  private started = false;
  muted = false;

  private makeNoise(ctx: AudioContext) {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    return src;
  }

  start() {
    if (this.started) {
      this.ctx?.resume();
      return;
    }
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new Ctx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0.0001 : 0.9;
      master.connect(ctx.destination);

      // ---- engine ----
      const engineGain = ctx.createGain();
      engineGain.gain.value = 0.0001;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 900;
      filter.Q.value = 7;
      filter.connect(engineGain);
      engineGain.connect(master);

      const osc = (type: OscillatorType, gain: number) => {
        const o = ctx.createOscillator();
        o.type = type;
        const g = ctx.createGain();
        g.gain.value = gain;
        o.connect(g);
        g.connect(filter);
        o.start();
        return o;
      };
      this.o1 = osc("sawtooth", 0.5);
      this.o2 = osc("square", 0.2);
      this.o3 = osc("sine", 0.45);
      this.o4 = osc("sawtooth", 0.18);

      // ---- tyre screech (filtered noise burst) ----
      const screechGain = ctx.createGain();
      screechGain.gain.value = 0.0001;
      const screechFilter = ctx.createBiquadFilter();
      screechFilter.type = "bandpass";
      screechFilter.frequency.value = 1200;
      screechFilter.Q.value = 5;
      screechFilter.connect(screechGain);
      screechGain.connect(master);
      const noise = this.makeNoise(ctx);
      noise.connect(screechFilter);
      noise.start();

      // ---- wind ----
      const windGain = ctx.createGain();
      windGain.gain.value = 0.0001;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = "lowpass";
      windFilter.frequency.value = 800;
      windFilter.connect(windGain);
      windGain.connect(master);
      const windNoise = this.makeNoise(ctx);
      windNoise.connect(windFilter);
      windNoise.start();

      this.master = master;
      this.engineGain = engineGain;
      this.filter = filter;
      this.screechGain = screechGain;
      this.screechFilter = screechFilter;
      this.windGain = windGain;
      this.windFilter = windFilter;
      this.noise = noise;
      this.started = true;
      engineGain.gain.exponentialRampToValueAtTime(0.32, ctx.currentTime + 0.6);
    } catch {
      /* audio unavailable */
    }
  }

  update(rpm: number, throttle: number, skid: number, speedKmh: number) {
    if (!this.ctx || !this.started) return;
    const t = this.ctx.currentTime;
    const frac = clamp((rpm - 900) / 8000, 0, 1);

    // engine harmonics scale with rpm
    const f = 32 + frac * 175;
    this.o1.frequency.setTargetAtTime(f, t, 0.035);
    this.o2.frequency.setTargetAtTime(f * 1.5, t, 0.035);
    this.o3.frequency.setTargetAtTime(f * 0.5, t, 0.06);
    this.o4.frequency.setTargetAtTime(f * 2.0, t, 0.04);
    this.filter.frequency.setTargetAtTime(520 + throttle * 1700 + frac * 2600, t, 0.05);
    const eg = this.muted ? 0.0001 : 0.12 + throttle * 0.22 + frac * 0.07;
    this.engineGain.gain.setTargetAtTime(eg, t, 0.07);

    // screech
    const sg = this.muted ? 0.0001 : clamp(skid, 0, 1) * 0.34;
    this.screechGain.gain.setTargetAtTime(sg, t, 0.04);
    this.screechFilter.frequency.setTargetAtTime(950 + skid * 600, t, 0.05);

    // wind
    const w = this.muted ? 0.0001 : clamp(speedKmh / 220, 0, 1) * 0.16;
    this.windGain.gain.setTargetAtTime(w, t, 0.2);
    this.windFilter.frequency.setTargetAtTime(500 + (speedKmh / 220) * 1400, t, 0.2);
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx && this.started) {
      this.master.gain.setTargetAtTime(m ? 0.0001 : 0.9, this.ctx.currentTime, 0.1);
    }
  }

  stop() {
    if (!this.ctx || !this.started) return;
    const ctx = this.ctx;
    this.master.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.3);
    setTimeout(() => {
      try {
        this.o1.stop();
        this.o2.stop();
        this.o3.stop();
        this.o4.stop();
        this.noise.stop();
        ctx.close();
      } catch {
        /* ignore */
      }
      this.started = false;
      this.ctx = null;
    }, 400);
  }
}

function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v;
}
