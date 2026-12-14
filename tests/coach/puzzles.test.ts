import { describe, expect, it } from 'vitest';
import puzzles from '../../src/coach/puzzles/puzzles.json';
import { type PuzzleDef, solvePuzzle } from '../../src/coach/puzzles/solver';

describe('Thế bài tàn cuộc (solver minimax)', () => {
  it('có ít nhất 15 thế bài, mỗi tay ≤ 6 lá, không trùng lá', () => {
    expect(puzzles.length).toBeGreaterThanOrEqual(15);
    for (const p of puzzles as PuzzleDef[]) {
      const all = [...(p.hands.me ?? []), ...(p.hands.left ?? []), ...(p.hands.top ?? []), ...(p.hands.right ?? []), ...(p.currentTrick?.cards ?? [])];
      expect(new Set(all).size).toBe(all.length);
      for (const h of Object.values(p.hands)) {
        expect((h ?? []).length).toBeLessThanOrEqual(6);
      }
    }
  });

  for (const p of puzzles as PuzzleDef[]) {
    it(`${p.id}: ${p.title} có lời giải chắc thắng và có nước sai`, () => {
      const res = solvePuzzle(p);
      expect(res.solvable).toBe(true);
      expect(res.winningMoves.length).toBeGreaterThanOrEqual(1);
      expect(res.losingMoves.length).toBeGreaterThanOrEqual(1);
      expect(res.solutionLine.length).toBeGreaterThanOrEqual(1);
    });
  }
});
