import { type Card, fullDeck, isTwo, rankOf } from '../engine/cards';
import { type Combo, enumerateCombos } from '../engine/combos';
import { beats } from '../engine/compare';
import { applyMove } from '../engine/game';
import { type Rng, mulberry32, shuffle } from '../engine/rng';
import type { GameState, Move, PlayerId } from '../engine/types';
import type { PlayerView } from '../engine/view';
import { ctxFromState } from './context';
import { type PolicyFeatures, policyDecide } from './policy';

/**
 * Cao thủ: Monte Carlo trên các cách chia giả định (PIMC / determinization).
 * - Lấy mẫu bài ẩn khớp thông tin đã biết (số lá mỗi người, lá đã ra), có suy luận mềm từ việc bỏ lượt.
 * - Mô phỏng tiếp bằng chính sách nhanh (cache phân tích theo bitmask).
 * - Dùng chung các cách chia cho mọi phương án (common random numbers) để so sánh công bằng.
 */

export const ROLLOUT_FEATURES: PolicyFeatures = { blockBao: true, pathToWin: true, leaderOut: false };

interface PassInfo {
  player: PlayerId;
  top: Combo;
}

/** Suy luận mềm: ai bỏ lượt trước bộ X thì có thể không còn bộ "rẻ" đè được X. */
function collectPasses(v: PlayerView): PassInfo[] {
  const out: PassInfo[] = [];
  let top: Combo | null = null;
  for (const h of v.history) {
    if (h.kind === 'play') {
      top = { type: h.comboType, cards: h.cards, top: h.cards[h.cards.length - 1], len: h.comboType === 'pairSeq' ? h.cards.length / 2 : h.cards.length };
    } else if (h.kind === 'trickWon') {
      top = null;
    } else if (h.kind === 'pass' && top && h.player !== v.me && !h.auto) {
      if (top.type === 'single' || top.type === 'pair') out.push({ player: h.player, top });
    }
  }
  return out;
}

function hasCheapBeater(hand: readonly Card[], top: Combo): boolean {
  for (const c of enumerateCombos(hand)) {
    if (c.type !== top.type || c.cards.length !== top.cards.length) continue;
    if (isTwo(c.top) && !isTwo(top.top)) continue;
    if (rankOf(c.top) > rankOf(top.top) + 3) continue;
    if (beats(c, top)) return true;
  }
  return false;
}

export interface World {
  state: GameState;
}

/** Tạo một thế giới giả định khớp với góc nhìn `v`. */
export function sampleWorld(v: PlayerView, rng: Rng, passes: PassInfo[] = collectPasses(v)): GameState {
  const seen = new Set<Card>([...v.hand, ...v.played]);
  const unseen = fullDeck().filter((c) => !seen.has(c));
  let hands: Card[][] = [];
  let undealt: Card[] = [];
  for (let attempt = 0; attempt < 6; attempt++) {
    const deck = shuffle(unseen, rng);
    hands = [];
    let pos = 0;
    for (let p = 0; p < v.n; p++) {
      if (p === v.me) {
        hands.push([...v.hand]);
        continue;
      }
      const k = v.handCounts[p];
      hands.push(deck.slice(pos, pos + k).sort((a, b) => a - b));
      pos += k;
    }
    undealt = deck.slice(pos);
    // Rejection mềm theo suy luận bỏ lượt
    let w = 1;
    for (const ps of passes) if (hasCheapBeater(hands[ps.player], ps.top)) w *= 0.55;
    if (rng() < w) break;
  }
  return {
    rules: v.rules,
    n: v.n,
    seed: 0,
    isFirstGame: v.isFirstGame,
    initialHands: [],
    hands,
    undealt,
    turn: v.turn,
    trick: { leader: v.trick.leader, plays: [...v.trick.plays], passed: [...v.trick.passed] },
    trickCount: v.trickCount,
    finished: [...v.finished],
    cong: [...v.cong],
    out: [...v.out],
    hasPlayed: [...v.hasPlayed],
    requiredCard: v.requiredCard,
    chopChain: v.chopChain ? { ...v.chopChain } : null,
    coinEvents: [],
    history: [],
    moveCount: 0,
    phase: 'playing',
    instantWin: null,
    result: null,
  };
}

export interface RolloutOutcome {
  first: boolean;
  /** 1 = Nhất … 0 = Bét */
  placeScore: number;
}

/** Mô phỏng đến khi biết hạng của `me`. */
export function rollout(start: GameState, me: PlayerId, feat: PolicyFeatures = ROLLOUT_FEATURES): RolloutOutcome {
  let s = start;
  let guard = 0;
  while (s.phase === 'playing' && !s.out[me] && guard++ < 500) {
    const p = s.turn;
    const res = policyDecide(ctxFromState(s, p), feat, 'balanced');
    s = applyMove(s, p, res.move);
  }
  const n = s.n;
  let place: number;
  if (s.result) place = s.result.ranking.indexOf(me);
  else if (s.finished.includes(me)) place = s.finished.indexOf(me);
  else if (s.cong.includes(me)) place = n - 1;
  else place = n - 1;
  return { first: s.finished[0] === me, placeScore: n > 1 ? 1 - place / (n - 1) : 1 };
}

export function utilityOf(o: RolloutOutcome): number {
  return (o.first ? 0.6 : 0) + 0.4 * o.placeScore;
}

export interface CandidateEval {
  move: Move;
  winRate: number;
  utility: number;
  n: number;
}

export interface EvalOptions {
  seed: number;
  /** Số mẫu cố định. */
  samples?: number;
  /** Ngân sách thời gian (ms), dùng khi không có samples. */
  budgetMs?: number;
  minSamples?: number;
  maxSamples?: number;
}

const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Đánh giá các phương án bằng mô phỏng từ góc nhìn `v` (chỉ PlayerView). */
export function evaluateMoves(v: PlayerView, moves: Move[], opts: EvalOptions): { evals: CandidateEval[]; samples: number } {
  const rng = mulberry32(opts.seed);
  const passes = collectPasses(v);
  const stats = moves.map(() => ({ wins: 0, util: 0, n: 0 }));
  const start = now();
  const minS = opts.minSamples ?? 6;
  const maxS = opts.samples ?? opts.maxSamples ?? 400;
  const budget = opts.budgetMs ?? 600;
  let samples = 0;
  while (samples < maxS) {
    if (opts.samples === undefined && samples >= minS && now() - start > budget) break;
    const world = sampleWorld(v, rng, passes);
    for (let i = 0; i < moves.length; i++) {
      let s: GameState;
      try {
        s = applyMove(world, v.me, moves[i]);
      } catch {
        continue;
      }
      const o = rollout(s, v.me);
      stats[i].wins += o.first ? 1 : 0;
      stats[i].util += utilityOf(o);
      stats[i].n++;
    }
    samples++;
  }
  const evals = moves.map((move, i) => ({
    move,
    winRate: stats[i].n ? stats[i].wins / stats[i].n : 0,
    utility: stats[i].n ? stats[i].util / stats[i].n : 0,
    n: stats[i].n,
  }));
  return { evals, samples };
}

export function sameMove(a: Move, b: Move): boolean {
  if (a.type !== b.type) return false;
  if (a.type === 'pass' || b.type === 'pass') return true;
  if (a.cards.length !== b.cards.length) return false;
  const sa = [...a.cards].sort((x, y) => x - y);
  const sb = [...b.cards].sort((x, y) => x - y);
  return sa.every((c, i) => c === sb[i]);
}
