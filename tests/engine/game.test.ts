import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RULES,
  type GameState,
  IllegalMoveError,
  type Move,
  PASS,
  THREE_OF_SPADES,
  applyMove,
  createCustomState,
  createGameFromHands,
  detectInstantWin,
  newGame,
  timeoutMove,
  validateMove,
} from '../../src/engine';
import { C } from '../helpers';

const P = (s: string): Move => ({ type: 'play', cards: C(s) });

const CW_RULES = { ...DEFAULT_RULES, direction: 'cw' as const };

function custom(hands: string[], turn = 0, extra: Partial<Parameters<typeof createCustomState>[0]> = {}): GameState {
  // Kịch bản viết theo thứ tự 0→1→2→3 nên ghim chiều kim đồng hồ; mặc định của trò chơi là ngược chiều.
  return createCustomState({ rules: CW_RULES, hands: hands.map(C), turn, ...extra });
}

describe('Vòng đánh và bỏ lượt', () => {
  it('đã bỏ lượt thì không được đánh lại trong vòng; tất cả bỏ lượt → người đánh cuối dẫn vòng mới', () => {
    let s = custom(['5S 9S KS', '6S 10S QS', '7S JS AS', '8S 3C 4C']);
    s = applyMove(s, 0, P('5S'));
    expect(s.turn).toBe(1);
    s = applyMove(s, 1, PASS);
    s = applyMove(s, 2, P('7S'));
    s = applyMove(s, 3, PASS);
    s = applyMove(s, 0, P('9S'));
    // P1 đã bỏ lượt → bị bỏ qua
    expect(s.turn).toBe(2);
    expect(validateMove(s, 1, P('10S'))).not.toBeNull();
    expect(() => applyMove(s, 1, P('10S'))).toThrow(IllegalMoveError);
    s = applyMove(s, 2, PASS);
    // P3 đã bỏ lượt → vòng kết thúc, P0 dẫn vòng mới
    expect(s.trick.plays.length).toBe(0);
    expect(s.turn).toBe(0);
    expect(s.trick.leader).toBe(0);
    expect(s.trick.passed.every((x) => !x)).toBe(true);
  });

  it('không được bỏ lượt khi đang dẫn vòng', () => {
    const s = custom(['5S 9S', '6S', '7S', '8S']);
    expect(validateMove(s, 0, PASS)).not.toBeNull();
  });

  it('người thắng vòng đã hết bài → người kế tiếp còn bài dẫn vòng', () => {
    let s = custom(['KS', '6S 10S', '7S JS', '8S 3C']);
    s = applyMove(s, 0, P('KS'));
    expect(s.finished).toEqual([0]);
    expect(s.phase).toBe('playing');
    s = applyMove(s, 1, PASS);
    s = applyMove(s, 2, PASS);
    s = applyMove(s, 3, PASS);
    expect(s.trick.plays.length).toBe(0);
    expect(s.turn).toBe(1);
  });

  it('đánh đè sai loại hoặc nhỏ hơn bị từ chối', () => {
    let s = custom(['5S 5C 9S', '4S 6S 6C', '7S', '8S']);
    s = applyMove(s, 0, P('5S 5C'));
    expect(validateMove(s, 1, P('6S'))).not.toBeNull();
    expect(validateMove(s, 1, P('6S 6C'))).toBeNull();
  });

  it('mặc định đánh ngược chiều kim đồng hồ: Bạn → phải (ghế 3) → trên → trái', () => {
    expect(DEFAULT_RULES.direction).toBe('ccw');
    let s = createCustomState({ rules: DEFAULT_RULES, hands: ['5S 9S', '6S 7C', '7S 8C', '8S 9C'].map(C), turn: 0 });
    s = applyMove(s, 0, P('5S'));
    expect(s.turn).toBe(3);
    s = applyMove(s, 3, P('8S'));
    expect(s.turn).toBe(2);
  });

  it('chiều ngược kim đồng hồ', () => {
    let s = createCustomState({ rules: { ...DEFAULT_RULES, direction: 'ccw' }, hands: ['5S 9S', '6S 7C', '7S 8C', '8S 9C'].map(C), turn: 0 });
    s = applyMove(s, 0, P('5S'));
    expect(s.turn).toBe(3);
  });

  it('hết giờ: đang đè → bỏ lượt; dẫn vòng → lá nhỏ nhất', () => {
    let s = custom(['5S 9S', '6S 7C', '7S 8C', '8S 9C']);
    expect(timeoutMove(s)).toEqual({ type: 'play', cards: C('5S') });
    s = applyMove(s, 0, P('9S'));
    expect(timeoutMove(s)).toEqual(PASS);
  });
});

describe('Người đi đầu và luật 3♠', () => {
  it('ván đầu: người có 3♠ đi trước; nước đầu không chứa 3♠ bị từ chối', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = newGame({ rules: DEFAULT_RULES, seed, isFirstGame: true });
      if (s.phase === 'ended') continue;
      expect(s.hands[s.turn]).toContain(THREE_OF_SPADES);
      expect(s.requiredCard).toBe(THREE_OF_SPADES);
      const other = s.hands[s.turn].find((c) => c !== THREE_OF_SPADES);
      expect(other).toBeDefined();
      expect(validateMove(s, s.turn, { type: 'play', cards: [other as number] })).toMatch(/3♠/);
      expect(validateMove(s, s.turn, { type: 'play', cards: [THREE_OF_SPADES] })).toBeNull();
    }
  });

  it('tắt luật bắt buộc 3♠ → đánh tự do', () => {
    const s = newGame({ rules: { ...DEFAULT_RULES, mustPlayLowestFirst: false }, seed: 7, isFirstGame: true });
    expect(s.requiredCard).toBeNull();
  });

  it('chơi 3 người mà 3♠ nằm trong phần bài thừa → người có lá nhỏ nhất đi trước', () => {
    const rules = { ...DEFAULT_RULES, numPlayers: 3 as const };
    let checked = 0;
    for (let seed = 1; seed < 200 && checked < 5; seed++) {
      const s = newGame({ rules, seed, isFirstGame: true });
      if (s.phase === 'ended' || !s.undealt.includes(THREE_OF_SPADES)) continue;
      const lowest = Math.min(...s.hands.flat());
      expect(s.hands[s.turn]).toContain(lowest);
      expect(s.requiredCard).toBe(lowest);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('ván sau: người về Nhất ván trước đi trước, đánh tự do', () => {
    const s = newGame({ rules: DEFAULT_RULES, seed: 3, isFirstGame: false, previousWinner: 2 });
    if (s.phase === 'playing') {
      expect(s.turn).toBe(2);
      expect(s.requiredCard).toBeNull();
    }
  });
});

describe('Tới trắng', () => {
  const ctx = { rules: DEFAULT_RULES, isFirstGame: false };
  it('sảnh rồng', () => {
    expect(detectInstantWin(C('3S 4S 5H 6S 7S 8D 9S 10S JC QS KS AS 9H'), ctx)?.kind).toBe('dragon');
  });
  it('tứ quý heo', () => {
    expect(detectInstantWin(C('2S 2C 2D 2H 3S 5C 7D 9H JS KC 4D 8S QH'), ctx)?.kind).toBe('quadTwos');
  });
  it('5 đôi thông', () => {
    expect(detectInstantWin(C('3S 3C 4D 4H 5S 5C 6D 6H 7S 7C 9D JH KS'), ctx)?.kind).toBe('fivePairSeq');
  });
  it('6 đôi (tứ quý tính 2 đôi)', () => {
    expect(detectInstantWin(C('3S 3C 5D 5H 7S 7C 9D 9H JS JC KD KH 2S'), ctx)?.kind).toBe('sixPairs');
    expect(detectInstantWin(C('3S 3C 3D 3H 7S 7C 9D 9H JS JC KD KH 2S'), ctx)?.kind).toBe('sixPairs');
    // chỉ 5 đôi → không tới trắng
    expect(detectInstantWin(C('3S 3C 3D 3H 7S 7C 9D 9H JS JC KD 4H 2S'), ctx)).toBeNull();
  });
  it('sảnh 11 lá không bị nhận nhầm', () => {
    expect(detectInstantWin(C('3S 4S 5H 6S 7S 8D 9S 10S JC QS KS 2C 5C'), ctx)).toBeNull();
  });
  it('4 sám cô chỉ khi bật tuỳ chọn', () => {
    const hand = C('3S 3C 3D 5S 5C 5D 7S 7C 7D 9S 9C 9D KH');
    expect(detectInstantWin(hand, ctx)).toBeNull();
    const on = { ...DEFAULT_RULES, instantWin: { ...DEFAULT_RULES.instantWin, fourTriples: true } };
    expect(detectInstantWin(hand, { rules: on, isFirstGame: false })?.kind).toBe('fourTriples');
  });
  it('ván có tới trắng kết thúc ngay, mỗi người trả 2B', () => {
    const s = createGameFromHands({
      rules: DEFAULT_RULES,
      seed: 1,
      isFirstGame: true,
      hands: [
        C('3H 4S 5H 6S 7S 8D 9S 10S JC QS KS AS 9H'),
        C('3S 4C 5S 6C 7C 8S 9C 10C JS QC KC 2S 2C'),
        C('3C 4D 5C 6D 7D 8C 9D 10D JD QD AC AD 2D'),
        C('3D 4H 5D 6H 7H 8H 10H JH QH KD KH AH 2H'),
      ],
    });
    expect(s.phase).toBe('ended');
    expect(s.instantWin?.player).toBe(0);
    expect(s.result?.totals).toEqual([6, -2, -2, -2]);
  });
});
