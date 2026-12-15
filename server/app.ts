import { randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { BotLevel } from '../src/ai/types';
import {
  BACCARAT_CONFIG,
  type Bets,
  type TableType,
  coupDrawer,
  cryptoRandom,
  dealCoup,
  isShoeFinished,
  newShoe,
  settleBets,
  totalStake as bacTotalStake,
  validateBets,
} from '../src/baccarat/engine';
import { explainCoup } from '../src/baccarat/explain/explainCoup';
import { computeHintSync } from '../src/coach/hint';
import puzzlesData from '../src/coach/puzzles/puzzles.json';
import { type PuzzleDef, puzzleToState, solveFromState } from '../src/coach/puzzles/solver';
import type { PlayerCount } from '../src/engine';
import { applyMove, validateMove } from '../src/engine/game';
import type { Move } from '../src/engine/types';
import type { PlayerView } from '../src/engine/view';
import { DAILY_BET_LIMIT, DAILY_GRANT_CAP, VIP_FORMULA_TEXT, todayKey } from '../src/shared/vip';
import type { Settings } from '../src/store/settingsStore';
import type { GameRecord, TienLenStats } from '../src/store/statsStore';
import {
  type TaiXiuBets,
  settleTaiXiu,
  taiXiuTotalStake,
  validateTaiXiuBets,
} from '../src/taixiu/engine/taixiu';
import type { GameId } from '../src/wallet/wallet.config';
import {
  type TableSession,
  WalletError,
  addToTable,
  buyIn,
  claimFree,
  leaveTable,
  sanitizeWallet,
  setTableGold,
} from '../src/wallet/walletLogic';
import {
  CHECKIN_REWARDS,
  DAILY_MISSIONS,
  RateLimiter,
  type UserAccount,
  buildLeaderboard,
  createSessionRecord,
  createUserAccount,
  getIdempotentResult,
  grantDailyPoints,
  normalizeDailyCounters,
  recordLedgerTx,
  rememberIdempotentResult,
  toPublicProfile,
  verifyPassword,
  verifySessionToken,
} from './auth';
import { type BaccaratCoupSummary, JsonStore, type LiveBetTicket, type ServerDB, type TaiXiuCoupSummary } from './db';
import {
  LIVE_TABLES,
  LIVE_TIMING,
  LivePresence,
  getLiveBaccaratState,
  getLiveRoundResult,
  getLiveTaiXiuState,
  getTableClock,
  listLiveTablesSummary,
} from './liveTables';
import { TienLenRoomManager } from './tienLenRooms';

const PUZZLES = puzzlesData as PuzzleDef[];
const MAX_BODY_BYTES = 1_500_000;

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, Idempotency-Key',
  });
  res.end(body);
}

async function readJsonBody<T = Record<string, unknown>>(req: IncomingMessage): Promise<T> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_BODY_BYTES) throw new Error('Dữ liệu gửi lên quá lớn.');
    chunks.push(buf);
  }
  if (!chunks.length) return {} as T;
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {} as T;
  return JSON.parse(raw) as T;
}

function clientIp(req: IncomingMessage): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length) return fwd.split(',')[0].trim();
  return req.socket?.remoteAddress ?? 'local';
}

function getIdempotencyKey(req: IncomingMessage, body?: { requestId?: string }): string | undefined {
  const hdr = req.headers['idempotency-key'];
  const raw = (typeof hdr === 'string' ? hdr : body?.requestId)?.trim();
  return raw && raw.length <= 120 ? raw : undefined;
}

/** Thanh toán toàn bộ phiếu cược Live đã có kết quả của một tài khoản (bảo đảm chỉ trả đúng 1 lần). */
function settleReadyLiveTicketsForUser(db: ServerDB, userId: string, now = Date.now()): LiveBetTicket[] {
  const user = db.users[userId];
  if (!user) return [];
  const settledNow: LiveBetTicket[] = [];
  for (const ticket of Object.values(db.liveTickets)) {
    if (ticket.userId !== userId || ticket.settled) continue;
    const outcome = getLiveRoundResult(ticket.tableId, ticket.roundId, now);
    if (!outcome || !outcome.ready) continue;

    let returnAmount = 0;
    let net = -ticket.totalStake;
    if (outcome.game === 'baccarat' && outcome.coup) {
      const s = settleBets(ticket.bets as Bets, outcome.coup, outcome.tableType ?? 'commission');
      returnAmount = Math.trunc(s.totalReturned);
      net = Math.trunc(s.net);
      user.chanceStats.baccaratGames += 1;
      user.chanceStats.baccaratNet += net;
      normalizeDailyCounters(user, now);
      user.dailyProgress.baccarat += 1;
    } else if (outcome.game === 'taixiu' && outcome.roll) {
      const s = settleTaiXiu(ticket.bets as TaiXiuBets, outcome.roll);
      returnAmount = Math.trunc(s.totalReturn);
      net = Math.trunc(s.net);
      user.chanceStats.taixiuGames += 1;
      user.chanceStats.taixiuNet += net;
      normalizeDailyCounters(user, now);
      user.dailyProgress.taixiu += 1;
    }

    ticket.settled = true;
    ticket.returnAmount = returnAmount;
    ticket.net = net;
    ticket.settledAt = now;

    if (returnAmount > 0) {
      recordLedgerTx(
        user,
        {
          kind: 'live_payout',
          amount: returnAmount,
          refId: ticket.roundId,
          note: `Trả thưởng ${ticket.game === 'baccarat' ? 'Baccarat Live' : 'Tài Xỉu Live'} (${ticket.roundId})`,
          idempotencyKey: `live_settle:${ticket.ticketId}`,
        },
        now,
      );
    }
    settledNow.push(ticket);
  }
  // Dọn phiếu cũ đã thanh toán quá 200 bản ghi
  const allIds = Object.keys(db.liveTickets);
  if (allIds.length > 250) {
    allIds
      .filter((id) => db.liveTickets[id].settled)
      .sort((a, b) => (db.liveTickets[a].settledAt ?? 0) - (db.liveTickets[b].settledAt ?? 0))
      .slice(0, Math.max(0, allIds.length - 200))
      .forEach((id) => delete db.liveTickets[id]);
  }
  return settledNow;
}

/** Tạo HTTP handler đầy đủ cho toàn bộ Backend API của “Chơi đánh bài cùng Hữu Luân”. */
export function createApiHandler(dbPath: string) {
  const store = new JsonStore(dbPath);
  const startedAt = Date.now();
  const rateLimiter = new RateLimiter();
  const presence = new LivePresence();
  let shoeNum = 1;
  let serverShoe = newShoe(shoeNum, cryptoRandom());

  const roomManager = new TienLenRoomManager({
    initialSnapshot: store.get().roomsSnapshot,
    onSettle: (room, settlement) => {
      const db = store.get();
      const now = Date.now();
      for (const d of settlement.deltas) {
        const user = db.users[d.playerId];
        if (!user) continue;
        normalizeDailyCounters(user, now);
        user.tienLen.onlineGames += 1;
        if (d.won) user.tienLen.onlineWins += 1;
        user.tienLen.onlineNetProfit += d.deltaGold;
        user.dailyProgress.tienlen += 1;
        if (d.deltaGold !== 0) {
          recordLedgerTx(
            user,
            {
              kind: 'tienlen_online_settle',
              amount: d.deltaGold,
              refId: `${room.code}#${settlement.roundNumber}`,
              note: `Kết toán Tiến Lên Online phòng ${room.code} (ván ${settlement.roundNumber})`,
              idempotencyKey: `tl_online:${room.code}:${settlement.roundNumber}:${user.id}`,
              allowNegative: true,
            },
            now,
          );
        }
      }
    },
    onPersist: () => {
      store.update((d) => {
        d.roomsSnapshot = roomManager.exportRooms();
      });
    },
  });

  const authFromReq = (req: IncomingMessage): { user: UserAccount; sid: string } | null => {
    const hdr = req.headers.authorization;
    const token = hdr?.startsWith('Bearer ') ? hdr.slice(7).trim() : null;
    const parsed = verifySessionToken(token);
    if (!parsed) return null;
    const db = store.get();
    const sess = db.sessions[parsed.sid];
    if (!sess || sess.revoked || sess.expiresAt <= Date.now() || sess.userId !== parsed.uid) return null;
    const user = db.users[parsed.uid];
    if (!user) return null;
    return { user, sid: parsed.sid };
  };

  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const method = (req.method ?? 'GET').toUpperCase();
    const url = new URL(req.url ?? '/', 'http://localhost');
    const path = url.pathname;

    if (method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, Idempotency-Key',
      });
      res.end();
      return;
    }

    try {
      // 1. Health & State (tách riêng theo tài khoản đang đăng nhập hoặc khách)
      if (method === 'GET' && path === '/api/health') {
        const db = store.get();
        sendJson(res, 200, {
          ok: true,
          status: 'ready',
          schemaVersion: db.version,
          uptimeSec: Math.round((Date.now() - startedAt) / 1000),
          dbUpdatedAt: db.updatedAt,
          authMode: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS) ? 'smtp' : 'demo',
          timezone: 'Asia/Ho_Chi_Minh',
          liveTiming: LIVE_TIMING,
          engines: ['tien-len', 'tien-len-online', 'baccarat', 'baccarat-live', 'taixiu-live', 'coach-ai', 'wallet-ledger', 'learning'],
        });
        return;
      }

      if (method === 'GET' && path === '/api/state') {
        const auth = authFromReq(req);
        if (auth) {
          const settled = await store.withLock((d) => settleReadyLiveTicketsForUser(d, auth.user.id));
          const u = store.get().users[auth.user.id];
          sendJson(res, 200, {
            ok: true,
            data: {
              version: 2,
              authenticated: true,
              user: toPublicProfile(u),
              wallet: u.wallet,
              ledger: u.ledger.slice(0, 60),
              settings: u.settings,
              tienLen: { stats: u.tienLen.stats, records: u.tienLen.records },
              learning: u.learning,
              settledTickets: settled,
            },
          });
          return;
        }
        const db = store.get();
        sendJson(res, 200, {
          ok: true,
          data: {
            version: 2,
            authenticated: false,
            user: null,
            wallet: db.wallet,
            ledger: [],
            settings: db.settings,
            tienLen: db.tienLen,
            learning: db.learning,
          },
        });
        return;
      }

      // 2. Auth & Profile (Đăng ký, Đăng nhập, Đăng xuất thu hồi phiên, Hồ sơ/Avatar)
      if (method === 'POST' && path === '/api/auth/register') {
        const rl = rateLimiter.check(`reg:${clientIp(req)}`, 8, 5 * 60 * 1000);
        if (!rl.allowed) {
          sendJson(res, 429, { ok: false, error: `Thao tác quá nhanh. Thử lại sau ${rl.retryAfterSec} giây.` });
          return;
        }
        const body = await readJsonBody<{ email?: string; displayName?: string; password?: string }>(req);
        const email = (body.email ?? '').trim().toLowerCase();
        const displayName = (body.displayName ?? '').trim();
        const password = body.password ?? '';
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          sendJson(res, 400, { ok: false, error: 'Email không đúng định dạng.' });
          return;
        }
        if (displayName.length < 2 || displayName.length > 28) {
          sendJson(res, 400, { ok: false, error: 'Tên hiển thị cần từ 2 đến 28 ký tự.' });
          return;
        }
        if (password.length < 6) {
          sendJson(res, 400, { ok: false, error: 'Mật khẩu cần ít nhất 6 ký tự.' });
          return;
        }
        const out = await store.withLock((d) => {
          const exists = Object.values(d.users).some((x) => x.email === email);
          if (exists) return { conflict: true as const };
          const acc = createUserAccount(email, displayName, password);
          const { session, token } = createSessionRecord(acc.id);
          d.users[acc.id] = acc;
          d.sessions[session.sid] = session;
          return { conflict: false as const, acc, token, expiresAt: session.expiresAt };
        });
        if (out.conflict) {
          sendJson(res, 409, { ok: false, error: 'Email này đã được đăng ký.' });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          data: {
            token: out.token,
            expiresAt: out.expiresAt,
            user: toPublicProfile(out.acc),
            authMode: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS) ? 'smtp' : 'demo',
            emailVerificationNote: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS)
              ? 'Biến SMTP đã có sẵn; tài khoản được kích hoạt để thử nghiệm ngay.'
              : 'Chế độ Demo cục bộ (chưa cấu hình gửi email xác thực thật).',
          },
        });
        return;
      }

      if (method === 'POST' && path === '/api/auth/login') {
        const body = await readJsonBody<{ email?: string; password?: string }>(req);
        const email = (body.email ?? '').trim().toLowerCase();
        const password = body.password ?? '';
        const rl = rateLimiter.check(`login:${clientIp(req)}:${email}`, 8, 5 * 60 * 1000);
        if (!rl.allowed) {
          sendJson(res, 429, { ok: false, error: `Thử đăng nhập quá nhiều lần. Vui lòng đợi ${rl.retryAfterSec} giây.` });
          return;
        }
        const out = await store.withLock((d) => {
          const acc = Object.values(d.users).find((x) => x.email === email);
          if (!acc || !verifyPassword(password, acc.salt, acc.passwordHash)) return null;
          settleReadyLiveTicketsForUser(d, acc.id);
          const { session, token } = createSessionRecord(acc.id);
          d.sessions[session.sid] = session;
          return { acc, token, expiresAt: session.expiresAt };
        });
        if (!out) {
          sendJson(res, 401, { ok: false, error: 'Email hoặc mật khẩu không đúng.' });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          data: { token: out.token, expiresAt: out.expiresAt, user: toPublicProfile(out.acc) },
        });
        return;
      }

      if (method === 'POST' && path === '/api/auth/logout') {
        const auth = authFromReq(req);
        if (auth) {
          await store.withLock((d) => {
            if (d.sessions[auth.sid]) d.sessions[auth.sid].revoked = true;
          });
        }
        sendJson(res, 200, { ok: true, data: { loggedOut: true } });
        return;
      }

      if (method === 'POST' && path === '/api/auth/logout-all') {
        const auth = authFromReq(req);
        if (!auth) {
          sendJson(res, 401, { ok: false, error: 'Chưa đăng nhập.' });
          return;
        }
        await store.withLock((d) => {
          for (const s of Object.values(d.sessions)) {
            if (s.userId === auth.user.id) s.revoked = true;
          }
        });
        sendJson(res, 200, { ok: true, data: { loggedOutAll: true } });
        return;
      }

      if (method === 'GET' && path === '/api/auth/me') {
        const auth = authFromReq(req);
        if (!auth) {
          sendJson(res, 200, { ok: true, data: { user: null } });
          return;
        }
        sendJson(res, 200, { ok: true, data: { user: toPublicProfile(auth.user) } });
        return;
      }

      if (method === 'PUT' && path === '/api/profile') {
        const auth = authFromReq(req);
        if (!auth) {
          sendJson(res, 401, { ok: false, error: 'Vui lòng đăng nhập để chỉnh sửa hồ sơ.' });
          return;
        }
        const body = await readJsonBody<{ displayName?: string; avatarVariant?: number; avatarImage?: string | null }>(req);
        if (body.avatarImage !== undefined && body.avatarImage !== null) {
          if (typeof body.avatarImage !== 'string' || !/^data:image\/(png|jpeg|jpg|webp);base64,/.test(body.avatarImage)) {
            sendJson(res, 400, { ok: false, error: 'Chỉ chấp nhận ảnh PNG, JPEG hoặc WebP.' });
            return;
          }
          if (body.avatarImage.length > 220_000) {
            sendJson(res, 400, { ok: false, error: 'Ảnh đại diện quá lớn (tối đa ~160KB sau nén).' });
            return;
          }
        }
        const updated = await store.withLock((d) => {
          const acc = d.users[auth.user.id];
          if (typeof body.displayName === 'string' && body.displayName.trim().length >= 2) {
            acc.displayName = body.displayName.trim().slice(0, 28);
          }
          if (typeof body.avatarVariant === 'number' && Number.isInteger(body.avatarVariant)) {
            acc.avatarVariant = Math.max(0, Math.min(11, body.avatarVariant));
          }
          if (body.avatarImage !== undefined) acc.avatarImage = body.avatarImage;
          return acc;
        });
        sendJson(res, 200, { ok: true, data: { user: toPublicProfile(updated) } });
        return;
      }

      // 3. Ví vàng ảo & Sổ giao dịch (Server-Authoritative + Idempotency + Locking)
      if (method === 'GET' && path === '/api/wallet/ledger') {
        const auth = authFromReq(req);
        if (!auth) {
          sendJson(res, 401, { ok: false, error: 'Đăng nhập để xem sổ giao dịch tài khoản.' });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          data: {
            balance: auth.user.wallet.balance,
            tableGold: Math.max(0, auth.user.wallet.session?.tableGold ?? 0),
            ledger: auth.user.ledger.slice(0, 100),
          },
        });
        return;
      }

      if (method === 'PUT' && path === '/api/wallet') {
        const auth = authFromReq(req);
        if (auth) {
          // Chặn client tự ghi đè số dư của tài khoản đã đăng nhập (chỉ cho đồng bộ guest ở chế độ chơi thử)
          sendJson(res, 403, { ok: false, error: 'Tài khoản đã đăng nhập chỉ thay đổi ví qua hành động được server xác thực.' });
          return;
        }
        const body = await readJsonBody<{ wallet?: unknown }>(req);
        const sanitized = sanitizeWallet(body.wallet ?? body);
        const db = await store.withLock((d) => {
          d.wallet = sanitized;
          return d;
        });
        sendJson(res, 200, { ok: true, data: db.wallet });
        return;
      }

      if (method === 'POST' && path === '/api/wallet/buy-in') {
        const body = await readJsonBody<{ game: GameId; amount: number; minimum: number; options?: TableSession['options']; requestId?: string }>(req);
        const idemp = getIdempotencyKey(req, body);
        const auth = authFromReq(req);
        const wallet = await store.withLock((d) => {
          if (auth) {
            const acc = d.users[auth.user.id];
            const prev = getIdempotentResult<typeof acc.wallet>(acc, idemp);
            if (prev) return prev;
            const before = acc.wallet.balance;
            acc.wallet = buyIn(acc.wallet, body.game, Math.trunc(body.amount), Math.trunc(body.minimum), body.options);
            const diff = acc.wallet.balance - before;
            acc.ledger = [
              {
                id: `tx_${randomBytes(6).toString('hex')}`,
                userId: acc.id,
                kind: 'buy_in' as const,
                amount: diff,
                balanceAfter: acc.wallet.balance,
                refId: acc.wallet.session?.id ?? body.game,
                note: `Mang vàng vào bàn ${body.game}`,
                createdAt: Date.now(),
                idempotencyKey: idemp,
              },
              ...acc.ledger,
            ].slice(0, 500);
            rememberIdempotentResult(acc, idemp, acc.wallet);
            return acc.wallet;
          }
          d.wallet = buyIn(d.wallet, body.game, Math.trunc(body.amount), Math.trunc(body.minimum), body.options);
          return d.wallet;
        });
        sendJson(res, 200, { ok: true, data: wallet });
        return;
      }

      if (method === 'POST' && path === '/api/wallet/add-gold') {
        const body = await readJsonBody<{ amount: number; requestId?: string }>(req);
        const idemp = getIdempotencyKey(req, body);
        const auth = authFromReq(req);
        const wallet = await store.withLock((d) => {
          if (auth) {
            const acc = d.users[auth.user.id];
            const prev = getIdempotentResult<typeof acc.wallet>(acc, idemp);
            if (prev) return prev;
            const before = acc.wallet.balance;
            acc.wallet = addToTable(acc.wallet, Math.trunc(body.amount));
            acc.ledger = [
              {
                id: `tx_${randomBytes(6).toString('hex')}`,
                userId: acc.id,
                kind: 'add_gold' as const,
                amount: acc.wallet.balance - before,
                balanceAfter: acc.wallet.balance,
                refId: acc.wallet.session?.id ?? 'table',
                note: 'Thêm vàng từ ví vào bàn',
                createdAt: Date.now(),
                idempotencyKey: idemp,
              },
              ...acc.ledger,
            ].slice(0, 500);
            rememberIdempotentResult(acc, idemp, acc.wallet);
            return acc.wallet;
          }
          d.wallet = addToTable(d.wallet, Math.trunc(body.amount));
          return d.wallet;
        });
        sendJson(res, 200, { ok: true, data: wallet });
        return;
      }

      if (method === 'POST' && path === '/api/wallet/set-table-gold') {
        const body = await readJsonBody<{ gold: number; games?: number }>(req);
        const auth = authFromReq(req);
        const wallet = await store.withLock((d) => {
          if (auth) {
            const acc = d.users[auth.user.id];
            acc.wallet = setTableGold(acc.wallet, Math.trunc(body.gold), body.games);
            return acc.wallet;
          }
          d.wallet = setTableGold(d.wallet, Math.trunc(body.gold), body.games);
          return d.wallet;
        });
        sendJson(res, 200, { ok: true, data: wallet });
        return;
      }

      if (method === 'POST' && path === '/api/wallet/leave') {
        const body = await readJsonBody<{ note?: string; requestId?: string }>(req);
        const idemp = getIdempotencyKey(req, body);
        const auth = authFromReq(req);
        const out = await store.withLock((d) => {
          if (auth) {
            const acc = d.users[auth.user.id];
            const prev = getIdempotentResult<{ wallet: typeof acc.wallet; record: ReturnType<typeof leaveTable>['record'] }>(acc, idemp);
            if (prev) return prev;
            const before = acc.wallet.balance;
            const left = leaveTable(acc.wallet, Date.now(), body.note);
            acc.wallet = left.wallet;
            const returned = acc.wallet.balance - before;
            if (returned !== 0 || left.record) {
              acc.ledger = [
                {
                  id: `tx_${randomBytes(6).toString('hex')}`,
                  userId: acc.id,
                  kind: 'cash_out' as const,
                  amount: returned,
                  balanceAfter: acc.wallet.balance,
                  refId: left.record?.id ?? 'leave',
                  note: `Rời bàn ${left.record?.game ?? ''}`,
                  createdAt: Date.now(),
                  idempotencyKey: idemp,
                },
                ...acc.ledger,
              ].slice(0, 500);
            }
            rememberIdempotentResult(acc, idemp, left);
            return left;
          }
          const left = leaveTable(d.wallet, Date.now(), body.note);
          d.wallet = left.wallet;
          return left;
        });
        sendJson(res, 200, { ok: true, data: out });
        return;
      }

      if (method === 'POST' && path === '/api/wallet/claim-free') {
        const auth = authFromReq(req);
        if (auth) {
          // Chuyển hướng qua quy tắc trần 5.000.000/ngày thống nhất
          const idemp = getIdempotencyKey(req);
          const out = await store.withLock((d) => {
            const acc = d.users[auth.user.id];
            const resGrant = grantDailyPoints(acc, 1_000_000, {
              kind: 'reward_refill',
              refId: `refill_${todayKey()}`,
              note: 'Nhận vàng ảo hỗ trợ miễn phí',
              idempotencyKey: idemp,
            });
            return { wallet: acc.wallet, granted: resGrant.granted, remaining: resGrant.remaining };
          });
          if (out.granted <= 0) {
            sendJson(res, 400, { ok: false, error: `Đã chạm hạn mức nhận ${DAILY_GRANT_CAP.toLocaleString('vi-VN')} điểm ảo hôm nay.` });
            return;
          }
          sendJson(res, 200, { ok: true, data: out.wallet });
          return;
        }
        const wallet = await store.withLock((d) => {
          d.wallet = claimFree(d.wallet);
          return d.wallet;
        });
        sendJson(res, 200, { ok: true, data: wallet });
        return;
      }

      // 4. Settings, Tiến Lên Records & Learning Progress (cách ly theo tài khoản)
      if (method === 'PUT' && path === '/api/settings') {
        const body = await readJsonBody<Partial<Settings>>(req);
        const auth = authFromReq(req);
        const settings = await store.withLock((d) => {
          if (auth) {
            d.users[auth.user.id].settings = { ...(d.users[auth.user.id].settings ?? {}), ...body };
            return d.users[auth.user.id].settings;
          }
          d.settings = { ...(d.settings ?? {}), ...body };
          return d.settings;
        });
        sendJson(res, 200, { ok: true, data: settings });
        return;
      }

      if (method === 'GET' && path === '/api/tienlen/records') {
        const auth = authFromReq(req);
        const data = auth ? { stats: auth.user.tienLen.stats, records: auth.user.tienLen.records } : store.get().tienLen;
        sendJson(res, 200, { ok: true, data });
        return;
      }

      if (method === 'PUT' && path === '/api/tienlen/state') {
        const body = await readJsonBody<{ stats?: TienLenStats | null; records?: GameRecord[] }>(req);
        const auth = authFromReq(req);
        const data = await store.withLock((d) => {
          if (auth) {
            const acc = d.users[auth.user.id];
            const prevGames = acc.tienLen.stats?.games ?? 0;
            if (body.stats !== undefined) acc.tienLen.stats = body.stats;
            if (Array.isArray(body.records)) acc.tienLen.records = body.records.slice(0, 20);
            const nextGames = acc.tienLen.stats?.games ?? 0;
            if (nextGames > prevGames) {
              normalizeDailyCounters(acc);
              acc.dailyProgress.tienlen += Math.min(5, nextGames - prevGames);
            }
            return { stats: acc.tienLen.stats, records: acc.tienLen.records };
          }
          if (body.stats !== undefined) d.tienLen.stats = body.stats;
          if (Array.isArray(body.records)) d.tienLen.records = body.records.slice(0, 20);
          return d.tienLen;
        });
        sendJson(res, 200, { ok: true, data });
        return;
      }

      if (method === 'GET' && path === '/api/learning') {
        const auth = authFromReq(req);
        sendJson(res, 200, { ok: true, data: auth ? auth.user.learning : store.get().learning });
        return;
      }

      if (method === 'POST' && path === '/api/learning/lesson') {
        const body = await readJsonBody<{ id: number }>(req);
        if (typeof body.id !== 'number' || !Number.isInteger(body.id) || body.id < 1 || body.id > 10) {
          sendJson(res, 400, { ok: false, error: 'Mã bài học không hợp lệ (1–10).' });
          return;
        }
        const auth = authFromReq(req);
        const learning = await store.withLock((d) => {
          const target = auth ? d.users[auth.user.id].learning : d.learning;
          if (!target.lessonsDone.includes(body.id)) {
            target.lessonsDone = [...target.lessonsDone, body.id].sort((a, b) => a - b);
            if (auth) {
              normalizeDailyCounters(d.users[auth.user.id]);
              d.users[auth.user.id].dailyProgress.study += 1;
            }
          }
          return target;
        });
        sendJson(res, 200, { ok: true, data: learning });
        return;
      }

      if (method === 'POST' && path === '/api/learning/puzzle') {
        const body = await readJsonBody<{ id: string }>(req);
        if (!body.id || !PUZZLES.some((p) => p.id === body.id)) {
          sendJson(res, 400, { ok: false, error: 'Mã thế bài không tồn tại.' });
          return;
        }
        const auth = authFromReq(req);
        const learning = await store.withLock((d) => {
          const target = auth ? d.users[auth.user.id].learning : d.learning;
          if (!target.puzzlesSolved.includes(body.id)) {
            target.puzzlesSolved = [...target.puzzlesSolved, body.id];
            if (auth) {
              normalizeDailyCounters(d.users[auth.user.id]);
              d.users[auth.user.id].dailyProgress.study += 1;
            }
          }
          return target;
        });
        sendJson(res, 200, { ok: true, data: learning });
        return;
      }

      if (method === 'POST' && path === '/api/learning/baccarat-study') {
        const auth = authFromReq(req);
        const learning = await store.withLock((d) => {
          const target = auth ? d.users[auth.user.id].learning : d.learning;
          target.baccaratCoupsStudied += 1;
          return target;
        });
        sendJson(res, 200, { ok: true, data: learning });
        return;
      }

      // 5. Ưu đãi hằng ngày (trần 5.000.000 / ngày Asia/Ho_Chi_Minh + chống nhận trùng) & Bảng Xếp Hạng
      if (method === 'GET' && path === '/api/rewards') {
        const auth = authFromReq(req);
        const today = todayKey();
        if (!auth) {
          sendJson(res, 200, {
            ok: true,
            data: {
              authenticated: false,
              date: today,
              timezone: 'Asia/Ho_Chi_Minh',
              dailyGrantCap: DAILY_GRANT_CAP,
              dailyGrantUsed: 0,
              dailyGrantRemaining: DAILY_GRANT_CAP,
              checkinStreak: 0,
              checkedInToday: false,
              luckyBoxClaimed: false,
              checkinRewards: CHECKIN_REWARDS,
              missions: DAILY_MISSIONS.map((m) => ({ ...m, progress: 0, claimed: false })),
            },
          });
          return;
        }
        const u = auth.user;
        normalizeDailyCounters(u);
        sendJson(res, 200, {
          ok: true,
          data: {
            authenticated: true,
            date: today,
            timezone: 'Asia/Ho_Chi_Minh',
            dailyGrantCap: DAILY_GRANT_CAP,
            dailyGrantUsed: u.dailyGrantUsed,
            dailyGrantRemaining: Math.max(0, DAILY_GRANT_CAP - u.dailyGrantUsed),
            checkinStreak: u.checkinStreak,
            checkedInToday: u.lastCheckinDate === today,
            luckyBoxClaimed: u.luckyBoxDate === today,
            checkinRewards: CHECKIN_REWARDS,
            missions: DAILY_MISSIONS.map((m) => ({
              ...m,
              progress: u.dailyProgress[m.metric],
              claimed: u.claimedMissions.includes(m.id),
            })),
          },
        });
        return;
      }

      if (method === 'POST' && path === '/api/rewards/claim') {
        const auth = authFromReq(req);
        if (!auth) {
          sendJson(res, 401, { ok: false, error: 'Hãy đăng nhập để nhận ưu đãi hằng ngày.' });
          return;
        }
        const body = await readJsonBody<{ kind?: 'checkin' | 'luckyBox' | 'mission' | 'refill'; missionId?: string; requestId?: string }>(req);
        const idemp = getIdempotencyKey(req, body);
        const today = todayKey();

        const resClaim = await store.withLock((d) => {
          const acc = d.users[auth.user.id];
          normalizeDailyCounters(acc);
          const prev = getIdempotentResult<{ granted: number; remaining: number; message: string; user: ReturnType<typeof toPublicProfile>; duplicate: boolean }>(
            acc,
            idemp,
          );
          if (prev) return { ok: true as const, data: { ...prev, duplicate: true } };

          const rem = Math.max(0, DAILY_GRANT_CAP - acc.dailyGrantUsed);
          if (rem <= 0) {
            return {
              ok: false as const,
              error: `Bạn đã nhận đủ hạn mức tối đa ${DAILY_GRANT_CAP.toLocaleString('vi-VN')} điểm ảo hôm nay (${today}).`,
            };
          }

          let granted = 0;
          let remaining = rem;
          let message = '';

          if (body.kind === 'checkin') {
            if (acc.lastCheckinDate === today) return { ok: false as const, error: 'Hôm nay bạn đã điểm danh rồi.' };
            const dayIdx = acc.checkinStreak % CHECKIN_REWARDS.length;
            const g = grantDailyPoints(acc, CHECKIN_REWARDS[dayIdx], {
              kind: 'reward_checkin',
              refId: `checkin_${today}`,
              note: `Điểm danh ngày ${dayIdx + 1} (${today})`,
              idempotencyKey: idemp ?? `checkin_${today}`,
            });
            acc.lastCheckinDate = today;
            acc.checkinStreak = dayIdx + 1;
            granted = g.granted;
            remaining = g.remaining;
            message = `Điểm danh ngày ${acc.checkinStreak}: +${granted.toLocaleString('vi-VN')} điểm ảo!`;
          } else if (body.kind === 'luckyBox') {
            if (acc.luckyBoxDate === today) return { ok: false as const, error: 'Hôm nay bạn đã mở Hộp quà may mắn rồi.' };
            const pool = [200_000, 350_000, 500_000, 750_000, 1_000_000];
            const pick = pool[Math.floor(Math.random() * pool.length)];
            const g = grantDailyPoints(acc, pick, {
              kind: 'reward_luckybox',
              refId: `lucky_${today}`,
              note: `Hộp quà may mắn (${today})`,
              idempotencyKey: idemp ?? `lucky_${today}`,
            });
            acc.luckyBoxDate = today;
            granted = g.granted;
            remaining = g.remaining;
            message = `Mở Hộp quà may mắn: +${granted.toLocaleString('vi-VN')} điểm ảo!`;
          } else if (body.kind === 'mission') {
            const m = DAILY_MISSIONS.find((x) => x.id === body.missionId);
            if (!m) return { ok: false as const, error: 'Không tìm thấy nhiệm vụ.' };
            if (acc.claimedMissions.includes(m.id)) return { ok: false as const, error: 'Nhiệm vụ này đã nhận thưởng hôm nay.' };
            if (acc.dailyProgress[m.metric] < m.target) {
              return { ok: false as const, error: `Cần hoàn thành ${m.target} lượt (hiện có ${acc.dailyProgress[m.metric]}).` };
            }
            const g = grantDailyPoints(acc, m.reward, {
              kind: 'reward_mission',
              refId: `mission_${m.id}_${today}`,
              note: `Thưởng nhiệm vụ: ${m.title}`,
              idempotencyKey: idemp ?? `mission_${m.id}_${today}`,
            });
            acc.claimedMissions = [...acc.claimedMissions, m.id];
            granted = g.granted;
            remaining = g.remaining;
            message = `Hoàn thành “${m.title}”: +${granted.toLocaleString('vi-VN')} điểm ảo!`;
          } else if (body.kind === 'refill') {
            const g = grantDailyPoints(acc, 1_000_000, {
              kind: 'reward_refill',
              refId: `refill_${today}_${acc.dailyGrantUsed}`,
              note: `Hỗ trợ điểm ảo miễn phí (${today})`,
              idempotencyKey: idemp,
            });
            granted = g.granted;
            remaining = g.remaining;
            message = `Nhận hỗ trợ: +${granted.toLocaleString('vi-VN')} điểm ảo!`;
          } else {
            return { ok: false as const, error: 'Loại ưu đãi không hợp lệ.' };
          }

          const payload = { granted, remaining, message, user: toPublicProfile(acc), duplicate: false };
          rememberIdempotentResult(acc, idemp, payload);
          return { ok: true as const, data: payload };
        });

        if (!resClaim.ok) {
          sendJson(res, 400, { ok: false, error: resClaim.error });
          return;
        }
        sendJson(res, 200, { ok: true, data: resClaim.data });
        return;
      }

      if (method === 'GET' && path === '/api/leaderboard') {
        const mode = url.searchParams.get('mode') === 'skill' ? 'skill' : 'vip';
        sendJson(res, 200, {
          ok: true,
          data: buildLeaderboard(store.get().users, mode),
          meta: { mode, formula: VIP_FORMULA_TEXT, minGamesForSkill: 5 },
        });
        return;
      }

      // 6. Baccarat Solo & Tài Xỉu Log API
      if (method === 'POST' && path === '/api/baccarat/deal') {
        const body = await readJsonBody<{ tableType?: TableType; bets?: Bets; tableGold?: number }>(req);
        const tableType: TableType = body.tableType === 'noCommission' ? 'noCommission' : 'commission';
        const bets: Bets = body.bets ?? {};
        const tableGold = typeof body.tableGold === 'number' ? body.tableGold : BACCARAT_CONFIG.limits.mainMax;
        const err = validateBets(bets, tableGold);
        if (err) {
          sendJson(res, 400, { ok: false, error: err });
          return;
        }
        if (isShoeFinished(serverShoe) || serverShoe.cards.length - serverShoe.pos < 10) {
          shoeNum += 1;
          serverShoe = newShoe(shoeNum, cryptoRandom());
        }
        const drawer = coupDrawer(serverShoe);
        const coup = dealCoup(drawer.draw);
        serverShoe = drawer.finish();
        const settlement = settleBets(bets, coup, tableType);
        const explanation = explainCoup(coup, tableType, settlement);
        const coupsTotal = await store.withLock((d) => {
          d.baccarat.coupsTotal += 1;
          d.baccarat.recentCoups = [
            {
              id: d.baccarat.coupsTotal,
              time: Date.now(),
              winner: coup.winner,
              playerTotal: coup.playerTotal,
              bankerTotal: coup.bankerTotal,
              natural: coup.natural,
              net: settlement.net,
              tableType,
            },
            ...d.baccarat.recentCoups,
          ].slice(0, 100);
          return d.baccarat.coupsTotal;
        });
        sendJson(res, 200, { ok: true, data: { coup, settlement, explanation, coupsTotal } });
        return;
      }

      if (method === 'POST' && path === '/api/baccarat/log') {
        const body = await readJsonBody<Omit<BaccaratCoupSummary, 'id' | 'time'>>(req);
        const tblType: TableType = body.tableType === 'noCommission' ? 'noCommission' : 'commission';
        const data = await store.withLock((d) => {
          d.baccarat.coupsTotal += 1;
          d.baccarat.recentCoups = [
            {
              id: d.baccarat.coupsTotal,
              time: Date.now(),
              winner: body.winner,
              playerTotal: body.playerTotal,
              bankerTotal: body.bankerTotal,
              natural: !!body.natural,
              net: body.net ?? 0,
              tableType: tblType,
            },
            ...d.baccarat.recentCoups,
          ].slice(0, 100);
          return d.baccarat;
        });
        sendJson(res, 200, { ok: true, data });
        return;
      }

      if (method === 'POST' && path === '/api/taixiu/log') {
        const body = await readJsonBody<Omit<TaiXiuCoupSummary, 'id' | 'time'>>(req);
        const data = await store.withLock((d) => {
          d.taixiu.coupsTotal += 1;
          d.taixiu.recentCoups = [
            {
              id: d.taixiu.coupsTotal,
              time: Date.now(),
              dice: body.dice,
              total: body.total,
              outcome: body.outcome,
              net: body.net ?? 0,
              tableId: body.tableId ?? 'tx-classic',
            },
            ...d.taixiu.recentCoups,
          ].slice(0, 100);
          return d.taixiu;
        });
        sendJson(res, 200, { ok: true, data });
        return;
      }

      // 7. Bàn Live Đồng bộ (Baccarat Live & Tài Xỉu Live — Server khóa cược & thanh toán 1 lần)
      if (method === 'GET' && path === '/api/live/tables') {
        const now = Date.now();
        const data = listLiveTablesSummary(now).map((t) => ({ ...t, playersOnline: presence.count(t.def.id, now) }));
        sendJson(res, 200, { ok: true, data });
        return;
      }

      if (method === 'GET' && path === '/api/live/table') {
        const id = url.searchParams.get('id') ?? '';
        const auth = authFromReq(req);
        let myTickets: LiveBetTicket[] = [];
        let userProfile = null as ReturnType<typeof toPublicProfile> | null;
        if (auth) {
          await store.withLock((d) => {
            settleReadyLiveTicketsForUser(d, auth.user.id);
          });
          const db = store.get();
          myTickets = Object.values(db.liveTickets)
            .filter((t) => t.userId === auth.user.id && t.tableId === id)
            .sort((a, b) => b.placedAt - a.placedAt)
            .slice(0, 10);
          userProfile = toPublicProfile(db.users[auth.user.id]);
        }
        const now = Date.now();
        if (LIVE_TABLES.some((t) => t.id === id)) presence.touch(id, auth ? `u:${auth.user.id}` : `ip:${clientIp(req)}|${req.headers['user-agent'] ?? ''}`, now);
        const bac = getLiveBaccaratState(id, now);
        if (bac) {
          sendJson(res, 200, { ok: true, data: { ...bac, playersOnline: presence.count(id, now), myTickets, user: userProfile } });
          return;
        }
        const tx = getLiveTaiXiuState(id, now);
        if (tx) {
          sendJson(res, 200, { ok: true, data: { ...tx, playersOnline: presence.count(id, now), myTickets, user: userProfile } });
          return;
        }
        sendJson(res, 404, { ok: false, error: 'Không tìm thấy bàn Live.' });
        return;
      }

      if (method === 'GET' && path === '/api/live/result') {
        const tableId = url.searchParams.get('tableId') ?? '';
        const roundId = url.searchParams.get('roundId') ?? '';
        const outcome = getLiveRoundResult(tableId, roundId, Date.now());
        if (!outcome) {
          sendJson(res, 404, { ok: false, error: 'Không tìm thấy phiên cược.' });
          return;
        }
        if (!outcome.ready) {
          sendJson(res, 200, { ok: true, data: { ready: false, game: outcome.game, tableType: outcome.tableType } });
          return;
        }
        sendJson(res, 200, { ok: true, data: outcome });
        return;
      }

      if (method === 'POST' && path === '/api/live/bet') {
        const auth = authFromReq(req);
        if (!auth) {
          sendJson(res, 401, { ok: false, error: 'Vui lòng đăng nhập để đặt cược bàn Live đồng bộ server.' });
          return;
        }
        const body = await readJsonBody<{ tableId?: string; roundId?: string; bets?: Record<string, number>; requestId?: string }>(req);
        const def = LIVE_TABLES.find((t) => t.id === body.tableId);
        if (!def) {
          sendJson(res, 404, { ok: false, error: 'Bàn Live không tồn tại.' });
          return;
        }
        const idemp = getIdempotencyKey(req, body);
        const now = Date.now();
        const clock = getTableClock(def, now);
        const bets = body.bets ?? {};

        const result = await store.withLock((d) => {
          const acc = d.users[auth.user.id];
          settleReadyLiveTicketsForUser(d, acc.id, now);
          const prev = getIdempotentResult<{ ticket: LiveBetTicket; user: ReturnType<typeof toPublicProfile> }>(acc, idemp);
          if (prev) return { ok: true as const, data: prev };

          if (clock.phase !== 'betting' || (body.roundId && body.roundId !== clock.roundId)) {
            return { ok: false as const, error: 'Đã hết thời gian nhận cược cho phiên này, vui lòng đợi phiên tiếp theo.' };
          }
          const stake = def.game === 'baccarat' ? bacTotalStake(bets as Bets) : taiXiuTotalStake(bets as TaiXiuBets);
          if (stake <= 0) return { ok: false as const, error: 'Chưa chọn cửa cược.' };
          if (stake > def.maxBet) return { ok: false as const, error: `Tổng cược tối đa của bàn là ${def.maxBet.toLocaleString('vi-VN')} vàng.` };

          const err =
            def.game === 'baccarat'
              ? validateBets(bets as Bets, acc.wallet.balance)
              : validateTaiXiuBets(bets as TaiXiuBets, acc.wallet.balance, def.maxBet);
          if (err) return { ok: false as const, error: err };

          normalizeDailyCounters(acc, now);
          if (acc.dailyBetUsed + stake > DAILY_BET_LIMIT) {
            return {
              ok: false as const,
              error: `Vượt hạn mức đặt cược giải trí ${DAILY_BET_LIMIT.toLocaleString('vi-VN')} điểm/ngày.`,
            };
          }

          const ticketId = `lt_${randomBytes(6).toString('hex')}`;
          recordLedgerTx(
            acc,
            {
              kind: 'live_bet',
              amount: -stake,
              refId: clock.roundId,
              note: `Đặt cược ${def.name} (${clock.roundId})`,
              idempotencyKey: idemp ?? `live_bet:${ticketId}`,
            },
            now,
          );
          acc.dailyBetUsed += stake;

          const ticket: LiveBetTicket = {
            ticketId,
            userId: acc.id,
            tableId: def.id,
            game: def.game,
            roundId: clock.roundId,
            bets,
            totalStake: stake,
            placedAt: now,
            settled: false,
            net: 0,
            returnAmount: 0,
            settledAt: null,
            idempotencyKey: idemp,
          };
          d.liveTickets[ticketId] = ticket;
          const data = { ticket, user: toPublicProfile(acc, now) };
          rememberIdempotentResult(acc, idemp, data, now);
          return { ok: true as const, data };
        });

        if (!result.ok) {
          sendJson(res, 400, { ok: false, error: result.error });
          return;
        }
        sendJson(res, 200, { ok: true, data: result.data });
        return;
      }

      // 8. AI Coach & Puzzle Solver Backend API
      if (method === 'POST' && path === '/api/coach/hint') {
        const body = await readJsonBody<{ view?: PlayerView; names?: string[]; budgetMs?: number }>(req);
        if (!body.view || !Array.isArray(body.view.hand)) {
          sendJson(res, 400, { ok: false, error: 'Thiếu dữ liệu tay bài (PlayerView).' });
          return;
        }
        const hint = computeHintSync(body.view, body.names ?? ['Bạn', 'Máy 1', 'Máy 2', 'Máy 3'], {
          budgetMs: Math.min(800, Math.max(100, body.budgetMs ?? 450)),
        });
        sendJson(res, 200, { ok: true, data: hint });
        return;
      }

      if (method === 'POST' && path === '/api/coach/puzzle-check') {
        const body = await readJsonBody<{ puzzleId?: string; move?: Move }>(req);
        const puzzle = PUZZLES.find((p) => p.id === body.puzzleId);
        if (!puzzle || !body.move) {
          sendJson(res, 400, { ok: false, error: 'Thiếu mã thế bài hoặc nước đi.' });
          return;
        }
        const st = puzzleToState(puzzle);
        const err = validateMove(st, 0, body.move);
        if (err) {
          sendJson(res, 400, { ok: false, error: err });
          return;
        }
        const next = applyMove(st, 0, body.move);
        const resSolve = solveFromState(next, 120_000);
        sendJson(res, 200, { ok: true, data: { winning: resSolve.win, explanation: puzzle.explanation } });
        return;
      }

      // 9. Phòng Tiến Lên Miền Nam Online với bạn bè (bền vững, version, timeout, reconnect)
      if (method === 'GET' && path === '/api/rooms') {
        sendJson(res, 200, { ok: true, data: roomManager.listPublic() });
        return;
      }

      if (method === 'POST' && path === '/api/rooms/create') {
        const body = await readJsonBody<{
          playerId?: string;
          playerName?: string;
          avatarVariant?: number;
          avatarImage?: string | null;
          vipLevel?: number;
          title?: string;
          bet?: number;
          maxPlayers?: PlayerCount;
          isPublic?: boolean;
          botLevel?: BotLevel;
        }>(req);
        const auth = authFromReq(req);
        const pid = auth?.user.id ?? body.playerId ?? `guest_${Date.now()}`;
        const pname = auth?.user.displayName ?? body.playerName ?? 'Bạn';
        const room = roomManager.createRoom({
          hostId: pid,
          hostName: pname,
          avatarVariant: auth?.user.avatarVariant ?? body.avatarVariant ?? 0,
          avatarImage: auth?.user.avatarImage ?? body.avatarImage ?? null,
          vipLevel: auth ? toPublicProfile(auth.user).vipLevel : (body.vipLevel ?? 1),
          title: body.title,
          bet: body.bet ?? 5_000,
          maxPlayers: body.maxPlayers ?? 4,
          isPublic: body.isPublic ?? true,
          botLevel: body.botLevel ?? 'medium',
        });
        sendJson(res, 200, { ok: true, data: roomManager.getClientView(room.code, pid) });
        return;
      }

      if (method === 'POST' && path === '/api/rooms/join') {
        const rl = rateLimiter.check(`join:${clientIp(req)}`, 20, 60 * 1000);
        if (!rl.allowed) {
          sendJson(res, 429, { ok: false, error: `Thử mã phòng quá nhanh. Đợi ${rl.retryAfterSec} giây.` });
          return;
        }
        const body = await readJsonBody<{
          code?: string;
          playerId?: string;
          playerName?: string;
          avatarVariant?: number;
          avatarImage?: string | null;
          vipLevel?: number;
        }>(req);
        const auth = authFromReq(req);
        const pid = auth?.user.id ?? body.playerId ?? `guest_${Date.now()}`;
        const pname = auth?.user.displayName ?? body.playerName ?? 'Bạn';
        const room = roomManager.joinRoom(body.code ?? '', {
          id: pid,
          name: pname,
          avatarVariant: auth?.user.avatarVariant ?? body.avatarVariant ?? 0,
          avatarImage: auth?.user.avatarImage ?? body.avatarImage ?? null,
          vipLevel: auth ? toPublicProfile(auth.user).vipLevel : (body.vipLevel ?? 1),
        });
        sendJson(res, 200, { ok: true, data: roomManager.getClientView(room.code, pid) });
        return;
      }

      if (method === 'POST' && path === '/api/rooms/ready') {
        const body = await readJsonBody<{ code?: string; playerId?: string; ready?: boolean }>(req);
        const auth = authFromReq(req);
        const pid = auth?.user.id ?? body.playerId ?? '';
        const room = roomManager.setReady(body.code ?? '', pid, Boolean(body.ready));
        sendJson(res, 200, { ok: true, data: roomManager.getClientView(room.code, pid) });
        return;
      }

      if (method === 'POST' && path === '/api/rooms/fill-bots') {
        const body = await readJsonBody<{ code?: string; playerId?: string }>(req);
        const auth = authFromReq(req);
        const pid = auth?.user.id ?? body.playerId ?? '';
        const room = roomManager.fillWithBots(body.code ?? '');
        sendJson(res, 200, { ok: true, data: roomManager.getClientView(room.code, pid) });
        return;
      }

      if (method === 'POST' && path === '/api/rooms/start') {
        const body = await readJsonBody<{ code?: string; playerId?: string }>(req);
        const auth = authFromReq(req);
        const pid = auth?.user.id ?? body.playerId ?? '';
        const room = roomManager.startGame(body.code ?? '', pid);
        sendJson(res, 200, { ok: true, data: roomManager.getClientView(room.code, pid) });
        return;
      }

      if (method === 'POST' && path === '/api/rooms/move') {
        const body = await readJsonBody<{ code?: string; playerId?: string; move?: Move; expectedVersion?: number; moveKey?: string }>(req);
        const auth = authFromReq(req);
        const pid = auth?.user.id ?? body.playerId ?? '';
        if (!body.move) {
          sendJson(res, 400, { ok: false, error: 'Thiếu nước đi.' });
          return;
        }
        const moveKey = getIdempotencyKey(req, { requestId: body.moveKey });
        const room = roomManager.playMove(body.code ?? '', pid, body.move, {
          expectedVersion: body.expectedVersion,
          moveKey,
        });
        sendJson(res, 200, { ok: true, data: roomManager.getClientView(room.code, pid) });
        return;
      }

      if (method === 'POST' && path === '/api/rooms/chat') {
        const body = await readJsonBody<{ code?: string; playerId?: string; sender?: string; text?: string }>(req);
        const auth = authFromReq(req);
        const pid = auth?.user.id ?? body.playerId ?? '';
        const room = roomManager.sendChat(body.code ?? '', auth?.user.displayName ?? body.sender ?? 'Bạn', body.text ?? '');
        sendJson(res, 200, { ok: true, data: roomManager.getClientView(room.code, pid) });
        return;
      }

      if (method === 'POST' && path === '/api/rooms/leave') {
        const body = await readJsonBody<{ code?: string; playerId?: string }>(req);
        const auth = authFromReq(req);
        const pid = auth?.user.id ?? body.playerId ?? '';
        roomManager.leaveRoom(body.code ?? '', pid);
        sendJson(res, 200, { ok: true, data: { left: true } });
        return;
      }

      if (method === 'GET' && path === '/api/rooms/state') {
        const code = url.searchParams.get('code') ?? '';
        const auth = authFromReq(req);
        const pid = auth?.user.id ?? url.searchParams.get('playerId') ?? '';
        const cv = roomManager.getClientView(code, pid);
        if (!cv) {
          sendJson(res, 404, { ok: false, error: 'Phòng không tồn tại hoặc đã đóng.' });
          return;
        }
        sendJson(res, 200, { ok: true, data: cv });
        return;
      }

      sendJson(res, 404, { ok: false, error: `Không tìm thấy đường dẫn ${method} ${path}` });
    } catch (err) {
      if (err instanceof WalletError) {
        sendJson(res, 400, { ok: false, error: err.message });
        return;
      }
      const code = (err as Error & { statusCode?: number }).statusCode;
      if (code === 409 || code === 400 || code === 403 || code === 401) {
        sendJson(res, code, { ok: false, error: err instanceof Error ? err.message : 'Yêu cầu không hợp lệ.' });
        return;
      }
      sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : 'Lỗi máy chủ.' });
    }
  };
}
