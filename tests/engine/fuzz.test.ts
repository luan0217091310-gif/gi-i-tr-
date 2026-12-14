import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RULES,
  type GameState,
  type PlayerCount,
  applyMove,
  legalMoves,
  mulberry32,
  newGame,
  timeoutMove,
  toPlayerView,
} from '../../src/engine';

/** Ván ngẫu nhiên: mỗi nước chọn ngẫu nhiên trong legalMoves; kiểm tra bất biến. */
function randomGame(seed: number, n: PlayerCount, endMode: 'ranking' | 'count', isFirstGame: boolean): GameState {
  const rng = mulberry32(seed ^ 0xabcdef);
  let s = newGame({ rules: { ...DEFAULT_RULES, numPlayers: n, endMode, pairSeqInterrupt: false }, seed, isFirstGame });
  let steps = 0;
  while (s.phase === 'playing') {
    const v = toPlayerView(s, s.turn);
    const moves = legalMoves(v);
    expect(moves.length).toBeGreaterThan(0);
    const move = rng() < 0.05 ? timeoutMove(s) : moves[Math.floor(rng() * moves.length)];
    s = applyMove(s, s.turn, move);
    const total = s.hands.reduce((a, h) => a + h.length, 0) + v.played.length;
    expect(total).toBeLessThanOrEqual(52);
    if (++steps > 2000) throw new Error('Ván bị treo');
  }
  return s;
}

describe('Fuzz: ván ngẫu nhiên đúng luật', () => {
  it('3.000 ván ngẫu nhiên (2–4 người, 2 chế độ): không lỗi, không treo, tổng vàng = 0', () => {
    const rng = mulberry32(2024);
    for (let i = 0; i < 3000; i++) {
      const n = (2 + Math.floor(rng() * 3)) as PlayerCount;
      const mode = rng() < 0.5 ? 'ranking' : 'count';
      const s = randomGame(Math.floor(rng() * 1e9), n, mode, rng() < 0.5);
      expect(s.phase).toBe('ended');
      const r = s.result;
      expect(r).not.toBeNull();
      if (!r) continue;
      const sum = r.totals.reduce((a, b) => a + b, 0);
      expect(Math.abs(sum)).toBeLessThan(1e-6);
      expect(new Set(r.ranking).size).toBe(n);
    }
  });
});
