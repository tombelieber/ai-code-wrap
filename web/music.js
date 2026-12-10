/**
 * Procedural Midnight Lo-Fi / Deep House Groove Engine (104 BPM)
 * Pure WebAudio API — zero external audio dependencies, warm Rhodes chords,
 * deep sub-bass pocket, swung lo-fi drums, and subtle pentatonic bell plucks.
 */

const BPM = 104;
const STEP_SEC = 60 / BPM / 4; // 16th note
const LOOKAHEAD_MS = 30;
const SCHEDULE_AHEAD_SEC = 0.14;

// Warm jazz-lofi 4-bar progression: Fm9 -> Dbmaj9 -> Bbm9 -> C7#9
const CHORDS = [
  [174.61, 207.65, 261.63, 311.13, 392.0], // Fm9
  [138.59, 174.61, 207.65, 261.63, 311.13], // Dbmaj9
  [116.54, 138.59, 174.61, 207.65, 261.63], // Bbm9
  [130.81, 164.81, 233.08, 293.66, 311.13], // C7#9
];

const BASS_NOTES = [
  [
    87.31,
    null,
    null,
    87.31,
    null,
    null,
    103.83,
    null,
    null,
    null,
    87.31,
    null,
    null,
    130.81,
    null,
    null,
  ],
  [
    69.3,
    null,
    null,
    69.3,
    null,
    null,
    87.31,
    null,
    null,
    null,
    69.3,
    null,
    null,
    103.83,
    null,
    null,
  ],
  [
    58.27,
    null,
    null,
    58.27,
    null,
    null,
    69.3,
    null,
    null,
    null,
    58.27,
    null,
    null,
    87.31,
    null,
    null,
  ],
  [
    65.41,
    null,
    null,
    65.41,
    null,
    null,
    77.78,
    null,
    null,
    null,
    98.0,
    null,
    null,
    77.78,
    null,
    null,
  ],
];

// Soft F-minor pentatonic top melody accents
const PLUCKS = [
  [
    null,
    null,
    523.25,
    null,
    null,
    622.25,
    null,
    null,
    null,
    null,
    466.16,
    null,
    null,
    null,
    392.0,
    null,
  ],
  [
    null,
    null,
    523.25,
    null,
    null,
    null,
    698.46,
    null,
    null,
    null,
    622.25,
    null,
    null,
    523.25,
    null,
    null,
  ],
  [
    null,
    null,
    466.16,
    null,
    null,
    523.25,
    null,
    null,
    null,
    null,
    349.23,
    null,
    null,
    null,
    415.3,
    null,
  ],
  [
    null,
    null,
    466.16,
    null,
    null,
    null,
    523.25,
    null,
    null,
    466.16,
    null,
    null,
    392.0,
    null,
    null,
    null,
  ],
];

export class VibeMusicEngine {
  /** @type {AudioContext | null} */
  ctx = null;
  /** @type {GainNode | null} */
  masterGain = null;
  /** @type {BiquadFilterNode | null} */
  masterFilter = null;
  /** @type {AudioBuffer | null} */
  noiseBuf = null;
  /** @type {number | null} */
  timerId = null;

  playing = false;
  step = 0;
  nextNoteTime = 0;
  energy = 0.5;

  ensureContext() {
    if (this.ctx) return this.ctx;
    const AudioCtor = window.AudioContext;
    if (!AudioCtor) return null;

    const ctx = new AudioCtor();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.008;
    comp.release.value = 0.16;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 2400;
    filter.Q.value = 0.7;

    const gain = ctx.createGain();
    gain.gain.value = 0.0001;

    filter.connect(comp);
    comp.connect(gain);
    gain.connect(ctx.destination);

    // Pre-generate crisp white noise buffer for snare & swung hi-hats
    const len = ctx.sampleRate * 0.5;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.ctx = ctx;
    this.masterFilter = filter;
    this.masterGain = gain;
    this.noiseBuf = buf;
    return ctx;
  }

  /** @param {number} level 0..1 shifts vibe brightness smoothly per slide */
  setEnergy(level) {
    this.energy = Math.max(0.15, Math.min(1, level));
    if (this.ctx && this.masterFilter) {
      const targetHz = 1300 + this.energy * 2600;
      this.masterFilter.frequency.setTargetAtTime(targetHz, this.ctx.currentTime, 0.25);
    }
  }

  start() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    if (!this.playing) {
      this.playing = true;
      this.nextNoteTime = ctx.currentTime + 0.06;
      this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
      this.masterGain.gain.setValueAtTime(
        Math.max(0.0001, this.masterGain.gain.value),
        ctx.currentTime,
      );
      this.masterGain.gain.linearRampToValueAtTime(0.42, ctx.currentTime + 0.35);
      this.timerId = window.setInterval(() => this.scheduler(), LOOKAHEAD_MS);
    }
    return true;
  }

  stop() {
    if (!this.playing) return;
    this.playing = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.22);
    }
  }

  toggle() {
    if (this.playing) {
      this.stop();
      return false;
    }
    return this.start();
  }

  scheduler() {
    if (!this.ctx || !this.playing) return;
    while (this.nextNoteTime < this.ctx.currentTime + SCHEDULE_AHEAD_SEC) {
      this.scheduleStep(this.step, this.nextNoteTime);
      // Subtle 16th-note swing on odd steps for pocket groove
      const swing = this.step % 2 === 0 ? 1.12 : 0.88;
      this.nextNoteTime += STEP_SEC * swing;
      this.step = (this.step + 1) % 64;
    }
  }

  /** @param {number} step @param {number} time */
  scheduleStep(step, time) {
    const bar = Math.floor(step / 16);
    const beat16 = step % 16;

    // Warm Rhodes chord on beat 1 (and soft syncopated ghost push on step 10)
    if (beat16 === 0) {
      this.playChord(CHORDS[bar], time, STEP_SEC * 14.5, 0.14);
    } else if (beat16 === 10 && this.energy > 0.35) {
      this.playChord(CHORDS[bar], time, STEP_SEC * 5, 0.065);
    }

    // Deep sub-bass groove
    const bassFreq = BASS_NOTES[bar][beat16];
    if (bassFreq) {
      this.playBass(bassFreq, time, STEP_SEC * 2.6);
    }

    // Soft punchy kick (steps 0, 6, 10)
    if (beat16 === 0 || beat16 === 10 || (beat16 === 6 && this.energy > 0.5)) {
      this.playKick(time, beat16 === 0 ? 0.56 : 0.42);
    }

    // Lo-fi snare / rimshot on 2 & 4 (steps 4, 12)
    if (beat16 === 4 || beat16 === 12) {
      this.playSnare(time);
    }

    // Swung closed hi-hats on 8ths + ghost 16ths
    if (beat16 % 2 === 0) {
      this.playHat(time, beat16 % 4 === 2 ? 0.095 : 0.048);
    } else if (beat16 === 15 && this.energy > 0.45) {
      this.playHat(time, 0.038);
    }

    // Gentle melodic electric pluck
    const pluckFreq = PLUCKS[bar][beat16];
    if (pluckFreq && this.energy > 0.3) {
      this.playPluck(pluckFreq, time);
    }
  }

  /** @param {number[]} freqs @param {number} time @param {number} dur @param {number} vol */
  playChord(freqs, time, dur, vol) {
    if (!this.ctx || !this.masterFilter) return;
    const perNote = vol / freqs.length;
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc2.type = "sine";
      osc.frequency.setValueAtTime(f, time);
      osc2.frequency.setValueAtTime(f * 1.003, time); // subtle Rhodes chorus detune

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(perNote, time + 0.04);
      gain.gain.exponentialRampToValueAtTime(perNote * 0.45, time + dur * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(this.masterFilter);
      osc.start(time);
      osc2.start(time);
      osc.stop(time + dur + 0.04);
      osc2.stop(time + dur + 0.04);
    }
  }

  /** @param {number} freq @param {number} time @param {number} dur */
  playBass(freq, time, dur) {
    if (!this.ctx || !this.masterFilter) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.32, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(gain);
    gain.connect(this.masterFilter);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  /** @param {number} time @param {number} vol */
  playKick(time, vol) {
    if (!this.ctx || !this.masterFilter) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(128, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.24);

    osc.connect(gain);
    gain.connect(this.masterFilter);
    osc.start(time);
    osc.stop(time + 0.26);
  }

  /** @param {number} time */
  playSnare(time) {
    if (!this.ctx || !this.masterFilter || !this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1650;
    bp.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterFilter);
    src.start(time);
    src.stop(time + 0.15);

    // Subtle woody rim body
    const body = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    body.type = "triangle";
    body.frequency.setValueAtTime(220, time);
    body.frequency.exponentialRampToValueAtTime(110, time + 0.06);
    bg.gain.setValueAtTime(0.12, time);
    bg.gain.exponentialRampToValueAtTime(0.0001, time + 0.07);
    body.connect(bg);
    bg.connect(this.masterFilter);
    body.start(time);
    body.stop(time + 0.08);
  }

  /** @param {number} time @param {number} vol */
  playHat(time, vol) {
    if (!this.ctx || !this.masterFilter || !this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 6800;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.masterFilter);
    src.start(time);
    src.stop(time + 0.055);
  }

  /** @param {number} freq @param {number} time */
  playPluck(freq, time) {
    if (!this.ctx || !this.masterFilter) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.065, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.34);

    osc.connect(gain);
    gain.connect(this.masterFilter);
    osc.start(time);
    osc.stop(time + 0.36);
  }
}
