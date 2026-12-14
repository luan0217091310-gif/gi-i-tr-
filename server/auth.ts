import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import {
  DAILY_GRANT_CAP,
  MIN_GAMES_FOR_SKILL_RANK,
  computeVipPoints,
  getVipTier,
  todayKey,
} from '../src/shared/vip';
import type { Settings } from '../src/store/settingsStore';
import type { GameRecord, TienLenStats } from '../src/store/statsStore';
import { type WalletState, sanitizeWallet } from '../src/wallet/walletLogic';

export interface DailyMissionDef {
  id: string;
  title: string;
  target: number;
  reward: number;
  metric: 'tienlen' | 'baccarat' | 'taixiu' | 'study';
}

export const DAILY_MISSIONS: readonly DailyMissionDef[] = [
  { id: 'play_tl_3', title: 'Hoàn thành 3 ván Tiến Lên Miền Nam', target: 3, reward: 300_000, metric: 'tienlen' },
  { id: 'play_bac_5', title: 'Trải nghiệm 5 ván Baccarat Live', target: 5, reward: 350_000, metric: 'baccarat' },
  { id: 'play_tx_5', title: 'Mở bát 5 phiên Tài Xỉu Xúc Xắc', target: 5, reward: 350_000, metric: 'taixiu' },
  { id: 'study_1', title: 'Hoàn thành 1 bài học hoặc thế bài', target: 1, reward: 500_000, metric: 'study' },
];

export const CHECKIN_REWARDS = [300_000, 400_000, 500_000, 600_000, 750_000, 900_000, 1_200_000] as const;

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 ngày

export type LedgerKind =
  | 'initial'
  | 'buy_in'
  | 'add_gold'
  | 'cash_out'
  | 'reward_checkin'
  | 'reward_luckybox'
  | 'reward_mission'
  | 'reward_refill'
  | 'live_bet'
  | 'live_payout'
  | 'tienlen_online_settle';

export interface LedgerEntry {
  id: string;
  userId: string;
  kind: LedgerKind;
  /** Số nguyên: dương = cộng vào ví, âm = trừ khỏi ví. */
  amount: number;
  balanceAfter: number;
  refId: string;
  note: string;
  createdAt: number;
  idempotencyKey?: string;
}

export interface UserSession {
  sid: string;
  userId: string;
  createdAt: number;
  expiresAt: number;
  revoked: boolean;
}

export interface UserAccount {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  salt: string;
  avatarVariant: number;
  avatarImage: string | null;
  createdAt: number;
  /** Ví vàng ảo riêng biệt của tài khoản này (server là nguồn chuẩn). */
  wallet: WalletState;
  /** Sổ giao dịch tài chính bất biến (giữ tối đa 500 bản ghi mới nhất). */
  ledger: LedgerEntry[];
  /** Khoá chống xử lý trùng cho yêu cầu tài chính (key -> serialized response). */
  processedKeys: Record<string, { at: number; result: unknown }>;
  /** Cài đặt riêng của người dùng. */
  settings: Partial<Settings> | null;
  /** Tiến độ học riêng của người dùng. */
  learning: {
    lessonsDone: number[];
    puzzlesSolved: string[];
    baccaratCoupsStudied: number;
  };
  /** Thống kê và 20 ván Tiến Lên gần nhất riêng của người dùng. */
  tienLen: {
    stats: TienLenStats | null;
    records: GameRecord[];
    onlineWins: number;
    onlineGames: number;
    onlineNetProfit: number;
  };
  /** Thống kê Baccarat & Tài Xỉu (tách riêng khỏi kỹ năng Tiến Lên). */
  chanceStats: {
    baccaratGames: number;
    baccaratNet: number;
    taixiuGames: number;
    taixiuNet: number;
  };
  /** Theo dõi trần cấp điểm tối đa 5.000.000 / ngày (Asia/Ho_Chi_Minh). */
  dailyGrantDate: string;
  dailyGrantUsed: number;
  checkinStreak: number;
  lastCheckinDate: string | null;
  luckyBoxDate: string | null;
  claimedMissionsDate: string;
  claimedMissions: string[];
  dailyProgressDate: string;
  dailyProgress: { tienlen: number; baccarat: number; taixiu: number; study: number };
  dailyBetDate: string;
  dailyBetUsed: number;
}

export interface PublicProfile {
  id: string;
  email: string;
  displayName: string;
  avatarVariant: number;
  avatarImage: string | null;
  balance: number;
  tableGold: number;
  tienLenWins: number;
  tienLenGames: number;
  tienLenWinRate: number;
  tienLenNetProfit: number;
  chanceGames: number;
  chanceNetProfit: number;
  lessonsDone: number;
  puzzlesSolved: number;
  vipPoints: number;
  vipLevel: number;
  vipName: string;
  vipShort: string;
  vipRing: string;
  vipProgress: number;
  nextVipName: string | null;
  nextVipPoints: number | null;
  dailyGrantDate: string;
  dailyGrantUsed: number;
  dailyGrantRemaining: number;
  dailyGrantCap: number;
  dailyBetUsed: number;
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  displayName: string;
  avatarVariant: number;
  avatarImage: string | null;
  vipPoints: number;
  vipLevel: number;
  vipShort: string;
  vipRing: string;
  wins: number;
  games: number;
  winRate: number;
  netProfit: number;
  lessonsDone: number;
  puzzlesSolved: number;
  qualifiedSkill: boolean;
  isBot?: boolean;
}

const AUTH_SECRET = () => process.env.AUTH_SECRET || 'huuluan-card-arena-default-secret';

export function hashPassword(password: string, salt = randomBytes(16).toString('hex')): { hash: string; salt: string } {
  const hash = scryptSync(password, salt, 32).toString('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const computed = scryptSync(password, salt, 32);
  const target = Buffer.from(storedHash, 'hex');
  if (computed.length !== target.length) return false;
  return timingSafeEqual(computed, target);
}

export function signSessionToken(sid: string, userId: string, expiresAt: number): string {
  const payload = Buffer.from(JSON.stringify({ sid, uid: userId, exp: expiresAt })).toString('base64url');
  const sig = createHmac('sha256', AUTH_SECRET()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(
  token: string | null | undefined,
  now = Date.now(),
): { sid: string; uid: string; exp: number } | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = createHmac('sha256', AUTH_SECRET()).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sid?: string;
      uid?: string;
      exp?: number;
    };
    if (typeof parsed.sid !== 'string' || typeof parsed.uid !== 'string' || typeof parsed.exp !== 'number') return null;
    if (parsed.exp <= now) return null;
    return { sid: parsed.sid, uid: parsed.uid, exp: parsed.exp };
  } catch {
    return null;
  }
}

export function createSessionRecord(userId: string, now = Date.now()): { session: UserSession; token: string } {
  const sid = `s_${randomBytes(12).toString('hex')}`;
  const expiresAt = now + SESSION_TTL_MS;
  const session: UserSession = { sid, userId, createdAt: now, expiresAt, revoked: false };
  return { session, token: signSessionToken(sid, userId, expiresAt) };
}

/** Bộ giới hạn tốc độ theo cửa sổ trượt (chống dò mật khẩu và dò mã phòng 6 ký tự). */
export class RateLimiter {
  private buckets = new Map<string, number[]>();

  check(key: string, maxRequests: number, windowMs: number, now = Date.now()): { allowed: boolean; retryAfterSec: number } {
    const arr = (this.buckets.get(key) ?? []).filter((t) => now - t < windowMs);
    if (arr.length >= maxRequests) {
      const oldest = arr[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      this.buckets.set(key, arr);
      return { allowed: false, retryAfterSec };
    }
    arr.push(now);
    this.buckets.set(key, arr);
    return { allowed: true, retryAfterSec: 0 };
  }
}

export function normalizeDailyCounters(u: UserAccount, now = Date.now()): void {
  const today = todayKey(now);
  if (u.dailyGrantDate !== today) {
    u.dailyGrantDate = today;
    u.dailyGrantUsed = 0;
  }
  if (u.claimedMissionsDate !== today) {
    u.claimedMissionsDate = today;
    u.claimedMissions = [];
  }
  if (u.dailyProgressDate !== today) {
    u.dailyProgressDate = today;
    u.dailyProgress = { tienlen: 0, baccarat: 0, taixiu: 0, study: 0 };
  }
  if (u.dailyBetDate !== today) {
    u.dailyBetDate = today;
    u.dailyBetUsed = 0;
  }
}

export function sanitizeUserAccount(raw: Partial<UserAccount> & { id: string; email: string; displayName: string; passwordHash: string; salt: string }, now = Date.now()): UserAccount {
  const today = todayKey(now);
  const w = sanitizeWallet(raw.wallet ?? { version: 1, balance: (raw as { balance?: number }).balance ?? 1_000_000 }, now);
  const legacyLessons = typeof (raw as { lessonsDone?: unknown }).lessonsDone === 'number' ? [] : raw.learning?.lessonsDone ?? [];
  const legacyPuzzles = typeof (raw as { puzzlesSolved?: unknown }).puzzlesSolved === 'number' ? [] : raw.learning?.puzzlesSolved ?? [];
  return {
    id: raw.id,
    email: raw.email.trim().toLowerCase(),
    displayName: raw.displayName.trim().slice(0, 28) || 'Người chơi',
    passwordHash: raw.passwordHash,
    salt: raw.salt,
    avatarVariant: typeof raw.avatarVariant === 'number' ? Math.max(0, Math.min(11, Math.floor(raw.avatarVariant))) : 0,
    avatarImage: typeof raw.avatarImage === 'string' && raw.avatarImage.startsWith('data:image/') ? raw.avatarImage : null,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : now,
    wallet: w,
    ledger: Array.isArray(raw.ledger) ? raw.ledger.slice(0, 500) : [],
    processedKeys: raw.processedKeys && typeof raw.processedKeys === 'object' ? raw.processedKeys : {},
    settings: raw.settings && typeof raw.settings === 'object' ? raw.settings : null,
    learning: {
      lessonsDone: Array.isArray(legacyLessons) ? legacyLessons : [],
      puzzlesSolved: Array.isArray(legacyPuzzles) ? legacyPuzzles : [],
      baccaratCoupsStudied: raw.learning?.baccaratCoupsStudied ?? 0,
    },
    tienLen: {
      stats: raw.tienLen?.stats ?? null,
      records: Array.isArray(raw.tienLen?.records) ? raw.tienLen.records.slice(0, 20) : [],
      onlineWins: raw.tienLen?.onlineWins ?? 0,
      onlineGames: raw.tienLen?.onlineGames ?? 0,
      onlineNetProfit: raw.tienLen?.onlineNetProfit ?? 0,
    },
    chanceStats: {
      baccaratGames: raw.chanceStats?.baccaratGames ?? 0,
      baccaratNet: raw.chanceStats?.baccaratNet ?? 0,
      taixiuGames: raw.chanceStats?.taixiuGames ?? 0,
      taixiuNet: raw.chanceStats?.taixiuNet ?? 0,
    },
    dailyGrantDate: raw.dailyGrantDate ?? today,
    dailyGrantUsed: Math.max(0, Math.floor(raw.dailyGrantUsed ?? 0)),
    checkinStreak: Math.max(0, Math.floor(raw.checkinStreak ?? 0)),
    lastCheckinDate: raw.lastCheckinDate ?? null,
    luckyBoxDate: raw.luckyBoxDate ?? null,
    claimedMissionsDate: raw.claimedMissionsDate ?? today,
    claimedMissions: Array.isArray(raw.claimedMissions) ? raw.claimedMissions : [],
    dailyProgressDate: raw.dailyProgressDate ?? today,
    dailyProgress: raw.dailyProgress ?? { tienlen: 0, baccarat: 0, taixiu: 0, study: 0 },
    dailyBetDate: raw.dailyBetDate ?? today,
    dailyBetUsed: Math.max(0, Math.floor(raw.dailyBetUsed ?? 0)),
  };
}

export function createUserAccount(email: string, displayName: string, password: string, now = Date.now()): UserAccount {
  const { hash, salt } = hashPassword(password);
  const id = `u_${randomBytes(6).toString('hex')}`;
  const acc = sanitizeUserAccount(
    {
      id,
      email,
      displayName,
      passwordHash: hash,
      salt,
      avatarVariant: Math.floor(Math.random() * 8),
      createdAt: now,
    },
    now,
  );
  acc.ledger.unshift({
    id: `tx_${randomBytes(6).toString('hex')}`,
    userId: id,
    kind: 'initial',
    amount: acc.wallet.balance,
    balanceAfter: acc.wallet.balance,
    refId: 'register',
    note: 'Tặng vốn vàng ảo khởi tạo tài khoản mới',
    createdAt: now,
  });
  return acc;
}

/** Ghi sổ giao dịch & cập nhật số dư ví nguyên tử kèm chống trùng (idempotency). */
export function recordLedgerTx(
  u: UserAccount,
  tx: {
    kind: LedgerKind;
    amount: number;
    refId: string;
    note: string;
    idempotencyKey?: string;
    allowNegative?: boolean;
  },
  now = Date.now(),
): { entry: LedgerEntry; duplicate: boolean } {
  const amount = Math.trunc(tx.amount);
  if (tx.idempotencyKey) {
    const existing = u.ledger.find((e) => e.idempotencyKey === tx.idempotencyKey);
    if (existing) return { entry: existing, duplicate: true };
  }
  const nextBalance = u.wallet.balance + amount;
  if (!tx.allowNegative && nextBalance < 0) {
    throw new Error('Số dư ví không đủ cho giao dịch này.');
  }
  u.wallet.balance = Math.max(0, nextBalance);
  u.wallet.series = [...u.wallet.series.slice(-499), { t: now, balance: u.wallet.balance }];
  const entry: LedgerEntry = {
    id: `tx_${randomBytes(6).toString('hex')}`,
    userId: u.id,
    kind: tx.kind,
    amount,
    balanceAfter: u.wallet.balance,
    refId: tx.refId,
    note: tx.note,
    createdAt: now,
    idempotencyKey: tx.idempotencyKey,
  };
  u.ledger = [entry, ...u.ledger].slice(0, 500);
  return { entry, duplicate: false };
}

export function rememberIdempotentResult<T>(u: UserAccount, key: string | undefined, result: T, now = Date.now()): void {
  if (!key) return;
  u.processedKeys[key] = { at: now, result };
  const keys = Object.keys(u.processedKeys);
  if (keys.length > 250) {
    keys
      .sort((a, b) => u.processedKeys[a].at - u.processedKeys[b].at)
      .slice(0, keys.length - 200)
      .forEach((k) => delete u.processedKeys[k]);
  }
}

export function getIdempotentResult<T>(u: UserAccount, key: string | undefined): T | null {
  if (!key || !u.processedKeys[key]) return null;
  return u.processedKeys[key].result as T;
}

export function toPublicProfile(u: UserAccount, now = Date.now()): PublicProfile {
  normalizeDailyCounters(u, now);
  const tlWins = (u.tienLen.stats?.wins ?? 0) + u.tienLen.onlineWins;
  const tlGames = (u.tienLen.stats?.games ?? 0) + u.tienLen.onlineGames;
  const tlNet = u.tienLen.onlineNetProfit;
  const chanceGames = u.chanceStats.baccaratGames + u.chanceStats.taixiuGames;
  const chanceNet = u.chanceStats.baccaratNet + u.chanceStats.taixiuNet;
  const vipPoints = computeVipPoints({
    wins: tlWins,
    games: tlGames + chanceGames,
    netProfit: tlNet,
    lessonsDone: u.learning.lessonsDone.length,
    puzzlesSolved: u.learning.puzzlesSolved.length,
  });
  const { current, next, progress } = getVipTier(vipPoints);
  return {
    id: u.id,
    email: u.email,
    displayName: u.displayName,
    avatarVariant: u.avatarVariant,
    avatarImage: u.avatarImage,
    balance: u.wallet.balance,
    tableGold: Math.max(0, u.wallet.session?.tableGold ?? 0),
    tienLenWins: tlWins,
    tienLenGames: tlGames,
    tienLenWinRate: tlGames > 0 ? Math.round((tlWins / tlGames) * 100) : 0,
    tienLenNetProfit: tlNet,
    chanceGames,
    chanceNetProfit: chanceNet,
    lessonsDone: u.learning.lessonsDone.length,
    puzzlesSolved: u.learning.puzzlesSolved.length,
    vipPoints,
    vipLevel: current.level,
    vipName: current.name,
    vipShort: current.shortName,
    vipRing: current.ringColor,
    vipProgress: progress,
    nextVipName: next ? next.name : null,
    nextVipPoints: next ? next.minPoints : null,
    dailyGrantDate: u.dailyGrantDate,
    dailyGrantUsed: u.dailyGrantUsed,
    dailyGrantRemaining: Math.max(0, DAILY_GRANT_CAP - u.dailyGrantUsed),
    dailyGrantCap: DAILY_GRANT_CAP,
    dailyBetUsed: u.dailyBetUsed,
  };
}

/** Cấp điểm ưu đãi hằng ngày qua sổ giao dịch kèm trần 5.000.000 điểm/ngày (Asia/Ho_Chi_Minh). */
export function grantDailyPoints(
  u: UserAccount,
  requested: number,
  meta: { kind: LedgerKind; refId: string; note: string; idempotencyKey?: string },
  now = Date.now(),
): { granted: number; remaining: number; entry: LedgerEntry | null; duplicate: boolean } {
  normalizeDailyCounters(u, now);
  if (meta.idempotencyKey) {
    const existing = u.ledger.find((e) => e.idempotencyKey === meta.idempotencyKey);
    if (existing) {
      return {
        granted: existing.amount,
        remaining: Math.max(0, DAILY_GRANT_CAP - u.dailyGrantUsed),
        entry: existing,
        duplicate: true,
      };
    }
  }
  const remainingBefore = Math.max(0, DAILY_GRANT_CAP - u.dailyGrantUsed);
  if (remainingBefore <= 0) return { granted: 0, remaining: 0, entry: null, duplicate: false };
  const granted = Math.min(remainingBefore, Math.max(0, Math.floor(requested)));
  if (granted <= 0) return { granted: 0, remaining: remainingBefore, entry: null, duplicate: false };
  u.dailyGrantUsed += granted;
  const { entry } = recordLedgerTx(
    u,
    {
      kind: meta.kind,
      amount: granted,
      refId: meta.refId,
      note: meta.note,
      idempotencyKey: meta.idempotencyKey,
    },
    now,
  );
  return { granted, remaining: Math.max(0, DAILY_GRANT_CAP - u.dailyGrantUsed), entry, duplicate: false };
}

const HOUSE_MASTERS: Omit<LeaderboardEntry, 'rank'>[] = [
  { id: 'bot_1', displayName: 'Hữu Luân Master', avatarVariant: 0, avatarImage: null, vipPoints: 23_400, vipLevel: 7, vipShort: 'Huyền Thoại', vipRing: '#fbbf24', wins: 192, games: 280, winRate: 69, netProfit: 18_500_000, lessonsDone: 10, puzzlesSolved: 16, qualifiedSkill: true, isBot: true },
  { id: 'bot_2', displayName: 'Thần Bài Sài Gòn', avatarVariant: 2, avatarImage: null, vipPoints: 14_850, vipLevel: 6, vipShort: 'Cao Thủ', vipRing: '#c084fc', wins: 135, games: 215, winRate: 63, netProfit: 11_200_000, lessonsDone: 10, puzzlesSolved: 14, qualifiedSkill: true, isBot: true },
  { id: 'bot_3', displayName: 'Cô Tư Bến Thành', avatarVariant: 4, avatarImage: null, vipPoints: 8_900, vipLevel: 5, vipShort: 'Kim Cương', vipRing: '#38bdf8', wins: 94, games: 162, winRate: 58, netProfit: 6_800_000, lessonsDone: 8, puzzlesSolved: 11, qualifiedSkill: true, isBot: true },
  { id: 'bot_4', displayName: 'Chú Sáu Cầu Đẹp', avatarVariant: 5, avatarImage: null, vipPoints: 5_200, vipLevel: 4, vipShort: 'Bạch Kim', vipRing: '#22d3ee', wins: 61, games: 115, winRate: 53, netProfit: 3_400_000, lessonsDone: 6, puzzlesSolved: 8, qualifiedSkill: true, isBot: true },
  { id: 'bot_5', displayName: 'Minh Khôi 79', avatarVariant: 1, avatarImage: null, vipPoints: 2_650, vipLevel: 3, vipShort: 'Vàng', vipRing: '#f5c542', wins: 34, games: 72, winRate: 47, netProfit: 1_550_000, lessonsDone: 5, puzzlesSolved: 6, qualifiedSkill: true, isBot: true },
  { id: 'bot_6', displayName: 'Bảo Ngọc Xúc Xắc', avatarVariant: 6, avatarImage: null, vipPoints: 1_120, vipLevel: 2, vipShort: 'Bạc', vipRing: '#cbd5e1', wins: 16, games: 36, winRate: 44, netProfit: 620_000, lessonsDone: 3, puzzlesSolved: 3, qualifiedSkill: true, isBot: true },
];

/**
 * Xây dựng 2 bảng xếp hạng tách bạch:
 * - 'vip': Xếp theo tổng điểm VIP (chơi + học tập).
 * - 'skill': Xếp theo Tỉ lệ thắng Tiến Lên (yêu cầu tối thiểu MIN_GAMES_FOR_SKILL_RANK = 5 ván).
 */
export function buildLeaderboard(
  users: Record<string, UserAccount>,
  mode: 'vip' | 'skill' = 'vip',
  now = Date.now(),
): LeaderboardEntry[] {
  const realEntries: Omit<LeaderboardEntry, 'rank'>[] = Object.values(users).map((u) => {
    const p = toPublicProfile(u, now);
    return {
      id: p.id,
      displayName: p.displayName,
      avatarVariant: p.avatarVariant,
      avatarImage: p.avatarImage,
      vipPoints: p.vipPoints,
      vipLevel: p.vipLevel,
      vipShort: p.vipShort,
      vipRing: p.vipRing,
      wins: p.tienLenWins,
      games: p.tienLenGames,
      winRate: p.tienLenWinRate,
      netProfit: p.tienLenNetProfit,
      lessonsDone: p.lessonsDone,
      puzzlesSolved: p.puzzlesSolved,
      qualifiedSkill: p.tienLenGames >= MIN_GAMES_FOR_SKILL_RANK,
      isBot: false,
    };
  });

  const combined = [...realEntries, ...HOUSE_MASTERS];
  if (mode === 'skill') {
    const qualified = combined.filter((x) => x.qualifiedSkill).sort((a, b) => b.winRate - a.winRate || b.wins - a.wins || b.vipPoints - a.vipPoints);
    return qualified.slice(0, 30).map((item, idx) => ({ ...item, rank: idx + 1 }));
  }
  const byVip = combined.sort((a, b) => b.vipPoints - a.vipPoints || b.netProfit - a.netProfit);
  return byVip.slice(0, 30).map((item, idx) => ({ ...item, rank: idx + 1 }));
}
