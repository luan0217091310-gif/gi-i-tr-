import { describe, expect, it } from 'vitest';
import {
  BACCARAT_CONFIG,
  type BCard,
  bankerDraws,
  canAddBet,
  cardPoint,
  coupDrawer,
  coupFromSequence,
  cryptoRandom,
  dealCoup,
  fisherYates,
  freshDeckCards,
  handTotal,
  isShoeFinished,
  newShoe,
  parseBCard,
  parseBCards,
  seededRandom,
  settleBet,
  settleBets,
  simulate,
  validateBets,
} from '../../src/baccarat/engine';

/** Lá có điểm v (0 → K). */
const ofValue = (v: number, suit = 0): BCard => (v === 0 ? 12 : v - 1) * 4 + suit;

describe('Điểm lá và tổng điểm', () => {
  it('10/J/Q/K = 0; A = 1; 2–9 đúng số', () => {
    for (const s of ['10S', 'JH', 'QD', 'KC']) expect(cardPoint(parseBCard(s))).toBe(0);
    expect(cardPoint(parseBCard('AS'))).toBe(1);
    for (let v = 2; v <= 9; v++) expect(cardPoint(parseBCard(`${v}H`))).toBe(v);
  });
  it('7 + 8 → 5; 9 + K → 9', () => {
    expect(handTotal(parseBCards('7S 8D'))).toBe(5);
    expect(handTotal(parseBCards('9C KH'))).toBe(9);
    expect(handTotal(parseBCards('5S 5D KH'))).toBe(0);
  });
});

describe('Bảng rút lá (kiểm tra toàn bộ tổ hợp)', () => {
  // Bảng tham chiếu viết lại độc lập theo mục 3.2
  const BANKER_DRAWS_WHEN_X: Record<number, number[]> = {
    0: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    1: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    2: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    3: [0, 1, 2, 3, 4, 5, 6, 7, 9],
    4: [2, 3, 4, 5, 6, 7],
    5: [4, 5, 6, 7],
    6: [6, 7],
    7: [],
  };

  it('hàm bankerDraws khớp bảng', () => {
    for (let b = 0; b <= 7; b++) {
      expect(bankerDraws(b, null)).toBe(b <= 5);
      for (let x = 0; x <= 9; x++) expect(bankerDraws(b, x)).toBe(BANKER_DRAWS_WHEN_X[b].includes(x));
    }
  });

  it('chia thực tế: Con 0–9 × Cái 0–9 × lá thứ ba của Con 0–9 hoặc không rút', () => {
    let checked = 0;
    for (let p = 0; p <= 9; p++) {
      for (let b = 0; b <= 9; b++) {
        const xs: (number | null)[] = p <= 5 && p < 8 && b < 8 ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] : [null];
        for (const x of xs) {
          const seq: BCard[] = [ofValue(0), ofValue(0, 1), ofValue(p), ofValue(b, 1)];
          if (x !== null) seq.push(ofValue(x, 2));
          seq.push(ofValue(0, 3), ofValue(0, 3));
          const c = coupFromSequence(seq);
          const natural = p >= 8 || b >= 8;
          const playerShouldDraw = !natural && p <= 5;
          const bankerShouldDraw = natural ? false : playerShouldDraw ? BANKER_DRAWS_WHEN_X[b]?.includes(x as number) ?? false : b <= 5;
          expect(c.player.length).toBe(playerShouldDraw ? 3 : 2);
          expect(c.banker.length).toBe(bankerShouldDraw ? 3 : 2);
          expect(c.playerInitial).toBe(p);
          expect(c.bankerInitial).toBe(b);
          if (x !== null) expect(c.player[2]).toBe(ofValue(x, 2));
          checked++;
        }
      }
    }
    expect(checked).toBe(6 * 8 * 10 + (100 - 6 * 8));
  });

  it('Natural: Con 8 từ 2 lá, Cái 5 → không cửa nào rút, Con thắng', () => {
    const c = coupFromSequence(parseBCards('3S 2D 5H 3C KS KS'));
    expect(c.playerInitial).toBe(8);
    expect(c.bankerInitial).toBe(5);
    expect(c.player.length).toBe(2);
    expect(c.banker.length).toBe(2);
    expect(c.winner).toBe('P');
    expect(c.natural).toBe(true);
  });
});

describe('Trả thưởng (shoe xếp sẵn)', () => {
  const S = 10_000;
  it('Con thắng 9 điểm (3 lá), Cái 0 điểm → Long Bảo Con 30:1', () => {
    // P: 2,2 → 4 rút 5 → 9 · B: K,K → 0, X=5 → rút 10 → 0
    const c = coupFromSequence(parseBCards('2S KD 2H KC 5S 10H'));
    expect([c.playerTotal, c.bankerTotal, c.player.length]).toEqual([9, 0, 3]);
    expect(settleBet('dragonPlayer', S, c, 'commission').returned).toBe(S * 31);
  });

  it('Con thắng natural 9, Cái 7 → Long Bảo Con 1:1', () => {
    const c = coupFromSequence(parseBCards('4S 3D 5H 4C'));
    expect([c.playerTotal, c.bankerTotal, c.playerNatural]).toEqual([9, 7, true]);
    const r = settleBet('dragonPlayer', S, c, 'commission');
    expect(r.outcome).toBe('win');
    expect(r.returned).toBe(S * 2);
  });

  it('Natural hòa 8–8 → Long Bảo hoàn tiền; Con và Cái hoàn tiền; Hòa trả 8:1', () => {
    const c = coupFromSequence(parseBCards('3S 4D 5H 4C'));
    expect([c.playerTotal, c.bankerTotal, c.winner]).toEqual([8, 8, 'T']);
    expect(settleBet('dragonPlayer', S, c, 'commission').outcome).toBe('push');
    expect(settleBet('dragonBanker', S, c, 'commission').outcome).toBe('push');
    expect(settleBet('player', S, c, 'commission').returned).toBe(S);
    expect(settleBet('banker', S, c, 'commission').returned).toBe(S);
    expect(settleBet('tie', S, c, 'commission').returned).toBe(S * 9);
  });

  it('Hòa 5–5 không phải natural → Long Bảo mất tiền', () => {
    // P: 2,3 → 5 rút K → 5 · B: 2,3 → 5, X=0 → dừng
    const c = coupFromSequence(parseBCards('2S 2D 3H 3C KS'));
    expect([c.playerTotal, c.bankerTotal, c.natural, c.winner]).toEqual([5, 5, false, 'T']);
    expect(settleBet('dragonPlayer', S, c, 'commission').returned).toBe(0);
    expect(settleBet('dragonBanker', S, c, 'commission').returned).toBe(0);
  });

  it('Cái thắng 6 điểm với 3 lá → Super 6 trả 20:1; bàn không hoa hồng cửa Cái trả 0,5:1', () => {
    // P: K,3 → 3 rút 2 → 5 · B: 3,K → 3, X=2 → rút 3 → 6
    const c = coupFromSequence(parseBCards('KS 3D 3H KC 2S 3H'));
    expect([c.playerTotal, c.bankerTotal, c.banker.length, c.winner]).toEqual([5, 6, 3, 'B']);
    expect(settleBet('super6', S, c, 'commission').returned).toBe(S * 21);
    expect(settleBet('banker', S, c, 'noCommission').returned).toBe(S + S / 2);
    expect(settleBet('banker', S, c, 'commission').returned).toBe(S + 9_500);
  });

  it('Super 6 với 2 lá trả 12:1', () => {
    const c = coupFromSequence(parseBCards('KS 2D 7H 4C'));
    expect([c.playerTotal, c.bankerTotal, c.banker.length]).toEqual([7, 6, 2]);
    // Con 7 > Cái 6 → Super 6 thua; đổi lại: Con 5 (dừng? không, 5 rút)
    expect(settleBet('super6', S, c, 'commission').outcome).toBe('lose');
    const c2 = coupFromSequence(parseBCards('KS 2D 5H 4C KH'));
    // P: K,5 → 5 rút K → 5 · B: 2,4 → 6, X=0 → dừng → Cái 6 thắng 2 lá
    expect([c2.playerTotal, c2.bankerTotal, c2.banker.length, c2.winner]).toEqual([5, 6, 2, 'B']);
    expect(settleBet('super6', S, c2, 'commission').returned).toBe(S * 13);
  });

  it('Bàn có hoa hồng, Cái thắng 7 điểm → 0,95:1, làm tròn xuống', () => {
    // P: 2,3 → 5 rút K → 5 · B: 3,4 → 7 dừng
    const c = coupFromSequence(parseBCards('2S 3D 3H 4C KS'));
    expect([c.playerTotal, c.bankerTotal, c.winner]).toEqual([5, 7, 'B']);
    const r = settleBet('banker', 10_050, c, 'commission');
    expect(r.returned).toBe(10_050 + 9_547); // 9547,5 → 9547
    expect(settleBet('banker', 1_001, c, 'commission').profit).toBe(950);
  });

  it('Con 7♥ 7♥, Cái Q♠ Q♠ → Con Đôi, Cái Đôi, Đôi Bất Kỳ thắng; Đôi Hoàn Hảo 200:1', () => {
    const c = coupFromSequence(parseBCards('7H QS 7H QS 5D 5C'));
    expect(c.playerPair && c.bankerPair && c.playerPerfectPair && c.bankerPerfectPair).toBe(true);
    const bets = { playerPair: 1000, bankerPair: 1000, eitherPair: 1000, perfectPair: 1000 };
    const st = settleBets(bets, c, 'commission');
    const by = Object.fromEntries(st.results.map((r) => [r.bet, r.returned]));
    expect(by.playerPair).toBe(12_000);
    expect(by.bankerPair).toBe(12_000);
    expect(by.eitherPair).toBe(6_000);
    expect(by.perfectPair).toBe(201_000);
  });

  it('Đôi hoàn hảo chỉ một cửa → 25:1; 10-K không phải đôi', () => {
    const c = coupFromSequence(parseBCards('7H 10S 7H KS 5D 5C'));
    expect(c.playerPerfectPair).toBe(true);
    expect(c.bankerPair).toBe(false);
    expect(settleBet('perfectPair', 1000, c, 'commission').returned).toBe(26_000);
  });

  it('Ván chia 4 lá → Nhỏ thắng, Lớn thua; ván 6 lá → Lớn thắng', () => {
    const four = coupFromSequence(parseBCards('4S 3D 5H 4C'));
    expect(four.cardsDealt).toBe(4);
    expect(settleBet('small', 1000, four, 'commission').returned).toBe(2_500);
    expect(settleBet('big', 1000, four, 'commission').returned).toBe(0);
    const six = coupFromSequence(parseBCards('2S KD 2H KC 5S 10H'));
    expect(six.cardsDealt).toBe(6);
    expect(settleBet('big', 1000, six, 'commission').returned).toBe(1_540);
    expect(settleBet('small', 1000, six, 'commission').returned).toBe(0);
  });

  it('Long Bảo theo cách biệt: 4 → 1:1, 3 → thua', () => {
    // P: K,6 → 6 dừng · B: K,2 → 2 rút (Con không rút) K → 2 → Con thắng cách 4
    const c = coupFromSequence(parseBCards('KS KD 6H 2C KH'));
    expect([c.playerTotal, c.bankerTotal]).toEqual([6, 2]);
    expect(settleBet('dragonPlayer', 1000, c, 'commission').returned).toBe(2_000);
    const c3 = coupFromSequence(parseBCards('KS KD 6H 3C KH'));
    expect([c3.playerTotal, c3.bankerTotal]).toEqual([6, 3]);
    expect(settleBet('dragonPlayer', 1000, c3, 'commission').returned).toBe(0);
  });
});

describe('Quy định đặt cược', () => {
  it('không đặt được cùng lúc cả Con và Cái', () => {
    expect(validateBets({ player: 1000, banker: 1000 }, 100_000)).toMatch(/Con và Cái/);
    expect(canAddBet({ player: 1000 }, 'banker', 1000, 100_000)).toMatch(/Con và Cái/);
  });
  it('không đặt được quá số vàng trên bàn', () => {
    expect(validateBets({ player: 60_000, tie: 50_000 }, 100_000)).toMatch(/vượt/);
    expect(canAddBet({ player: 95_000 }, 'tie', 10_000, 100_000)).toMatch(/Không đủ/);
  });
  it('giới hạn cửa chính / cửa phụ; được đặt cửa phụ không cần cửa chính', () => {
    expect(validateBets({ player: 5_000_001 }, 10_000_000)).toMatch(/tối đa/);
    expect(validateBets({ super6: 500_001 }, 10_000_000)).toMatch(/cửa phụ/);
    expect(validateBets({ small: 1_000 }, 10_000)).toBeNull();
    expect(validateBets({}, 10_000)).toMatch(/Chưa/);
  });
});

describe('Shoe, lá đốt, lá cắt', () => {
  it('Fisher–Yates bằng crypto.getRandomValues cho một hoán vị đầy đủ 416 lá', () => {
    const deck = fisherYates(freshDeckCards(), cryptoRandom());
    expect(deck.length).toBe(416);
    const counts = new Array(52).fill(0);
    for (const c of deck) counts[c]++;
    expect(counts.every((x) => x === 8)).toBe(true);
  });

  it('đốt số lá bằng điểm lá đầu; 10/J/Q/K đốt 10 lá', () => {
    const base = freshDeckCards();
    const withFirst = (first: string) => [parseBCard(first), ...base.slice(1)];
    expect(newShoe(1, seededRandom(1), withFirst('7D')).pos).toBe(1 + 7);
    expect(newShoe(1, seededRandom(1), withFirst('AS')).pos).toBe(1 + 1);
    expect(newShoe(1, seededRandom(1), withFirst('QH')).burnCount).toBe(10);
  });

  it('lá cắt ở vị trí còn 14–20 lá; ra lá cắt → chia nốt ván + đúng 1 ván nữa', () => {
    for (let seed = 1; seed <= 300; seed++) {
      let shoe = newShoe(1, seededRandom(seed));
      const rem = shoe.cards.length - shoe.cutPos;
      expect(rem).toBeGreaterThanOrEqual(14);
      expect(rem).toBeLessThanOrEqual(20);
      while (!isShoeFinished(shoe)) {
        const d = coupDrawer(shoe);
        dealCoup(d.draw);
        shoe = d.finish();
      }
      expect(shoe.cutInCoup).not.toBeNull();
      expect(shoe.coupsDealt).toBe((shoe.cutInCoup as number) + 1);
      expect(shoe.pos).toBeLessThanOrEqual(shoe.cards.length);
    }
  });
});

describe('Mô phỏng', () => {
  it('1.000.000 ván: Cái 45,86% · Con 44,62% · Hòa 9,52% (lệch ≤ 0,3%)', () => {
    const st = simulate(1_000_000, 20_241_214);
    expect(Math.abs(st.banker - BACCARAT_CONFIG.theory.banker)).toBeLessThan(0.003);
    expect(Math.abs(st.player - BACCARAT_CONFIG.theory.player)).toBeLessThan(0.003);
    expect(Math.abs(st.tie - BACCARAT_CONFIG.theory.tie)).toBeLessThan(0.003);
    // Lợi thế nhà cái cửa chính gần số tham chiếu
    expect(Math.abs(-st.ev.banker - 0.0106)).toBeLessThan(0.004);
    expect(Math.abs(-st.ev.player - 0.0124)).toBeLessThan(0.004);
    expect(Math.abs(-st.ev.tie - 0.144)).toBeLessThan(0.02);
  });
});
