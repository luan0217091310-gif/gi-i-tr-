/**
 * Lá bài được mã hoá bằng số nguyên: id = rankIndex * 4 + suitIndex.
 * 0 = 3♠ (nhỏ nhất) … 51 = 2♥ (lớn nhất). So id là so độ lớn.
 */
export type Card = number;

export const RANK_LABELS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'] as const;
export const SUIT_CODES = ['S', 'C', 'D', 'H'] as const;
export const SUIT_SYMBOLS = ['♠', '♣', '♦', '♥'] as const;
export const SUIT_NAMES = ['Bích', 'Chuồn', 'Rô', 'Cơ'] as const;

export const RANK_TWO = 12;
export const RANK_ACE = 11;
export const THREE_OF_SPADES: Card = 0;
export const DECK_SIZE = 52;

export const rankOf = (c: Card): number => c >> 2;
export const suitOf = (c: Card): number => c & 3;
export const makeCard = (rank: number, suit: number): Card => rank * 4 + suit;
export const isTwo = (c: Card): boolean => rankOf(c) === RANK_TWO;
export const isRed = (c: Card): boolean => suitOf(c) >= 2;

export function fullDeck(): Card[] {
  return Array.from({ length: DECK_SIZE }, (_, i) => i);
}

/** "3S", "10H", "QD", "2C" → id */
export function parseCard(s: string): Card {
  const t = s.trim().toUpperCase();
  const suitCode = t.slice(-1);
  const rankCode = t.slice(0, -1);
  const suit = (SUIT_CODES as readonly string[]).indexOf(suitCode);
  const rank = (RANK_LABELS as readonly string[]).indexOf(rankCode);
  if (suit < 0 || rank < 0) throw new Error(`Lá bài không hợp lệ: "${s}"`);
  return makeCard(rank, suit);
}

export function parseCards(list: readonly string[]): Card[] {
  return list.map(parseCard);
}

/** id → "10H" */
export function cardCode(c: Card): string {
  return `${RANK_LABELS[rankOf(c)]}${SUIT_CODES[suitOf(c)]}`;
}

/** id → "10♥" */
export function cardLabel(c: Card): string {
  return `${RANK_LABELS[rankOf(c)]}${SUIT_SYMBOLS[suitOf(c)]}`;
}

export function cardsLabel(cards: readonly Card[]): string {
  return sortCards(cards).map(cardLabel).join(' ');
}

export function rankLabel(rank: number): string {
  return RANK_LABELS[rank] ?? '?';
}

export function sortCards(cards: readonly Card[]): Card[] {
  return [...cards].sort((a, b) => a - b);
}

/** Bitmask 52 bit (dùng số thực, an toàn vì < 2^53). */
export function cardsMask(cards: readonly Card[]): number {
  let m = 0;
  for (const c of cards) m += 2 ** c;
  return m;
}

export function removeCards(hand: readonly Card[], cards: readonly Card[]): Card[] {
  const set = new Set(cards);
  return hand.filter((c) => !set.has(c));
}

export function containsAll(hand: readonly Card[], cards: readonly Card[]): boolean {
  const set = new Set(hand);
  return cards.every((c) => set.has(c));
}

/** Đếm số lá theo từng số (13 phần tử). */
export function rankCounts(cards: readonly Card[]): number[] {
  const counts = new Array<number>(13).fill(0);
  for (const c of cards) counts[rankOf(c)]++;
  return counts;
}

/** Nhóm lá theo số: byRank[r] = các lá số r, tăng dần. */
export function groupByRank(cards: readonly Card[]): Card[][] {
  const groups: Card[][] = Array.from({ length: 13 }, () => []);
  for (const c of sortCards(cards)) groups[rankOf(c)].push(c);
  return groups;
}
