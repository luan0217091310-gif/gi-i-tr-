import { type Card, cardsMask, fullDeck } from '../engine/cards';
import { currentTop } from '../engine/game';
import type { RulesConfig } from '../engine/rules.config';
import { orderAfter } from '../engine/scoring';
import type { GameState, PlayerId, TrickPlay } from '../engine/types';
import type { PlayerView } from '../engine/view';
import { type StrengthCtx, makeStrengthCtx } from './strength';

/** Thông tin một quyết định (dựng từ PlayerView, hoặc từ thế giới giả định trong mô phỏng). */
export interface DecisionCtx {
  me: PlayerId;
  n: number;
  rules: RulesConfig;
  hand: Card[];
  top: TrickPlay | null;
  requiredCard: Card | null;
  handCounts: number[];
  out: boolean[];
  passed: boolean[];
  /** Đối thủ còn chơi, theo thứ tự lượt sau mình. */
  opponents: PlayerId[];
  /** Đếm bài (cấp Khó trở lên). */
  sctx: StrengthCtx | null;
  ctxKey: string;
}

export function ctxFromView(v: PlayerView, counting: boolean): DecisionCtx {
  let sctx: StrengthCtx | null = null;
  let ctxKey = '';
  if (counting) {
    const seen = new Set<Card>([...v.hand, ...v.played]);
    const unseen = fullDeck().filter((c) => !seen.has(c));
    sctx = makeStrengthCtx(unseen);
    ctxKey = String(cardsMask(unseen));
  }
  return {
    me: v.me,
    n: v.n,
    rules: v.rules,
    hand: v.hand,
    top: currentTop(v),
    requiredCard: v.requiredCard,
    handCounts: v.handCounts,
    out: v.out,
    passed: v.trick.passed,
    opponents: orderAfter(v.n, v.me, v.rules.direction).filter((p) => !v.out[p]),
    sctx,
    ctxKey,
  };
}

/** Dùng trong mô phỏng: người chơi `p` chỉ "nhìn" bài của chính mình trong thế giới giả định. */
export function ctxFromState(s: GameState, p: PlayerId): DecisionCtx {
  return {
    me: p,
    n: s.n,
    rules: s.rules,
    hand: s.hands[p],
    top: currentTop(s),
    requiredCard: s.requiredCard,
    handCounts: s.hands.map((h) => h.length),
    out: s.out,
    passed: s.trick.passed,
    opponents: orderAfter(s.n, p, s.rules.direction).filter((q) => !s.out[q]),
    sctx: null,
    ctxKey: '',
  };
}

/** Người sẽ dẫn vòng nếu mọi người bỏ lượt sau bộ hiện tại. */
export function inheritLeader(ctx: DecisionCtx): PlayerId | null {
  if (!ctx.top) return null;
  const last = ctx.top.player;
  if (!ctx.out[last]) return last;
  for (const q of orderAfter(ctx.n, last, ctx.rules.direction)) if (!ctx.out[q]) return q;
  return null;
}
