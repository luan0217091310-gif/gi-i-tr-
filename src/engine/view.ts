import { type Card, fullDeck, sortCards } from './cards';
import { type Combo, enumerateCombos, isBomb, isTwos } from './combos';
import { beats } from './compare';
import { currentTop } from './game';
import type { RulesConfig } from './rules.config';
import type { ChopChain, CoinEvent, GameState, HistoryEntry, Move, PlayerId, Trick } from './types';

/**
 * Góc nhìn của MỘT người chơi: chỉ có bài của mình + thông tin công khai.
 * Bot và HLV chỉ được nhận kiểu này, không bao giờ nhận GameState.
 */
export interface PlayerView {
  readonly kind: 'PlayerView';
  me: PlayerId;
  n: number;
  rules: RulesConfig;
  isFirstGame: boolean;
  hand: Card[];
  handCounts: number[];
  /** Mọi lá đã ra trong ván (công khai). */
  played: Card[];
  trick: Trick;
  trickCount: number;
  turn: PlayerId;
  finished: PlayerId[];
  cong: PlayerId[];
  out: boolean[];
  hasPlayed: boolean[];
  requiredCard: Card | null;
  chopChain: ChopChain | null;
  coinEvents: CoinEvent[];
  history: HistoryEntry[];
  phase: 'playing' | 'ended';
}

export function toPlayerView(s: GameState, me: PlayerId): PlayerView {
  const played: Card[] = [];
  for (const h of s.history) if (h.kind === 'play') played.push(...h.cards);
  return {
    kind: 'PlayerView',
    me,
    n: s.n,
    rules: { ...s.rules, instantWin: { ...s.rules.instantWin }, instantWinPriority: [...s.rules.instantWinPriority] },
    isFirstGame: s.isFirstGame,
    hand: [...s.hands[me]],
    handCounts: s.hands.map((h) => h.length),
    played: sortCards(played),
    trick: { leader: s.trick.leader, plays: [...s.trick.plays], passed: [...s.trick.passed] },
    trickCount: s.trickCount,
    turn: s.turn,
    finished: [...s.finished],
    cong: [...s.cong],
    out: [...s.out],
    hasPlayed: [...s.hasPlayed],
    requiredCard: s.requiredCard,
    chopChain: s.chopChain ? { ...s.chopChain } : null,
    coinEvents: [...s.coinEvents],
    history: [...s.history],
    phase: s.phase,
  };
}

/** Các lá mình chưa thấy (trên tay đối thủ hoặc phần bài thừa úp). */
export function unseenCards(v: PlayerView): Card[] {
  const seen = new Set<Card>([...v.hand, ...v.played]);
  return fullDeck().filter((c) => !seen.has(c));
}

/** Các nước đánh (không gồm bỏ lượt) hợp lệ từ một tay bài. */
export function legalPlays(hand: readonly Card[], top: Combo | null, requiredCard: Card | null): Combo[] {
  const all = enumerateCombos(hand);
  if (!top) {
    if (requiredCard !== null) return all.filter((c) => c.cards.includes(requiredCard));
    return all;
  }
  return all.filter((c) => beats(c, top));
}

/** Mọi nước hợp lệ của người xem (khi đến lượt). Bỏ lượt chỉ có khi đang đè. */
export function legalMoves(v: PlayerView): Move[] {
  if (v.phase !== 'playing' || v.turn !== v.me || v.out[v.me]) return [];
  const top = currentTop(v);
  const plays = legalPlays(v.hand, top ? top.combo : null, v.requiredCard);
  const moves: Move[] = plays.map((c) => ({ type: 'play', cards: c.cards }));
  if (top) moves.push({ type: 'pass' });
  return moves;
}

/** Các nước chen ngang (≥4 đôi thông khi đã bỏ lượt), nếu luật bật. */
export function interceptMoves(v: PlayerView): Combo[] {
  if (!v.rules.pairSeqInterrupt || v.out[v.me] || !v.trick.passed[v.me] || v.turn === v.me) return [];
  const top = currentTop(v);
  if (!top || top.player === v.me) return [];
  if (!(isTwos(top.combo) || isBomb(top.combo))) return [];
  return enumerateCombos(v.hand).filter((c) => c.type === 'pairSeq' && c.len >= 4 && beats(c, top.combo));
}
