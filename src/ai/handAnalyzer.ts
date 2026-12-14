import { type Card, RANK_TWO, cardLabel, cardsMask, rankOf, sortCards } from '../engine/cards';
import { type Combo, comboName, enumerateCombos, isBomb } from '../engine/combos';
import { type StrengthCtx, contextStrength, staticStrength } from './strength';

/**
 * Phân tích tay bài: tìm cách xếp tối ưu bằng quy hoạch động trên bitmask (≤ 13 lá → ≤ 8.192 trạng thái).
 * Mỗi bước chỉ xét các bộ chứa lá nhỏ nhất còn lại → chính xác và nhanh.
 */

export interface AnalyzedCombo {
  combo: Combo;
  strength: number;
  cost: number;
}

export interface HandAnalysis {
  /** Cách xếp tối ưu (bộ yếu trước). */
  groups: AnalyzedCombo[];
  numCombos: number;
  /** Bộ yếu (dễ bị đè). */
  weak: AnalyzedCombo[];
  /** Quân kiểm soát: heo, A, đôi lớn, hàng, quân cái. */
  controls: AnalyzedCombo[];
  /** Rác cần xả (lá lẻ nhỏ). */
  trash: Card[];
  /** Ước lượng số lượt để về. */
  turnsToFinish: number;
  /** Chi phí DP (càng thấp càng tốt). */
  score: number;
}

const WEAKNESS_WEIGHT = 1.0;
export const CONTROL_THRESHOLD = 0.72;
export const WEAK_THRESHOLD = 0.35;

export function comboCost(strength: number, c: Combo): number {
  let cost = 1 + WEAKNESS_WEIGHT * (1 - strength);
  // Giữ hàng nguyên vẹn có giá trị (chặt heo, tránh thối khi phá).
  if (isBomb(c)) cost -= 0.15;
  return cost;
}

const cache = new Map<string, HandAnalysis>();

export function clearAnalysisCache(): void {
  cache.clear();
}

export function analyzeHand(handIn: readonly Card[], sctx: StrengthCtx | null = null, ctxKey = ''): HandAnalysis {
  const hand = sortCards(handIn);
  const key = sctx ? `${cardsMask(hand)}|${ctxKey}` : `${cardsMask(hand)}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const k = hand.length;
  const index = new Map<Card, number>();
  hand.forEach((c, i) => index.set(c, i));
  const combos = enumerateCombos(hand);
  // Nhóm theo lá nhỏ nhất
  const byLow: { mask: number; cost: number; a: AnalyzedCombo }[][] = Array.from({ length: k }, () => []);
  for (const combo of combos) {
    let mask = 0;
    for (const c of combo.cards) mask |= 1 << (index.get(c) as number);
    const low = index.get(combo.cards[0]) as number;
    const strength = sctx ? contextStrength(combo, sctx) : staticStrength(combo);
    const cost = comboCost(strength, combo);
    byLow[low].push({ mask, cost, a: { combo, strength, cost } });
  }

  const full = (1 << k) - 1;
  const best = new Float64Array(1 << k).fill(-1);
  const choice = new Int32Array(1 << k).fill(-1);
  const choiceIdx = new Int32Array(1 << k).fill(-1);
  best[0] = 0;

  const solve = (mask: number): number => {
    if (best[mask] >= 0) return best[mask];
    // lá nhỏ nhất còn lại
    let low = 0;
    while (!(mask & (1 << low))) low++;
    let bestVal = Infinity;
    let bestJ = -1;
    const list = byLow[low];
    for (let j = 0; j < list.length; j++) {
      const m = list[j].mask;
      if ((m & mask) !== m) continue;
      const v = list[j].cost + solve(mask ^ m);
      if (v < bestVal - 1e-9) {
        bestVal = v;
        bestJ = j;
      }
    }
    best[mask] = bestVal;
    choice[mask] = low;
    choiceIdx[mask] = bestJ;
    return bestVal;
  };

  const score = k ? solve(full) : 0;
  const groups: AnalyzedCombo[] = [];
  let m = full;
  while (m) {
    const low = choice[m];
    const j = choiceIdx[m];
    const item = byLow[low][j];
    groups.push(item.a);
    m ^= item.mask;
  }
  groups.sort((x, y) => x.strength - y.strength || y.combo.cards.length - x.combo.cards.length);

  const controls = groups.filter((g) => g.strength >= CONTROL_THRESHOLD || isBomb(g.combo));
  const weak = groups.filter((g) => g.strength < WEAK_THRESHOLD && !isBomb(g.combo));
  const trash = groups
    .filter((g) => g.combo.type === 'single' && g.strength < WEAK_THRESHOLD)
    .map((g) => g.combo.top);
  const turnsToFinish = groups.length + Math.max(0, weak.length - controls.length - 1);

  const result: HandAnalysis = {
    groups,
    numCombos: groups.length,
    weak,
    controls,
    trash,
    turnsToFinish,
    score,
  };
  if (cache.size > 50_000) cache.clear();
  cache.set(key, result);
  return result;
}

/** Chuỗi mô tả cách xếp, vd "Sảnh 6-7-8 | Đôi 5 | 2♥ | Tứ quý 9 (4 bộ)". */
export function planString(a: HandAnalysis): string {
  if (!a.groups.length) return 'Hết bài';
  const ordered = [...a.groups].sort((x, y) => {
    const tx = x.combo.type === 'single' && rankOf(x.combo.top) === RANK_TWO ? 1 : 0;
    const ty = y.combo.type === 'single' && rankOf(y.combo.top) === RANK_TWO ? 1 : 0;
    return tx - ty || x.combo.top - y.combo.top;
  });
  const parts = ordered.map((g) => {
    const name = comboName(g.combo);
    return name.charAt(0).toUpperCase() + name.slice(1);
  });
  return `${parts.join(' | ')} (${a.numCombos} bộ)`;
}

export function trashLabel(a: HandAnalysis): string {
  return a.trash.map(cardLabel).join(' ');
}
