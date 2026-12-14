import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RULES,
  type GameState,
  type Move,
  PASS,
  applyMove,
  computeThoi,
  createCustomState,
} from '../../src/engine';
import { C } from '../helpers';

const P = (s: string): Move => ({ type: 'play', cards: C(s) });

function custom(hands: string[], turn = 0, opts: { endMode?: 'ranking' | 'count'; hasPlayed?: boolean[] } = {}): GameState {
  return createCustomState({
    // Kịch bản viết theo thứ tự 0→1→2→3 nên ghim chiều kim đồng hồ.
    rules: { ...DEFAULT_RULES, direction: 'cw', numPlayers: hands.length as 2 | 3 | 4, endMode: opts.endMode ?? 'ranking' },
    hands: hands.map(C),
    turn,
    hasPlayed: opts.hasPlayed,
  });
}

describe('Tiền chặt (vàng, đơn vị B)', () => {
  it('chặt heo đỏ bằng 3 đôi thông: trả ngay 1B', () => {
    let s = custom(['2H 9S', '4S 4C 5D 5H 6S 6C 9C', 'KS', 'QS']);
    s = applyMove(s, 0, P('2H'));
    s = applyMove(s, 1, P('4S 4C 5D 5H 6S 6C'));
    expect(s.coinEvents).toEqual([expect.objectContaining({ kind: 'chop', from: 0, to: 1, amount: 1 })]);
    expect(s.trick.plays[1].chop).toBe(true);
  });

  it('chặt heo đen 0,5B; đôi heo = tổng 2 lá', () => {
    let s = custom(['2S 9S', '7S 7C 7D 7H 9C', 'KS', 'QS']);
    s = applyMove(s, 0, P('2S'));
    s = applyMove(s, 1, P('7S 7C 7D 7H'));
    expect(s.coinEvents[0].amount).toBe(0.5);

    let t = custom(['2S 2H 9S', '7S 7C 7D 7H 9C', 'KS', 'QS']);
    t = applyMove(t, 0, P('2S 2H'));
    t = applyMove(t, 1, P('7S 7C 7D 7H'));
    expect(t.coinEvents[0].amount).toBe(1.5);
  });

  it('chặt chồng: cộng dồn, người bị chặt sau cùng chịu toàn bộ', () => {
    let s = custom(['2H 9S', '4S 4C 5D 5H 6S 6C 9C', '8S 8C 8D 8H 10S', 'QS']);
    s = applyMove(s, 0, P('2H'));
    s = applyMove(s, 1, P('4S 4C 5D 5H 6S 6C'));
    s = applyMove(s, 2, P('8S 8C 8D 8H'));
    const net = [0, 0, 0, 0];
    for (const e of s.coinEvents) {
      net[e.from] -= e.amount;
      net[e.to] += e.amount;
    }
    // heo đỏ 1B + 3 đôi thông 1,5B = 2,5B, P1 chịu toàn bộ, P0 được hoàn
    expect(net).toEqual([0, -2.5, 2.5, 0]);
    expect(s.coinEvents.map((e) => e.kind)).toEqual(['chop', 'refund', 'chop']);
  });

  it('heo đè heo không tính tiền', () => {
    let s = custom(['2S 9S', '2H 9C', 'KS', 'QS']);
    s = applyMove(s, 0, P('2S'));
    s = applyMove(s, 1, P('2H'));
    expect(s.coinEvents).toEqual([]);
  });
});

describe('Kết thúc ván — Xếp hạng', () => {
  it('2 người: Nhất +1B, Bét −1B, Bét bị thối heo', () => {
    let s = custom(['3S', '2H 2S 4C']);
    s = applyMove(s, 0, P('3S'));
    expect(s.phase).toBe('ended');
    const r = s.result;
    expect(r?.ranking).toEqual([0, 1]);
    // thối: 2♥ 1B + 2♠ 0,5B
    expect(r?.thoi[0].total).toBe(1.5);
    expect(r?.totals).toEqual([2.5, -2.5]);
  });

  it('cóng: xếp chót, trả thêm 2B cho người Nhất; người còn lại đánh tiếp', () => {
    let s = custom(['3S', '5S 6S', '2H 9S', 'KS KC'], 0, { hasPlayed: [true, true, true, false] });
    s = applyMove(s, 0, P('3S'));
    expect(s.cong).toEqual([3]);
    expect(s.phase).toBe('playing');
    expect(s.turn).toBe(1);
    s = applyMove(s, 1, PASS);
    s = applyMove(s, 2, PASS);
    // P0 đã về → P1 dẫn vòng
    expect(s.turn).toBe(1);
    s = applyMove(s, 1, P('5S'));
    s = applyMove(s, 2, P('9S'));
    s = applyMove(s, 1, PASS);
    s = applyMove(s, 2, P('2H'));
    expect(s.phase).toBe('ended');
    const r = s.result;
    expect(r?.ranking).toEqual([0, 2, 1, 3]);
    expect(r?.placeDelta).toEqual([2, -1, 1, -2]);
    expect(r?.totals).toEqual([4, -1, 1, -4]);
  });

  it('4 người, Bét còn tứ quý và heo bị thối', () => {
    let s = custom(['3S', '4S', '5S', '9S 9C 9D 9H 2D'], 0);
    s = applyMove(s, 0, P('3S'));
    s = applyMove(s, 1, P('4S'));
    s = applyMove(s, 2, P('5S'));
    expect(s.phase).toBe('ended');
    expect(s.result?.ranking).toEqual([0, 1, 2, 3]);
    expect(s.result?.thoi[0].total).toBe(3); // tứ quý 2B + 2♦ 1B
    expect(s.result?.totals).toEqual([5, 1, -1, -5]);
  });
});

describe('Kết thúc ván — Đếm lá', () => {
  it('mỗi lá 0,1B; cóng 13 × 0,2B; thối trả người Nhất', () => {
    let s = custom(['3S', '4S 5S 6S 7S', '8S 2D', 'KS KC'], 0, {
      endMode: 'count',
      hasPlayed: [true, true, true, false],
    });
    s = applyMove(s, 0, P('3S'));
    expect(s.phase).toBe('ended');
    const r = s.result;
    expect(r?.cong).toEqual([3]);
    // P1: 0,4 · P2: 0,2 + thối 1 · P3: 2,6
    expect(r?.totals).toEqual([4.2, -0.4, -1.2, -2.6]);
    expect(r?.ranking[0]).toBe(0);
    expect(r?.ranking[3]).toBe(3);
  });
});

describe('Thối', () => {
  it('tính heo và hàng', () => {
    expect(computeThoi(C('2S 2C')).total).toBe(1);
    expect(computeThoi(C('4S 4C 5D 5H 6S 6C')).total).toBe(1.5);
    expect(computeThoi(C('4S 4C 5D 5H 6S 6C 7S 7H')).total).toBe(3);
    expect(computeThoi(C('JS JC JD JH 3S')).total).toBe(2);
    expect(computeThoi(C('3S 5D 9H')).total).toBe(0);
  });
});
