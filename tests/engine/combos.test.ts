import { describe, expect, it } from 'vitest';
import { beats, cardLabel, enumerateCombos, isChop, parseCard, parseCombo } from '../../src/engine';
import { C, K } from '../helpers';

describe('Lá bài và thứ tự', () => {
  it('mã hoá id = rank*4 + suit; 3♠ nhỏ nhất, 2♥ lớn nhất', () => {
    expect(parseCard('3S')).toBe(0);
    expect(parseCard('2H')).toBe(51);
    expect(parseCard('10H')).toBe(7 * 4 + 3);
    expect(cardLabel(parseCard('QD'))).toBe('Q♦');
    expect(parseCard('3H')).toBeGreaterThan(parseCard('3D'));
    expect(parseCard('3D')).toBeGreaterThan(parseCard('3C'));
    expect(parseCard('3C')).toBeGreaterThan(parseCard('3S'));
    expect(parseCard('4S')).toBeGreaterThan(parseCard('3H'));
  });
});

describe('Nhận diện bộ', () => {
  it('rác, đôi, sám cô, tứ quý', () => {
    expect(parseCombo(C('5S'))?.type).toBe('single');
    expect(parseCombo(C('5S 5H'))?.type).toBe('pair');
    expect(parseCombo(C('5S 5H 5D'))?.type).toBe('triple');
    expect(parseCombo(C('5S 5H 5D 5C'))?.type).toBe('quad');
    expect(parseCombo(C('5S 6H'))).toBeNull();
  });

  it('sảnh Q-K-A hợp lệ; K-A-2, A-2-3, 2-3-4 không hợp lệ', () => {
    expect(parseCombo(C('QS KD AH'))?.type).toBe('straight');
    expect(parseCombo(C('KS AD 2H'))).toBeNull();
    expect(parseCombo(C('AS 2D 3H'))).toBeNull();
    expect(parseCombo(C('2S 3D 4H'))).toBeNull();
    expect(parseCombo(C('3S 5D 6H'))).toBeNull();
    const dragon = parseCombo(C('3S 4S 5S 6S 7S 8S 9S 10S JS QS KS AS'));
    expect(dragon?.type).toBe('straight');
    expect(dragon?.len).toBe(12);
  });

  it('đôi thông ≥3 đôi liên tiếp, không chứa heo', () => {
    expect(parseCombo(C('4S 4C 5D 5H 6S 6C'))?.type).toBe('pairSeq');
    expect(parseCombo(C('4S 4C 5D 5H 6S 6C'))?.len).toBe(3);
    expect(parseCombo(C('4S 4C 5D 5H 7S 7C'))).toBeNull();
    expect(parseCombo(C('QS QC KD KH AS AC'))?.type).toBe('pairSeq');
    expect(parseCombo(C('KD KH AS AC 2S 2C'))).toBeNull();
    expect(parseCombo(C('4S 4C 5D 5H'))).toBeNull();
  });

  it('liệt kê bộ từ tay bài gồm sảnh và đôi thông', () => {
    const combos = enumerateCombos(C('3S 3C 4D 4H 5S 5C 2H'));
    expect(combos.some((c) => c.type === 'pairSeq' && c.len === 3)).toBe(true);
    expect(combos.filter((c) => c.type === 'straight' && c.len === 3).length).toBe(8);
    expect(combos.some((c) => c.cards.includes(parseCard('2H')) && c.type !== 'single')).toBe(false);
  });
});

describe('Đè bài', () => {
  it('sảnh 3 lá không đè được sảnh 4 lá (và ngược lại)', () => {
    expect(beats(K('9S 10S JS'), K('3S 4S 5S 6S'))).toBe(false);
    expect(beats(K('9S 10S JS QS'), K('3S 4S 5S'))).toBe(false);
  });

  it('đôi 7♥7♠ đè được đôi 7♦7♣; ngược lại thì không', () => {
    expect(beats(K('7H 7S'), K('7D 7C'))).toBe(true);
    expect(beats(K('7D 7C'), K('7H 7S'))).toBe(false);
  });

  it('sảnh 5-6-7♥ đè 5-6-7♦; sảnh 6-7-8♠ đè 5-6-7♥', () => {
    expect(beats(K('5S 6S 7H'), K('5H 6H 7D'))).toBe(true);
    expect(beats(K('6S 7S 8S'), K('5H 6H 7H'))).toBe(true);
    expect(beats(K('5H 6H 7D'), K('5S 6S 7H'))).toBe(false);
  });

  it('heo đè heo là đè thường', () => {
    expect(beats(K('2H'), K('2S'))).toBe(true);
    expect(isChop(K('2H'), K('2S'))).toBe(false);
    expect(beats(K('2S'), K('AH'))).toBe(true);
  });

  it('sám cô, tứ quý so số', () => {
    expect(beats(K('9S 9C 9D'), K('8S 8C 8H'))).toBe(true);
    expect(beats(K('5S 5C 5D 5H'), K('4S 4C 4D 4H'))).toBe(true);
  });
});

describe('Chặt', () => {
  const pairSeq3 = K('4S 4C 5D 5H 6S 6C');
  it('3 đôi thông 4-4-5-5-6-6 chặt được 2♥ lẻ; không chặt đôi heo, không chặt tứ quý', () => {
    expect(beats(pairSeq3, K('2H'))).toBe(true);
    expect(isChop(pairSeq3, K('2H'))).toBe(true);
    expect(beats(pairSeq3, K('2S 2H'))).toBe(false);
    expect(beats(pairSeq3, K('3S 3C 3D 3H'))).toBe(false);
  });

  it('3 đôi thông chặt 3 đôi thông nhỏ hơn', () => {
    expect(beats(K('5S 5C 6D 6H 7S 7C'), pairSeq3)).toBe(true);
    expect(isChop(K('5S 5C 6D 6H 7S 7C'), pairSeq3)).toBe(true);
    expect(beats(K('4D 4H 5S 5C 6D 6H'), pairSeq3)).toBe(true);
  });

  it('tứ quý 5 chặt được đôi heo và 3 đôi thông Q-Q-K-K-A-A', () => {
    const quad5 = K('5S 5C 5D 5H');
    expect(beats(quad5, K('2S 2H'))).toBe(true);
    expect(beats(quad5, K('QS QC KD KH AS AC'))).toBe(true);
    expect(beats(quad5, K('2D'))).toBe(true);
  });

  it('tứ quý không chặt được 4 đôi thông; 4 đôi thông chặt được tứ quý A', () => {
    const fourPairs = K('4S 4C 5D 5H 6S 6C 7D 7H');
    expect(beats(K('AS AC AD AH'), fourPairs)).toBe(false);
    expect(beats(fourPairs, K('AS AC AD AH'))).toBe(true);
    expect(beats(fourPairs, K('2S 2H'))).toBe(true);
    expect(beats(fourPairs, K('QS QC KD KH AS AC'))).toBe(true);
    expect(beats(K('5S 5C 6D 6H 7S 7C 8D 8H'), fourPairs)).toBe(true);
  });

  it('không có hàng nào chặt được sám cô heo', () => {
    const triple2 = K('2S 2C 2H');
    for (const bomb of [
      K('4S 4C 5D 5H 6S 6C'),
      K('AS AC AD AH'),
      K('4S 4C 5D 5H 6S 6C 7D 7H'),
      K('4S 4C 5D 5H 6S 6C 7D 7H 8S 8C'),
    ]) {
      expect(beats(bomb, triple2)).toBe(false);
    }
  });

  it('5 đôi thông chỉ bị đè bởi 5 đôi thông lớn hơn; chặt như 4 đôi thông', () => {
    const five = K('4S 4C 5D 5H 6S 6C 7D 7H 8S 8C');
    expect(beats(K('5S 5C 6D 6H 7S 7C 8D 8H'), five)).toBe(false);
    expect(beats(K('AS AC AD AH'), five)).toBe(false);
    expect(beats(K('5D 5H 6D 6H 7D 7H 8D 8H 9S 9C'), five)).toBe(true);
    expect(beats(five, K('AS AC AD AH'))).toBe(true);
    expect(beats(five, K('5S 5C 6D 6H 7S 7C 8D 8H'))).toBe(true);
  });

  it('hàng không đè được bộ thường khác (rác không phải heo, đôi, sảnh)', () => {
    expect(beats(K('AS AC AD AH'), K('KH'))).toBe(false);
    expect(beats(K('4S 4C 5D 5H 6S 6C'), K('KS KH'))).toBe(false);
  });
});
