// Local Web Audio synthesis, with separate dry, reflected and spatial ambience paths.
export class Soundscape {
  volume = 0.55;
  active = false;
  start() {
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext());
      this.master = ctx.createGain();
      this.master.gain.value = 0;
      const compressor = ctx.createDynamicsCompressor();
      this.master.connect(compressor).connect(ctx.destination);
      this.echo = ctx.createDelay();
      this.echo.delayTime.value = 0.128;
      const reflection = ctx.createGain();
      reflection.gain.value = 0.159;
      const damp = ctx.createBiquadFilter();
      damp.frequency.value = 1960;
      this.echo.connect(damp).connect(reflection).connect(this.master);
      const buffer = (this.noise = ctx.createBuffer(1, ctx.sampleRate * 7, ctx.sampleRate));
      const v = buffer.getChannelData(0);
      for (let j = 0; j < v.length; j++) v[j] = Math.random() * 2 - 1;

      this.bed(147, 0.55, 0.085, -0.35);
      this.bed(418, 0.8, 0.026, 0.52);
      this.bed(1747, 0.83, 0.005, -0.27);
      this.traffic = this.bed(261, 1.25, 0.01, 0.04);
      this.water = this.bed(2213, 0.73, 0, 0);
      this.splash = this.bed(6720, 1.47, 0, 0);
      this.nextChirp = 2.7;
      this.nextBell = 26;
    }
    this.ctx.resume().catch(() => {});
    this.active = true;
    this.set(this.volume);
  }
  pause() {
    this.active = false;
    this.set(this.volume);
  }
  set(value) {
    this.volume = value;
    if (this.ctx) this.master.gain.setTargetAtTime(this.active ? value : 0, this.ctx.currentTime, 0.067);
  }
  bed(freq, q, level, pan) {
    const c = this.ctx,
      src = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      s = c.createStereoPanner();
    src.buffer = this.noise;
    src.loop = true;
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    s.pan.value = pan;
    g.gain.value = level;
    src.connect(f).connect(g).connect(s).connect(this.master);
    src.start(0, Math.random() * 6);
    return { volume: g.gain, pan: s.pan };
  }
  step(speed, wet, side) {
    if (!this.active) return;
    const c = this.ctx,
      t = c.currentTime,
      strength = Math.min(1.2, 0.53 + speed * 0.248);
    const output = c.createStereoPanner();
    output.pan.value = side * 0.185;
    output.connect(this.master);
    output.connect(this.echo);
    const burst = (offset, hz, q, length, gain) => {
      const src = c.createBufferSource(),
        f = c.createBiquadFilter(),
        g = c.createGain();
      src.buffer = this.noise;
      src.playbackRate.value = 0.91 + Math.random() * 0.21;
      f.type = 'bandpass';
      f.frequency.value = hz * (0.92 + 0.15 * Math.random());
      f.Q.value = q;
      const now = t + offset;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(gain * strength, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + length);
      src.connect(f).connect(g).connect(output);
      src.start(now, Math.random() * 6);
      src.stop(now + length + 0.01);
    };
    burst(0, 145, 0.85, 0.237, 0.74);
    burst(0.011, 595, 1.25, 0.149, 0.213);
    burst(0.053, 2145, 0.72, 0.156, 0.089);
    burst(0.074, 326, 0.91, 0.19, 0.321);
    if (wet) burst(0.045, 4670, 0.82, 0.199, 0.068);
  }
  tone(start, frequency, end, duration, level, pan) {
    const c = this.ctx,
      osc = c.createOscillator(),
      gain = c.createGain(),
      p = c.createStereoPanner();
    p.pan.value = pan;
    osc.frequency.setValueAtTime(frequency, start);
    osc.frequency.exponentialRampToValueAtTime(end, start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.00005, start + duration);
    osc.connect(gain).connect(p);
    p.connect(this.master);
    p.connect(this.echo);
    osc.start(start);
    osc.stop(start + duration);
  }
  update(x, z, yaw, fountains, weather) {
    if (!this.ctx || !this.active) return;
    const t = this.ctx.currentTime;
    let nearest = 1000,
      pan = 0;
    for (const [a, b] of fountains) {
      const d = Math.hypot(a - x, b - z);
      if (d < nearest) {
        nearest = d;
        pan = ((a - x) * Math.cos(yaw) + (b - z) * Math.sin(yaw)) / Math.max(1, d);
      }
    }
    const level = 0.156 / (1 + (nearest / 4.4) ** 2);
    this.water.volume.setTargetAtTime(level * (1 + 0.082 * Math.sin(t * 5.7)), t, 0.079);
    this.splash.volume.setTargetAtTime(level * 0.27, t, 0.11);
    this.water.pan.setTargetAtTime(pan * 0.82, t, 0.12);
    this.splash.pan.setTargetAtTime(pan * 0.76, t, 0.13);
    this.traffic.volume.setTargetAtTime(
      (0.016 + 0.026 * Math.pow(Math.sin(0.134 * t), 8)) * (z > 0 ? 1 : 0.39),
      t,
      0.25,
    );
    this.traffic.pan.setTargetAtTime(0.72 * Math.sin(t * 0.147), t, 0.19);
    if (t > this.nextChirp && weather !== 3) {
      const side = Math.random() * 1.7 - 0.85,
        freq = 2220 + Math.random() * 750;
      for (let i = 0; i < 3; i++) this.tone(t + i * 0.166, freq + i * 185, freq * 1.35, 0.145, 0.009, side);
      this.nextChirp = t + 6 + Math.random() * 12;
    }
    if (t > this.nextBell) {
      for (const [freq, amp] of [
        [296, 0.033],
        [592, 0.017],
        [705, 0.012],
        [893, 0.009],
        [1242, 0.005],
      ]) {
        this.tone(t + 0.021, freq, freq * 0.999, 5.7, amp, -0.49);
      }
      this.nextBell = t + 72;
    }
  }
}
