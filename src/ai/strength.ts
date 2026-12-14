import { type Card, RANK_ACE, RANK_TWO, rankCounts, rankOf, suitOf } from '../engine/cards';
import type { Combo } from '../engine/combos';

/**
 * Độ mạnh của bộ (0..1): khả năng không bị đè.
 * - Không có ngữ cảnh: ước lượng tĩnh theo số.
 * - Có ngữ cảnh (các lá chưa thấy): đếm số "bộ đè" còn có thể có ngoài kia.
 */
export function staticStrength(c: Combo): number {
  const r = rankOf(c.top);
  const s = suitOf(c.top);
  switch (c.type) {
    case 'single':
      if (r === RANK_TWO) return 0.86 + 0.045 * s;
      return 0.55 * (r / RANK_ACE) ** 2 + 0.01 * s;
    case 'pair':
      if (r === RANK_TWO) return 0.97;
      return 0.78 * (r / RANK_ACE) ** 1.5 + 0.01 * s;
    case 'triple':
      return r === RANK_TWO ? 1 : 0.45 + 0.5 * (r / RANK_ACE);
    case 'straight': {
      const t = Math.max(0, (r - 2) / 9);
      return Math.min(0.97, 0.12 + 0.55 * t + 0.13 * (c.len - 3));
    }
    case 'quad':
    case 'pairSeq':
      return 0.97;
  }
}

/** Số đơn vị bộ đè có thể còn ngoài kia (theo các lá chưa thấy). */
export function countBeaters(c: Combo, unseenCounts: number[], unseenSet: Set<Card>): number {
  const r = rankOf(c.top);
  switch (c.type) {
    case 'single': {
      let h = 0;
      for (let id = c.top + 1; id < 52; id++) if (unseenSet.has(id)) h++;
      return h;
    }
    case 'pair':
    case 'triple': {
      const k = c.type === 'pair' ? 2 : 3;
      let h = 0;
      for (let rr = r; rr <= RANK_TWO; rr++) {
        if (unseenCounts[rr] < k) continue;
        if (rr === r) {
          // cùng số: cần có lá chất cao hơn
          let higher = false;
          for (let s = suitOf(c.top) + 1; s < 4; s++) if (unseenSet.has(rr * 4 + s)) higher = true;
          if (higher && c.type === 'pair') h++;
        } else h++;
      }
      return h;
    }
    case 'straight': {
      const L = c.len;
      let h = 0;
      for (let end = r; end <= RANK_ACE; end++) {
        const start = end - L + 1;
        if (start < 0) continue;
        let ok = true;
        for (let x = start; x <= end; x++) if (unseenCounts[x] === 0) ok = false;
        if (!ok) continue;
        if (end === r) {
          let higher = false;
          for (let s = suitOf(c.top) + 1; s < 4; s++) if (unseenSet.has(end * 4 + s)) higher = true;
          if (higher) h++;
        } else h++;
      }
      return h;
    }
    case 'quad': {
      let h = 0;
      for (let rr = r + 1; rr <= RANK_TWO; rr++) if (unseenCounts[rr] === 4) h++;
      return h + pairSeqRuns(unseenCounts, 4);
    }
    case 'pairSeq': {
      let h = 0;
      if (c.len === 3) {
        for (let rr = 0; rr <= RANK_TWO; rr++) if (unseenCounts[rr] === 4) h++;
      }
      return h + pairSeqRuns(unseenCounts, c.len, r);
    }
  }
}

/** Số dải đôi thông dài ≥ L có thể tạo từ lá chưa thấy (đầu dải > minTop nếu có). */
function pairSeqRuns(counts: number[], L: number, minTop = -1): number {
  let h = 0;
  for (let end = L - 1; end <= RANK_ACE; end++) {
    if (end < minTop) continue;
    let ok = true;
    for (let x = end - L + 1; x <= end; x++) if (counts[x] < 2) ok = false;
    if (ok) h++;
  }
  return h;
}

/** Có hàng nào ngoài kia chặt được heo không. */
export function bombsPossible(unseenCounts: number[]): boolean {
  for (let r = 0; r <= RANK_TWO; r++) if (unseenCounts[r] === 4) return true;
  return pairSeqRuns(unseenCounts, 3) > 0;
}

export interface StrengthCtx {
  unseenCounts: number[];
  unseenSet: Set<Card>;
}

export function makeStrengthCtx(unseen: readonly Card[]): StrengthCtx {
  return { unseenCounts: rankCounts(unseen), unseenSet: new Set(unseen) };
}

export function contextStrength(c: Combo, ctx: StrengthCtx): number {
  const h = countBeaters(c, ctx.unseenCounts, ctx.unseenSet);
  let s: number;
  if (h === 0) s = 1;
  else {
    const k = c.type === 'single' ? 0.55 : c.type === 'straight' ? 1.4 : 1.1;
    s = 1 / (1 + k * h);
  }
  if (s === 1 && c.type !== 'quad' && c.type !== 'pairSeq' && rankOf(c.top) === RANK_TWO && c.type !== 'triple') {
    if (bombsPossible(ctx.unseenCounts)) s = 0.9;
  }
  return s;
}

/** Quân cái: không ai còn đè được (theo các lá chưa thấy). */
export function isMaster(c: Combo, ctx: StrengthCtx): boolean {
  return countBeaters(c, ctx.unseenCounts, ctx.unseenSet) === 0;
}
