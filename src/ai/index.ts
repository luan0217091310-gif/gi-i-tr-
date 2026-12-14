import { parseCombo } from '../engine/combos';
import { deriveSeed, mulberry32 } from '../engine/rng';
import type { Move } from '../engine/types';
import type { PlayerView } from '../engine/view';
import { decideExpert } from './bots/expert';
import { decideHard } from './bots/hard';
import { decideMedium } from './bots/medium';
import { decideNovice } from './bots/novice';
import { chatLine, explainReasons } from './explain';
import { analyzeHand, planString } from './handAnalyzer';
import { evaluateMoves } from './montecarlo';
import type { BotDecision, BotProfile, DecideOptions, Reason } from './types';

export * from './types';

function nameFn(opts: DecideOptions): (p: number) => string {
  return (p) => opts.names?.[p] ?? `Người ${p + 1}`;
}

/** Bot quyết định nước đi. CHỈ nhận PlayerView (không bao giờ thấy bài ẩn). */
export function decide(view: PlayerView, profile: BotProfile, opts: DecideOptions = {}): BotDecision {
  const seed = opts.seed ?? deriveSeed(view.handCounts.reduce((a, b) => a * 17 + b, 7), view.history.length);
  const rng = mulberry32(seed);
  const nameOf = nameFn(opts);
  let move: Move;
  let reasons: Reason[];
  let plan: string;
  let winRate: number | undefined;
  let alternatives: { move: Move; winRate: number }[] | undefined;

  switch (profile.level) {
    case 'novice': {
      const r = decideNovice(view, rng);
      move = r.move;
      reasons = r.reasons;
      plan = planString(analyzeHand(view.hand));
      break;
    }
    case 'medium': {
      const r = decideMedium(view, profile.personality);
      move = r.move;
      reasons = r.reasons;
      plan = planString(r.analysis);
      break;
    }
    case 'hard': {
      const r = decideHard(view, profile.personality);
      move = r.move;
      reasons = r.reasons;
      plan = planString(r.analysis);
      if (opts.samples !== 0 && (opts.budgetMs ?? 1) > 0) {
        const { evals } = evaluateMoves(view, [move], { seed, samples: opts.samples ?? 24 });
        winRate = evals[0]?.winRate;
      }
      break;
    }
    case 'expert': {
      const r = decideExpert(view, profile.personality, { seed, budgetMs: opts.budgetMs, samples: opts.samples });
      move = r.move;
      reasons = r.reasons;
      plan = planString(r.policy.analysis);
      winRate = Number.isFinite(r.winRate) ? r.winRate : undefined;
      alternatives = r.evals.slice(0, 3).map((e) => ({ move: e.move, winRate: e.winRate }));
      break;
    }
  }
  return {
    move,
    reasons: explainReasons(reasons, nameOf),
    plan,
    winRate,
    alternatives,
    chat: chatLine(reasons, rng),
  };
}

export { evaluateMoves } from './montecarlo';

export function moveCombo(m: Move) {
  return m.type === 'play' ? parseCombo(m.cards) : null;
}
