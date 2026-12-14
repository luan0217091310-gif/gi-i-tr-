import { isTwo } from './cards';
import { type Combo, isBomb, isTwos, twoValue } from './combos';
import { SCORING } from './rules.config';

/**
 * a có đè được b không (gồm cả chặt).
 * - Đè thường: cùng loại, cùng số lá, lá cao nhất lớn hơn.
 * - Chặt: 3 đôi thông → heo lẻ; tứ quý → heo lẻ, đôi heo, 3 đôi thông;
 *   ≥4 đôi thông → heo lẻ, đôi heo, 3 đôi thông, tứ quý, (4 đôi thông nếu dài hơn).
 * - Đôi thông ≥5 đôi chỉ bị đè bởi đôi thông cùng độ dài lớn hơn.
 * - Sám cô heo: không gì chặt được.
 */
export function beats(a: Combo, b: Combo): boolean {
  if (a.type === b.type && a.cards.length === b.cards.length) {
    return a.top > b.top;
  }
  const bSingleTwo = b.type === 'single' && isTwo(b.top);
  const bPairTwo = b.type === 'pair' && isTwo(b.top);
  if (a.type === 'pairSeq') {
    if (a.len === 3) return bSingleTwo;
    // a.len ≥ 4
    if (bSingleTwo || bPairTwo) return true;
    if (b.type === 'quad') return true;
    if (b.type === 'pairSeq') return b.len === 3 || (b.len === 4 && a.len > 4);
    return false;
  }
  if (a.type === 'quad') {
    if (bSingleTwo || bPairTwo) return true;
    if (b.type === 'pairSeq') return b.len === 3;
    return false;
  }
  return false;
}

/** Nước a đè b có phải là "chặt" (hàng đè lên heo hoặc hàng) — có tính tiền. */
export function isChop(a: Combo, b: Combo): boolean {
  if (!isBomb(a)) return false;
  if (!(isTwos(b) || isBomb(b))) return false;
  return beats(a, b);
}

/** Giá của bộ bị chặt (đơn vị B): heo đen 0,5 · heo đỏ 1 · đôi heo = tổng · 3 đôi thông 1,5 · tứ quý 2 · ≥4 đôi thông 3. */
export function chopValue(b: Combo): number {
  const t = SCORING.chop;
  if (isTwos(b)) return b.cards.reduce((s, c) => s + twoValue(c, t.blackTwo, t.redTwo), 0);
  if (b.type === 'quad') return t.quad;
  if (b.type === 'pairSeq') return b.len >= 4 ? t.pairSeq4 : t.pairSeq3;
  return 0;
}
