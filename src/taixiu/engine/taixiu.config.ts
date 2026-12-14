/**
 * Cấu hình luật & tỉ lệ trả thưởng Tài Xỉu (Sic Bo 3 xúc xắc) — vàng ảo giải trí.
 * "x:1" = thắng được x lần tiền cược + nhận lại tiền gốc.
 */

export type TaiXiuBetType =
  | 'tai'
  | 'xiu'
  | 'even'
  | 'odd'
  | 'anyTriple'
  | 'total4'
  | 'total5'
  | 'total6'
  | 'total7'
  | 'total8'
  | 'total9'
  | 'total10'
  | 'total11'
  | 'total12'
  | 'total13'
  | 'total14'
  | 'total15'
  | 'total16'
  | 'total17'
  | 'single1'
  | 'single2'
  | 'single3'
  | 'single4'
  | 'single5'
  | 'single6';

export const TAIXIU_CHIPS = [5_000, 10_000, 20_000, 50_000, 100_000, 200_000, 500_000] as const;

export const TAIXIU_CONFIG = {
  /** Chu kỳ bàn Live: 15s đặt cược → 3s lắc xúc xắc → 20s mở bát (tự mở khi hết giờ). */
  bettingSec: 15,
  shakingSec: 3,
  revealSec: 20,
  /** Mỗi 50 ván tạo cầu/bàn mới. */
  roundsPerShoe: 50,
  /** Số chip tối đa bấm đặt trong 1 ván. */
  maxChipsPerRound: 40,
  limits: {
    minBet: 5_000,
    maxBet: 5_000_000,
    dailyBetCap: 20_000_000,
  },
  payouts: {
    tai: 1,
    xiu: 1,
    even: 1,
    odd: 1,
    anyTriple: 30,
    total4: 60,
    total5: 30,
    total6: 18,
    total7: 12,
    total8: 8,
    total9: 6,
    total10: 6,
    total11: 6,
    total12: 6,
    total13: 8,
    total14: 12,
    total15: 18,
    total16: 30,
    total17: 60,
  } as Record<string, number>,
} as const;

export const TAIXIU_LABELS: Record<TaiXiuBetType, string> = {
  tai: 'TÀI (11–17)',
  xiu: 'XỈU (4–10)',
  even: 'CHẴN',
  odd: 'LẺ',
  anyTriple: 'BÃO BẤT KỲ',
  total4: 'Tổng 4',
  total5: 'Tổng 5',
  total6: 'Tổng 6',
  total7: 'Tổng 7',
  total8: 'Tổng 8',
  total9: 'Tổng 9',
  total10: 'Tổng 10',
  total11: 'Tổng 11',
  total12: 'Tổng 12',
  total13: 'Tổng 13',
  total14: 'Tổng 14',
  total15: 'Tổng 15',
  total16: 'Tổng 16',
  total17: 'Tổng 17',
  single1: 'Mặt 1',
  single2: 'Mặt 2',
  single3: 'Mặt 3',
  single4: 'Mặt 4',
  single5: 'Mặt 5',
  single6: 'Mặt 6',
};
