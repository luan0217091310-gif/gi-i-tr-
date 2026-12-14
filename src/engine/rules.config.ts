/**
 * Toàn bộ luật tuỳ chọn và bảng tính vàng ảo nằm ở đây để dễ chỉnh.
 * Đơn vị tiền trong engine là "B" (mức cược); nhân với mức cược (vàng) khi hiển thị.
 * Ví vàng, số dư ban đầu, mức cược: xem src/wallet/wallet.config.ts.
 */

export type PlayerCount = 2 | 3 | 4;
export type EndMode = 'ranking' | 'count';
export type Direction = 'cw' | 'ccw';

export type InstantWinKind =
  | 'dragon' // Sảnh rồng 3→A
  | 'fourTriples' // 4 sám cô
  | 'sameColor' // 12 lá đồng màu
  | 'fivePairSeq' // 5 đôi thông
  | 'quadTwos' // Tứ quý heo
  | 'sixPairs' // 6 đôi
  | 'quadThrees'; // Tứ quý 3 (chỉ ván đầu)

export const INSTANT_WIN_LABELS: Record<InstantWinKind, string> = {
  dragon: 'Sảnh rồng',
  fourTriples: '4 sám cô',
  sameColor: '12 lá đồng màu',
  fivePairSeq: '5 đôi thông',
  quadTwos: 'Tứ quý heo',
  sixPairs: '6 đôi',
  quadThrees: 'Tứ quý 3',
};

export interface RulesConfig {
  numPlayers: PlayerCount;
  endMode: EndMode;
  /** "Bắt buộc đánh 3♠" ở ván đầu (hoặc lá nhỏ nhất được chia khi chơi 2–3 người). */
  mustPlayLowestFirst: boolean;
  direction: Direction;
  /** "4 đôi thông được chặt cả khi đã bỏ lượt" (cửa sổ 3 giây). */
  pairSeqInterrupt: boolean;
  instantWin: Record<InstantWinKind, boolean>;
  instantWinPriority: InstantWinKind[];
}

export const DEFAULT_RULES: RulesConfig = {
  numPlayers: 4,
  endMode: 'ranking',
  mustPlayLowestFirst: true,
  direction: 'ccw',
  pairSeqInterrupt: false,
  instantWin: {
    dragon: true,
    quadTwos: true,
    fivePairSeq: true,
    sixPairs: true,
    fourTriples: false,
    sameColor: false,
    quadThrees: false,
  },
  instantWinPriority: ['dragon', 'fourTriples', 'sameColor', 'fivePairSeq', 'quadTwos', 'sixPairs', 'quadThrees'],
};

export const SCORING = {
  /** Tiền hạng theo số người: Nhất → Bét (đơn vị B). */
  ranking: {
    4: [2, 1, -1, -2],
    3: [1, 0, -1],
    2: [1, -1],
  } as Record<PlayerCount, number[]>,
  /** Chế độ Đếm lá: mỗi lá còn lại trả người Nhất. */
  perCard: 0.1,
  /** Bị Cóng ở chế độ Đếm lá: mỗi lá tính gấp đôi. */
  perCardCong: 0.2,
  /** Giá chặt / thối. */
  chop: {
    blackTwo: 0.5,
    redTwo: 1,
    pairSeq3: 1.5,
    quad: 2,
    pairSeq4: 3,
  },
  /** Cóng ở chế độ Xếp hạng: trả thêm cho người Nhất. */
  congExtra: 2,
  /** Tới trắng: mỗi người còn lại trả. */
  instantWin: 2,
} as const;

/** Ngưỡng chấm nước đi theo độ chênh tỉ lệ thắng so với nước tốt nhất. */
export const COACH_THRESHOLDS = {
  best: 0.005,
  good: 0.02,
  ok: 0.05,
  inaccurate: 0.12,
};

export const TIMING = {
  /** Thời gian bot "suy nghĩ" (ms) theo tốc độ. */
  botThink: {
    slow: [1100, 1500],
    normal: [800, 1200],
    fast: [600, 800],
  } as Record<'slow' | 'normal' | 'fast', [number, number]>,
  interruptWindowMs: 3000,
  turnSecondsOptions: [10, 15, 20, 30, 45] as const,
  defaultTurnSeconds: 20,
};

export function cloneRules(r: RulesConfig): RulesConfig {
  return {
    ...r,
    instantWin: { ...r.instantWin },
    instantWinPriority: [...r.instantWinPriority],
  };
}
