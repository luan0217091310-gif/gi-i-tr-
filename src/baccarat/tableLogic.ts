import { ALL_BETS, BACCARAT_CONFIG, type BetType, type TableType } from './engine/baccarat.config';
import { type Bets, type Settlement, canAddBet, settleBets, totalStake, validateBets } from './engine/payouts';
import { type Coup, dealCoup } from './engine/rules';
import { type RandomSource, type ShoeState, coupDrawer, isShoeFinished, newShoe } from './engine/shoe';

/**
 * Logic bàn Baccarat thuần (không React): đặt chip, chia, thanh toán, đổi shoe.
 * Tiền cược bị trừ khi bấm Chia bài; thanh toán sau khi lật hết bài.
 */

export interface RoadEntry {
  winner: 'P' | 'B' | 'T';
  playerTotal: number;
  bankerTotal: number;
  playerPair: boolean;
  bankerPair: boolean;
  natural: boolean;
}

export interface CoupRecord {
  id: string;
  shoe: number;
  coupNo: number;
  time: number;
  tableType: TableType;
  coup: Coup;
  bets: Bets;
  settlement: Settlement;
}

export interface ShoeSummary {
  number: number;
  coups: number;
  results: RoadEntry[];
  endedAt: number;
}

export interface PendingCoup {
  record: CoupRecord;
  /** Đã cộng tiền thắng vào bàn chưa. */
  paid: boolean;
}

export interface BacTable {
  tableType: TableType;
  tableGold: number;
  shoe: ShoeState;
  /** Kết quả các ván trong shoe hiện tại (cho bảng cầu). */
  results: RoadEntry[];
  bets: Bets;
  betStack: { bet: BetType; amount: number }[];
  lastBets: Bets | null;
  pending: PendingCoup | null;
  history: CoupRecord[];
  shoeHistory: ShoeSummary[];
  /** Số ván có đặt cược trong phiên. */
  coupsPlayed: number;
  /** Shoe vừa được mở (để hiện lá đầu/lá đốt). */
  shoeJustOpened: boolean;
}

export function createTable(tableType: TableType, tableGold: number, rnd: RandomSource): BacTable {
  return {
    tableType,
    tableGold,
    shoe: newShoe(1, rnd),
    results: [],
    bets: {},
    betStack: [],
    lastBets: null,
    pending: null,
    history: [],
    shoeHistory: [],
    coupsPlayed: 0,
    shoeJustOpened: true,
  };
}

export class BetError extends Error {}

export function placeChip(t: BacTable, bet: BetType, amount: number): BacTable {
  if (t.pending && !t.pending.paid) throw new BetError('Đang chia bài.');
  const err = canAddBet(t.bets, bet, amount, t.tableGold);
  if (err) throw new BetError(err);
  return { ...t, bets: { ...t.bets, [bet]: (t.bets[bet] ?? 0) + amount }, betStack: [...t.betStack, { bet, amount }] };
}

export function undoBet(t: BacTable): BacTable {
  const last = t.betStack[t.betStack.length - 1];
  if (!last) return t;
  const v = (t.bets[last.bet] ?? 0) - last.amount;
  const bets = { ...t.bets };
  if (v > 0) bets[last.bet] = v;
  else delete bets[last.bet];
  return { ...t, bets, betStack: t.betStack.slice(0, -1) };
}

export function clearBets(t: BacTable): BacTable {
  return { ...t, bets: {}, betStack: [] };
}

function stackOf(bets: Bets): { bet: BetType; amount: number }[] {
  return ALL_BETS.filter((b) => (bets[b] ?? 0) > 0).map((b) => ({ bet: b, amount: bets[b] as number }));
}

/** Cược lại như ván trước. */
export function rebet(t: BacTable): BacTable {
  if (!t.lastBets) throw new BetError('Chưa có ván trước để cược lại.');
  const err = validateBets(t.lastBets, t.tableGold);
  if (err) throw new BetError(err);
  return { ...t, bets: { ...t.lastBets }, betStack: stackOf(t.lastBets) };
}

/** Gấp đôi cược đang đặt. */
export function doubleBets(t: BacTable): BacTable {
  const doubled: Bets = {};
  for (const b of ALL_BETS) if (t.bets[b]) doubled[b] = (t.bets[b] as number) * 2;
  const err = validateBets(doubled, t.tableGold);
  if (err) throw new BetError(err);
  return { ...t, bets: doubled, betStack: stackOf(doubled) };
}

/**
 * Bấm Chia bài: kiểm tra cược, trừ tiền cược, chia một ván từ shoe, tính thanh toán (chưa cộng).
 * Không đặt cược vẫn chia được (để xem).
 */
export function deal(t: BacTable, now = Date.now()): BacTable {
  if (t.pending && !t.pending.paid) throw new BetError('Đang chia bài.');
  const stake = totalStake(t.bets);
  if (stake > 0) {
    const err = validateBets(t.bets, t.tableGold);
    if (err) throw new BetError(err);
  }
  const d = coupDrawer(t.shoe);
  const coup = dealCoup(d.draw);
  const shoe = d.finish();
  const settlement = settleBets(t.bets, coup, t.tableType);
  const record: CoupRecord = {
    id: `${shoe.number}-${shoe.coupsDealt}-${now.toString(36)}`,
    shoe: shoe.number,
    coupNo: shoe.coupsDealt,
    time: now,
    tableType: t.tableType,
    coup,
    bets: { ...t.bets },
    settlement,
  };
  return {
    ...t,
    tableGold: t.tableGold - stake,
    shoe,
    pending: { record, paid: false },
    lastBets: stake > 0 ? { ...t.bets } : t.lastBets,
    bets: {},
    betStack: [],
    coupsPlayed: t.coupsPlayed + (stake > 0 ? 1 : 0),
    shoeJustOpened: false,
  };
}

/** Sau khi lật hết bài: cộng tiền thắng, ghi kết quả + lịch sử. */
export function settle(t: BacTable): BacTable {
  const p = t.pending;
  if (!p || p.paid) return t;
  const c = p.record.coup;
  const entry: RoadEntry = {
    winner: c.winner,
    playerTotal: c.playerTotal,
    bankerTotal: c.bankerTotal,
    playerPair: c.playerPair,
    bankerPair: c.bankerPair,
    natural: c.natural,
  };
  return {
    ...t,
    tableGold: t.tableGold + p.record.settlement.totalReturned,
    pending: { ...p, paid: true },
    results: [...t.results, entry],
    history: [p.record, ...t.history].slice(0, BACCARAT_CONFIG.historyLimit),
  };
}

/** Nếu shoe đã xong (lá cắt + 1 ván) thì mở shoe mới; lưu shoe cũ vào lịch sử. */
export function maybeNewShoe(t: BacTable, rnd: RandomSource, now = Date.now()): BacTable {
  if (!isShoeFinished(t.shoe)) return t;
  const summary: ShoeSummary = { number: t.shoe.number, coups: t.results.length, results: t.results, endedAt: now };
  return {
    ...t,
    shoe: newShoe(t.shoe.number + 1, rnd),
    results: [],
    shoeHistory: [summary, ...t.shoeHistory].slice(0, 20),
    shoeJustOpened: true,
  };
}

/** Khôi phục sau khi tải lại trang: ván đang chia dở → thanh toán ngay (không mất vàng). */
export function recover(t: BacTable, rnd: RandomSource): BacTable {
  let x = t;
  if (x.pending && !x.pending.paid) x = settle(x);
  return maybeNewShoe(x, rnd);
}

export function addGold(t: BacTable, amount: number): BacTable {
  if (t.pending && !t.pending.paid) throw new BetError('Chỉ thêm vàng được giữa hai ván.');
  return { ...t, tableGold: t.tableGold + amount };
}

/** Vàng đang nằm trên ô cược (chưa chia). */
export function bettingStake(t: BacTable): number {
  return totalStake(t.bets);
}
