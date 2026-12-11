/**
 * Procedural Web Audio API sound engine.
 * Properly defers AudioContext creation/resume until a valid user gesture
 * so browsers never emit autoplay policy warnings and audio works reliably
 * across menus, ambient drones, weapons, and zombie SFX.
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.ambientGain = null;
    this.noiseBuffer = null;
    this.ambientNode = null;
    this.pendingAmbient = false;
    this.statusListeners = new Set();
    this.volumes = {
      master: 0.75,
      sfx: 0.85,
      ambient: 0.45
    };

    if (typeof window !== 'undefined') {
      this._installGestureUnlock();
    }
  }

  _installGestureUnlock() {
    const onGesture = () => {
      this.unlockFromGesture();
      if (this.ctx && this.ctx.state === 'running') {
        window.removeEventListener('pointerdown', onGesture, true);
        window.removeEventListener('touchstart', onGesture, true);
        window.removeEventListener('keydown', onGesture, true);
        window.removeEventListener('click', onGesture, true);
      }
    };

    window.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', onGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onGesture, { capture: true, passive: true });
    window.addEventListener('click', onGesture, { capture: true, passive: true });
  }

  isReady() {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  subscribeStatus(listener) {
    this.statusListeners.add(listener);
    listener(this.isReady());
    return () => this.statusListeners.delete(listener);
  }

  _notifyStatus() {
    const ready = this.isReady();
    for (const fn of this.statusListeners) {
      fn(ready);
    }
  }

  _initGraph() {
    if (this.ctx || typeof window === 'undefined') return this.ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.ambientGain = this.ctx.createGain();

    this.masterGain.gain.value = this.volumes.master;
    this.sfxGain.gain.value = this.volumes.sfx;
    this.ambientGain.gain.value = this.volumes.ambient;

    this.sfxGain.connect(this.masterGain);
    this.ambientGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    this.noiseBuffer = this.createNoiseBuffer(1.2);
    this.ctx.addEventListener?.('statechange', () => {
      this._notifyStatus();
      if (this.ctx?.state === 'running' && this.pendingAmbient && !this.ambientNode) {
        this._startAmbientNodes();
      }
    });

    return this.ctx;
  }

  /**
   * Call only from a valid user gesture (click, pointerdown, touchstart, keydown).
   */
  unlockFromGesture() {
    const ctx = this._initGraph();
    if (!ctx) return null;

    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          this._notifyStatus();
          if (this.pendingAmbient && !this.ambientNode) {
            this._startAmbientNodes();
          }
        })
        .catch(() => {});
    } else if (ctx.state === 'running') {
      this._notifyStatus();
      if (this.pendingAmbient && !this.ambientNode) {
        this._startAmbientNodes();
      }
    }
    return ctx;
  }

  /**
   * Safe helper for gameplay sounds: returns active running context or null if still locked.
   */
  ensureContext() {
    if (!this.ctx) {
      // Only create/resume if browser already has active user activation
      if (typeof navigator !== 'undefined' && navigator.userActivation?.isActive) {
        return this.unlockFromGesture();
      }
      return null;
    }
    if (this.ctx.state === 'suspended') {
      if (typeof navigator !== 'undefined' && navigator.userActivation?.isActive) {
        this.ctx.resume().then(() => this._notifyStatus()).catch(() => {});
      }
      return null;
    }
    return this.ctx;
  }

  createNoiseBuffer(seconds) {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  setVolumes({ masterVolume, sfxVolume, ambientVolume }) {
    if (typeof masterVolume === 'number') this.volumes.master = masterVolume;
    if (typeof sfxVolume === 'number') this.volumes.sfx = sfxVolume;
    if (typeof ambientVolume === 'number') this.volumes.ambient = ambientVolume;
    if (this.ctx && this.ctx.state === 'running') {
      const t = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(this.volumes.master, t, 0.04);
      this.sfxGain.gain.setTargetAtTime(this.volumes.sfx, t, 0.04);
      this.ambientGain.gain.setTargetAtTime(this.volumes.ambient, t, 0.04);
    }
  }

  playShot(weaponId = 'pistol') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const profiles = {
      pistol: { freq: 170, endFreq: 48, noiseDur: 0.14, filterHz: 2400, gain: 0.55 },
      shotgun: { freq: 115, endFreq: 28, noiseDur: 0.34, filterHz: 1750, gain: 0.85 },
      rifle: { freq: 145, endFreq: 42, noiseDur: 0.16, filterHz: 2900, gain: 0.52 },
      smg: { freq: 210, endFreq: 65, noiseDur: 0.1, filterHz: 3400, gain: 0.42 },
      magnum: { freq: 130, endFreq: 30, noiseDur: 0.38, filterHz: 2100, gain: 0.9 }
    };
    const p = profiles[weaponId] || profiles.pistol;

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(p.freq, t);
    osc.frequency.exponentialRampToValueAtTime(p.endFreq, t + 0.11);
    oscGain.gain.setValueAtTime(p.gain, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(oscGain).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.14);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(p.filterHz, t);
    filter.frequency.exponentialRampToValueAtTime(420, t + p.noiseDur);
    filter.Q.value = 0.85;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(p.gain * 0.95, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + p.noiseDur);

    noise.connect(filter).connect(noiseGain).connect(this.sfxGain);
    noise.start(t);
    noise.stop(t + p.noiseDur);
  }

  playEmptyClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(900, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.03);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    osc.connect(gain).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.045);
  }

  playReload() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [0, 0.24, 0.56].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const base = idx === 2 ? 780 : 480 + idx * 110;
      osc.frequency.setValueAtTime(base, t + offset);
      osc.frequency.exponentialRampToValueAtTime(base * 0.55, t + offset + 0.06);
      gain.gain.setValueAtTime(0.18, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.07);
      osc.connect(gain).connect(this.sfxGain);
      osc.start(t + offset);
      osc.stop(t + offset + 0.08);
    });
  }

  playSwitchWeapon() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.08);
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  playHitMarker(headshot = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(headshot ? 1550 : 920, t);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 2100 : 540, t + 0.055);
    gain.gain.setValueAtTime(headshot ? 0.3 : 0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    osc.connect(gain).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  playZombieGroan(isBoss = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    const startHz = isBoss ? 68 : 95 + Math.random() * 45;
    osc.frequency.setValueAtTime(startHz, t);
    osc.frequency.linearRampToValueAtTime(startHz * 0.72, t + 0.45);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isBoss ? 340 : 480, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(isBoss ? 0.28 : 0.14, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    osc.connect(filter).connect(gain).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.52);
  }

  playPlayerHurt() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.22);
    gain.gain.setValueAtTime(0.42, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(gain).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  playExplosion() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(24, t + 0.48);
    oscGain.gain.setValueAtTime(0.9, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
    osc.connect(oscGain).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.55);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, t);
    filter.frequency.exponentialRampToValueAtTime(140, t + 0.55);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.75, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
    noise.connect(filter).connect(nGain).connect(this.sfxGain);
    noise.start(t);
    noise.stop(t + 0.6);
  }

  playUiSelect() {
    this.playRetroMenuConfirm();
  }

  playRadioChirp() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [1320, 1760].forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, t + idx * 0.045);
      gain.gain.setValueAtTime(0.08, t + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.045 + 0.05);
      osc.connect(gain).connect(this.sfxGain);
      osc.start(t + idx * 0.045);
      osc.stop(t + idx * 0.045 + 0.055);
    });
  }

  playIntelPickup() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [660, 880, 1320].forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, t + idx * 0.055);
      gain.gain.setValueAtTime(0.14, t + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.055 + 0.14);
      osc.connect(gain).connect(this.sfxGain);
      osc.start(t + idx * 0.055);
      osc.stop(t + idx * 0.055 + 0.15);
    });
  }

  playRetroMenuMove() {
    // Never create AudioContext on hover before a user gesture
    if (!this.isReady()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(760, t + 0.032);
    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.038);
    osc.connect(gain).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.042);
  }

  playRetroMenuConfirm() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    [185, 370].forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(hz, t);
      osc.frequency.exponentialRampToValueAtTime(hz * 0.96, t + 0.28);
      gain.gain.setValueAtTime(idx === 0 ? 0.18 : 0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(gain).connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }

  startAmbientDrone() {
    this.pendingAmbient = true;
    const ctx = this.ensureContext();
    if (!ctx || this.ambientNode) return;
    this._startAmbientNodes();
  }

  _startAmbientNodes() {
    if (!this.ctx || this.ctx.state !== 'running' || this.ambientNode) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.value = 46;
    osc2.frequency.value = 69.5;
    filter.type = 'lowpass';
    filter.frequency.value = 145;
    gain.gain.value = 0.16;
    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain).connect(this.ambientGain);
    osc1.start();
    osc2.start();
    this.ambientNode = { osc1, osc2, gain };
  }

  stopAmbientDrone() {
    this.pendingAmbient = false;
    if (!this.ambientNode) return;
    try {
      this.ambientNode.osc1.stop();
      this.ambientNode.osc2.stop();
    } catch {
      // ignore
    }
    this.ambientNode = null;
  }
}

export const soundEngine = new SoundEngine();
