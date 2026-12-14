import { type Card, RANK_ACE, RANK_TWO, isRed, rankCounts } from './cards';
import { type InstantWinKind, INSTANT_WIN_LABELS, type RulesConfig } from './rules.config';

export interface InstantWinCtx {
  rules: RulesConfig;
  isFirstGame: boolean;
}

export interface InstantWin {
  kind: InstantWinKind;
  label: string;
}

function matches(kind: InstantWinKind, hand: readonly Card[], counts: number[], ctx: InstantWinCtx): boolean {
  switch (kind) {
    case 'dragon': {
      for (let r = 0; r <= RANK_ACE; r++) if (counts[r] === 0) return false;
      return true;
    }
    case 'quadTwos':
      return counts[RANK_TWO] === 4;
    case 'fivePairSeq': {
      let run = 0;
      for (let r = 0; r <= RANK_ACE; r++) {
        run = counts[r] >= 2 ? run + 1 : 0;
        if (run >= 5) return true;
      }
      return false;
    }
    case 'sixPairs': {
      // tứ quý tính là 2 đôi; sám cô tính 1 đôi
      let pairs = 0;
      for (let r = 0; r < 13; r++) pairs += Math.floor(counts[r] / 2);
      return pairs >= 6;
    }
    case 'fourTriples': {
      let triples = 0;
      for (let r = 0; r < 13; r++) if (counts[r] >= 3) triples++;
      return triples >= 4;
    }
    case 'sameColor': {
      const red = hand.filter(isRed).length;
      return red >= 12 || hand.length - red >= 12;
    }
    case 'quadThrees':
      return ctx.isFirstGame && counts[0] === 4;
  }
}

/** Kiểm tra tới trắng cho một tay bài; trả loại có ưu tiên cao nhất (hoặc null). */
export function detectInstantWin(hand: readonly Card[], ctx: InstantWinCtx): InstantWin | null {
  if (hand.length !== 13) return null;
  const counts = rankCounts(hand);
  for (const kind of ctx.rules.instantWinPriority) {
    if (!ctx.rules.instantWin[kind]) continue;
    if (matches(kind, hand, counts, ctx)) return { kind, label: INSTANT_WIN_LABELS[kind] };
  }
  return null;
}

/** Nhiều người cùng tới trắng: so theo ưu tiên, cùng loại so lá cao nhất trên tay. */
export function resolveInstantWinners(
  hands: readonly (readonly Card[])[],
  ctx: InstantWinCtx,
): { player: number; win: InstantWin } | null {
  let best: { player: number; win: InstantWin; prio: number; high: Card } | null = null;
  hands.forEach((hand, player) => {
    const win = detectInstantWin(hand, ctx);
    if (!win) return;
    const prio = ctx.rules.instantWinPriority.indexOf(win.kind);
    const high = Math.max(...hand);
    if (!best || prio < best.prio || (prio === best.prio && high > best.high)) {
      best = { player, win, prio, high };
    }
  });
  if (!best) return null;
  const b: { player: number; win: InstantWin } = best;
  return { player: b.player, win: b.win };
}
