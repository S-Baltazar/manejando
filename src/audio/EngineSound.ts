/**
 * Motor de audio procedimental Web Audio API:
 * - Motor 4 cilindros 2.3L (ralentí, aceleración, corte de RPM, escape)
 * - Rodadura sobre asfalto o ripio + chirrido de neumáticos
 * - Bocina bitono, click de luces, cambio de marcha, choque y carga de nafta YPF
 * - Radio FM Rutera (acordes ambientales suaves)
 */
class TaunusEngineSound {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private oscPrimary: OscillatorNode | null = null;
  private oscHarmonic: OscillatorNode | null = null;
  private oscExhaust: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private roadFilter: BiquadFilterNode | null = null;
  private roadGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;
  private hornOsc1: OscillatorNode | null = null;
  private hornOsc2: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;
  private radioGain: GainNode | null = null;
  private radioInterval: ReturnType<typeof setInterval> | null = null;
  private radioActive = false;
  private chordStep = 0;
  private initialized = false;

  init() {
    if (this.initialized) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.28;
      this.masterGain.connect(this.ctx.destination);

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 220;
      this.engineFilter.Q.value = 1.8;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.22;

      this.oscPrimary = this.ctx.createOscillator();
      this.oscPrimary.type = 'sawtooth';
      this.oscPrimary.frequency.value = 28;

      this.oscHarmonic = this.ctx.createOscillator();
      this.oscHarmonic.type = 'triangle';
      this.oscHarmonic.frequency.value = 56;

      this.oscExhaust = this.ctx.createOscillator();
      this.oscExhaust.type = 'sine';
      this.oscExhaust.frequency.value = 42;

      this.oscPrimary.connect(this.engineFilter);
      this.oscHarmonic.connect(this.engineFilter);
      this.oscExhaust.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.oscPrimary.start();
      this.oscHarmonic.start();
      this.oscExhaust.start();

      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const roadSrc = this.ctx.createBufferSource();
      roadSrc.buffer = noiseBuffer;
      roadSrc.loop = true;
      this.roadFilter = this.ctx.createBiquadFilter();
      this.roadFilter.type = 'bandpass';
      this.roadFilter.frequency.value = 280;
      this.roadFilter.Q.value = 0.8;
      this.roadGain = this.ctx.createGain();
      this.roadGain.gain.value = 0;
      roadSrc.connect(this.roadFilter);
      this.roadFilter.connect(this.roadGain);
      this.roadGain.connect(this.masterGain);
      roadSrc.start();

      const screechSrc = this.ctx.createBufferSource();
      screechSrc.buffer = noiseBuffer;
      screechSrc.loop = true;
      this.screechFilter = this.ctx.createBiquadFilter();
      this.screechFilter.type = 'bandpass';
      this.screechFilter.frequency.value = 1220;
      this.screechFilter.Q.value = 5.0;
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;
      screechSrc.connect(this.screechFilter);
      this.screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.masterGain);
      screechSrc.start();

      this.hornGain = this.ctx.createGain();
      this.hornGain.gain.value = 0;
      this.hornOsc1 = this.ctx.createOscillator();
      this.hornOsc1.type = 'sawtooth';
      this.hornOsc1.frequency.value = 392;
      this.hornOsc2 = this.ctx.createOscillator();
      this.hornOsc2.type = 'sawtooth';
      this.hornOsc2.frequency.value = 493.88;
      const hornFilter = this.ctx.createBiquadFilter();
      hornFilter.type = 'lowpass';
      hornFilter.frequency.value = 1400;
      this.hornOsc1.connect(hornFilter);
      this.hornOsc2.connect(hornFilter);
      hornFilter.connect(this.hornGain);
      this.hornGain.connect(this.masterGain);
      this.hornOsc1.start();
      this.hornOsc2.start();

      this.radioGain = this.ctx.createGain();
      this.radioGain.gain.value = 0.14;
      this.radioGain.connect(this.masterGain);

      this.initialized = true;
    } catch {
      this.initialized = false;
    }
  }

  resume() {
    try {
      if (!this.initialized) this.init();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      // noop
    }
  }

  setHorn(active: boolean) {
    if (!this.initialized || !this.ctx || !this.hornGain) return;
    try {
      this.hornGain.gain.setTargetAtTime(active ? 0.28 : 0, this.ctx.currentTime, 0.02);
    } catch {
      // noop
    }
  }

  playGearShift() {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.07);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.09);
    } catch {
      // noop
    }
  }

  playLightClick() {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(920, now);
      g.gain.setValueAtTime(0.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.035);
    } catch {
      // noop
    }
  }

  playCollision(intensity = 1) {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.22);
      g.gain.setValueAtTime(Math.min(0.45, 0.22 * intensity), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.26);
    } catch {
      // noop
    }
  }

  playRefuelChime() {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    try {
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.08);
        g.gain.setValueAtTime(0.12, now + i * 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.22);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now + i * 0.08);
        osc.stop(now + i * 0.08 + 0.24);
      });
    } catch {
      // noop
    }
  }

  setRadio(active: boolean) {
    this.radioActive = active;
    if (!active) {
      if (this.radioInterval) {
        clearInterval(this.radioInterval);
        this.radioInterval = null;
      }
      return;
    }
    this.resume();
    if (this.radioInterval) return;

    const chords = [
      [220, 261.63, 329.63], // Am
      [174.61, 220, 261.63], // F
      [196, 246.94, 293.66], // G
      [164.81, 196, 246.94], // Em
    ];

    const playNextChord = () => {
      if (!this.radioActive || !this.ctx || !this.radioGain) return;
      try {
        const now = this.ctx.currentTime;
        const chord = chords[this.chordStep % chords.length];
        this.chordStep++;
        chord.forEach((freq) => {
          if (!this.ctx || !this.radioGain) return;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now);
          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime(0.12, now + 0.25);
          g.gain.exponentialRampToValueAtTime(0.001, now + 1.85);
          osc.connect(g);
          g.connect(this.radioGain);
          osc.start(now);
          osc.stop(now + 1.9);
        });
      } catch {
        // noop
      }
    };

    playNextChord();
    this.radioInterval = setInterval(playNextChord, 1800);
  }

  update(params: {
    rpm: number;
    speedKmh: number;
    isDrifting: boolean;
    offRoad: boolean;
    muted: boolean;
    throttle: boolean;
    timeSec: number;
    paused: boolean;
  }) {
    if (!this.initialized || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      this.masterGain?.gain.setTargetAtTime(params.muted || params.paused ? 0 : 0.28, now, 0.05);

      const firingFreq = Math.max(26, (params.rpm / 60) * 2);
      const revLimiterCut = params.rpm > 5900 && Math.sin(params.timeSec * 65) > 0 ? 0.35 : 1.0;

      this.oscPrimary?.frequency.setTargetAtTime(firingFreq, now, 0.03);
      this.oscHarmonic?.frequency.setTargetAtTime(firingFreq * 2.0, now, 0.03);
      this.oscExhaust?.frequency.setTargetAtTime(firingFreq * 0.5, now, 0.03);

      const load = params.throttle ? 1.0 : 0.45;
      const filterFreq = 140 + ((params.rpm - 800) / 5500) * 950 * load;
      this.engineFilter?.frequency.setTargetAtTime(filterFreq, now, 0.04);
      this.engineGain?.gain.setTargetAtTime(
        (0.14 + ((params.rpm - 800) / 5500) * 0.22) * revLimiterCut,
        now,
        0.02
      );

      const speedNorm = Math.min(1, params.speedKmh / 150);
      if (params.offRoad && params.speedKmh > 6) {
        this.roadFilter?.frequency.setTargetAtTime(210 + speedNorm * 280, now, 0.05);
        this.roadGain?.gain.setTargetAtTime(0.18 + speedNorm * 0.25, now, 0.05);
      } else {
        this.roadFilter?.frequency.setTargetAtTime(340 + speedNorm * 500, now, 0.06);
        this.roadGain?.gain.setTargetAtTime(speedNorm * 0.22, now, 0.06);
      }

      if (params.isDrifting && params.speedKmh > 18) {
        this.screechGain?.gain.setTargetAtTime(0.2, now, 0.03);
      } else {
        this.screechGain?.gain.setTargetAtTime(0, now, 0.05);
      }
    } catch {
      // noop
    }
  }
}

export const engineAudio = new TaunusEngineSound();
