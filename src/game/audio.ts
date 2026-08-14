/** audio.ts —— Web Audio API 合成的像素提示音（无外部素材） */

let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(m: boolean): void {
  muted = m;
}

export function isMuted(): boolean {
  return muted;
}

function ensureCtx(): AudioContext | null {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function beep(freq: number, dur: number, type: OscillatorType, gainVal: number, delay = 0): void {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(gainVal, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  click(): void {
    beep(660, 0.06, 'square', 0.04);
  },
  select(): void {
    beep(440, 0.05, 'square', 0.035);
    beep(880, 0.06, 'square', 0.03, 0.05);
  },
  run(): void {
    beep(220, 0.1, 'sawtooth', 0.05);
    beep(330, 0.1, 'sawtooth', 0.045, 0.09);
    beep(440, 0.14, 'sawtooth', 0.04, 0.18);
  },
  tick(): void {
    beep(980, 0.03, 'square', 0.02);
  },
  warn(): void {
    beep(300, 0.12, 'square', 0.05);
    beep(240, 0.14, 'square', 0.05, 0.12);
  },
  success(): void {
    beep(523, 0.09, 'square', 0.05);
    beep(659, 0.09, 'square', 0.05, 0.09);
    beep(784, 0.12, 'square', 0.05, 0.18);
    beep(1046, 0.2, 'square', 0.045, 0.27);
  },
  fail(): void {
    beep(392, 0.12, 'square', 0.05);
    beep(311, 0.12, 'square', 0.05, 0.12);
    beep(233, 0.24, 'square', 0.05, 0.24);
  },
};
