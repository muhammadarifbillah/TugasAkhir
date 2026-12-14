export type CueRole = "action" | "output";

export interface LorongAudio {
  isSupported(): boolean;
  isEnabled(): boolean;
  setEnabled(enabled: boolean): Promise<boolean>;
  setMotion(rush: number, paused: boolean): void;
  playHover(role: CueRole): void;
  playInspect(role: CueRole, opening: boolean): void;
  playStageCross(stage: number): void;
  playSimulate(role: CueRole): void;
  playSealUnlock(sealedCount: number): void;
  destroy(): void;
}

const STAGE_FREQS = [196.0, 220.0, 261.63, 293.66, 329.63, 392.0];

function getAudioContextConstructor(): (typeof AudioContext) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

export function createLorongAudio(): LorongAudio {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let filter: BiquadFilterNode | null = null;
  let droneGain: GainNode | null = null;
  let oscLow: OscillatorNode | null = null;
  let oscFifth: OscillatorNode | null = null;
  let enabled = false;
  let destroyed = false;
  let lastHoverMs = 0;

  function ensureGraph(): boolean {
    if (destroyed) return false;
    const Ctor = getAudioContextConstructor();
    if (!Ctor) return false;

    if (!ctx) {
      try {
        ctx = new Ctor();
        master = ctx.createGain();
        master.gain.value = 0.0001;
        master.connect(ctx.destination);

        filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 115;
        filter.Q.value = 1.2;
        filter.connect(master);

        droneGain = ctx.createGain();
        droneGain.gain.value = 0.035;
        droneGain.connect(filter);

        oscLow = ctx.createOscillator();
        oscLow.type = "sine";
        oscLow.frequency.value = 55;
        oscLow.connect(droneGain);
        oscLow.start();

        oscFifth = ctx.createOscillator();
        oscFifth.type = "triangle";
        oscFifth.frequency.value = 82.41;
        const fifthTrim = ctx.createGain();
        fifthTrim.gain.value = 0.28;
        oscFifth.connect(fifthTrim);
        fifthTrim.connect(droneGain);
        oscFifth.start();
      } catch {
        ctx = null;
        return false;
      }
    }
    return true;
  }

  function pingTone(freq: number, duration: number, peakGain: number, type: OscillatorType = "sine", delay = 0): void {
    if (!enabled || !ctx || !master || destroyed) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore transient Web Audio scheduling failures when tab is backgrounded.
    }
  }

  return {
    isSupported() {
      return getAudioContextConstructor() !== null;
    },
    isEnabled() {
      return enabled;
    },
    async setEnabled(next: boolean): Promise<boolean> {
      if (destroyed) return false;
      if (!next) {
        enabled = false;
        if (ctx && master) {
          master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.06);
        }
        return false;
      }
      if (!ensureGraph() || !ctx || !master) {
        enabled = false;
        return false;
      }
      if (ctx.state === "suspended") {
        try {
          await ctx.resume();
        } catch {
          enabled = false;
          return false;
        }
      }
      enabled = true;
      master.gain.setTargetAtTime(0.18, ctx.currentTime, 0.08);
      return true;
    },
    setMotion(rush: number, paused: boolean) {
      if (!enabled || !ctx || !filter || !droneGain || destroyed) return;
      const clampedRush = Math.max(0, Math.min(1, rush));
      const now = ctx.currentTime;
      const targetCutoff = paused ? 90 : 115 + clampedRush * 230;
      const targetDrone = paused ? 0.018 : 0.032 + clampedRush * 0.048;
      filter.frequency.setTargetAtTime(targetCutoff, now, 0.09);
      droneGain.gain.setTargetAtTime(targetDrone, now, 0.09);
    },
    playHover(role: CueRole) {
      if (!enabled || destroyed) return;
      const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
      if (nowMs - lastHoverMs < 95) return;
      lastHoverMs = nowMs;
      const base = role === "action" ? 784 : 659.25;
      pingTone(base, 0.11, 0.055, "sine");
    },
    playInspect(role: CueRole, opening: boolean) {
      if (!enabled || destroyed) return;
      if (opening) {
        const root = role === "action" ? 440 : 392;
        pingTone(root, 0.22, 0.09, "triangle", 0);
        pingTone(root * 1.5, 0.28, 0.065, "sine", 0.05);
      } else {
        const root = role === "action" ? 392 : 329.63;
        pingTone(root * 1.25, 0.15, 0.05, "sine", 0);
        pingTone(root, 0.18, 0.06, "sine", 0.04);
      }
    },
    playStageCross(stage: number) {
      if (!enabled || destroyed) return;
      const clamped = Math.max(0, Math.min(STAGE_FREQS.length - 1, stage));
      const freq = STAGE_FREQS[clamped] ?? 261.63;
      pingTone(freq, 0.34, 0.075, "triangle", 0);
      pingTone(freq * 2, 0.24, 0.03, "sine", 0.035);
    },
    playSimulate(role: CueRole) {
      if (!enabled || destroyed) return;
      const notes = role === "action" ? [440, 587.33, 784] : [392, 523.25, 659.25];
      notes.forEach((freq, i) => {
        pingTone(freq, 0.24, 0.07, i === 2 ? "triangle" : "sine", i * 0.045);
      });
    },
    playSealUnlock(sealedCount: number) {
      if (!enabled || destroyed) return;
      const idx = Math.max(0, Math.min(STAGE_FREQS.length - 1, sealedCount - 1));
      const root = STAGE_FREQS[idx] ?? 261.63;
      pingTone(root, 0.42, 0.085, "triangle", 0);
      pingTone(root * 1.25, 0.38, 0.06, "sine", 0.05);
      pingTone(root * 1.5, 0.44, 0.055, "sine", 0.1);
      if (sealedCount >= 5) {
        pingTone(root * 2, 0.56, 0.075, "triangle", 0.16);
      }
    },
    destroy() {
      destroyed = true;
      enabled = false;
      try {
        oscLow?.stop();
      } catch {
        // Already stopped
      }
      try {
        oscFifth?.stop();
      } catch {
        // Already stopped
      }
      if (ctx) {
        void ctx.close().catch(() => undefined);
        ctx = null;
      }
      master = null;
      filter = null;
      droneGain = null;
      oscLow = null;
      oscFifth = null;
    },
  };
}
