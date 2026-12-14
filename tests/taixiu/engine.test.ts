import { describe, expect, it } from 'vitest';
import { computeVipPoints, getVipTier } from '../../src/shared/vip';
import { evaluateDice, settleTaiXiu, validateTaiXiuBets } from '../../src/taixiu/engine/taixiu';

describe('Engine Tài Xỉu (3 xúc xắc)', () => {
  it('tính đúng Tài (11–17), Xỉu (4–10) và Bão (bộ ba đồng nhất)', () => {
    const tai = evaluateDice([4, 5, 6]);
    expect(tai.total).toBe(15);
    expect(tai.outcome).toBe('tai');
    expect(tai.isTriple).toBe(false);

    const xiu = evaluateDice([1, 2, 4]);
    expect(xiu.total).toBe(7);
    expect(xiu.outcome).toBe('xiu');

    const triple = evaluateDice([3, 3, 3]);
    expect(triple.total).toBe(9);
    expect(triple.isTriple).toBe(true);
    expect(triple.outcome).toBe('triple');
  });

  it('trả thưởng chuẩn cho Tài/Xỉu, Bão 30:1, Tổng điểm và Mặt xúc xắc 1:1/2:1/3:1', () => {
    const r1 = evaluateDice([4, 4, 6]); // Tổng 14 (Tài, Chẵn, hai mặt 4)
    const s1 = settleTaiXiu({ tai: 10_000, even: 10_000, total14: 5_000, single4: 10_000, anyTriple: 5_000 }, r1);
    // tai: +10k, even: +10k, total14 (12:1): +60k, single4 (2 mặt = 2:1): +20k, anyTriple: -5k => net = +95k
    expect(s1.net).toBe(95_000);

    // Khi ra Bão (4-4-4 = 12): Tài/Xỉu/Chẵn/Lẻ thua, Bão thắng 30:1, mặt 4 thắng 3:1
    const r2 = evaluateDice([4, 4, 4]);
    const s2 = settleTaiXiu({ tai: 10_000, anyTriple: 5_000, single4: 10_000 }, r2);
    // tai: -10k, anyTriple: +150k, single4: +30k => net = +170k
    expect(s2.net).toBe(170_000);
  });

  it('chặn đặt đồng thời Tài & Xỉu, Chẵn & Lẻ hoặc vượt số vàng', () => {
    expect(validateTaiXiuBets({ tai: 10_000, xiu: 10_000 }, 100_000)).toBeTruthy();
    expect(validateTaiXiuBets({ even: 10_000, odd: 10_000 }, 100_000)).toBeTruthy();
    expect(validateTaiXiuBets({ tai: 150_000 }, 100_000)).toBeTruthy();
    expect(validateTaiXiuBets({ tai: 50_000, even: 20_000 }, 100_000)).toBeNull();
  });

  it('tính cấp VIP và tiến độ lên hạng chính xác', () => {
    const p0 = computeVipPoints({ wins: 0, games: 0, netProfit: 0, lessonsDone: 0, puzzlesSolved: 0 });
    expect(getVipTier(p0).current.level).toBe(1);

    const pHigh = computeVipPoints({ wins: 80, games: 160, netProfit: 20_000_000, lessonsDone: 10, puzzlesSolved: 16 });
    expect(getVipTier(pHigh).current.level).toBe(7);
  });
});
