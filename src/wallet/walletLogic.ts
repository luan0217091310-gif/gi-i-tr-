import { type GameId, WALLET_CONFIG } from './wallet.config';

/**
 * Logic ví thuần (không phụ thuộc React/localStorage) để test được.
 * Bất biến: vàng chỉ chuyển giữa ví ↔ bàn, không bao giờ biến mất do lỗi.
 */

export interface TableSession {
  id: string;
  game: GameId;
  startedAt: number;
  /** Tổng vàng đã mang vào (gồm cả lần thêm). */
  broughtIn: number;
  /** Vàng đang ở trên bàn. */
  tableGold: number;
  games: number;
  /** Tuỳ chọn bàn (mức cược, loại bàn…). */
  options: Record<string, string | number | boolean>;
}

export interface SessionRecord {
  id: string;
  game: GameId;
  startedAt: number;
  endedAt: number;
  broughtIn: number;
  broughtOut: number;
  profit: number;
  games: number;
  /** Ghi chú (vd "Khôi phục sau khi tải lại trang"). */
  note?: string;
}

export interface BalancePoint {
  t: number;
  balance: number;
}

export interface WalletState {
  version: 1;
  balance: number;
  session: TableSession | null;
  history: SessionRecord[];
  series: BalancePoint[];
  freeClaims: number;
}

export class WalletError extends Error {}

export function createWallet(now = Date.now()): WalletState {
  return {
    version: 1,
    balance: WALLET_CONFIG.initialBalance,
    session: null,
    history: [],
    series: [{ t: now, balance: WALLET_CONFIG.initialBalance }],
    freeClaims: 0,
  };
}

/** Kiểm tra và sửa dữ liệu đọc từ localStorage (dữ liệu hỏng → ví mới, không ném lỗi). */
export function sanitizeWallet(raw: unknown, now = Date.now()): WalletState {
  if (!raw || typeof raw !== 'object') return createWallet(now);
  const r = raw as Partial<WalletState>;
  const num = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.floor(x) : d);
  const balance = Math.max(0, num(r.balance, WALLET_CONFIG.initialBalance));
  let session: TableSession | null = null;
  if (r.session && typeof r.session === 'object') {
    const s = r.session as Partial<TableSession>;
    if ((s.game === 'tienlen' || s.game === 'baccarat' || s.game === 'taixiu') && typeof s.id === 'string') {
      session = {
        id: s.id,
        game: s.game,
        startedAt: num(s.startedAt, now),
        broughtIn: Math.max(0, num(s.broughtIn, 0)),
        tableGold: num(s.tableGold, 0),
        games: Math.max(0, num(s.games, 0)),
        options: s.options && typeof s.options === 'object' ? s.options : {},
      };
    }
  }
  return {
    version: 1,
    balance,
    session,
    history: Array.isArray(r.history) ? r.history.slice(0, WALLET_CONFIG.historyLimit) : [],
    series: Array.isArray(r.series) && r.series.length ? r.series.slice(-500) : [{ t: now, balance }],
    freeClaims: Math.max(0, num(r.freeClaims, 0)),
  };
}

export function minBuyIn(game: GameId, bet: number): number {
  if (game === 'tienlen') return WALLET_CONFIG.tienLen.minBuyInMultiplier * bet;
  if (game === 'taixiu') return WALLET_CONFIG.taixiu.minBuyInMultiplier * bet;
  return WALLET_CONFIG.baccarat.minBuyInMultiplier * bet;
}

/** Tổng tài sản = ví + bàn (bàn âm tính là 0). */
export function totalGold(w: WalletState): number {
  return w.balance + Math.max(0, w.session?.tableGold ?? 0);
}

export function canClaimFree(w: WalletState): boolean {
  return totalGold(w) < WALLET_CONFIG.freeThreshold;
}

function withPoint(w: WalletState, now: number): WalletState {
  const series = [...w.series, { t: now, balance: totalGold(w) }].slice(-500);
  return { ...w, series };
}

function newId(now: number): string {
  return `${now.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

/** Mang vàng vào bàn. */
export function buyIn(
  w: WalletState,
  game: GameId,
  amount: number,
  minimum: number,
  options: TableSession['options'] = {},
  now = Date.now(),
): WalletState {
  if (w.session) throw new WalletError('Đang có phiên chơi khác, hãy rời bàn trước.');
  const a = Math.floor(amount);
  if (!Number.isFinite(a) || a <= 0) throw new WalletError('Số vàng không hợp lệ.');
  if (a > w.balance) throw new WalletError('Không đủ vàng trong ví.');
  if (a < minimum) throw new WalletError(`Tối thiểu phải mang ${minimum.toLocaleString('vi-VN')} vàng.`);
  return {
    ...w,
    balance: w.balance - a,
    session: { id: newId(now), game, startedAt: now, broughtIn: a, tableGold: a, games: 0, options },
  };
}

/** Thêm vàng từ ví vào bàn (chỉ gọi giữa hai ván). */
export function addToTable(w: WalletState, amount: number): WalletState {
  if (!w.session) throw new WalletError('Chưa ở bàn nào.');
  const a = Math.floor(amount);
  if (!Number.isFinite(a) || a <= 0) throw new WalletError('Số vàng không hợp lệ.');
  if (a > w.balance) throw new WalletError('Không đủ vàng trong ví.');
  return {
    ...w,
    balance: w.balance - a,
    session: { ...w.session, broughtIn: w.session.broughtIn + a, tableGold: w.session.tableGold + a },
  };
}

/** Cập nhật vàng trên bàn sau mỗi thay đổi trong game. */
export function setTableGold(w: WalletState, tableGold: number, gamesPlayed?: number): WalletState {
  if (!w.session) return w;
  const g = Math.round(tableGold);
  if (!Number.isFinite(g)) return w;
  return { ...w, session: { ...w.session, tableGold: g, games: gamesPlayed ?? w.session.games } };
}

/** Rời bàn: trả vàng trên bàn về ví, lưu lịch sử phiên. */
export function leaveTable(w: WalletState, now = Date.now(), note?: string): { wallet: WalletState; record: SessionRecord | null } {
  const s = w.session;
  if (!s) return { wallet: w, record: null };
  const out = Math.max(0, Math.floor(s.tableGold));
  const record: SessionRecord = {
    id: s.id,
    game: s.game,
    startedAt: s.startedAt,
    endedAt: now,
    broughtIn: s.broughtIn,
    broughtOut: out,
    profit: out - s.broughtIn,
    games: s.games,
    note,
  };
  const next: WalletState = {
    ...w,
    balance: w.balance + out,
    session: null,
    history: [record, ...w.history].slice(0, WALLET_CONFIG.historyLimit),
  };
  return { wallet: withPoint(next, now), record };
}

export function claimFree(w: WalletState, now = Date.now()): WalletState {
  if (!canClaimFree(w)) throw new WalletError('Chỉ nhận được khi ví + bàn dưới 10.000 vàng.');
  return withPoint({ ...w, balance: w.balance + WALLET_CONFIG.freeGrant, freeClaims: w.freeClaims + 1 }, now);
}

/**
 * Cộng hoặc trừ trực tiếp vào số dư ví ảo (dùng cho bàn Live chế độ khách: trừ khi chốt cược, cộng trả thưởng khi mở xong).
 * Không bao giờ để số dư âm; nếu trừ vượt số dư sẽ ném WalletError.
 */
export function adjustBalance(w: WalletState, delta: number, now = Date.now()): WalletState {
  const d = Math.trunc(delta);
  if (!Number.isFinite(d) || d === 0) return w;
  if (d < 0 && w.balance + d < 0) throw new WalletError('Không đủ vàng trong ví.');
  const next: WalletState = { ...w, balance: Math.max(0, w.balance + d) };
  return withPoint(next, now);
}
