import { Howl } from 'howler';
import { useSettings } from '../store/settingsStore';

export type SfxId = 'deal' | 'play' | 'pass' | 'chip' | 'chop' | 'win' | 'lose' | 'tick' | 'select' | 'slide' | 'flip' | 'winSoft' | 'loseSoft' | 'rattle';

const SR = 22_050;

function encodeWav(samples: Float32Array): string {
  const n = samples.length;
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const str = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
  };
  str(0, 'RIFF');
  v.setUint32(4, 36 + n * 2, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, SR, true);
  v.setUint32(28, SR * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, 'data');
  v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return `data:audio/wav;base64,${btoa(bin)}`;
}

function synth(durSec: number, fn: (t: number, i: number) => number): Float32Array {
  const n = Math.floor(SR * durSec);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = fn(i / SR, i);
  return out;
}

function noise(i: number): number {
  const x = Math.sin((i + 1) * 12.9898) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

function buildSfxSamples(id: SfxId): Float32Array {
  switch (id) {
    case 'select':
      return synth(0.045, (t) => Math.sin(2 * Math.PI * 680 * t) * Math.exp(-t * 90) * 0.25);
    case 'deal':
      return synth(0.08, (t, i) => (noise(i) * 0.45 + Math.sin(2 * Math.PI * 240 * t) * 0.25) * Math.exp(-t * 55) * 0.55);
    case 'play':
      return synth(0.11, (t, i) => (noise(i) * 0.35 + Math.sin(2 * Math.PI * 160 * Math.exp(-t * 12) * t) * 0.5) * Math.exp(-t * 36) * 0.65);
    case 'pass':
      return synth(0.12, (t) => Math.sin(2 * Math.PI * (340 - 150 * (t / 0.12)) * t) * Math.exp(-t * 25) * 0.3);
    case 'chip':
      return synth(0.09, (t) => (Math.sin(2 * Math.PI * 2350 * t) * 0.5 + Math.sin(2 * Math.PI * 3920 * t) * 0.35) * Math.exp(-t * 60) * 0.45);
    case 'chop':
      return synth(0.32, (t, i) => {
        const boom = Math.sin(2 * Math.PI * (140 * Math.exp(-t * 8) + 45) * t) * Math.exp(-t * 11) * 0.65;
        const slash = (Math.sin(2 * Math.PI * (900 + 600 * t) * t) * 0.3 + noise(i) * 0.25) * Math.exp(-t * 16);
        return (boom + slash) * 0.75;
      });
    case 'win': {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      return synth(0.55, (t) => {
        let sum = 0;
        notes.forEach((f, idx) => {
          const dt = t - idx * 0.09;
          if (dt >= 0) sum += Math.sin(2 * Math.PI * f * dt) * Math.exp(-dt * 7) * 0.3;
        });
        return sum;
      });
    }
    case 'lose': {
      const notes = [392.0, 329.63, 261.63];
      return synth(0.45, (t) => {
        let sum = 0;
        notes.forEach((f, idx) => {
          const dt = t - idx * 0.11;
          if (dt >= 0) sum += Math.sin(2 * Math.PI * f * dt) * Math.exp(-dt * 8) * 0.28;
        });
        return sum;
      });
    }
    case 'tick':
      return synth(0.04, (t) => Math.sin(2 * Math.PI * 1100 * t) * Math.exp(-t * 110) * 0.3);
    case 'slide': {
      // Lá bài trượt trên mặt khay: tiếng xoẹt mềm (nhiễu làm mượt) to dần rồi tắt.
      let lp = 0;
      return synth(0.2, (t, i) => {
        lp += (noise(i) - lp) * 0.18;
        const env = Math.sin(Math.PI * Math.min(1, t / 0.2)) * Math.exp(-t * 6);
        return lp * env * 0.9;
      });
    }
    case 'flip': {
      // Lật bài: một tiếng "phạch" ngắn, nhẹ.
      let lp = 0;
      return synth(0.09, (t, i) => {
        lp += (noise(i) - lp) * 0.35;
        return (lp * 0.8 + Math.sin(2 * Math.PI * 520 * t) * 0.15) * Math.exp(-t * 48) * 0.7;
      });
    }
    case 'rattle': {
      // Xúc xắc va vào thành bát: chuỗi tiếng "cạch" ngắn, cao độ hơi khác nhau.
      const hits = [0, 0.07, 0.15, 0.21, 0.3, 0.36, 0.45, 0.52];
      return synth(0.6, (t, i) => {
        let sum = 0;
        hits.forEach((at, k) => {
          const dt = t - at;
          if (dt >= 0 && dt < 0.05) sum += (Math.sin(2 * Math.PI * (1800 + k * 140) * dt) * 0.5 + noise(i) * 0.35) * Math.exp(-dt * 120);
        });
        return sum * 0.5;
      });
    }
    case 'winSoft': {
      // Thắng: hai nốt chuông trong (Mi – Si), vào êm, ngân ngắn, không chói.
      const notes: [number, number][] = [
        [659.25, 0],
        [987.77, 0.12],
      ];
      return synth(0.9, (t) => {
        let sum = 0;
        for (const [f, at] of notes) {
          const dt = t - at;
          if (dt < 0) continue;
          const attack = Math.min(1, dt / 0.012);
          sum += (Math.sin(2 * Math.PI * f * dt) + 0.25 * Math.sin(2 * Math.PI * f * 2 * dt)) * attack * Math.exp(-dt * 4.2) * 0.22;
        }
        return sum;
      });
    }
    case 'loseSoft': {
      // Thua: hai nốt trầm đi xuống (Son – Mi), rất nhỏ, như một tiếng thở ra.
      const notes: [number, number][] = [
        [392.0, 0],
        [329.63, 0.16],
      ];
      return synth(0.75, (t) => {
        let sum = 0;
        for (const [f, at] of notes) {
          const dt = t - at;
          if (dt < 0) continue;
          const attack = Math.min(1, dt / 0.04);
          sum += Math.sin(2 * Math.PI * f * dt) * attack * Math.exp(-dt * 5.5) * 0.16;
        }
        return sum;
      });
    }
  }
}

const cache: Partial<Record<SfxId, Howl>> = {};
const baseVolume = (id: SfxId) => (id === 'win' || id === 'chop' ? 0.55 : id === 'winSoft' ? 0.4 : id === 'loseSoft' ? 0.3 : 0.45);
/** Âm lượng chung theo cài đặt (0–1), cong nhẹ để thanh trượt nghe đều tai hơn. */
export const masterVolume = () => {
  const v = Math.max(0, Math.min(100, useSettings.getState().volume ?? 70)) / 100;
  return v * v;
};
const canAudio = () => typeof window !== 'undefined' && typeof btoa === 'function';

function getHowl(id: SfxId): Howl | null {
  if (!canAudio()) return null;
  if (!cache[id]) {
    try {
      cache[id] = new Howl({ src: [encodeWav(buildSfxSamples(id))], volume: baseVolume(id) });
    } catch {
      return null;
    }
  }
  return cache[id] ?? null;
}

/** Phát hiệu ứng âm thanh (Howler + WAV tạo bằng code). */
export function playSfx(id: SfxId): void {
  if (!useSettings.getState().sound) return;
  try {
    const h = getHowl(id);
    if (!h) return;
    h.volume(baseVolume(id) * masterVolume() * 1.6);
    h.play();
  } catch {
    /* bỏ qua lỗi autoplay trình duyệt */
  }
}

/** Rung nhẹ thiết bị nếu cài đặt cho phép. */
export function vibrate(pattern: number | number[]): void {
  const s = useSettings.getState();
  if (!s.vibrate || s.reducedMotion) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    /* bỏ qua */
  }
}

// --- Nhạc nền nhẹ bằng Web Audio API ---
let ctx: AudioContext | null = null;
let musicTimer: ReturnType<typeof setInterval> | null = null;
let musicActive = false;
let chordStep = 0;
const CHORDS = [
  [261.63, 329.63, 392.0, 493.88], // Cmaj7
  [220.0, 261.63, 329.63, 392.0], // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [196.0, 246.94, 293.66, 349.23], // G7
];

function playWarmChord() {
  if (!ctx || ctx.state !== 'running') return;
  const notes = CHORDS[chordStep % CHORDS.length];
  chordStep++;
  const now = ctx.currentTime;
  for (const freq of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, 0.015 * masterVolume() * 1.6), now + 0.6);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 3.5);
  }
}

export function syncMusic(): void {
  if (typeof window === 'undefined') return;
  const want = useSettings.getState().music;
  if (want && !musicActive) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    musicActive = true;
    playWarmChord();
    musicTimer = setInterval(playWarmChord, 3200);
  } else if (!want && musicActive) {
    musicActive = false;
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = null;
    if (ctx && ctx.state === 'running') void ctx.suspend();
  }
}

if (typeof window !== 'undefined') {
  useSettings.subscribe((s, prev) => {
    if (s.music !== prev.music) syncMusic();
  });
  const unlock = () => {
    if (useSettings.getState().music) syncMusic();
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
}
