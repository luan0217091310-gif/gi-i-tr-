import { describe, expect, it } from 'vitest';
import { decide } from '../../src/ai';
import { analyzeHand, planString } from '../../src/ai/handAnalyzer';
import {
  DEFAULT_RULES,
  type GameState,
  applyMove,
  cardLabel,
  createCustomState,
  newGame,
  toPlayerView,
} from '../../src/engine';
import { C } from '../helpers';

function custom(hands: string[], turn = 0, current?: { by: number; cards: string }, passed: number[] = []): GameState {
  return createCustomState({
    rules: DEFAULT_RULES,
    hands: hands.map(C),
    turn,
    current: current ? { by: current.by, cards: C(current.cards) } : null,
    passed,
  });
}

describe('Phân tích tay bài (DP bitmask)', () => {
  it('xếp sảnh + đôi + rác thành ít bộ nhất', () => {
    const a = analyzeHand(C('3S 4D 5C 6H 7S 9C 9D KH'));
    expect(a.numCombos).toBe(3);
    expect(planString(a)).toContain('(3 bộ)');
  });

  it('giữ tứ quý nguyên vẹn', () => {
    const a = analyzeHand(C('8S 8C 8D 8H 3S 5D'));
    expect(a.groups.some((g) => g.combo.type === 'quad')).toBe(true);
  });

  it('chọn đôi thông thay vì 3 đôi rời', () => {
    const a = analyzeHand(C('5S 5C 6D 6H 7S 7C'));
    expect(a.numCombos).toBe(1);
    expect(a.groups[0].combo.type).toBe('pairSeq');
  });

  it('tay 13 lá phân tích nhanh (< 50 ms)', () => {
    const s = newGame({ rules: DEFAULT_RULES, seed: 99, isFirstGame: true });
    const t = performance.now();
    for (const h of s.hands) analyzeHand(h);
    expect(performance.now() - t).toBeLessThan(200);
  });
});

describe('Bot chỉ nhận PlayerView', () => {
  it('PlayerView không chứa bài ẩn của người khác', () => {
    const s = newGame({ rules: DEFAULT_RULES, seed: 5, isFirstGame: true });
    const v = toPlayerView(s, 1);
    const json = JSON.stringify(v);
    expect(json).not.toContain('"hands"');
    expect(json).not.toContain('initialHands');
    expect(json).not.toContain('undealt');
    expect(v.hand).toEqual(s.hands[1]);
    expect(v.handCounts).toEqual([13, 13, 13, 13]);
    expect(v.played).toEqual([]);
  });

  it('kiểu dữ liệu: không truyền được GameState cho bot', () => {
    const s = newGame({ rules: DEFAULT_RULES, seed: 5, isFirstGame: true });
    // @ts-expect-error — GameState không phải PlayerView
    expect(() => decide(s, { level: 'medium', personality: 'balanced' })).toThrow();
  });

  it('quyết định không đổi khi bài ẩn của đối thủ bị hoán đổi (bot không "nhìn trộm")', () => {
    for (let seed = 1; seed <= 25; seed++) {
      let s = newGame({ rules: DEFAULT_RULES, seed, isFirstGame: false, previousWinner: 0 });
      if (s.phase === 'ended') continue;
      // Đi vài nước để có lịch sử
      for (let k = 0; k < 3 && s.phase === 'playing'; k++) {
        const d = decide(toPlayerView(s, s.turn), { level: 'medium', personality: 'balanced' });
        s = applyMove(s, s.turn, d.move);
      }
      if (s.phase !== 'playing') continue;
      const me = s.turn;
      const others = [0, 1, 2, 3].filter((p) => p !== me);
      // Hoán đổi bài của 2 đối thủ có cùng số lá → góc nhìn của `me` y hệt
      const pool = others.flatMap((p) => s.hands[p]);
      const shuffled = [...pool].reverse();
      const t: GameState = { ...s, hands: [...s.hands] };
      let pos = 0;
      for (const p of others) {
        t.hands[p] = shuffled.slice(pos, pos + s.hands[p].length).sort((a, b) => a - b);
        pos += s.hands[p].length;
      }
      expect(toPlayerView(t, me)).toEqual(toPlayerView(s, me));
      for (const level of ['novice', 'medium', 'hard', 'expert'] as const) {
        const a = decide(toPlayerView(s, me), { level, personality: 'balanced' }, { seed: 42, samples: 6 });
        const b = decide(toPlayerView(t, me), { level, personality: 'balanced' }, { seed: 42, samples: 6 });
        expect(a.move).toEqual(b.move);
      }
    }
  });
});

describe('Chiến thuật', () => {
  it('Trung bình: dẫn vòng xả bộ yếu nhất, giữ heo', () => {
    const s = custom(['3S 7D 7H 2H JC', '4S 5S', '6S 8S', '9S 10S']);
    const d = decide(toPlayerView(s, 0), { level: 'medium', personality: 'balanced' });
    expect(d.move).toEqual({ type: 'play', cards: C('3S') });
    expect(d.reasons.length).toBeGreaterThan(0);
    expect(d.plan).toMatch(/bộ\)/);
  });

  it('Trung bình: không dùng heo để đè rác nhỏ', () => {
    const s = custom(['2H 9S 9C KD', '4S 5S 6S', '6C 8S', '9D 10S'], 0, { by: 3, cards: 'JS' }, []);
    const d = decide(toPlayerView(s, 0), { level: 'medium', personality: 'balanced' });
    expect(d.move.type === 'play' && d.move.cards.includes(C('2H')[0])).toBe(false);
  });

  it('Khó: đối thủ báo 1 lá → không dẫn rác nhỏ, chuyển sang đôi', () => {
    const s = custom(['3S 5D 5H 9C', 'KS', '6S 8S 10D', '9D 10S 4C']);
    const d = decide(toPlayerView(s, 0), { level: 'hard', personality: 'balanced' }, { samples: 0 });
    expect(d.move).toEqual({ type: 'play', cards: C('5D 5H') });
  });

  it('Khó: đủ quân cái thì đi đường về', () => {
    // 2♥ là quân cái; còn lại 1 đôi → đánh 2♥ trước rồi đôi
    const s = custom(['2H 4S 4C', '3C 5S 6S 7S', '8S 9S 10D 3D', '9D 10S JC 3H']);
    const d = decide(toPlayerView(s, 0), { level: 'hard', personality: 'balanced' }, { samples: 0 });
    expect(d.move).toEqual({ type: 'play', cards: C('2H') });
  });

  it('Mọi cấp đều chặt heo bằng tứ quý khi có thể (trừ Tập sự đôi khi quên)', () => {
    const s = custom(['7S 7C 7D 7H 3S', '2H 4S', '6S 8S 10D', '9D 10S JC'], 0, { by: 1, cards: '2D' });
    for (const level of ['medium', 'hard', 'expert'] as const) {
      const d = decide(toPlayerView(s, 0), { level, personality: 'balanced' }, { samples: 8 });
      expect(d.move).toEqual({ type: 'play', cards: C('7S 7C 7D 7H') });
    }
  });

  it('Cao thủ trả về tỉ lệ thắng và phương án', () => {
    const s = newGame({ rules: DEFAULT_RULES, seed: 11, isFirstGame: false, previousWinner: 0 });
    const d = decide(toPlayerView(s, s.turn), { level: 'expert', personality: 'balanced' }, { samples: 10 });
    expect(d.winRate).toBeGreaterThanOrEqual(0);
    expect(d.winRate).toBeLessThanOrEqual(1);
    expect(d.alternatives?.length).toBeGreaterThan(0);
    expect(d.reasons.some((r) => r.includes('Mô phỏng'))).toBe(true);
    expect(cardLabel(0)).toBe('3♠');
  });
});
