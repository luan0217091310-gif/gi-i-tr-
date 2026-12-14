import { mulberry32 } from '../../engine/rng';
import { BACCARAT_CONFIG } from './baccarat.config';
import { type BCard, cardPoint } from './cards';

/** Nguồn ngẫu nhiên: số nguyên đều trong [0, max). */
export interface RandomSource {
  int(maxExclusive: number): number;
}

/** crypto.getRandomValues + lấy mẫu loại bỏ (không lệch). */
export function cryptoRandom(): RandomSource {
  const buf = new Uint32Array(64);
  let idx = buf.length;
  const next = (): number => {
    if (idx >= buf.length) {
      globalThis.crypto.getRandomValues(buf);
      idx = 0;
    }
    return buf[idx++];
  };
  return {
    int(max: number): number {
      if (max <= 1) return 0;
      const limit = Math.floor(0x100000000 / max) * max;
      let x = next();
      while (x >= limit) x = next();
      return x % max;
    },
  };
}

/** Nguồn có seed (mô phỏng, test tái lập được). */
export function seededRandom(seed: number): RandomSource {
  const r = mulberry32(seed);
  return { int: (max) => Math.floor(r() * max) };
}

/** Fisher–Yates. */
export function fisherYates<T>(arr: readonly T[], rnd: RandomSource): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd.int(i + 1);
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}

export interface ShoeState {
  /** Shoe số mấy (trong phiên). */
  number: number;
  cards: BCard[];
  /** Vị trí lá kế tiếp. */
  pos: number;
  /** Lá cắt nằm ngay trước cards[cutPos]. */
  cutPos: number;
  /** Lá đầu được lật cho xem. */
  burnCard: BCard;
  /** Số lá bị đốt sau lá đầu. */
  burnCount: number;
  coupsDealt: number;
  /** Ván mà lá cắt xuất hiện (null nếu chưa). */
  cutInCoup: number | null;
}

export function freshDeckCards(decks = BACCARAT_CONFIG.decks): BCard[] {
  const out: BCard[] = [];
  for (let d = 0; d < decks; d++) for (let c = 0; c < 52; c++) out.push(c);
  return out;
}

/** Số lá đốt theo lá đầu: bằng điểm lá; 10/J/Q/K đốt 10 lá. */
export function burnCountFor(first: BCard): number {
  const p = cardPoint(first);
  return p === 0 ? BACCARAT_CONFIG.burnForTenValue : p;
}

/** Mở shoe mới: xào, lật lá đầu, đốt, đặt lá cắt. */
export function newShoe(number: number, rnd: RandomSource, ordered?: BCard[]): ShoeState {
  const cards = ordered ? [...ordered] : fisherYates(freshDeckCards(), rnd);
  const burnCard = cards[0];
  const burnCount = burnCountFor(burnCard);
  const { min, max } = BACCARAT_CONFIG.cutCardRemaining;
  const remainingAtCut = min + rnd.int(max - min + 1);
  return {
    number,
    cards,
    pos: 1 + burnCount,
    cutPos: Math.max(1 + burnCount, cards.length - remainingAtCut),
    burnCard,
    burnCount,
    coupsDealt: 0,
    cutInCoup: null,
  };
}

export function cardsRemaining(s: ShoeState): number {
  return s.cards.length - s.pos;
}

/** Shoe đã xong: lá cắt đã ra và đã chơi thêm đúng 1 ván. */
export function isShoeFinished(s: ShoeState): boolean {
  return s.cutInCoup !== null && s.coupsDealt >= s.cutInCoup + 1;
}

/** Ván đang chia là ván cuối của shoe? (lá cắt đã ra ở ván trước) */
export function isLastCoup(s: ShoeState): boolean {
  return s.cutInCoup !== null && s.coupsDealt === s.cutInCoup;
}

/**
 * Tạo hàm rút lá cho một ván (sao chép shoe, không sửa bản gốc).
 * Trả về shoe mới sau ván qua `finish()`.
 */
export function coupDrawer(shoe: ShoeState): { draw: () => BCard; finish: () => ShoeState } {
  const s: ShoeState = { ...shoe };
  const coupNo = shoe.coupsDealt + 1;
  return {
    draw: () => {
      if (s.pos >= s.cards.length) throw new Error('Shoe hết bài');
      if (s.pos >= s.cutPos && s.cutInCoup === null) s.cutInCoup = coupNo;
      return s.cards[s.pos++];
    },
    finish: () => ({ ...s, coupsDealt: coupNo }),
  };
}
