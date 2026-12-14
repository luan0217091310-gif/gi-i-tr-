/**
 * Cấu hình Baccarat (Punto Banco). Mọi tỉ lệ trả đặt ở đây để dễ chỉnh.
 * "x:1" = thắng được x lần tiền cược và nhận lại cả tiền gốc.
 */

export type TableType = 'commission' | 'noCommission';

export const BACCARAT_CONFIG = {
  decks: 8,
  /** Lá cắt đặt ở vị trí còn [min, max] lá trong shoe. */
  cutCardRemaining: { min: 14, max: 20 },
  /** Lá đầu là 10/J/Q/K thì đốt số lá này. */
  burnForTenValue: 10,

  payouts: {
    player: 1,
    /** Bàn có hoa hồng: trừ 5%. */
    bankerCommission: 0.95,
    /** Bàn không hoa hồng: 1:1, riêng Cái thắng 6 điểm trả 0,5:1. */
    bankerNoCommission: 1,
    bankerNoCommissionSix: 0.5,
    tie: 8,
    playerPair: 11,
    bankerPair: 11,
    eitherPair: 5,
    perfectPair: 25,
    perfectPairBoth: 200,
    super6TwoCards: 12,
    super6ThreeCards: 20,
    small: 1.5,
    big: 0.54,
    /** Long Bảo: thắng bằng natural. */
    dragonNatural: 1,
    /** Long Bảo: thắng không phải natural, theo cách biệt điểm. */
    dragonMargin: { 9: 30, 8: 10, 7: 6, 6: 4, 5: 2, 4: 1 } as Record<number, number>,
  },

  limits: {
    mainMin: 1_000,
    mainMax: 5_000_000,
    sideMax: 500_000,
  },

  chips: [1_000, 5_000, 10_000, 20_000, 50_000, 100_000, 200_000, 500_000, 1_000_000],

  /** Xác suất lý thuyết với 8 bộ bài (để hiển thị bên cạnh thống kê shoe). */
  theory: { banker: 0.4586, player: 0.4462, tie: 0.0952 },
  /** Số tham chiếu lợi thế nhà cái cửa chính. */
  referenceEdge: { banker: 0.0106, player: 0.0124, tie: 0.144 },

  historyLimit: 100,
  liveCountdownSec: 15,
} as const;

export type BetType =
  | 'player'
  | 'banker'
  | 'tie'
  | 'playerPair'
  | 'bankerPair'
  | 'eitherPair'
  | 'perfectPair'
  | 'super6'
  | 'small'
  | 'big'
  | 'dragonPlayer'
  | 'dragonBanker';

export const MAIN_BETS: BetType[] = ['player', 'tie', 'banker'];
export const SIDE_BETS: BetType[] = [
  'playerPair',
  'dragonPlayer',
  'perfectPair',
  'small',
  'eitherPair',
  'big',
  'super6',
  'dragonBanker',
  'bankerPair',
];
export const ALL_BETS: BetType[] = [...MAIN_BETS, ...SIDE_BETS];

export const BET_LABELS: Record<BetType, string> = {
  player: 'CON',
  banker: 'CÁI',
  tie: 'HÒA',
  playerPair: 'Con Đôi',
  bankerPair: 'Cái Đôi',
  eitherPair: 'Đôi Bất Kỳ',
  perfectPair: 'Đôi Hoàn Hảo',
  super6: 'Super 6',
  small: 'Nhỏ',
  big: 'Lớn',
  dragonPlayer: 'Long Bảo Con',
  dragonBanker: 'Long Bảo Cái',
};

export function isMainBet(b: BetType): boolean {
  return b === 'player' || b === 'banker' || b === 'tie';
}

/** Chuỗi tỉ lệ trả hiển thị trên ô cược. */
export function payoutLabel(b: BetType, table: TableType): string {
  const p = BACCARAT_CONFIG.payouts;
  const f = (x: number) => `${String(x).replace('.', ',')}:1`;
  switch (b) {
    case 'player':
      return f(p.player);
    case 'banker':
      return table === 'commission' ? f(p.bankerCommission) : f(p.bankerNoCommission);
    case 'tie':
      return f(p.tie);
    case 'playerPair':
      return f(p.playerPair);
    case 'bankerPair':
      return f(p.bankerPair);
    case 'eitherPair':
      return f(p.eitherPair);
    case 'perfectPair':
      return `${f(p.perfectPair)} / ${f(p.perfectPairBoth)}`;
    case 'super6':
      return `${f(p.super6TwoCards)} / ${f(p.super6ThreeCards)}`;
    case 'small':
      return f(p.small);
    case 'big':
      return f(p.big);
    case 'dragonPlayer':
    case 'dragonBanker':
      return `tới ${f(p.dragonMargin[9])}`;
  }
}
