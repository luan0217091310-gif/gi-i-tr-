/**
 * Hệ thống Cấp VIP (Xếp hạng người chơi hay nhất), giới hạn cấp điểm 5.000.000/ngày
 * và bộ mệnh giá chip chuẩn dùng chung toàn app "Chơi đánh bài cùng Hữu Luân".
 */

export const APP_BRAND = 'Chơi đánh bài cùng Hữu Luân';

/** Hạn mức điểm ảo cấp miễn phí tối đa mỗi ngày (điểm danh + ưu đãi + nhiệm vụ + hỗ trợ). */
export const DAILY_GRANT_CAP = 5_000_000;

/** Giới hạn tổng cược tối đa mỗi ngày để giữ nhịp chơi giải trí lành mạnh (có thể chỉnh). */
export const DAILY_BET_LIMIT = 20_000_000;

/** Giới hạn số chip bấm đặt tối đa trên 1 ván. */
export const MAX_CHIPS_PER_ROUND = 40;

/** Số ván Tiến Lên tối thiểu để vào bảng xếp hạng Tỉ lệ thắng kỹ năng. */
export const MIN_GAMES_FOR_SKILL_RANK = 5;

/** Công thức tính điểm VIP công khai để người chơi dễ theo dõi. */
export const VIP_FORMULA_TEXT =
  'Điểm VIP = (Số ván thắng × 60) + (Tổng ván chơi × 15) + (Bài học xong × 120) + (Thế bài đã giải × 150) + (Lãi ròng Tiến Lên / 2.000).';

/** Mệnh giá chip tiêu chuẩn cho Baccarat & Tài Xỉu. */
export const STANDARD_CHIPS = [5_000, 10_000, 20_000, 50_000, 100_000, 200_000, 500_000] as const;

export interface VipTier {
  level: number;
  name: string;
  shortName: string;
  minPoints: number;
  badgeBg: string;
  badgeText: string;
  ringColor: string;
  dailyBonusMultiplier: number;
  perk: string;
}

export const VIP_TIERS: readonly VipTier[] = [
  {
    level: 1,
    name: 'VIP 1 · Đồng',
    shortName: 'Đồng',
    minPoints: 0,
    badgeBg: 'bg-amber-900/60 border-amber-600/60',
    badgeText: 'text-amber-200',
    ringColor: '#b45309',
    dailyBonusMultiplier: 1,
    perk: 'Khung Đồng · Điểm danh nhận tới 500K/ngày',
  },
  {
    level: 2,
    name: 'VIP 2 · Bạc',
    shortName: 'Bạc',
    minPoints: 500,
    badgeBg: 'bg-slate-600/50 border-slate-300/60',
    badgeText: 'text-slate-100',
    ringColor: '#cbd5e1',
    dailyBonusMultiplier: 1.15,
    perk: 'Khung Bạc · Thưởng ưu đãi +15%',
  },
  {
    level: 3,
    name: 'VIP 3 · Vàng',
    shortName: 'Vàng',
    minPoints: 1_500,
    badgeBg: 'bg-amber-500/30 border-amber-300',
    badgeText: 'text-amber-200',
    ringColor: '#f5c542',
    dailyBonusMultiplier: 1.3,
    perk: 'Khung Vàng ánh kim · Thưởng ưu đãi +30%',
  },
  {
    level: 4,
    name: 'VIP 4 · Bạch Kim',
    shortName: 'Bạch Kim',
    minPoints: 3_500,
    badgeBg: 'bg-cyan-500/25 border-cyan-300',
    badgeText: 'text-cyan-100',
    ringColor: '#22d3ee',
    dailyBonusMultiplier: 1.5,
    perk: 'Khung Bạch Kim · Mở khoá bàn Cao Thủ',
  },
  {
    level: 5,
    name: 'VIP 5 · Kim Cương',
    shortName: 'Kim Cương',
    minPoints: 7_000,
    badgeBg: 'bg-sky-500/30 border-sky-300',
    badgeText: 'text-sky-100',
    ringColor: '#38bdf8',
    dailyBonusMultiplier: 1.75,
    perk: 'Khung Kim Cương · Thưởng ưu đãi +75%',
  },
  {
    level: 6,
    name: 'VIP 6 · Cao Thủ',
    shortName: 'Cao Thủ',
    minPoints: 12_000,
    badgeBg: 'bg-purple-600/35 border-purple-300',
    badgeText: 'text-purple-100',
    ringColor: '#c084fc',
    dailyBonusMultiplier: 2,
    perk: 'Khung Cao Thủ · Huy hiệu nổi bật trên BXH',
  },
  {
    level: 7,
    name: 'VIP 7 · Huyền Thoại',
    shortName: 'Huyền Thoại',
    minPoints: 20_000,
    badgeBg: 'bg-gradient-to-r from-amber-500/40 to-rose-500/40 border-amber-300',
    badgeText: 'text-amber-100',
    ringColor: '#fbbf24',
    dailyBonusMultiplier: 2.5,
    perk: 'Khung Hoàng Kim · Vinh danh Top Huyền Thoại',
  },
];

/** Tính điểm xếp hạng VIP tổng hợp từ thành tích chơi và học. */
export function computeVipPoints(input: {
  wins: number;
  games: number;
  netProfit: number;
  lessonsDone: number;
  puzzlesSolved: number;
}): number {
  const winPts = Math.max(0, input.wins) * 60;
  const playPts = Math.max(0, input.games) * 15;
  const profitPts = input.netProfit > 0 ? Math.floor(input.netProfit / 2_000) : 0;
  const studyPts = Math.max(0, input.lessonsDone) * 120 + Math.max(0, input.puzzlesSolved) * 150;
  return Math.max(0, winPts + playPts + profitPts + studyPts);
}

export function getVipTier(points: number): { current: VipTier; next: VipTier | null; progress: number } {
  let current = VIP_TIERS[0];
  let idx = 0;
  for (let i = 0; i < VIP_TIERS.length; i++) {
    if (points >= VIP_TIERS[i].minPoints) {
      current = VIP_TIERS[i];
      idx = i;
    }
  }
  const next = VIP_TIERS[idx + 1] ?? null;
  if (!next) return { current, next: null, progress: 1 };
  const span = Math.max(1, next.minPoints - current.minPoints);
  const progress = Math.min(1, Math.max(0, (points - current.minPoints) / span));
  return { current, next, progress };
}

/** Ngày hiện tại theo múi giờ chuẩn Việt Nam (Asia/Ho_Chi_Minh, dạng YYYY-MM-DD). */
export function todayKey(now = Date.now()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(now));
  } catch {
    const vn = new Date(now + 7 * 3600 * 1000);
    return vn.toISOString().slice(0, 10);
  }
}
