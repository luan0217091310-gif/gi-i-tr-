/**
 * Cho bot tự đấu: dùng chung cho test và script đấu giải.
 */
import { decide } from '../src/ai';
import type { BotProfile } from '../src/ai/types';
import { DEFAULT_RULES, type GameState, type PlayerCount, type RulesConfig, applyMove, newGame, toPlayerView } from '../src/engine';

export interface SelfPlayOptions {
  seed: number;
  profiles: BotProfile[];
  rules?: Partial<RulesConfig>;
  isFirstGame?: boolean;
  previousWinner?: number | null;
  expertSamples?: number;
  maxSteps?: number;
}

export function playGame(o: SelfPlayOptions): GameState {
  const rules: RulesConfig = { ...DEFAULT_RULES, numPlayers: o.profiles.length as PlayerCount, ...o.rules };
  let s = newGame({ rules, seed: o.seed, isFirstGame: o.isFirstGame ?? true, previousWinner: o.previousWinner ?? null });
  let steps = 0;
  while (s.phase === 'playing') {
    const p = s.turn;
    const view = toPlayerView(s, p);
    const d = decide(view, o.profiles[p], {
      seed: (o.seed * 31 + steps) >>> 0,
      samples: o.profiles[p].level === 'expert' ? (o.expertSamples ?? 12) : 0,
    });
    s = applyMove(s, p, d.move);
    if (++steps > (o.maxSteps ?? 1500)) throw new Error(`Ván ${o.seed} bị treo`);
  }
  return s;
}
