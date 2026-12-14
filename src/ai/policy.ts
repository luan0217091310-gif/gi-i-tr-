import { RANK_ACE, rankOf, removeCards, suitOf } from '../engine/cards';
import { type Combo, isBomb, isTwos } from '../engine/combos';
import { chopValue, isChop } from '../engine/compare';
import type { Move } from '../engine/types';
import { legalPlays } from '../engine/view';
import { type DecisionCtx, inheritLeader } from './context';
import { type AnalyzedCombo, type HandAnalysis, analyzeHand } from './handAnalyzer';
import { isMaster } from './strength';
import type { Personality, Reason } from './types';

/**
 * Chính sách heuristic dùng chung cho bot Trung bình, Khó và cho mô phỏng nhanh của Cao thủ.
 * Các "feature" bật dần theo cấp độ.
 */
export interface PolicyFeatures {
  /** Chặn người báo / người sắp về. */
  blockBao: boolean;
  /** Tính đường về: đủ quân cái thì đi một mạch. */
  pathToWin: boolean;
  /** Tận dụng quyền dẫn vòng khi người vừa thắng vòng đã về. */
  leaderOut: boolean;
}

export const MEDIUM_FEATURES: PolicyFeatures = { blockBao: false, pathToWin: false, leaderOut: false };
export const HARD_FEATURES: PolicyFeatures = { blockBao: true, pathToWin: true, leaderOut: true };

export interface ScoredMove {
  move: Move;
  combo: Combo | null;
  util: number;
  reasons: Reason[];
}

export interface PolicyResult {
  move: Move;
  combo: Combo | null;
  reasons: Reason[];
  analysis: HandAnalysis;
  /** Các phương án đã chấm (giảm dần). */
  scored: ScoredMove[];
}

const TWO_PENALTY: Record<Personality, number> = { cautious: 1.5, balanced: 1.1, aggressive: 0.7 };
const PASS_THRESHOLD: Record<Personality, number> = { cautious: 0.45, balanced: 0.3, aggressive: 0.1 };
const CHOP_BONUS: Record<Personality, number> = { cautious: 0.8, balanced: 1.5, aggressive: 2.2 };

const playOf = (c: Combo): Move => ({ type: 'play', cards: c.cards });
const PASS_MOVE: Move = { type: 'pass' };

function isMasterish(ctx: DecisionCtx, g: AnalyzedCombo): boolean {
  if (ctx.sctx) return isMaster(g.combo, ctx.sctx);
  return g.strength >= 0.95;
}

function precious(c: Combo): boolean {
  return isTwos(c) || isBomb(c);
}

/** Những bộ đáng giữ (heo, hàng) để nêu trong lời giải thích. */
function keepList(groups: AnalyzedCombo[], played: Combo): Combo[] {
  return groups.map((g) => g.combo).filter((c) => c !== played && precious(c)).slice(0, 2);
}

export function decideLead(ctx: DecisionCtx, feat: PolicyFeatures): PolicyResult {
  const A = analyzeHand(ctx.hand, ctx.sctx, ctx.ctxKey);
  const groups = A.groups;
  const scoredFromGroups = (): ScoredMove[] =>
    groups.map((g, i) => ({ move: playOf(g.combo), combo: g.combo, util: -i, reasons: [] }));

  // Nước đầu phải chứa 3♠ (hoặc lá nhỏ nhất): chọn bộ chứa lá đó mà phần còn lại xếp tốt nhất.
  if (ctx.requiredCard !== null) {
    const req = ctx.requiredCard;
    const options = legalPlays(ctx.hand, null, req);
    let best: Combo = options[0];
    let bestVal = Infinity;
    for (const c of options) {
      const rest = analyzeHand(removeCards(ctx.hand, c.cards), ctx.sctx, ctx.ctxKey);
      const v = rest.score - 0.05 * c.cards.length - (precious(c) ? -1 : 0);
      if (v < bestVal) {
        bestVal = v;
        best = c;
      }
    }
    const reasons: Reason[] = [{ t: 'first', combo: best, required: req }];
    return { move: playOf(best), combo: best, reasons, analysis: A, scored: [{ move: playOf(best), combo: best, util: 0, reasons }] };
  }

  if (groups.length === 1) {
    const c = groups[0].combo;
    const reasons: Reason[] = [{ t: 'leadLast', combo: c }];
    return { move: playOf(c), combo: c, reasons, analysis: A, scored: scoredFromGroups() };
  }

  const finish = (c: Combo, reasons: Reason[]): PolicyResult => {
    const keep = keepList(groups, c);
    if (keep.length && !precious(c)) reasons.push({ t: 'keep', items: keep });
    return { move: playOf(c), combo: c, reasons, analysis: A, scored: scoredFromGroups() };
  };

  if (feat.pathToWin) {
    const masters = groups.filter((g) => isMasterish(ctx, g));
    const rest = groups.filter((g) => !isMasterish(ctx, g));
    if (masters.length >= 1 && rest.length <= 1) {
      // đánh quân cái trước (bộ nhiều lá trước), bộ cuối cùng để sau
      const m = [...masters].sort((a, b) => b.combo.cards.length - a.combo.cards.length || a.combo.top - b.combo.top)[0];
      return finish(m.combo, [{ t: 'pathToWin', combo: m.combo, remaining: groups.length }]);
    }
  }

  const nonPrecious = groups.filter((g) => !precious(g.combo));
  const pool = nonPrecious.length ? nonPrecious : groups;

  if (feat.blockBao) {
    const bao = ctx.opponents.filter((p) => ctx.handCounts[p] === 1);
    const two = ctx.opponents.filter((p) => ctx.handCounts[p] === 2);
    if (bao.length) {
      const nonSingles = pool.filter((g) => g.combo.type !== 'single');
      const allNonSingles = groups.filter((g) => g.combo.type !== 'single');
      const pickFrom = nonSingles.length ? nonSingles : allNonSingles;
      if (pickFrom.length) {
        return finish(pickFrom[0].combo, [{ t: 'blockBaoLead', combo: pickFrom[0].combo, who: bao, forcedSingle: false }]);
      }
      // Chỉ còn rác: đánh quân cái nếu có, không thì lá lớn nhất.
      const singles = [...groups].sort((a, b) => b.combo.top - a.combo.top);
      const master = singles.find((g) => isMasterish(ctx, g));
      const c = (master ?? singles[0]).combo;
      return finish(c, [{ t: 'blockBaoLead', combo: c, who: bao, forcedSingle: true }]);
    }
    if (two.length) {
      const nonPairs = pool.filter((g) => g.combo.type !== 'pair' || isMasterish(ctx, g));
      if (nonPairs.length && nonPairs[0] !== pool[0]) {
        return finish(nonPairs[0].combo, [{ t: 'avoidPairLead', combo: nonPairs[0].combo, who: two }]);
      }
    }
  }

  const c = pool[0].combo;
  return finish(c, [{ t: 'leadWeakest', combo: c }]);
}

export function decideFollow(ctx: DecisionCtx, feat: PolicyFeatures, pers: Personality): PolicyResult {
  const A = analyzeHand(ctx.hand, ctx.sctx, ctx.ctxKey);
  const top = ctx.top;
  if (!top) throw new Error('decideFollow cần bộ trên bàn');
  const plays = legalPlays(ctx.hand, top.combo, null);
  if (!plays.length) {
    const reasons: Reason[] = [{ t: 'passNoBeat' }];
    return { move: PASS_MOVE, combo: null, reasons, analysis: A, scored: [{ move: PASS_MOVE, combo: null, util: 0, reasons }] };
  }

  const base = A.score;
  const groupKeys = new Set(A.groups.map((g) => g.combo.cards.join(',')));
  const oppCounts = ctx.opponents.map((p) => ctx.handCounts[p]);
  const minOpp = oppCounts.length ? Math.min(...oppCounts) : 13;

  // Nguy hiểm: người vừa đánh sắp về (sẽ dẫn vòng) hoặc người chưa bỏ lượt có thể về bằng bộ cùng loại.
  const topOwnerDanger = !ctx.out[top.player] && ctx.handCounts[top.player] <= 2 && top.player !== ctx.me;
  const followers = ctx.opponents.filter((p) => p !== top.player && !ctx.passed[p]);
  const followDanger = followers.filter((p) => ctx.handCounts[p] === top.combo.cards.length || ctx.handCounts[p] === 1);
  const danger = feat.blockBao && (topOwnerDanger || followDanger.length > 0);
  const dangerWho = [...(topOwnerDanger ? [top.player] : []), ...followDanger];

  const scored: ScoredMove[] = plays.map((c) => {
    const rest = removeCards(ctx.hand, c.cards);
    const reasons: Reason[] = [];
    if (rest.length === 0) {
      return { move: playOf(c), combo: c, util: 100, reasons: [{ t: 'leadLast', combo: c }] };
    }
    const restA = analyzeHand(rest, ctx.sctx, ctx.ctxKey);
    const value = base - restA.score;
    const exact = groupKeys.has(c.cards.join(','));
    let util = value - 0.002 * c.top;
    const chop = isChop(c, top.combo);
    if (chop) {
      util += CHOP_BONUS[pers] + chopValue(top.combo);
      reasons.push({ t: 'chop', combo: c, top: top.combo, value: chopValue(top.combo) });
    } else if (isBomb(c)) {
      util -= 1.5;
    }
    if (isTwos(c)) {
      let pen = TWO_PENALTY[pers];
      let why: 'regain' | 'endgame' | 'danger' | 'only' = 'only';
      if (rankOf(top.combo.top) >= RANK_ACE) {
        pen -= 0.5;
        why = 'regain';
      }
      if (rest.length <= 3) {
        pen -= 0.7;
        why = 'endgame';
      }
      if (feat.blockBao && minOpp <= 2) {
        pen -= 0.7;
        why = 'danger';
      }
      util -= Math.max(0, pen);
      if (!chop) reasons.push({ t: 'useTwo', combo: c, why });
    }
    if (danger) {
      util += 2.5 + (top.combo.type === 'single' ? 0.15 * rankOf(c.top) + 0.01 * suitOf(c.top) : 0);
      reasons.push({ t: 'blockBaoBeat', combo: c, who: dangerWho });
    }
    if (ctx.sctx && isMaster(c, ctx.sctx)) {
      util += 0.3;
      reasons.push({ t: 'master', combo: c });
    }
    if (!reasons.length) reasons.push({ t: 'beat', combo: c, top: top.combo, exactGroup: exact });
    return { move: playOf(c), combo: c, util, reasons };
  });
  scored.sort((a, b) => b.util - a.util);

  let threshold = PASS_THRESHOLD[pers];
  let passReason: Reason | null = null;
  if (feat.leaderOut && ctx.out[top.player] && inheritLeader(ctx) === ctx.me) {
    threshold += 0.8;
    passReason = { t: 'passLeaderOut', who: top.player };
  }

  const best = scored[0];
  const passReasons: Reason[] = passReason
    ? [passReason]
    : best.combo && isTwos(best.combo)
      ? [{ t: 'passKeepTwo', two: best.combo }]
      : [{ t: 'passKeep', best: best.combo }];
  const passScored: ScoredMove = { move: PASS_MOVE, combo: null, util: threshold, reasons: passReasons };
  const all = [...scored, passScored].sort((a, b) => b.util - a.util);

  if (best.util < threshold) {
    return { move: PASS_MOVE, combo: null, reasons: passReasons, analysis: A, scored: all };
  }
  return { move: best.move, combo: best.combo, reasons: best.reasons, analysis: A, scored: all };
}

export function policyDecide(ctx: DecisionCtx, feat: PolicyFeatures, pers: Personality): PolicyResult {
  return ctx.top ? decideFollow(ctx, feat, pers) : decideLead(ctx, feat);
}
