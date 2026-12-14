import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApiHandler } from '../../server/app';
import puzzlesData from '../../src/coach/puzzles/puzzles.json';
import { type PuzzleDef, solvePuzzle } from '../../src/coach/puzzles/solver';
import { DEFAULT_RULES, newGame, toPlayerView } from '../../src/engine';

let server: Server;
let baseUrl: string;
let tempDir: string;

async function api<T = unknown>(path: string, init?: RequestInit): Promise<{ status: number; body: { ok: boolean; data?: T; error?: string; status?: string } }> {
  const r = await fetch(`${baseUrl}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  const body = (await r.json()) as { ok: boolean; data?: T; error?: string; status?: string };
  return { status: r.status, body };
}

beforeAll(async () => {
  tempDir = mkdtempSync(join(tmpdir(), 'baivui-api-'));
  const handler = createApiHandler(join(tempDir, 'db.json'));
  server = createServer((req, res) => {
    void handler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  baseUrl = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  if (tempDir) rmSync(tempDir, { recursive: true, force: true });
});

describe('Backend REST API (server/app.ts)', () => {
  it('trả về health và state khởi tạo 1.000.000 vàng', async () => {
    const h = await api('/api/health');
    expect(h.status).toBe(200);
    expect(h.body.ok).toBe(true);
    expect(h.body.status).toBe('ready');

    const st = await api<{ wallet: { balance: number }; learning: { lessonsDone: number[]; puzzlesSolved: string[] } }>('/api/state');
    expect(st.status).toBe(200);
    expect(st.body.data?.wallet.balance).toBe(1_000_000);
    expect(st.body.data?.learning.lessonsDone).toEqual([]);
  });

  it('xác thực ví qua API: buy-in, thêm vàng, rời bàn bảo toàn tổng vàng', async () => {
    const b1 = await api<{ balance: number; session: { tableGold: number } | null }>('/api/wallet/buy-in', {
      method: 'POST',
      body: JSON.stringify({ game: 'baccarat', amount: 200_000, minimum: 10_000 }),
    });
    expect(b1.status).toBe(200);
    expect(b1.body.data?.balance).toBe(800_000);
    expect(b1.body.data?.session?.tableGold).toBe(200_000);

    // Không cho vượt số dư
    const bad = await api('/api/wallet/add-gold', {
      method: 'POST',
      body: JSON.stringify({ amount: 900_000 }),
    });
    expect(bad.status).toBe(400);
    expect(bad.body.ok).toBe(false);

    // Thắng 15.000 trên bàn rồi rời bàn
    await api('/api/wallet/set-table-gold', {
      method: 'POST',
      body: JSON.stringify({ gold: 215_000, games: 2 }),
    });
    const leave = await api<{ wallet: { balance: number; session: null }; record: { profit: number } }>('/api/wallet/leave', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    expect(leave.status).toBe(200);
    expect(leave.body.data?.wallet.balance).toBe(1_015_000);
    expect(leave.body.data?.record.profit).toBe(15_000);
  });

  it('lưu tiến độ học (bài học, thế bài, học Baccarat) xuống DB', async () => {
    const l = await api<{ lessonsDone: number[] }>('/api/learning/lesson', {
      method: 'POST',
      body: JSON.stringify({ id: 3 }),
    });
    expect(l.status).toBe(200);
    expect(l.body.data?.lessonsDone).toContain(3);

    const p = await api<{ puzzlesSolved: string[] }>('/api/learning/puzzle', {
      method: 'POST',
      body: JSON.stringify({ id: 'P01' }),
    });
    expect(p.status).toBe(200);
    expect(p.body.data?.puzzlesSolved).toContain('P01');

    const badLesson = await api('/api/learning/lesson', {
      method: 'POST',
      body: JSON.stringify({ id: 99 }),
    });
    expect(badLesson.status).toBe(400);
  });

  it('chia bài Baccarat qua backend, tính thưởng và giải thích khớp luật', async () => {
    const r = await api<{
      coup: { winner: string; playerTotal: number; bankerTotal: number };
      settlement: { totalStake: number; net: number };
      explanation: { headline: string; steps: string[] };
    }>('/api/baccarat/deal', {
      method: 'POST',
      body: JSON.stringify({ tableType: 'commission', bets: { player: 10_000 }, tableGold: 100_000 }),
    });
    expect(r.status).toBe(200);
    expect(r.body.data?.settlement.totalStake).toBe(10_000);
    expect(r.body.data?.explanation.steps.length).toBeGreaterThan(0);

    // Không cho đặt cùng lúc Con và Cái
    const conflict = await api('/api/baccarat/deal', {
      method: 'POST',
      body: JSON.stringify({ tableType: 'commission', bets: { player: 5_000, banker: 5_000 }, tableGold: 100_000 }),
    });
    expect(conflict.status).toBe(400);
  });

  it('tính gợi ý HLV Tiến Lên và kiểm tra thế bài qua backend', async () => {
    const g = newGame({ seed: 42, rules: DEFAULT_RULES, isFirstGame: true });
    const view = toPlayerView(g, g.turn);
    const h = await api<{ reasons: string[]; alternatives: unknown[] }>('/api/coach/hint', {
      method: 'POST',
      body: JSON.stringify({ view, names: ['Bạn', 'A', 'B', 'C'], budgetMs: 150 }),
    });
    expect(h.status).toBe(200);
    expect(h.body.data?.reasons.length).toBeGreaterThan(0);

    const p01 = (puzzlesData as PuzzleDef[])[0];
    const sol = solvePuzzle(p01);
    expect(sol.winningMoves.length).toBeGreaterThan(0);
    const chk = await api<{ winning: boolean }>('/api/coach/puzzle-check', {
      method: 'POST',
      body: JSON.stringify({ puzzleId: p01.id, move: sol.winningMoves[0] }),
    });
    expect(chk.status).toBe(200);
    expect(chk.body.data?.winning).toBe(true);
  });

  it('đăng ký, đăng nhập, chỉnh avatar, giới hạn 5.000.000 điểm/ngày và bảng xếp hạng VIP', async () => {
    const reg = await api<{ token: string; user: { id: string; displayName: string; dailyGrantCap: number } }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email: 'luan@example.com', displayName: 'Hữu Luân Test', password: 'secret123' }),
    });
    expect(reg.status).toBe(200);
    const token = reg.body.data!.token;
    expect(reg.body.data?.user.dailyGrantCap).toBe(5_000_000);

    const authHeaders = { Authorization: `Bearer ${token}` };
    const prof = await api<{ user: { displayName: string; avatarVariant: number } }>('/api/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ displayName: 'Hữu Luân VIP', avatarVariant: 5 }),
    });
    expect(prof.status).toBe(200);
    expect(prof.body.data?.user.displayName).toBe('Hữu Luân VIP');
    expect(prof.body.data?.user.avatarVariant).toBe(5);

    // Điểm danh + hộp quà + nhận hỗ trợ không bao giờ vượt 5.000.000 điểm/ngày
    let totalGranted = 0;
    const c1 = await api<{ granted: number; remaining: number }>('/api/rewards/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ kind: 'checkin' }),
    });
    expect(c1.status).toBe(200);
    totalGranted += c1.body.data!.granted;

    for (let i = 0; i < 6; i++) {
      const rf = await api<{ granted: number; remaining: number }>('/api/rewards/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ kind: 'refill' }),
      });
      if (rf.status === 200) totalGranted += rf.body.data!.granted;
      else expect(rf.status).toBe(400);
    }
    expect(totalGranted).toBe(5_000_000);

    const lb = await api<{ displayName: string; vipLevel: number }[]>('/api/leaderboard');
    expect(lb.status).toBe(200);
    expect(lb.body.data?.some((x) => x.displayName === 'Hữu Luân VIP')).toBe(true);
  });

  it('bàn Live Baccarat & Tài Xỉu đồng bộ 50 ván và chu kỳ 15s → 20s', async () => {
    const list = await api<{ def: { id: string; game: string }; clock: { roundsPerShoe: number; bettingSec: number; revealSec: number } }[]>('/api/live/tables');
    expect(list.status).toBe(200);
    expect(list.body.data!.length).toBeGreaterThanOrEqual(7);
    expect(list.body.data![0].clock.roundsPerShoe).toBe(50);
    expect(list.body.data![0].clock.bettingSec).toBe(15);
    expect(list.body.data![0].clock.revealSec).toBe(20);

    const bac1 = await api<{ clock: { roundId: string } }>('/api/live/table?id=bac-hall');
    const bac2 = await api<{ clock: { roundId: string } }>('/api/live/table?id=bac-hall');
    expect(bac1.status).toBe(200);
    expect(bac1.body.data?.clock.roundId).toBe(bac2.body.data?.clock.roundId);

    const tx = await api<{ def: { game: string } }>('/api/live/table?id=tx-classic');
    expect(tx.status).toBe(200);
    expect(tx.body.data?.def.game).toBe('taixiu');
  });

  it('phòng chơi Online Tiến Lên với bạn bè (tạo phòng mã 6 ký tự, vào phòng, chơi đồng bộ)', async () => {
    const created = await api<{ code: string; seats: unknown[] }>('/api/rooms/create', {
      method: 'POST',
      body: JSON.stringify({ playerId: 'p_host', playerName: 'Hữu Luân', bet: 10_000, maxPlayers: 4 }),
    });
    expect(created.status).toBe(200);
    const code = created.body.data!.code;
    expect(code).toHaveLength(6);

    const joined = await api<{ seats: unknown[]; mySeatIndex: number }>('/api/rooms/join', {
      method: 'POST',
      body: JSON.stringify({ code, playerId: 'p_friend', playerName: 'Bạn Thân' }),
    });
    expect(joined.status).toBe(200);
    expect(joined.body.data?.seats.length).toBe(2);
    expect(joined.body.data?.mySeatIndex).toBe(1);

    const started = await api<{ status: string; view: { hand: number[] } | null }>('/api/rooms/start', {
      method: 'POST',
      body: JSON.stringify({ code, playerId: 'p_host' }),
    });
    expect(started.status).toBe(200);
    expect(started.body.data?.status).toBe('playing');
    expect(started.body.data?.view?.hand.length).toBeLessThanOrEqual(13);

    const friendView = await api<{ mySeatIndex: number; view: { me: number } }>(`/api/rooms/state?code=${code}&playerId=p_friend`);
    expect(friendView.status).toBe(200);
    expect(friendView.body.data?.view.me).toBe(1);
  });
});
