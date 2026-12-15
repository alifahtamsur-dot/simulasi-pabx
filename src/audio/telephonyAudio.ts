// Web Audio API Telephony Synthesizer (ITU-T DTMF, Dial Tone, Ringback, Busy, Ring, IVR Prompt)

const DTMF_FREQS: Record<string, [number, number]> = {
  '1': [697, 1209],
  '2': [697, 1336],
  '3': [697, 1477],
  '4': [770, 1209],
  '5': [770, 1336],
  '6': [770, 1477],
  '7': [852, 1209],
  '8': [852, 1336],
  '9': [852, 1477],
  '*': [941, 1209],
  '0': [941, 1336],
  '#': [941, 1477],
};

class TelephonyAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private activeOscillators: OscillatorNode[] = [];
  private activeTimer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(mute: boolean) {
    this.muted = mute;
    if (mute) {
      this.stopContinuousTone();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public stopContinuousTone() {
    if (this.activeTimer !== null) {
      window.clearInterval(this.activeTimer);
      this.activeTimer = null;
    }
    this.activeOscillators.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore already stopped oscillators
      }
    });
    this.activeOscillators = [];
  }

  public playDtmf(digit: string, durationMs = 130) {
    const freqs = DTMF_FREQS[digit];
    const ctx = this.ensureContext();
    if (!freqs || !ctx) return;

    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationMs / 1000);
    gain.connect(ctx.destination);

    freqs.forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + durationMs / 1000);
    });
  }

  public playDialTone() {
    this.stopContinuousTone();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.045, now);
    gain.connect(ctx.destination);

    [350, 440].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(gain);
      osc.start(now);
      this.activeOscillators.push(osc);
    });

    // Auto-fade dial tone after 6 seconds so it doesn't fatigue the user
    this.activeTimer = window.setTimeout(() => {
      this.stopContinuousTone();
    }, 6000);
  }

  public playRingback() {
    this.stopContinuousTone();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const burst = () => {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.setValueAtTime(0.04, now + 0.9);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
      gain.connect(this.ctx.destination);

      [440, 480].forEach((freq) => {
        const osc = this.ctx!.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.connect(gain);
        osc.start(now);
        osc.stop(now + 1.02);
      });
    };

    burst();
    this.activeTimer = window.setInterval(burst, 2400);
  }

  public playIncomingRing() {
    this.stopContinuousTone();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const chirp = () => {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      gain.connect(this.ctx.destination);

      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1174, now + 0.12);
      osc.frequency.setValueAtTime(880, now + 0.24);
      osc.frequency.setValueAtTime(1174, now + 0.36);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.66);
    };

    chirp();
    this.activeTimer = window.setInterval(chirp, 2000);
  }

  public playBusyTone() {
    this.stopContinuousTone();
    const ctx = this.ensureContext();
    if (!ctx) return;

    let count = 0;
    const beep = () => {
      if (this.muted || !this.ctx || count >= 6) {
        this.stopContinuousTone();
        return;
      }
      count++;
      const now = this.ctx.currentTime;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      gain.connect(this.ctx.destination);

      [480, 620].forEach((freq) => {
        const osc = this.ctx!.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.connect(gain);
        osc.start(now);
        osc.stop(now + 0.3);
      });
    };

    beep();
    this.activeTimer = window.setInterval(beep, 520);
  }

  public playConnectChime() {
    this.stopContinuousTone();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25];
    notes.forEach((freq, i) => {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.05, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.18);
      gain.connect(ctx.destination);

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      osc.connect(gain);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.19);
    });
  }

  public speakIvr(text: string) {
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'id-ID';
      utter.rate = 1.02;
      utter.volume = 0.7;
      window.speechSynthesis.speak(utter);
    } catch {
      // Speech synthesis optional fallback
    }
  }
}

export const telephonyAudio = new TelephonyAudioEngine();
