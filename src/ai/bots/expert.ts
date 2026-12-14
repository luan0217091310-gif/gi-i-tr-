import { enumerateCombos } from '../../engine/combos';
import type { Move } from '../../engine/types';
import type { PlayerView } from '../../engine/view';
import { legalMoves } from '../../engine/view';
import { type CandidateEval, evaluateMoves, sameMove } from '../montecarlo';
import type { PolicyResult } from '../policy';
import type { Personality, Reason } from '../types';
import { decideHard } from './hard';

/** Danh sách phương án đáng xét (để mô phỏng). */
export function candidateMoves(v: PlayerView, hard: PolicyResult, max = 8): Move[] {
  const out: Move[] = [];
  const add = (m: Move) => {
    if (out.length >= max) return;
    if (!out.some((x) => sameMove(x, m))) out.push(m);
  };
  const legal = legalMoves(v);
  if (legal.length <= max) {
    add(hard.move);
    for (const m of legal) add(m);
    return out;
  }
  add(hard.move);
  if (v.trick.plays.length === 0) {
    for (const g of hard.analysis.groups) add({ type: 'play', cards: g.combo.cards });
    // vài bộ chứa lá nhỏ nhất
    const low = Math.min(...v.hand);
    const withLow = enumerateCombos(v.hand)
      .filter((c) => c.cards.includes(low) && (v.requiredCard === null || c.cards.includes(v.requiredCard)))
      .sort((a, b) => b.cards.length - a.cards.length);
    for (const c of withLow.slice(0, 3)) add({ type: 'play', cards: c.cards });
  } else {
    for (const s of hard.scored) add(s.move);
    add({ type: 'pass' });
  }
  return out;
}

export interface ExpertResult {
  move: Move;
  reasons: Reason[];
  policy: PolicyResult;
  winRate: number;
  evals: CandidateEval[];
  samples: number;
}

/** Cao thủ: chính sách Khó + Monte Carlo trên các cách chia giả định. */
export function decideExpert(
  v: PlayerView,
  pers: Personality,
  opts: { seed: number; budgetMs?: number; samples?: number },
): ExpertResult {
  const hard = decideHard(v, pers);
  const cands = candidateMoves(v, hard);
  if (cands.length <= 1) {
    return { move: hard.move, reasons: hard.reasons, policy: hard, winRate: NaN, evals: [], samples: 0 };
  }
  const { evals, samples } = evaluateMoves(v, cands, {
    seed: opts.seed,
    budgetMs: opts.budgetMs ?? 600,
    samples: opts.samples,
    minSamples: 8,
  });
  const sorted = [...evals].sort((a, b) => b.utility - a.utility);
  let chosen = sorted[0];
  const hardEval = evals.find((e) => sameMove(e.move, hard.move));
  // Ưu tiên nước của chính sách nếu chênh lệch nhỏ (giảm nhiễu mô phỏng).
  if (hardEval && chosen.utility - hardEval.utility < 0.015) chosen = hardEval;
  const second = sorted.find((e) => !sameMove(e.move, chosen.move));
  const fromPolicy = hard.scored.find((s) => sameMove(s.move, chosen.move));
  const baseReasons: Reason[] = sameMove(chosen.move, hard.move)
    ? hard.reasons
    : fromPolicy
      ? fromPolicy.reasons
      : [];
  const reasons: Reason[] = [
    ...baseReasons.slice(0, 2),
    { t: 'mc', winRate: chosen.winRate, samples, second: second ? { move: second.move, winRate: second.winRate } : undefined },
  ];
  return { move: chosen.move, reasons, policy: hard, winRate: chosen.winRate, evals: sorted, samples };
}
