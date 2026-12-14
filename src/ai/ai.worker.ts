import { expose } from 'comlink';
import { decide } from './index';
import { evaluateMoves } from './montecarlo';
import type { AiApi } from './client';

const api: AiApi = {
  decide: async (view, profile, opts) => decide(view, profile, opts),
  evaluate: async (view, moves, opts) => evaluateMoves(view, moves, opts),
};

expose(api);
