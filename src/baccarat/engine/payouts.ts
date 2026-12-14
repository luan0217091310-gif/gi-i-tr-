import { ALL_BETS, BACCARAT_CONFIG, type BetType, type TableType, isMainBet } from './baccarat.config';
import type { Coup } from './rules';

export type Bets = Partial<Record<BetType, number>>;

export type Outcome = 'win' | 'push' | 'lose';

export interface BetResult {
  bet: BetType;
  stake: number;
  outcome: Outcome;
  /** Tỉ lệ thắng (x trong x:1) nếu thắng. */
  odds: number;
  /** Tổng nhận lại (gồm cả gốc); 0 nếu thua. */
  returned: number;
  /** Lãi/lỗ = returned − stake. */
  profit: number;
}

/** Kết quả một cửa (không phụ thuộc tiền cược). */
export function betOutcome(bet: BetType, c: Coup, table: TableType): { outcome: Outcome; odds: number } {
  const p = BACCARAT_CONFIG.payouts;
  const win = (odds: number) => ({ outcome: 'win' as const, odds });
  const lose = { outcome: 'lose' as const, odds: 0 };
  const push = { outcome: 'push' as const, odds: 0 };
  switch (bet) {
    case 'player':
      return c.winner === 'P' ? win(p.player) : c.winner === 'T' ? push : lose;
    case 'banker':
      if (c.winner === 'T') return push;
      if (c.winner !== 'B') return lose;
      if (table === 'commission') return win(p.bankerCommission);
      return win(c.bankerTotal === 6 ? p.bankerNoCommissionSix : p.bankerNoCommission);
    case 'tie':
      return c.winner === 'T' ? win(p.tie) : lose;
    case 'playerPair':
      return c.playerPair ? win(p.playerPair) : lose;
    case 'bankerPair':
      return c.bankerPair ? win(p.bankerPair) : lose;
    case 'eitherPair':
      return c.playerPair || c.bankerPair ? win(p.eitherPair) : lose;
    case 'perfectPair':
      if (c.playerPerfectPair && c.bankerPerfectPair) return win(p.perfectPairBoth);
      return c.playerPerfectPair || c.bankerPerfectPair ? win(p.perfectPair) : lose;
    case 'super6':
      if (c.winner === 'B' && c.bankerTotal === 6) return win(c.banker.length === 2 ? p.super6TwoCards : p.super6ThreeCards);
      return lose;
    case 'small':
      return c.cardsDealt === 4 ? win(p.small) : lose;
    case 'big':
      return c.cardsDealt >= 5 ? win(p.big) : lose;
    case 'dragonPlayer':
    case 'dragonBanker': {
      const side = bet === 'dragonPlayer' ? 'P' : 'B';
      const mine = side === 'P' ? c.playerTotal : c.bankerTotal;
      const theirs = side === 'P' ? c.bankerTotal : c.playerTotal;
      const myNatural = side === 'P' ? c.playerNatural : c.bankerNatural;
      if (c.winner === 'T') {
        // Natural hòa (8–8 hoặc 9–9 từ 2 lá) → hoàn tiền; hòa thường → thua
        return c.playerNatural && c.bankerNatural ? push : lose;
      }
      if (c.winner !== side) return lose;
      if (myNatural) return win(p.dragonNatural);
      const margin = mine - theirs;
      const odds = p.dragonMargin[margin];
      return odds !== undefined ? win(odds) : lose;
    }
  }
}

/** Thanh toán: tiền thắng làm tròn xuống thành số nguyên. */
export function settleBet(bet: BetType, stake: number, c: Coup, table: TableType): BetResult {
  const { outcome, odds } = betOutcome(bet, c, table);
  const returned = outcome === 'win' ? stake + Math.floor(stake * odds + 1e-9) : outcome === 'push' ? stake : 0;
  return { bet, stake, outcome, odds, returned, profit: returned - stake };
}

export interface Settlement {
  results: BetResult[];
  totalStake: number;
  totalReturned: number;
  net: number;
}

export function settleBets(bets: Bets, c: Coup, table: TableType): Settlement {
  const results: BetResult[] = [];
  for (const b of ALL_BETS) {
    const stake = bets[b] ?? 0;
    if (stake > 0) results.push(settleBet(b, stake, c, table));
  }
  const totalStake = results.reduce((a, r) => a + r.stake, 0);
  const totalReturned = results.reduce((a, r) => a + r.returned, 0);
  return { results, totalStake, totalReturned, net: totalReturned - totalStake };
}

export function totalStake(bets: Bets): number {
  return ALL_BETS.reduce((a, b) => a + (bets[b] ?? 0), 0);
}

/**
 * Kiểm tra cược trước khi chia. Trả lý do sai, hoặc null nếu hợp lệ.
 * - Không đặt cùng lúc Con và Cái.
 * - Cửa chính: tối thiểu/tối đa; cửa phụ: tối đa.
 * - Tổng cược không vượt vàng trên bàn.
 * - Được đặt cửa phụ mà không cần cửa chính.
 */
export function validateBets(bets: Bets, tableGold: number): string | null {
  const L = BACCARAT_CONFIG.limits;
  const total = totalStake(bets);
  if (total <= 0) return 'Chưa đặt cược.';
  if ((bets.player ?? 0) > 0 && (bets.banker ?? 0) > 0) return 'Không được đặt cùng lúc cả Con và Cái.';
  for (const b of ALL_BETS) {
    const v = bets[b] ?? 0;
    if (v < 0 || !Number.isInteger(v)) return 'Tiền cược không hợp lệ.';
    if (v === 0) continue;
    if (isMainBet(b)) {
      if (v < L.mainMin) return `Cửa chính tối thiểu ${L.mainMin.toLocaleString('vi-VN')}.`;
      if (v > L.mainMax) return `Cửa chính tối đa ${L.mainMax.toLocaleString('vi-VN')}.`;
    } else if (v > L.sideMax) {
      return `Mỗi cửa phụ tối đa ${L.sideMax.toLocaleString('vi-VN')}.`;
    }
  }
  if (total > tableGold) return 'Tổng tiền cược vượt số vàng trên bàn.';
  return null;
}

/** Có thể thêm `amount` vào cửa `bet` không (dùng khi bấm đặt chip). */
export function canAddBet(bets: Bets, bet: BetType, amount: number, tableGold: number): string | null {
  const L = BACCARAT_CONFIG.limits;
  if (bet === 'player' && (bets.banker ?? 0) > 0) return 'Không được đặt cùng lúc cả Con và Cái.';
  if (bet === 'banker' && (bets.player ?? 0) > 0) return 'Không được đặt cùng lúc cả Con và Cái.';
  const next = (bets[bet] ?? 0) + amount;
  if (isMainBet(bet) && next > L.mainMax) return `Cửa chính tối đa ${L.mainMax.toLocaleString('vi-VN')}.`;
  if (!isMainBet(bet) && next > L.sideMax) return `Mỗi cửa phụ tối đa ${L.sideMax.toLocaleString('vi-VN')}.`;
  if (totalStake(bets) + amount > tableGold) return 'Không đủ vàng trên bàn.';
  return null;
}
