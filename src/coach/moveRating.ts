import { candidateMoves } from '../ai/bots/expert';
import { decideHard } from '../ai/bots/hard';
import { aiEvaluate } from '../ai/client';
import { describeMove, explainReasons } from '../ai/explain';
import { type CandidateEval, evaluateMoves, sameMove } from '../ai/montecarlo';
import { isTwo } from '../engine/cards';
import { isBomb, parseCombo } from '../engine/combos';
import { isChop } from '../engine/compare';
import { currentTop } from '../engine/game';
import { deriveSeed } from '../engine/rng';
import { COACH_THRESHOLDS } from '../engine/rules.config';
import type { Move } from '../engine/types';
import { type PlayerView, legalMoves } from '../engine/view';
import type { MoveEvaluation, MoveGrade } from '../store/statsStore';

export const GRADE_LABELS: Record<MoveGrade, { label: string; cls: string }> = {
  best: { label: 'Tốt nhất', cls: 'bg-emerald-500 text-emerald-950' },
  good: { label: 'Tốt', cls: 'bg-emerald-600/80 text-white' },
  ok: { label: 'Tạm được', cls: 'bg-amber-400 text-amber-950' },
  inaccurate: { label: 'Thiếu chính xác', cls: 'bg-orange-500 text-white' },
  blunder: { label: 'Sai lầm', cls: 'bg-red-600 text-white' },
};

export function gradeFromDiff(diff: number): MoveGrade {
  if (diff <= COACH_THRESHOLDS.best) return 'best';
  if (diff <= COACH_THRESHOLDS.good) return 'good';
  if (diff <= COACH_THRESHOLDS.ok) return 'ok';
  if (diff <= COACH_THRESHOLDS.inaccurate) return 'inaccurate';
  return 'blunder';
}

function classifyMistake(view: PlayerView, played: Move, best: Move): string | undefined {
  const top = currentTop(view);
  const pCombo = played.type === 'play' ? parseCombo(played.cards) : null;
  const bCombo = best.type === 'play' ? parseCombo(best.cards) : null;
  const hasBao = view.handCounts.some((c, i) => i !== view.me && c === 1);

  if (top && bCombo && isChop(bCombo, top.combo) && played.type === 'pass') {
    return 'Bỏ lỡ cơ hội chặt';
  }
  if (hasBao && pCombo && pCombo.type === 'single' && !isTwo(pCombo.top) && bCombo && bCombo.type !== 'single') {
    return 'Đánh rác khi đối thủ báo';
  }
  if (pCombo && isTwo(pCombo.top) && bCombo && !isTwo(bCombo.top)) {
    return 'Phí heo sớm';
  }
  if (pCombo && isBomb(pCombo) && played.type === 'play' && best.type === 'pass') {
    return 'Xé hoặc dùng hàng chưa hợp lý';
  }
  return 'Chọn nước đi kém tối ưu';
}

function summarizeRating(
  view: PlayerView,
  moveIndex: number,
  played: Move,
  evals: CandidateEval[],
  names: string[] | undefined,
  fallbackReasons: string[],
): MoveEvaluation {
  const sorted = [...evals].sort((a, b) => b.utility - a.utility);
  const best = sorted[0];
  const playedEval = evals.find((e) => sameMove(e.move, played)) ?? best;
  const winRateDiff = Math.max(0, best.winRate - playedEval.winRate);
  const grade = sameMove(played, best.move) ? 'best' : gradeFromDiff(winRateDiff);

  const nameOf = (p: number) => names?.[p] ?? `Người ${p + 1}`;
  const bestCombo = best.move.type === 'play' ? parseCombo(best.move.cards) : null;
  const bestText = describeMove(best.move, bestCombo);

  let reason: string;
  if (grade === 'best' || grade === 'good') {
    reason = fallbackReasons[0] ?? `Nước đi chuẩn xác (${Math.round(playedEval.winRate * 100)}% cơ hội về Nhất).`;
  } else {
    const pctDiff = Math.max(1, Math.round(winRateDiff * 100));
    reason = `Lẽ ra nên ${bestText} (hơn ~${pctDiff}% cơ hội thắng).`;
    if (fallbackReasons[0] && sameMove(best.move, sorted[0].move)) {
      reason = `${reason} ${fallbackReasons[0]}`;
    }
  }

  void nameOf;
  return {
    moveIndex,
    grade,
    winRateDiff,
    playedWinRate: playedEval.winRate,
    bestWinRate: best.winRate,
    bestMove: best.move,
    reason,
    mistakeTag: grade === 'inaccurate' || grade === 'blunder' ? classifyMistake(view, played, best.move) : undefined,
  };
}

function buildCandidates(view: PlayerView, played: Move): { cands: Move[]; reasons: string[] } {
  const hard = decideHard(view, 'balanced');
  const cands = candidateMoves(view, hard, 7);
  if (!cands.some((m) => sameMove(m, played))) cands.push(played);
  const reasons = explainReasons(hard.reasons);
  return { cands, reasons };
}

/** Chấm nước đi đồng bộ (test & xem lại ván — CHỈ nhận PlayerView). */
export function evaluateHumanMoveSync(
  view: PlayerView,
  played: Move,
  moveIndex: number,
  opts: { names?: string[]; samples?: number; budgetMs?: number; seed?: number } = {},
): MoveEvaluation {
  const legal = legalMoves(view);
  if (legal.length <= 1) {
    return {
      moveIndex,
      grade: 'best',
      winRateDiff: 0,
      playedWinRate: 1,
      bestWinRate: 1,
      bestMove: played,
      reason: 'Chỉ có một lựa chọn hợp lệ duy nhất.',
    };
  }
  const { cands, reasons } = buildCandidates(view, played);
  const seed = opts.seed ?? deriveSeed(view.hand.length * 31 + moveIndex, view.history.length);
  const { evals } = evaluateMoves(view, cands, {
    seed,
    samples: opts.samples,
    budgetMs: opts.budgetMs ?? 350,
    minSamples: 6,
  });
  return summarizeRating(view, moveIndex, played, evals, opts.names, reasons);
}

/** Chấm nước đi qua Web Worker (không giật UI — CHỈ nhận PlayerView). */
export async function evaluateHumanMove(
  view: PlayerView,
  played: Move,
  moveIndex: number,
  opts: { names?: string[]; samples?: number; budgetMs?: number; seed?: number } = {},
): Promise<MoveEvaluation> {
  const legal = legalMoves(view);
  if (legal.length <= 1) {
    return {
      moveIndex,
      grade: 'best',
      winRateDiff: 0,
      playedWinRate: 1,
      bestWinRate: 1,
      bestMove: played,
      reason: 'Chỉ có một lựa chọn hợp lệ duy nhất.',
    };
  }
  const { cands, reasons } = buildCandidates(view, played);
  const seed = opts.seed ?? deriveSeed(view.hand.length * 31 + moveIndex, view.history.length);
  const { evals } = await aiEvaluate(view, cands, {
    seed,
    samples: opts.samples,
    budgetMs: opts.budgetMs ?? 380,
    minSamples: 6,
  });
  return summarizeRating(view, moveIndex, played, evals, opts.names, reasons);
}
