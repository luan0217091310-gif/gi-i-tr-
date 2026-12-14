import { describe, expect, it } from 'vitest';
import { ALL_BETS, coupFromSequence, parseBCards, settleBets } from '../../src/baccarat/engine';
import { BET_GUIDES, edgeFor, runAndCacheEdgeSim } from '../../src/baccarat/explain/betInfo';
import { explainCoup } from '../../src/baccarat/explain/explainCoup';

describe('Giải thích ván & Lợi thế nhà cái (B5)', () => {
  it('giải thích đúng Natural 2 lá', () => {
    const c = coupFromSequence(parseBCards('4S 3D 5H 4C'));
    const s = settleBets({ player: 10_000 }, c, 'commission');
    const exp = explainCoup(c, 'commission', s);
    expect(exp.headline).toContain('bài tự nhiên');
    expect(exp.highlightCell).toBeNull();
    expect(exp.steps.some((l) => l.includes('Natural'))).toBe(true);
    expect(exp.betNotes[0]).toContain('thắng');
  });

  it('giải thích đúng khi Con rút lá thứ 3 và Cái rút theo bảng', () => {
    // P: 2,2 → 4 rút 5 → 9 · B: K,K → 0 rút 10 → 0
    const c = coupFromSequence(parseBCards('2S KD 2H KC 5S 10H'));
    const exp = explainCoup(c, 'commission');
    expect(exp.highlightCell).toEqual({ b2: 0, x: 5 });
    expect(exp.steps.some((l) => l.includes('rút lá thứ 3'))).toBe(true);
    expect(exp.steps.some((l) => l.includes('0–2 điểm luôn rút'))).toBe(true);
  });

  it('giải thích đúng bàn không hoa hồng Cái thắng 6 điểm', () => {
    const c = coupFromSequence(parseBCards('KS 3D 3H KC 2S 3H'));
    const s = settleBets({ banker: 10_000, super6: 5_000 }, c, 'noCommission');
    const exp = explainCoup(c, 'noCommission', s);
    expect(exp.betNotes.some((l) => l.includes('0,5:1'))).toBe(true);
    expect(exp.steps.some((l) => l.includes('Super 6'))).toBe(true);
  });

  it('có đủ thông tin 12 cửa và lợi thế nhà cái dương', () => {
    for (const b of ALL_BETS) {
      expect(BET_GUIDES[b].condition.length).toBeGreaterThan(5);
      expect(edgeFor(b, 'commission', null)).toBeGreaterThan(0);
    }
    expect(edgeFor('banker', 'noCommission', null)).toBeGreaterThan(edgeFor('banker', 'commission', null));
  });

  it('mô phỏng nhỏ tính ra lợi thế hợp lý', () => {
    const report = runAndCacheEdgeSim(10_000, 777);
    expect(report.coups).toBe(10_000);
    expect(report.edges.tie).toBeGreaterThan(0.05);
    expect(report.edges.banker).toBeGreaterThan(-0.02);
  });
});
