import { type Card, cardLabel, containsAll, fullDeck, removeCards, sortCards } from './cards';
import { type Combo, comboName, isBomb, isTwos, parseCombo } from './combos';
import { beats, chopValue, isChop } from './compare';
import { resolveInstantWinners } from './instantWin';
import { mulberry32, shuffle } from './rng';
import { type RulesConfig, cloneRules } from './rules.config';
import { computeResult, nextPlayerOf, orderAfter } from './scoring';
import type { GameState, Move, PlayerId, Trick, TrickPlay } from './types';

export class IllegalMoveError extends Error {}

export const HAND_SIZE = 13;

export interface NewGameOptions {
  rules: RulesConfig;
  seed: number;
  /** Ván đầu của bàn: người có 3♠ (hoặc lá nhỏ nhất) đi trước. */
  isFirstGame: boolean;
  /** Người về Nhất ván trước (đi trước, đánh tự do). */
  previousWinner?: PlayerId | null;
}

/** Xào và chia bài theo seed. */
export function dealHands(n: number, seed: number): { hands: Card[][]; undealt: Card[] } {
  const deck = shuffle(fullDeck(), mulberry32(seed));
  const hands: Card[][] = [];
  for (let i = 0; i < n; i++) hands.push(sortCards(deck.slice(i * HAND_SIZE, (i + 1) * HAND_SIZE)));
  return { hands, undealt: sortCards(deck.slice(n * HAND_SIZE)) };
}

export function newGame(opts: NewGameOptions): GameState {
  const n = opts.rules.numPlayers;
  const { hands, undealt } = dealHands(n, opts.seed);
  return createGameFromHands({ ...opts, hands, undealt });
}

export interface FromHandsOptions extends NewGameOptions {
  hands: Card[][];
  undealt?: Card[];
}

export function createGameFromHands(opts: FromHandsOptions): GameState {
  const rules = cloneRules(opts.rules);
  const n = opts.hands.length;
  const hands = opts.hands.map(sortCards);

  // Người đi đầu
  let turn: PlayerId = 0;
  let requiredCard: Card | null = null;
  const prev = opts.previousWinner;
  if (!opts.isFirstGame && prev !== undefined && prev !== null && prev >= 0 && prev < n) {
    turn = prev;
  } else {
    let lowest = Infinity;
    hands.forEach((h, p) => {
      if (h.length && h[0] < lowest) {
        lowest = h[0];
        turn = p;
      }
    });
    if (opts.isFirstGame && rules.mustPlayLowestFirst && Number.isFinite(lowest)) requiredCard = lowest;
  }

  const state: GameState = {
    rules,
    n,
    seed: opts.seed,
    isFirstGame: opts.isFirstGame,
    initialHands: hands.map((h) => [...h]),
    hands,
    undealt: sortCards(opts.undealt ?? []),
    turn,
    trick: { leader: turn, plays: [], passed: new Array<boolean>(n).fill(false) },
    trickCount: 0,
    finished: [],
    cong: [],
    out: new Array<boolean>(n).fill(false),
    hasPlayed: new Array<boolean>(n).fill(false),
    requiredCard,
    chopChain: null,
    coinEvents: [],
    history: [],
    moveCount: 0,
    phase: 'playing',
    instantWin: null,
    result: null,
  };

  if (hands.every((h) => h.length === HAND_SIZE)) {
    const iw = resolveInstantWinners(hands, { rules, isFirstGame: opts.isFirstGame });
    if (iw) {
      state.instantWin = { player: iw.player, kind: iw.win.kind, label: iw.win.label };
      state.phase = 'ended';
      state.result = computeResult(state);
    }
  }
  return state;
}

export interface CustomStateOptions {
  rules: RulesConfig;
  hands: Card[][];
  turn: PlayerId;
  /** Bộ đang nằm trên bàn (người đánh + lá). */
  current?: { by: PlayerId; cards: Card[] } | null;
  passed?: PlayerId[];
  /** Mặc định: mọi người đã đánh ít nhất 1 lá (không xét cóng). */
  hasPlayed?: boolean[];
  seed?: number;
}

/** Tạo trạng thái giữa ván (thế bài, test). */
export function createCustomState(o: CustomStateOptions): GameState {
  const n = o.hands.length;
  const passed = new Array<boolean>(n).fill(false);
  for (const p of o.passed ?? []) passed[p] = true;
  const plays: TrickPlay[] = [];
  let leader = o.turn;
  if (o.current) {
    const combo = parseCombo(o.current.cards);
    if (!combo) throw new Error('Bộ trên bàn không hợp lệ');
    plays.push({ player: o.current.by, combo, chop: false, intercept: false });
    leader = o.current.by;
  }
  const hands = o.hands.map(sortCards);
  const out = hands.map((h) => h.length === 0);
  return {
    rules: cloneRules(o.rules),
    n,
    seed: o.seed ?? 1,
    isFirstGame: false,
    initialHands: hands.map((h) => [...h]),
    hands,
    undealt: [],
    turn: o.turn,
    trick: { leader, plays, passed },
    trickCount: 0,
    finished: [],
    cong: [],
    out,
    hasPlayed: o.hasPlayed ? [...o.hasPlayed] : new Array<boolean>(n).fill(true),
    requiredCard: null,
    chopChain: null,
    coinEvents: [],
    history: [],
    moveCount: 0,
    phase: 'playing',
    instantWin: null,
    result: null,
  };
}

export function currentTop(s: { trick: Trick }): TrickPlay | null {
  const plays = s.trick.plays;
  return plays.length ? plays[plays.length - 1] : null;
}

export function activePlayers(s: GameState): PlayerId[] {
  const out: PlayerId[] = [];
  for (let p = 0; p < s.n; p++) if (!s.out[p]) out.push(p);
  return out;
}

/** Có được chen ngang bằng ≥4 đôi thông khi đã bỏ lượt không (luật tuỳ chọn). */
export function canIntercept(s: GameState, player: PlayerId, combo: Combo): boolean {
  if (!s.rules.pairSeqInterrupt) return false;
  if (player === s.turn || s.out[player] || !s.trick.passed[player]) return false;
  const top = currentTop(s);
  if (!top || top.player === player) return false;
  if (!(isTwos(top.combo) || isBomb(top.combo))) return false;
  if (combo.type !== 'pairSeq' || combo.len < 4) return false;
  return beats(combo, top.combo);
}

/** Trả lý do sai luật, hoặc null nếu hợp lệ. */
export function validateMove(s: GameState, player: PlayerId, move: Move): string | null {
  if (s.phase !== 'playing') return 'Ván đã kết thúc.';
  if (player < 0 || player >= s.n) return 'Người chơi không hợp lệ.';
  if (s.out[player]) return 'Bạn đã hết lượt chơi ván này.';
  const top = currentTop(s);

  if (move.type === 'pass') {
    if (player !== s.turn) return 'Chưa đến lượt.';
    if (!top) return 'Đang dẫn vòng, không được bỏ lượt.';
    return null;
  }

  const cards = move.cards;
  if (!cards.length) return 'Chưa chọn lá nào.';
  if (new Set(cards).size !== cards.length) return 'Lá bài bị trùng.';
  if (!containsAll(s.hands[player], cards)) return 'Lá bài không có trên tay.';
  const combo = parseCombo(cards);
  if (!combo) return 'Bộ bài không hợp lệ.';

  if (player !== s.turn) {
    return canIntercept(s, player, combo) ? null : 'Chưa đến lượt.';
  }
  if (s.trick.passed[player]) return 'Bạn đã bỏ lượt trong vòng này.';
  if (!top) {
    if (s.requiredCard !== null && !cards.includes(s.requiredCard)) {
      return `Nước đầu phải có ${cardLabel(s.requiredCard)}.`;
    }
    return null;
  }
  if (!beats(combo, top.combo)) return `Không đè được ${comboName(top.combo)}.`;
  return null;
}

export function isLegal(s: GameState, player: PlayerId, move: Move): boolean {
  return validateMove(s, player, move) === null;
}

function cloneState(s: GameState): GameState {
  return {
    ...s,
    hands: [...s.hands],
    trick: { leader: s.trick.leader, plays: [...s.trick.plays], passed: [...s.trick.passed] },
    finished: [...s.finished],
    cong: [...s.cong],
    out: [...s.out],
    hasPlayed: [...s.hasPlayed],
    coinEvents: [...s.coinEvents],
    history: [...s.history],
  };
}

function firstActiveAfter(s: GameState, p: PlayerId): PlayerId {
  for (const q of orderAfter(s.n, p, s.rules.direction)) if (!s.out[q]) return q;
  return p;
}

function shouldEnd(s: GameState): boolean {
  if (s.rules.endMode === 'count') return s.finished.length >= 1;
  return activePlayers(s).length <= 1;
}

function endGame(s: GameState): void {
  s.phase = 'ended';
  s.chopChain = null;
  s.result = computeResult(s);
}

/** Chuyển lượt sau khi `actor` vừa đánh/bỏ lượt; hết vòng thì dọn bàn. */
function advance(s: GameState, actor: PlayerId): void {
  const top = currentTop(s);
  if (!top) return;
  const lastPlayer = top.player;
  for (const p of orderAfter(s.n, actor, s.rules.direction)) {
    if (p === lastPlayer || s.out[p] || s.trick.passed[p]) continue;
    s.turn = p;
    return;
  }
  // Tất cả bỏ lượt → người đánh sau cùng thắng vòng.
  const leader = s.out[lastPlayer] ? firstActiveAfter(s, lastPlayer) : lastPlayer;
  s.history.push({ kind: 'trickWon', player: lastPlayer, nextLeader: leader });
  s.trick = { leader, plays: [], passed: new Array<boolean>(s.n).fill(false) };
  s.trickCount++;
  s.chopChain = null;
  s.turn = leader;
}

export interface ApplyOptions {
  /** Nước tự động khi hết giờ. */
  auto?: boolean;
}

/** Reducer thuần: trả state mới, ném IllegalMoveError nếu sai luật. */
export function applyMove(state: GameState, player: PlayerId, move: Move, opts: ApplyOptions = {}): GameState {
  const err = validateMove(state, player, move);
  if (err) throw new IllegalMoveError(err);
  const s = cloneState(state);
  const auto = !!opts.auto;

  if (move.type === 'pass') {
    s.trick.passed[player] = true;
    s.history.push({ kind: 'pass', player, auto });
    s.moveCount++;
    advance(s, player);
    return s;
  }

  const combo = parseCombo(move.cards) as Combo;
  const top = currentTop(s);
  const intercept = player !== s.turn;
  const chop = top ? isChop(combo, top.combo) : false;

  s.hands[player] = removeCards(s.hands[player], combo.cards);
  s.hasPlayed[player] = true;
  s.requiredCard = null;

  if (chop && top) {
    const value = chopValue(top.combo);
    let total = value;
    const chained = s.chopChain !== null && s.chopChain.chopper === top.player;
    if (chained && s.chopChain) {
      s.coinEvents.push({
        kind: 'refund',
        from: s.chopChain.chopper,
        to: s.chopChain.victim,
        amount: s.chopChain.total,
        note: 'Hoàn tiền chặt trước (chặt chồng)',
        moveIndex: s.moveCount,
      });
      total = s.chopChain.total + value;
    }
    s.coinEvents.push({
      kind: 'chop',
      from: top.player,
      to: player,
      amount: total,
      note: chained ? `Bị chặt chồng (${comboName(top.combo)}), chịu cộng dồn` : `Bị chặt ${comboName(top.combo)}`,
      moveIndex: s.moveCount,
    });
    s.chopChain = { total, chopper: player, victim: top.player };
  } else {
    s.chopChain = null;
  }

  if (intercept) s.trick.passed[player] = false;
  s.trick.plays.push({ player, combo, chop, intercept });
  s.history.push({
    kind: 'play',
    player,
    cards: combo.cards,
    comboType: combo.type,
    chop,
    intercept,
    auto,
    leading: top === null,
  });
  s.moveCount++;

  if (s.hands[player].length === 0) {
    s.finished.push(player);
    s.out[player] = true;
    s.history.push({ kind: 'out', player, place: s.finished.length });
    if (s.finished.length === 1) {
      for (const p of orderAfter(s.n, player, s.rules.direction)) {
        if (!s.out[p] && !s.hasPlayed[p]) {
          s.cong.push(p);
          s.out[p] = true;
          s.history.push({ kind: 'cong', player: p });
        }
      }
    }
    if (shouldEnd(s)) {
      endGame(s);
      return s;
    }
  }
  advance(s, player);
  return s;
}

/** Hết giờ lượt: đang đè → bỏ lượt; đang dẫn vòng → đánh lá nhỏ nhất (vẫn theo luật 3♠). */
export function timeoutMove(s: GameState): Move {
  const p = s.turn;
  if (currentTop(s)) return { type: 'pass' };
  const hand = sortCards(s.hands[p]);
  const card = s.requiredCard !== null && hand.includes(s.requiredCard) ? s.requiredCard : hand[0];
  return { type: 'play', cards: [card] };
}

export function nextPlayer(s: GameState, p: PlayerId): PlayerId {
  return nextPlayerOf(s.n, p, s.rules.direction);
}
