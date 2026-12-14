/**
 * Lá bài Baccarat: id = rankIndex * 4 + suit; rankIndex 0 = A, 1 = 2, …, 9 = 10, 10 = J, 11 = Q, 12 = K.
 * Shoe 8 bộ nên có thể có 2 lá giống hệt nhau (cùng chữ, cùng chất).
 */
export type BCard = number;

export const B_RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;
export const B_SUITS = ['S', 'C', 'D', 'H'] as const;
export const B_SUIT_SYMBOLS = ['♠', '♣', '♦', '♥'] as const;

export const bRank = (c: BCard): number => Math.floor(c / 4);
export const bSuit = (c: BCard): number => c % 4;

/** Điểm lá: A = 1; 2–9 đúng số; 10, J, Q, K = 0. */
export function cardPoint(c: BCard): number {
  const r = bRank(c);
  return r <= 8 ? r + 1 : 0;
}

/** Điểm tay = hàng đơn vị của tổng. */
export function handTotal(cards: readonly BCard[]): number {
  let s = 0;
  for (const c of cards) s += cardPoint(c);
  return s % 10;
}

/** "7H", "10S", "QD", "AC" → id */
export function parseBCard(s: string): BCard {
  const t = s.trim().toUpperCase();
  const suit = (B_SUITS as readonly string[]).indexOf(t.slice(-1));
  const rank = (B_RANKS as readonly string[]).indexOf(t.slice(0, -1));
  if (suit < 0 || rank < 0) throw new Error(`Lá không hợp lệ: ${s}`);
  return rank * 4 + suit;
}

export function parseBCards(s: string): BCard[] {
  return s.trim().split(/\s+/).map(parseBCard);
}

export function bCardLabel(c: BCard): string {
  return `${B_RANKS[bRank(c)]}${B_SUIT_SYMBOLS[bSuit(c)]}`;
}

export function bRankLabel(c: BCard): string {
  return B_RANKS[bRank(c)];
}

/** Cùng chữ (K-K là đôi; 10-K không phải). */
export function isPair(a: BCard, b: BCard): boolean {
  return bRank(a) === bRank(b);
}

/** Cùng chữ và cùng chất. */
export function isPerfectPair(a: BCard, b: BCard): boolean {
  return a === b;
}
