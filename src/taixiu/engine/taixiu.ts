import { TAIXIU_CONFIG, type TaiXiuBetType } from './taixiu.config';

export type DiceTriple = [number, number, number];
export type TaiXiuOutcome = 'tai' | 'xiu' | 'triple';
export type TaiXiuBets = Partial<Record<TaiXiuBetType, number>>;

export interface TaiXiuRoll {
  dice: DiceTriple;
  total: number;
  isTriple: boolean;
  outcome: TaiXiuOutcome;
  isEven: boolean;
}

export interface TaiXiuBetResult {
  bet: TaiXiuBetType;
  stake: number;
  win: boolean;
  ratio: number;
  profit: number;
  returnAmount: number;
}

export interface TaiXiuSettlement {
  totalStake: number;
  totalReturn: number;
  net: number;
  results: TaiXiuBetResult[];
}

export function evaluateDice(dice: DiceTriple): TaiXiuRoll {
  const [a, b, c] = dice;
  const total = a + b + c;
  const isTriple = a === b && b === c;
  const outcome: TaiXiuOutcome = isTriple ? 'triple' : total >= 11 ? 'tai' : 'xiu';
  return { dice, total, isTriple, outcome, isEven: total % 2 === 0 };
}

export function rollDiceFromInts(nextInt: (maxExclusive: number) => number): TaiXiuRoll {
  const d: DiceTriple = [nextInt(6) + 1, nextInt(6) + 1, nextInt(6) + 1];
  return evaluateDice(d);
}

export function taiXiuTotalStake(bets: TaiXiuBets): number {
  let sum = 0;
  for (const v of Object.values(bets)) {
    if (typeof v === 'number' && v > 0) sum += v;
  }
  return sum;
}

/** Kiểm tra luật đặt cược Tài Xỉu (không đặt đồng thời Tài & Xỉu, Chẵn & Lẻ, không vượt số vàng). */
export function validateTaiXiuBets(bets: TaiXiuBets, tableGold: number, maxBet: number = TAIXIU_CONFIG.limits.maxBet): string | null {
  if ((bets.tai ?? 0) > 0 && (bets.xiu ?? 0) > 0) {
    return 'Không thể đặt đồng thời cả cửa Tài và cửa Xỉu.';
  }
  if ((bets.even ?? 0) > 0 && (bets.odd ?? 0) > 0) {
    return 'Không thể đặt đồng thời cả cửa Chẵn và cửa Lẻ.';
  }
  const total = taiXiuTotalStake(bets);
  if (total > tableGold) {
    return 'Tổng tiền cược vượt quá số vàng trên bàn.';
  }
  for (const v of Object.values(bets)) {
    if (typeof v === 'number' && v > 0) {
      if (v < TAIXIU_CONFIG.limits.minBet) return `Mỗi cửa tối thiểu ${TAIXIU_CONFIG.limits.minBet.toLocaleString('vi-VN')} vàng.`;
      if (v > maxBet) return `Mỗi cửa tối đa ${maxBet.toLocaleString('vi-VN')} vàng.`;
    }
  }
  return null;
}

export function betRatioForRoll(bet: TaiXiuBetType, roll: TaiXiuRoll): number {
  if (bet === 'tai') return !roll.isTriple && roll.total >= 11 && roll.total <= 17 ? TAIXIU_CONFIG.payouts.tai : 0;
  if (bet === 'xiu') return !roll.isTriple && roll.total >= 4 && roll.total <= 10 ? TAIXIU_CONFIG.payouts.xiu : 0;
  if (bet === 'even') return !roll.isTriple && roll.isEven ? TAIXIU_CONFIG.payouts.even : 0;
  if (bet === 'odd') return !roll.isTriple && !roll.isEven ? TAIXIU_CONFIG.payouts.odd : 0;
  if (bet === 'anyTriple') return roll.isTriple ? TAIXIU_CONFIG.payouts.anyTriple : 0;
  if (bet.startsWith('total')) {
    const target = Number(bet.slice(5));
    return roll.total === target ? (TAIXIU_CONFIG.payouts[bet] ?? 0) : 0;
  }
  if (bet.startsWith('single')) {
    const face = Number(bet.slice(6));
    const matches = roll.dice.filter((d) => d === face).length;
    return matches; // 1 mặt: 1:1, 2 mặt: 2:1, 3 mặt: 3:1
  }
  return 0;
}

export function settleTaiXiu(bets: TaiXiuBets, roll: TaiXiuRoll): TaiXiuSettlement {
  const results: TaiXiuBetResult[] = [];
  let totalStake = 0;
  let totalReturn = 0;

  for (const [k, stake] of Object.entries(bets) as [TaiXiuBetType, number][]) {
    if (!stake || stake <= 0) continue;
    totalStake += stake;
    const ratio = betRatioForRoll(k, roll);
    const win = ratio > 0;
    const profit = win ? Math.floor(stake * ratio) : -stake;
    const returnAmount = win ? stake + Math.floor(stake * ratio) : 0;
    totalReturn += returnAmount;
    results.push({ bet: k, stake, win, ratio, profit, returnAmount });
  }

  return {
    totalStake,
    totalReturn,
    net: totalReturn - totalStake,
    results,
  };
}
