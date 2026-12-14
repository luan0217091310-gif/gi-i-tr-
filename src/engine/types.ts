import type { Card } from './cards';
import type { Combo, ComboType } from './combos';
import type { InstantWinKind, RulesConfig } from './rules.config';

/** Chỉ số người chơi: 0 = Bạn (dưới); 4 người: 1 Trái, 2 Trên, 3 Phải. */
export type PlayerId = number;

export type Move = { type: 'play'; cards: Card[] } | { type: 'pass' };

export const PASS: Move = { type: 'pass' };
export const play = (cards: Card[]): Move => ({ type: 'play', cards });

export interface TrickPlay {
  player: PlayerId;
  combo: Combo;
  chop: boolean;
  intercept: boolean;
}

export interface Trick {
  leader: PlayerId;
  plays: TrickPlay[];
  /** passed[p] = đã bỏ lượt trong vòng này. */
  passed: boolean[];
}

export type CoinKind = 'chop' | 'refund' | 'thoi' | 'cong' | 'cards' | 'instant';

/** Một khoản trả vàng ảo (đơn vị B). */
export interface CoinEvent {
  kind: CoinKind;
  from: PlayerId;
  to: PlayerId;
  amount: number;
  note: string;
  /** Số nước đã đi khi phát sinh (để xem lại). */
  moveIndex: number;
}

export type HistoryEntry =
  | {
      kind: 'play';
      player: PlayerId;
      cards: Card[];
      comboType: ComboType;
      chop: boolean;
      intercept: boolean;
      auto: boolean;
      leading: boolean;
    }
  | { kind: 'pass'; player: PlayerId; auto: boolean }
  | { kind: 'trickWon'; player: PlayerId; nextLeader: PlayerId }
  | { kind: 'out'; player: PlayerId; place: number }
  | { kind: 'cong'; player: PlayerId };

export interface ChopChain {
  total: number;
  chopper: PlayerId;
  victim: PlayerId;
}

export interface ThoiItem {
  label: string;
  value: number;
}

export interface GameResult {
  endMode: 'ranking' | 'count' | 'instant';
  /** Thứ tự Nhất → Bét. */
  ranking: PlayerId[];
  /** Tiền hạng (đơn vị B). */
  placeDelta: number[];
  /** Mọi khoản trả trong ván (chặt, hoàn, thối, cóng, đếm lá, tới trắng). */
  events: CoinEvent[];
  /** Tổng thay đổi (đơn vị B) mỗi người. */
  totals: number[];
  thoi: { player: PlayerId; items: ThoiItem[]; total: number }[];
  cong: PlayerId[];
  instantWin: { player: PlayerId; kind: InstantWinKind; label: string } | null;
  /** Số lá còn lại lúc kết thúc. */
  cardsLeft: number[];
}

export interface GameState {
  rules: RulesConfig;
  n: number;
  seed: number;
  isFirstGame: boolean;
  /** Bài lúc chia (để xem lại sau ván). */
  initialHands: Card[][];
  hands: Card[][];
  /** Phần bài thừa úp (chơi 2–3 người). */
  undealt: Card[];
  turn: PlayerId;
  trick: Trick;
  trickCount: number;
  /** Thứ tự người hết bài. */
  finished: PlayerId[];
  cong: PlayerId[];
  /** Đã về hoặc bị cóng (không còn chơi). */
  out: boolean[];
  /** Đã đánh ít nhất 1 lá (để xét cóng). */
  hasPlayed: boolean[];
  /** Lá bắt buộc phải có trong nước đầu (3♠ hoặc lá nhỏ nhất). */
  requiredCard: Card | null;
  chopChain: ChopChain | null;
  coinEvents: CoinEvent[];
  history: HistoryEntry[];
  moveCount: number;
  phase: 'playing' | 'ended';
  instantWin: { player: PlayerId; kind: InstantWinKind; label: string } | null;
  result: GameResult | null;
}
