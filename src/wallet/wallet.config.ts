/** Cấu hình ví vàng ảo (dùng chung cho mọi game). Vàng ảo không có giá trị quy đổi. */
export const WALLET_CONFIG = {
  /** Số vàng lần đầu mở app. */
  initialBalance: 1_000_000,
  /** Nhận vàng miễn phí khi ví + bàn dưới ngưỡng. */
  freeGrant: 1_000_000,
  freeThreshold: 10_000,
  /** Nút chọn nhanh khi mang vàng vào bàn. */
  quickBuyIns: [50_000, 100_000, 200_000, 500_000, 1_000_000],
  /** Số phiên lưu trong lịch sử ví. */
  historyLimit: 300,
  tienLen: {
    /** Mức cược B (vàng). */
    bets: [1_000, 5_000, 10_000, 20_000, 50_000, 100_000],
    /** Mang vào tối thiểu = hệ số × mức cược. */
    minBuyInMultiplier: 20,
    /** Bắt đầu ván mới cần tối thiểu hệ số × mức cược trên bàn. */
    minToPlayMultiplier: 5,
    /** Vàng ngẫu nhiên của máy. */
    botGoldMin: 200_000,
    botGoldMax: 5_000_000,
  },
  baccarat: {
    /** Mang vào tối thiểu = hệ số × cược tối thiểu. */
    minBuyInMultiplier: 10,
  },
  taixiu: {
    /** Mang vào tối thiểu = hệ số × cược tối thiểu (5.000). */
    minBuyInMultiplier: 10,
  },
} as const;

export type GameId = 'tienlen' | 'baccarat' | 'taixiu';

export const GAME_NAMES: Record<GameId, string> = {
  tienlen: 'Tiến Lên Miền Nam',
  baccarat: 'Baccarat',
  taixiu: 'Tài Xỉu Xúc Xắc',
};
