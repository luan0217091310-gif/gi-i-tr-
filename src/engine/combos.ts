import {
  type Card,
  RANK_ACE,
  RANK_TWO,
  cardLabel,
  groupByRank,
  isRed,
  isTwo,
  rankLabel,
  rankOf,
  sortCards,
} from './cards';

export type ComboType = 'single' | 'pair' | 'triple' | 'quad' | 'straight' | 'pairSeq';

export interface Combo {
  type: ComboType;
  /** Các lá, tăng dần. */
  cards: Card[];
  /** Lá cao nhất (dùng để so). */
  top: Card;
  /** Số "đơn vị": sảnh = số lá, đôi thông = số đôi, còn lại = số lá. */
  len: number;
}

function make(type: ComboType, cards: Card[], len: number): Combo {
  return { type, cards, top: cards[cards.length - 1], len };
}

/** Nhận diện bộ bài. Trả null nếu không hợp lệ. */
export function parseCombo(input: readonly Card[]): Combo | null {
  if (input.length === 0) return null;
  const cards = sortCards(input);
  for (let i = 1; i < cards.length; i++) if (cards[i] === cards[i - 1]) return null;
  const n = cards.length;
  if (n === 1) return make('single', cards, 1);

  const firstRank = rankOf(cards[0]);
  const sameRank = cards.every((c) => rankOf(c) === firstRank);
  if (sameRank) {
    if (n === 2) return make('pair', cards, 2);
    if (n === 3) return make('triple', cards, 3);
    if (n === 4) return make('quad', cards, 4);
    return null;
  }

  // Không sảnh / đôi thông nào được chứa heo.
  if (cards.some(isTwo)) return null;

  // Sảnh: ≥3 lá, số liên tiếp, mỗi số một lá.
  if (n >= 3) {
    let ok = true;
    for (let i = 1; i < n; i++) {
      if (rankOf(cards[i]) !== rankOf(cards[i - 1]) + 1) {
        ok = false;
        break;
      }
    }
    if (ok) return make('straight', cards, n);
  }

  // Đôi thông: ≥3 đôi liên tiếp.
  if (n >= 6 && n % 2 === 0) {
    let ok = true;
    for (let i = 0; i < n; i += 2) {
      if (rankOf(cards[i]) !== rankOf(cards[i + 1])) {
        ok = false;
        break;
      }
      if (i > 0 && rankOf(cards[i]) !== rankOf(cards[i - 2]) + 1) {
        ok = false;
        break;
      }
    }
    if (ok) return make('pairSeq', cards, n / 2);
  }
  return null;
}

/** Hàng = tứ quý hoặc đôi thông (≥3 đôi). */
export function isBomb(c: Combo): boolean {
  return c.type === 'quad' || c.type === 'pairSeq';
}

/** Bộ toàn heo (heo lẻ, đôi heo, sám cô heo). */
export function isTwos(c: Combo): boolean {
  return (c.type === 'single' || c.type === 'pair' || c.type === 'triple') && isTwo(c.top);
}

export function topRank(c: Combo): number {
  return rankOf(c.top);
}

/** Tên tiếng Việt của bộ, vd "đôi 7", "sảnh 5-6-7", "3 đôi thông 4-5-6", "2♥". */
export function comboName(c: Combo): string {
  const r = rankOf(c.top);
  switch (c.type) {
    case 'single':
      return cardLabel(c.top);
    case 'pair':
      return r === RANK_TWO ? `đôi heo (${c.cards.map(cardLabel).join(' ')})` : `đôi ${rankLabel(r)}`;
    case 'triple':
      return r === RANK_TWO ? 'sám cô heo' : `sám cô ${rankLabel(r)}`;
    case 'quad':
      return r === RANK_TWO ? 'tứ quý heo' : `tứ quý ${rankLabel(r)}`;
    case 'straight': {
      const ranks = c.cards.map((x) => rankLabel(rankOf(x)));
      return c.len >= 6
        ? `sảnh ${ranks[0]}→${ranks[ranks.length - 1]} (${c.len} lá)`
        : `sảnh ${ranks.join('-')}`;
    }
    case 'pairSeq': {
      const from = rankLabel(rankOf(c.cards[0]));
      const to = rankLabel(r);
      return `${c.len} đôi thông ${from}→${to}`;
    }
  }
}

/** Tên kèm lá cao nhất khi cần phân biệt chất, vd "đôi 7 (7♥)". */
export function comboNameDetailed(c: Combo): string {
  if (c.type === 'single') return cardLabel(c.top);
  if (c.type === 'pair' && rankOf(c.top) === RANK_TWO) return comboName(c);
  return `${comboName(c)} (${cardLabel(c.top)})`;
}

export function comboTypeName(t: ComboType): string {
  return {
    single: 'Rác',
    pair: 'Đôi',
    triple: 'Sám cô',
    quad: 'Tứ quý',
    straight: 'Sảnh',
    pairSeq: 'Đôi thông',
  }[t];
}

function combinations<T>(arr: readonly T[], k: number): T[][] {
  const out: T[][] = [];
  const cur: T[] = [];
  const rec = (start: number) => {
    if (cur.length === k) {
      out.push([...cur]);
      return;
    }
    for (let i = start; i <= arr.length - (k - cur.length); i++) {
      cur.push(arr[i]);
      rec(i + 1);
      cur.pop();
    }
  };
  rec(0);
  return out;
}

/** Mọi tích Descartes của các lựa chọn. */
function product<T>(choices: readonly T[][]): T[][] {
  let acc: T[][] = [[]];
  for (const opts of choices) {
    const next: T[][] = [];
    for (const prefix of acc) for (const o of opts) next.push([...prefix, o]);
    acc = next;
  }
  return acc;
}

const enumCache = new Map<string, Combo[]>();

/** Liệt kê mọi bộ hợp lệ tạo được từ các lá cho trước. */
export function enumerateCombos(hand: readonly Card[]): Combo[] {
  const key = sortCards(hand).join(',');
  const hit = enumCache.get(key);
  if (hit) return hit;

  const byRank = groupByRank(hand);
  const out: Combo[] = [];
  for (let r = 0; r < 13; r++) {
    const g = byRank[r];
    for (const c of g) out.push(make('single', [c], 1));
    if (g.length >= 2) for (const p of combinations(g, 2)) out.push(make('pair', p, 2));
    if (g.length >= 3) for (const t of combinations(g, 3)) out.push(make('triple', t, 3));
    if (g.length === 4) out.push(make('quad', [...g], 4));
  }
  // Sảnh
  for (let start = 0; start <= RANK_ACE - 2; start++) {
    if (byRank[start].length === 0) continue;
    for (let end = start + 2; end <= RANK_ACE; end++) {
      let ok = true;
      for (let r = start; r <= end; r++) if (byRank[r].length === 0) ok = false;
      if (!ok) break;
      const choices: Card[][] = [];
      for (let r = start; r <= end; r++) choices.push(byRank[r].map((c) => c));
      for (const p of product(choices)) out.push(make('straight', p, p.length));
    }
  }
  // Đôi thông
  for (let start = 0; start <= RANK_ACE - 2; start++) {
    if (byRank[start].length < 2) continue;
    for (let end = start + 2; end <= RANK_ACE; end++) {
      let ok = true;
      for (let r = start; r <= end; r++) if (byRank[r].length < 2) ok = false;
      if (!ok) break;
      const choices: Card[][][] = [];
      for (let r = start; r <= end; r++) choices.push(combinations(byRank[r], 2));
      for (const p of product(choices)) {
        const cards = p.flat();
        out.push(make('pairSeq', cards, cards.length / 2));
      }
    }
  }
  if (enumCache.size > 20000) enumCache.clear();
  enumCache.set(key, out);
  return out;
}

export function comboContains(c: Combo, card: Card): boolean {
  return c.cards.includes(card);
}

export function comboKey(c: Combo): string {
  return c.cards.join(',');
}

/** Giá trị heo theo màu (đơn vị B, dùng cho chặt/thối). */
export function twoValue(c: Card, black: number, red: number): number {
  return isRed(c) ? red : black;
}
