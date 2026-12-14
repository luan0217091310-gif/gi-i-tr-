import type { Move } from '../engine/types';
import type { PlayerView } from '../engine/view';
import type { CandidateEval, EvalOptions } from './montecarlo';
import type { BotDecision, BotProfile, DecideOptions } from './types';

/**
 * Cầu nối gọi AI. Mặc định chạy trong Web Worker (Comlink) để giao diện không giật;
 * nếu môi trường không có Worker (test, SSR) thì chạy trực tiếp.
 */
export interface AiApi {
  decide(view: PlayerView, profile: BotProfile, opts: DecideOptions): Promise<BotDecision>;
  evaluate(view: PlayerView, moves: Move[], opts: EvalOptions): Promise<{ evals: CandidateEval[]; samples: number }>;
}

let direct: AiApi | null = null;

async function directApi(): Promise<AiApi> {
  if (!direct) {
    const [mod, mc] = await Promise.all([import('./index'), import('./montecarlo')]);
    direct = {
      decide: async (view, profile, opts) => mod.decide(view, profile, opts),
      evaluate: async (view, moves, opts) => mc.evaluateMoves(view, moves, opts),
    };
  }
  return direct;
}

let workerApi: Promise<AiApi> | null = null;

export function setAiApi(api: Promise<AiApi>): void {
  workerApi = api;
}

export async function aiDecide(view: PlayerView, profile: BotProfile, opts: DecideOptions): Promise<BotDecision> {
  const api = workerApi ? await workerApi : await directApi();
  return api.decide(view, profile, opts);
}

export async function aiEvaluate(view: PlayerView, moves: Move[], opts: EvalOptions): Promise<{ evals: CandidateEval[]; samples: number }> {
  const api = workerApi ? await workerApi : await directApi();
  return api.evaluate(view, moves, opts);
}
