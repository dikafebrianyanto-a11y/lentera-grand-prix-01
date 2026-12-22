// Semua suara disintesis WebAudio — tanpa file eksternal.
// Mesin (pitch ikut kecepatan), drift, boost, item, koin, countdown, fanfare,
// plus loop musik sederhana. Mute dengan tombol M / tombol speaker.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.driftNode = null;
    this.musicTimer = 0;
    this.musicStep = 0;
    this.musicOn = false;
  }

  // Harus dipanggil dari gestur user (klik / tombol) agar AudioContext jalan.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }

  tone(freq, dur, { type = 'sine', vol = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, { vol = 0.15, freq = 1200, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  // ---- efek permainan ----
  click() { this.tone(660, 0.07, { type: 'triangle', vol: 0.15 }); }
  coin() { this.tone(1320, 0.09, { type: 'square', vol: 0.08 }); this.tone(1760, 0.14, { type: 'square', vol: 0.08, delay: 0.06 }); }
  itemGet() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.12, { type: 'triangle', vol: 0.16, delay: i * 0.07 })); }
  boost() { this.noise(0.5, { vol: 0.22, freq: 900 }); this.tone(220, 0.45, { type: 'sawtooth', vol: 0.10, slideTo: 880 }); }
  hit() { this.noise(0.3, { vol: 0.3, freq: 400 }); this.tone(160, 0.35, { type: 'square', vol: 0.18, slideTo: 60 }); }
  thud() { this.noise(0.12, { vol: 0.18, freq: 250 }); }
  shield() { this.tone(880, 0.3, { type: 'sine', vol: 0.16, slideTo: 1320 }); }
  shellFire() { this.tone(900, 0.25, { type: 'square', vol: 0.10, slideTo: 300 }); }
  countBeep(final) {
    this.tone(final ? 1047 : 523, final ? 0.55 : 0.22, { type: 'square', vol: 0.18 });
  }
  lapJingle() { [784, 988, 1175].forEach((f, i) => this.tone(f, 0.16, { type: 'triangle', vol: 0.16, delay: i * 0.09 })); }
  fanfare() {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) =>
      this.tone(f, 0.28, { type: 'triangle', vol: 0.2, delay: i * 0.14 }));
  }

  // ---- mesin & drift (node berkelanjutan) ----
  startEngine() {
    this.ensure();
    if (!this.ctx || this.engineOsc) return;
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 60;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(filter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
  }

  updateEngine(speedPercent, boosting, drifting) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const freq = 55 + speedPercent * 165 + (boosting ? 45 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    this.engineGain.gain.setTargetAtTime(0.028 + speedPercent * 0.05, t, 0.08);
    if (drifting && Math.random() < 0.35) this.noise(0.08, { vol: 0.05, freq: 2400 });
  }

  stopEngine() {
    if (this.engineOsc) {
      try { this.engineOsc.stop(); } catch { /* sudah berhenti */ }
      this.engineOsc = null;
      this.engineGain = null;
    }
  }

  // ---- musik loop: bass + melodi pentatonik ceria, tempo balapan ----
  updateMusic(dt, playing) {
    this.musicOn = playing;
    if (!this.ctx || !playing) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.21;
    const bass = [131, 131, 196, 131, 147, 147, 220, 147, 165, 165, 247, 165, 196, 196, 262, 196];
    const lead = [523, 0, 659, 784, 0, 659, 880, 784, 659, 0, 587, 659, 784, 0, 1047, 880];
    const i = this.musicStep % 16;
    this.tone(bass[i], 0.2, { type: 'triangle', vol: 0.10 });
    if (lead[i]) this.tone(lead[i], 0.18, { type: 'square', vol: 0.035 });
    if (i % 4 === 2) this.noise(0.04, { vol: 0.03, freq: 6000 });
    this.musicStep++;
  }
}
