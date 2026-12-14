import { expect } from 'vitest';
import type { BotLevel, Personality } from '../../src/ai/types';
import { type PlayerCount, mulberry32 } from '../../src/engine';
import { playGame } from '../../scripts/selfplay';

const LEVELS: BotLevel[] = ['novice', 'medium', 'hard'];
const PERS: Personality[] = ['cautious', 'balanced', 'aggressive'];

/** Chạy `count` ván bot tự đấu với seed ngẫu nhiên; mọi nước đều đi qua applyMove (sai luật sẽ ném lỗi). */
export function runSelfPlayBatch(seed: number, count: number): void {
  const rng = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const n = (2 + Math.floor(rng() * 3)) as PlayerCount;
    const profiles = Array.from({ length: n }, () => ({
      level: LEVELS[Math.floor(rng() * LEVELS.length)],
      personality: PERS[Math.floor(rng() * PERS.length)],
    }));
    const s = playGame({
      seed: Math.floor(rng() * 2 ** 31),
      profiles,
      rules: { endMode: rng() < 0.7 ? 'ranking' : 'count', direction: rng() < 0.8 ? 'cw' : 'ccw' },
      isFirstGame: rng() < 0.5,
      previousWinner: Math.floor(rng() * n),
    });
    expect(s.phase).toBe('ended');
    const r = s.result;
    if (!r) throw new Error('Thiếu kết quả');
    const sum = r.totals.reduce((a, b) => a + b, 0);
    if (Math.abs(sum) > 1e-6) throw new Error(`Tổng vàng khác 0 ở ván ${i}`);
  }
}
