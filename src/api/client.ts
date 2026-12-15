import type { LeaderboardEntry, LedgerEntry, PublicProfile } from '../../server/auth';
import type { LiveBaccaratState, LiveTaiXiuState, LiveTableDef, LiveClockSnapshot, LiveTaiXiuHistoryItem } from '../../server/liveTables';
import type { RoomClientView, RoomSummary } from '../../server/tienLenRooms';
import type { LiveBetTicket } from '../../server/db';
import type { RoadEntry } from '../baccarat/tableLogic';
import type { Move } from '../engine/types';
import type { BotLevel } from '../ai/types';
import type { PlayerCount } from '../engine';
import type { Settings } from '../store/settingsStore';
import type { GameRecord, TienLenStats } from '../store/statsStore';
import type { WalletState } from '../wallet/walletLogic';

export type BackendStatus = 'checking' | 'connected' | 'offline';

type StatusListener = (s: BackendStatus) => void;
const listeners = new Set<StatusListener>();
let status: BackendStatus = 'checking';

const TOKEN_KEY = 'huuluan:authToken';

export function getStoredToken(): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* bỏ qua lỗi storage */
  }
}

export function getBackendStatus(): BackendStatus {
  return status;
}

export function subscribeBackendStatus(fn: StatusListener): () => void {
  listeners.add(fn);
  fn(status);
  return () => listeners.delete(fn);
}

function setStatus(next: BackendStatus): void {
  if (status === next) return;
  status = next;
  listeners.forEach((fn) => fn(next));
}

function canFetch(): boolean {
  return typeof window !== 'undefined' && typeof fetch === 'function';
}

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit & { idempotencyKey?: string; timeoutMs?: number },
): Promise<ApiResult<T>> {
  if (!canFetch()) return { ok: false, status: 0, error: 'Không có môi trường mạng.' };
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const tid = ctrl ? setTimeout(() => ctrl.abort(), init?.timeoutMs ?? 6000) : null;
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(init?.idempotencyKey ? { 'Idempotency-Key': init.idempotencyKey } : {}),
    ...((init?.headers as Record<string, string> | undefined) ?? {}),
  };
  try {
    const res = await fetch(path, { ...init, headers, signal: ctrl?.signal });
    const json = (await res.json().catch(() => ({}))) as { ok?: boolean; data?: T; error?: string };
    setStatus('connected');
    return {
      ok: Boolean(res.ok && json.ok),
      status: res.status,
      data: json.data,
      error: json.error ?? (res.ok ? undefined : `Lỗi máy chủ (${res.status})`),
    };
  } catch {
    setStatus('offline');
    return { ok: false, status: 0, error: 'Không kết nối được máy chủ (đang ngoại tuyến).' };
  } finally {
    if (tid) clearTimeout(tid);
  }
}

async function req<T>(path: string, init?: RequestInit & { idempotencyKey?: string }): Promise<T | null> {
  const r = await apiFetch<T>(path, init);
  return r.ok ? (r.data ?? null) : null;
}

export function makeRequestId(prefix = 'req'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// --- Hydrate & Sync ---
export interface BackendStatePayload {
  version: number;
  authenticated: boolean;
  user: PublicProfile | null;
  wallet: WalletState;
  ledger: LedgerEntry[];
  settings: Partial<Settings> | null;
  tienLen: { stats: TienLenStats | null; records: GameRecord[] };
  learning: { lessonsDone: number[]; puzzlesSolved: string[]; baccaratCoupsStudied: number };
  settledTickets?: LiveBetTicket[];
}

export async function fetchBackendState(): Promise<BackendStatePayload | null> {
  return req<BackendStatePayload>('/api/state');
}

export function syncWalletToBackend(wallet: WalletState): void {
  // Khi đã đăng nhập, ví do server quyết định thông qua các hành động tài chính cụ thể
  if (getStoredToken()) return;
  void req('/api/wallet', { method: 'PUT', body: JSON.stringify({ wallet }) });
}

export function syncSettingsToBackend(settings: Settings): void {
  void req('/api/settings', { method: 'PUT', body: JSON.stringify(settings) });
}

export function syncTienLenToBackend(stats: TienLenStats, records: GameRecord[]): void {
  void req('/api/tienlen/state', { method: 'PUT', body: JSON.stringify({ stats, records }) });
}

export function syncLessonDone(id: number): void {
  void req('/api/learning/lesson', { method: 'POST', body: JSON.stringify({ id }) });
}

export function syncPuzzleSolved(id: string): void {
  void req('/api/learning/puzzle', { method: 'POST', body: JSON.stringify({ id }) });
}

export function syncBaccaratStudy(): void {
  void req('/api/learning/baccarat-study', { method: 'POST', body: '{}' });
}

export function syncBaccaratCoupLog(entry: {
  winner: 'P' | 'B' | 'T';
  playerTotal: number;
  bankerTotal: number;
  natural: boolean;
  net: number;
  tableType: 'commission' | 'noCommission';
}): void {
  void req('/api/baccarat/log', { method: 'POST', body: JSON.stringify(entry) });
}

// --- Auth & Profile ---
export const apiRegister = (email: string, displayName: string, password: string) =>
  apiFetch<{ token: string; expiresAt: number; user: PublicProfile; authMode: 'smtp' | 'demo'; emailVerificationNote: string }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, displayName, password }),
  });

export const apiLogin = (email: string, password: string) =>
  apiFetch<{ token: string; expiresAt: number; user: PublicProfile }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });

export const apiLogout = () => apiFetch<{ loggedOut: boolean }>('/api/auth/logout', { method: 'POST', body: '{}' });

export const apiMe = () => apiFetch<{ user: PublicProfile | null }>('/api/auth/me');

export const apiUpdateProfile = (patch: { displayName?: string; avatarVariant?: number; avatarImage?: string | null }) =>
  apiFetch<{ user: PublicProfile }>('/api/profile', { method: 'PUT', body: JSON.stringify(patch) });

// --- Rewards, Ledger & Leaderboard ---
export interface RewardsPayload {
  authenticated: boolean;
  date: string;
  timezone: string;
  dailyGrantCap: number;
  dailyGrantUsed: number;
  dailyGrantRemaining: number;
  checkinStreak: number;
  checkedInToday: boolean;
  luckyBoxClaimed: boolean;
  checkinRewards: number[];
  missions: { id: string; title: string; target: number; reward: number; metric: string; progress: number; claimed: boolean }[];
}

export const apiGetRewards = () => apiFetch<RewardsPayload>('/api/rewards');

export const apiClaimReward = (kind: 'checkin' | 'luckyBox' | 'mission' | 'refill', missionId?: string, idempotencyKey = makeRequestId(`rw_${kind}`)) =>
  apiFetch<{ granted: number; remaining: number; message: string; user: PublicProfile; duplicate: boolean }>('/api/rewards/claim', {
    method: 'POST',
    idempotencyKey,
    body: JSON.stringify({ kind, missionId }),
  });

export const apiGetLedger = () => apiFetch<{ balance: number; tableGold: number; ledger: LedgerEntry[] }>('/api/wallet/ledger');

export const apiWalletBuyIn = (
  game: 'tienlen' | 'baccarat' | 'taixiu',
  amount: number,
  minimum: number,
  options?: Record<string, string | number | boolean>,
  idempotencyKey = makeRequestId('w_in'),
) =>
  apiFetch<WalletState>('/api/wallet/buy-in', {
    method: 'POST',
    idempotencyKey,
    body: JSON.stringify({ game, amount, minimum, options }),
  });

export const apiWalletAddGold = (amount: number, idempotencyKey = makeRequestId('w_add')) =>
  apiFetch<WalletState>('/api/wallet/add-gold', {
    method: 'POST',
    idempotencyKey,
    body: JSON.stringify({ amount }),
  });

export const apiWalletSetTableGold = (gold: number, games?: number) =>
  apiFetch<WalletState>('/api/wallet/set-table-gold', {
    method: 'POST',
    body: JSON.stringify({ gold, games }),
  });

export const apiWalletLeave = (note?: string, idempotencyKey = makeRequestId('w_out')) =>
  apiFetch<{ wallet: WalletState }>('/api/wallet/leave', {
    method: 'POST',
    idempotencyKey,
    body: JSON.stringify({ note }),
  });

export const apiGetLeaderboard = (mode: 'vip' | 'skill' = 'vip') =>
  apiFetch<LeaderboardEntry[]>(`/api/leaderboard?mode=${mode}`);

// --- Live Tables (Baccarat Live & Tài Xỉu Live) ---
export interface LiveTableSummaryItem {
  def: LiveTableDef;
  clock: LiveClockSnapshot;
  playersOnline: number;
  recentBaccarat: RoadEntry[];
  recentTaiXiu: LiveTaiXiuHistoryItem[];
}

export const apiListLiveTables = () => apiFetch<LiveTableSummaryItem[]>('/api/live/tables');

export const apiGetLiveBaccarat = (id: string) =>
  apiFetch<LiveBaccaratState & { myTickets: LiveBetTicket[]; user: PublicProfile | null }>(`/api/live/table?id=${encodeURIComponent(id)}`);

export const apiGetLiveTaiXiu = (id: string) =>
  apiFetch<LiveTaiXiuState & { myTickets: LiveBetTicket[]; user: PublicProfile | null }>(`/api/live/table?id=${encodeURIComponent(id)}`);

export const apiGetLiveRoundResult = (tableId: string, roundId: string) =>
  apiFetch<{
    ready: boolean;
    game: 'baccarat' | 'taixiu';
    tableType?: 'commission' | 'noCommission';
    coup?: NonNullable<LiveBaccaratState['currentCoup']>;
    roll?: NonNullable<LiveTaiXiuState['currentRoll']>;
  }>(`/api/live/result?tableId=${encodeURIComponent(tableId)}&roundId=${encodeURIComponent(roundId)}`);

export const apiPlaceLiveBet = (tableId: string, roundId: string, bets: Record<string, number>, idempotencyKey = makeRequestId('lbet')) =>
  apiFetch<{ ticket: LiveBetTicket; user: PublicProfile }>('/api/live/bet', {
    method: 'POST',
    idempotencyKey,
    body: JSON.stringify({ tableId, roundId, bets }),
  });

// --- Online Tiến Lên Rooms ---
export const apiListRooms = () => apiFetch<RoomSummary[]>('/api/rooms');

export const apiCreateRoom = (opts: {
  playerId?: string;
  playerName?: string;
  avatarVariant?: number;
  title?: string;
  bet: number;
  maxPlayers: PlayerCount;
  isPublic: boolean;
  botLevel?: BotLevel;
}) => apiFetch<RoomClientView>('/api/rooms/create', { method: 'POST', body: JSON.stringify(opts) });

export const apiJoinRoom = (opts: { code: string; playerId?: string; playerName?: string; avatarVariant?: number }) =>
  apiFetch<RoomClientView>('/api/rooms/join', { method: 'POST', body: JSON.stringify(opts) });

export const apiRoomReady = (code: string, ready: boolean, playerId?: string) =>
  apiFetch<RoomClientView>('/api/rooms/ready', { method: 'POST', body: JSON.stringify({ code, ready, playerId }) });

export const apiRoomFillBots = (code: string, playerId?: string) =>
  apiFetch<RoomClientView>('/api/rooms/fill-bots', { method: 'POST', body: JSON.stringify({ code, playerId }) });

export const apiRoomStart = (code: string, playerId?: string) =>
  apiFetch<RoomClientView>('/api/rooms/start', { method: 'POST', body: JSON.stringify({ code, playerId }) });

export const apiRoomMove = (code: string, move: Move, expectedVersion: number, playerId?: string, moveKey = makeRequestId('mv')) =>
  apiFetch<RoomClientView>('/api/rooms/move', {
    method: 'POST',
    idempotencyKey: moveKey,
    body: JSON.stringify({ code, move, expectedVersion, playerId, moveKey }),
  });

export const apiRoomChat = (code: string, text: string, playerId?: string, sender?: string) =>
  apiFetch<RoomClientView>('/api/rooms/chat', { method: 'POST', body: JSON.stringify({ code, text, playerId, sender }) });

export const apiRoomLeave = (code: string, playerId?: string) =>
  apiFetch<{ left: boolean }>('/api/rooms/leave', { method: 'POST', body: JSON.stringify({ code, playerId }) });

export const apiRoomState = (code: string, playerId?: string) =>
  apiFetch<RoomClientView>(`/api/rooms/state?code=${encodeURIComponent(code)}${playerId ? `&playerId=${encodeURIComponent(playerId)}` : ''}`);
