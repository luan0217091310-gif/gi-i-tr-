import { decide } from '../ai';
import { aiDecide } from '../ai/client';
import { describeMove } from '../ai/explain';
import type { BotDecision } from '../ai/types';
import { parseCombo } from '../engine/combos';
import type { Move } from '../engine/types';
import type { PlayerView } from '../engine/view';

export interface HintOption {
  move: Move;
  label: string;
  winRate?: number;
}

export interface CoachHint {
  move: Move;
  reasons: string[];
  plan: string;
  winRate?: number;
  alternatives: HintOption[];
}

function toHint(d: BotDecision): CoachHint {
  const alts: HintOption[] = (d.alternatives ?? [{ move: d.move, winRate: d.winRate ?? NaN }]).slice(0, 3).map((a) => ({
    move: a.move,
    label: describeMove(a.move, a.move.type === 'play' ? parseCombo(a.move.cards) : null),
    winRate: Number.isFinite(a.winRate) ? a.winRate : undefined,
  }));
  return {
    move: d.move,
    reasons: d.reasons,
    plan: d.plan,
    winRate: d.winRate,
    alternatives: alts,
  };
}

/** Gợi ý đồng bộ (dùng trong test — CHỈ nhận PlayerView). */
export function computeHintSync(view: PlayerView, names?: string[], opts: { seed?: number; samples?: number; budgetMs?: number } = {}): CoachHint {
  const d = decide(view, { level: 'expert', personality: 'balanced' }, { names, seed: opts.seed, samples: opts.samples, budgetMs: opts.budgetMs ?? 500 });
  return toHint(d);
}

/** Gợi ý qua Web Worker để không giật giao diện (CHỈ nhận PlayerView). */
export async function computeHint(view: PlayerView, names?: string[], opts: { seed?: number; samples?: number; budgetMs?: number } = {}): Promise<CoachHint> {
  const d = await aiDecide(view, { level: 'expert', personality: 'balanced' }, { names, seed: opts.seed, samples: opts.samples, budgetMs: opts.budgetMs ?? 550 });
  return toHint(d);
}
