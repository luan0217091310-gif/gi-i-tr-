import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Settings } from '../src/store/settingsStore';
import type { GameRecord, TienLenStats } from '../src/store/statsStore';
import { type WalletState, sanitizeWallet } from '../src/wallet/walletLogic';
import { type UserAccount, type UserSession, sanitizeUserAccount } from './auth';

export interface BaccaratCoupSummary {
  id: number;
  time: number;
  winner: 'P' | 'B' | 'T';
  playerTotal: number;
  bankerTotal: number;
  natural: boolean;
  net: number;
  tableType: 'commission' | 'noCommission';
}

export interface TaiXiuCoupSummary {
  id: number;
  time: number;
  dice: [number, number, number];
  total: number;
  outcome: 'tai' | 'xiu' | 'triple';
  net: number;
  tableId: string;
}

export interface LiveBetTicket {
  ticketId: string;
  userId: string;
  tableId: string;
  game: 'baccarat' | 'taixiu';
  roundId: string;
  bets: Record<string, number>;
  totalStake: number;
  placedAt: number;
  settled: boolean;
  net: number;
  returnAmount: number;
  settledAt: number | null;
  idempotencyKey?: string;
}

export interface ServerDB {
  version: 2;
  updatedAt: number;
  /** Dữ liệu khách mặc định (không bao giờ tự gán sang tài khoản đã đăng ký). */
  wallet: WalletState;
  settings: Partial<Settings> | null;
  tienLen: {
    stats: TienLenStats | null;
    records: GameRecord[];
  };
  learning: {
    lessonsDone: number[];
    puzzlesSolved: string[];
    baccaratCoupsStudied: number;
  };
  baccarat: {
    coupsTotal: number;
    recentCoups: BaccaratCoupSummary[];
  };
  taixiu: {
    coupsTotal: number;
    recentCoups: TaiXiuCoupSummary[];
  };
  /** Tài khoản cách ly hoàn toàn theo userId. */
  users: Record<string, UserAccount>;
  /** Phiên đăng nhập có hạn dùng và thu hồi được (sid -> UserSession). */
  sessions: Record<string, UserSession>;
  /** Phiếu cược bàn Live chờ/đã thanh toán (ticketId -> LiveBetTicket) — chống thanh toán trùng. */
  liveTickets: Record<string, LiveBetTicket>;
  /** Snapshot phòng Tiến Lên Online để khôi phục khi khởi động lại server. */
  roomsSnapshot: unknown[];
}

export function createEmptyDB(now = Date.now()): ServerDB {
  return {
    version: 2,
    updatedAt: now,
    wallet: sanitizeWallet(null, now),
    settings: null,
    tienLen: { stats: null, records: [] },
    learning: { lessonsDone: [], puzzlesSolved: [], baccaratCoupsStudied: 0 },
    baccarat: { coupsTotal: 0, recentCoups: [] },
    taixiu: { coupsTotal: 0, recentCoups: [] },
    users: {},
    sessions: {},
    liveTickets: {},
    roomsSnapshot: [],
  };
}

export function sanitizeDB(raw: unknown, now = Date.now()): ServerDB {
  const base = createEmptyDB(now);
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<ServerDB & { version?: number }>;

  const lessonsDone = Array.isArray(r.learning?.lessonsDone)
    ? [...new Set(r.learning.lessonsDone.filter((x): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 1 && x <= 10))].sort((a, b) => a - b)
    : [];
  const puzzlesSolved = Array.isArray(r.learning?.puzzlesSolved)
    ? [...new Set(r.learning.puzzlesSolved.filter((x): x is string => typeof x === 'string' && x.length > 0))]
    : [];
  const baccaratCoupsStudied =
    typeof r.learning?.baccaratCoupsStudied === 'number' && Number.isFinite(r.learning.baccaratCoupsStudied)
      ? Math.max(0, Math.floor(r.learning.baccaratCoupsStudied))
      : 0;

  const users: Record<string, UserAccount> = {};
  if (r.users && typeof r.users === 'object') {
    for (const [uid, u] of Object.entries(r.users)) {
      if (u && typeof u === 'object' && typeof u.email === 'string' && typeof u.passwordHash === 'string' && typeof u.salt === 'string') {
        users[uid] = sanitizeUserAccount({ ...u, id: u.id || uid }, now);
      }
    }
  }

  const sessions: Record<string, UserSession> = {};
  if (r.sessions && typeof r.sessions === 'object') {
    for (const [sid, s] of Object.entries(r.sessions)) {
      if (s && typeof s === 'object' && typeof s.userId === 'string' && typeof s.expiresAt === 'number' && s.expiresAt > now && !s.revoked) {
        sessions[sid] = s;
      }
    }
  }

  return {
    version: 2,
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : now,
    wallet: sanitizeWallet(r.wallet, now),
    settings: r.settings && typeof r.settings === 'object' ? r.settings : null,
    tienLen: {
      stats: r.tienLen?.stats && typeof r.tienLen.stats === 'object' ? r.tienLen.stats : null,
      records: Array.isArray(r.tienLen?.records) ? r.tienLen.records.slice(0, 20) : [],
    },
    learning: { lessonsDone, puzzlesSolved, baccaratCoupsStudied },
    baccarat: {
      coupsTotal: typeof r.baccarat?.coupsTotal === 'number' ? Math.max(0, Math.floor(r.baccarat.coupsTotal)) : 0,
      recentCoups: Array.isArray(r.baccarat?.recentCoups) ? r.baccarat.recentCoups.slice(0, 100) : [],
    },
    taixiu: {
      coupsTotal: typeof r.taixiu?.coupsTotal === 'number' ? Math.max(0, Math.floor(r.taixiu.coupsTotal)) : 0,
      recentCoups: Array.isArray(r.taixiu?.recentCoups) ? r.taixiu.recentCoups.slice(0, 100) : [],
    },
    users,
    sessions,
    liveTickets: r.liveTickets && typeof r.liveTickets === 'object' ? r.liveTickets : {},
    roomsSnapshot: Array.isArray(r.roomsSnapshot) ? r.roomsSnapshot : [],
  };
}

/**
 * Lưu trữ JSON nguyên tử (tmp -> rename), hỗ trợ migration v1 -> v2 có sao lưu tự động
 * và tuần tự hoá thao tác ghi (mutex) để ngăn race condition giữa các yêu cầu đồng thời.
 */
export class JsonStore {
  private state: ServerDB;
  private chain: Promise<unknown> = Promise.resolve();
  readonly filePath: string;

  constructor(filePath: string) {
    this.filePath = filePath;
    this.state = this.load();
  }

  private load(): ServerDB {
    try {
      if (!existsSync(this.filePath)) {
        const fresh = createEmptyDB();
        this.write(fresh);
        return fresh;
      }
      const text = readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(text) as { version?: number };
      const needsMigration = parsed?.version !== 2;
      if (needsMigration) {
        // Sao lưu bản v1 trước khi migrate để có thể quay lui an toàn
        const backupPath = `${this.filePath}.v${parsed?.version ?? 1}.backup.${Date.now()}.json`;
        try {
          copyFileSync(this.filePath, backupPath);
        } catch {
          /* không chặn khởi động nếu môi trường chỉ đọc thư mục phụ */
        }
      }
      const clean = sanitizeDB(parsed);
      if (needsMigration) {
        try {
          this.write(clean);
        } catch {
          /* vẫn giữ dữ liệu clean trong bộ nhớ để lần ghi tiếp theo hoàn tất */
        }
      }
      return clean;
    } catch {
      const fresh = createEmptyDB();
      this.write(fresh);
      return fresh;
    }
  }

  private write(db: ServerDB): void {
    const dir = dirname(this.filePath);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    const serialized = JSON.stringify(db, null, 2);
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
    writeFileSync(tmp, serialized, 'utf8');
    try {
      renameSync(tmp, this.filePath);
    } catch {
      // Dự phòng Windows EPERM/EBUSY khi file vừa được copyFileSync
      writeFileSync(this.filePath, serialized, 'utf8');
    }
  }

  get(): ServerDB {
    return this.state;
  }

  /** Cập nhật đồng bộ trong 1 tick + ghi nguyên tử. */
  update(mutator: (db: ServerDB) => void): ServerDB {
    mutator(this.state);
    this.state.updatedAt = Date.now();
    this.write(this.state);
    return this.state;
  }

  /** Tuần tự hoá các giao dịch tài chính bất đồng bộ để không có hai yêu cầu đồng thời nào đua ghi. */
  withLock<T>(fn: (db: ServerDB) => T | Promise<T>): Promise<T> {
    const run = this.chain.then(async () => {
      const result = await fn(this.state);
      this.state.updatedAt = Date.now();
      this.write(this.state);
      return result;
    });
    this.chain = run.catch(() => undefined);
    return run;
  }
}
