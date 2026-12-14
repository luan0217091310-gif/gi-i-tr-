import { type BCard, cardPoint, handTotal, isPair, isPerfectPair } from './cards';

export type Winner = 'P' | 'B' | 'T';

/** Cửa Con: 0–5 rút, 6–7 dừng (8–9 là natural, đã dừng trước đó). */
export function playerDraws(playerTwoCardTotal: number): boolean {
  return playerTwoCardTotal <= 5;
}

/**
 * Cửa Cái. x = điểm lá thứ ba của Con (null nếu Con không rút).
 * Con không rút: Cái 0–5 rút, 6–7 dừng.
 * Con đã rút: 0–2 luôn rút · 3 rút trừ x=8 · 4 rút khi x∈2–7 · 5 rút khi x∈4–7 · 6 rút khi x∈6–7 · 7 dừng.
 */
export function bankerDraws(bankerTwoCardTotal: number, x: number | null): boolean {
  const b = bankerTwoCardTotal;
  if (x === null) return b <= 5;
  switch (b) {
    case 0:
    case 1:
    case 2:
      return true;
    case 3:
      return x !== 8;
    case 4:
      return x >= 2 && x <= 7;
    case 5:
      return x >= 4 && x <= 7;
    case 6:
      return x === 6 || x === 7;
    default:
      return false;
  }
}

export interface Coup {
  /** Bài Con theo thứ tự chia (lá thứ ba ở vị trí 2). */
  player: BCard[];
  banker: BCard[];
  playerInitial: number;
  bankerInitial: number;
  playerTotal: number;
  bankerTotal: number;
  playerNatural: boolean;
  bankerNatural: boolean;
  natural: boolean;
  winner: Winner;
  playerPair: boolean;
  bankerPair: boolean;
  playerPerfectPair: boolean;
  bankerPerfectPair: boolean;
  /** Tổng số lá cả ván (4–6). */
  cardsDealt: number;
  /** Thứ tự lá ra (để hoạt hình): 'P' | 'B'. */
  order: ('P' | 'B')[];
}

/** Chia một ván theo đúng luật: Con – Cái – Con – Cái, rồi luật lá thứ ba. */
export function dealCoup(draw: () => BCard): Coup {
  const p: BCard[] = [];
  const b: BCard[] = [];
  const order: ('P' | 'B')[] = [];
  p.push(draw());
  order.push('P');
  b.push(draw());
  order.push('B');
  p.push(draw());
  order.push('P');
  b.push(draw());
  order.push('B');
  const p2 = handTotal(p);
  const b2 = handTotal(b);
  const playerNatural = p2 >= 8;
  const bankerNatural = b2 >= 8;
  const natural = playerNatural || bankerNatural;
  if (!natural) {
    let x: number | null = null;
    if (playerDraws(p2)) {
      const c = draw();
      p.push(c);
      order.push('P');
      x = cardPoint(c);
    }
    if (bankerDraws(b2, x)) {
      b.push(draw());
      order.push('B');
    }
  }
  const pt = handTotal(p);
  const bt = handTotal(b);
  return {
    player: p,
    banker: b,
    playerInitial: p2,
    bankerInitial: b2,
    playerTotal: pt,
    bankerTotal: bt,
    playerNatural,
    bankerNatural,
    natural,
    winner: pt > bt ? 'P' : bt > pt ? 'B' : 'T',
    playerPair: isPair(p[0], p[1]),
    bankerPair: isPair(b[0], b[1]),
    playerPerfectPair: isPerfectPair(p[0], p[1]),
    bankerPerfectPair: isPerfectPair(b[0], b[1]),
    cardsDealt: p.length + b.length,
    order,
  };
}

/** Chia từ một dãy lá xếp sẵn (test). */
export function coupFromSequence(cards: readonly BCard[]): Coup {
  let i = 0;
  return dealCoup(() => {
    if (i >= cards.length) throw new Error('Thiếu lá trong dãy xếp sẵn');
    return cards[i++];
  });
}
