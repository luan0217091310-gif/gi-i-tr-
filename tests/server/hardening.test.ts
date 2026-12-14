import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApiHandler } from '../../server/app';

let server: Server;
let baseUrl: string;
let tempDir: string;
let dbFile: string;

async function startTestServer(dbPath: string): Promise<{ srv: Server; url: string }> {
  const handler = createApiHandler(dbPath);
  const srv = createServer((req, res) => {
    void handler(req, res);
  });
  await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', resolve));
  const addr = srv.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  return { srv, url: `http://127.0.0.1:${port}` };
}

async function req<T = unknown>(
  urlBase: string,
  path: string,
  init?: RequestInit,
): Promise<{ status: number; body: { ok: boolean; data?: T; error?: string } }> {
  const r = await fetch(`${urlBase}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const body = (await r.json()) as { ok: boolean; data?: T; error?: string };
  return { status: r.status, body };
}

beforeAll(async () => {
  tempDir = mkdtempSync(join(tmpdir(), 'baivui-hardening-'));
  dbFile = join(tempDir, 'db.json');
  // Ghi sẵn 1 file DB v1 cũ để kiểm tra migration + backup
  writeFileSync(
    dbFile,
    JSON.stringify({
      version: 1,
      updatedAt: Date.now() - 10_000,
      wallet: { version: 1, balance: 777_000, session: null, history: [], series: [{ t: Date.now(), balance: 777_000 }], freeClaims: 0 },
      settings: null,
      tienLen: { stats: null, records: [] },
      learning: { lessonsDone: [1], puzzlesSolved: ['P01'], baccaratCoupsStudied: 2 },
      baccarat: { coupsTotal: 0, recentCoups: [] },
    }),
    'utf8',
  );
  const started = await startTestServer(dbFile);
  server = started.srv;
  baseUrl = started.url;
});

afterAll(async () => {
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  if (tempDir) rmSync(tempDir, { recursive: true, force: true });
});

describe('Backend Bảo mật, Cách ly, Đồng thời, Migration & Khôi phục', () => {
  it('tự động sao lưu & migrate v1 -> v2, giữ dữ liệu khách và không gán nhầm cho tài khoản mới', async () => {
    const files = readdirSync(tempDir);
    expect(files.some((f) => f.includes('.v1.backup.'))).toBe(true);

    // Khách vẫn giữ 777.000
    const guest = await req<{ wallet: { balance: number }; learning: { lessonsDone: number[] } }>(baseUrl, '/api/state');
    expect(guest.body.data?.wallet.balance).toBe(777_000);
    expect(guest.body.data?.learning.lessonsDone).toEqual([1]);

    // Tài khoản mới khởi tạo sạch 1.000.000 và bài học rỗng (không dính dữ liệu khách)
    const regA = await req<{ token: string; user: { id: string; balance: number; lessonsDone: number } }>(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email: 'userA@example.com', displayName: 'Tài Khoản A', password: 'passwordA' }),
    });
    expect(regA.status).toBe(200);
    expect(regA.body.data?.user.balance).toBe(1_000_000);
    expect(regA.body.data?.user.lessonsDone).toBe(0);

    // Chặn client đã đăng nhập tự ghi đè số dư ví
    const spoof = await req(baseUrl, '/api/wallet', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${regA.body.data!.token}` },
      body: JSON.stringify({ wallet: { version: 1, balance: 99_999_999 } }),
    });
    expect(spoof.status).toBe(403);
  });

  it('cách ly hoàn toàn 2 tài khoản và thu hồi phiên ngay khi đăng xuất', async () => {
    const regB = await req<{ token: string; user: { id: string } }>(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email: 'userB@example.com', displayName: 'Tài Khoản B', password: 'passwordB' }),
    });
    expect(regB.status).toBe(200);
    const tokenB = regB.body.data!.token;

    await req(baseUrl, '/api/learning/lesson', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenB}` },
      body: JSON.stringify({ id: 5 }),
    });

    const stB = await req<{ learning: { lessonsDone: number[] } }>(baseUrl, '/api/state', {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    expect(stB.body.data?.learning.lessonsDone).toEqual([5]);

    // Đăng xuất thu hồi token
    await req(baseUrl, '/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${tokenB}` } });
    const meAfter = await req<{ user: unknown }>(baseUrl, '/api/auth/me', {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    expect(meAfter.body.data?.user).toBeNull();
  });

  it('xử lý an toàn hai yêu cầu nhận thưởng đồng thời & idempotency không cộng trùng', async () => {
    const regC = await req<{ token: string }>(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email: 'userC@example.com', displayName: 'Tài Khoản C', password: 'passwordC' }),
    });
    const tokenC = regC.body.data!.token;

    // 2 yêu cầu điểm danh song song
    const [r1, r2] = await Promise.all([
      req<{ granted: number }>(baseUrl, '/api/rewards/claim', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenC}` },
        body: JSON.stringify({ kind: 'checkin' }),
      }),
      req<{ granted: number }>(baseUrl, '/api/rewards/claim', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenC}` },
        body: JSON.stringify({ kind: 'checkin' }),
      }),
    ]);
    const okCount = [r1, r2].filter((r) => r.status === 200).length;
    expect(okCount).toBe(1);

    // 2 yêu cầu refill cùng Idempotency-Key -> chỉ cộng 1 lần duy nhất
    const key = 'req-refill-unique-001';
    const [f1, f2] = await Promise.all([
      req<{ granted: number }>(baseUrl, '/api/rewards/claim', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenC}`, 'Idempotency-Key': key },
        body: JSON.stringify({ kind: 'refill' }),
      }),
      req<{ granted: number }>(baseUrl, '/api/rewards/claim', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenC}`, 'Idempotency-Key': key },
        body: JSON.stringify({ kind: 'refill' }),
      }),
    ]);
    expect(f1.status).toBe(200);
    expect(f2.status).toBe(200);

    const ledgerRes = await req<{ balance: number; ledger: { amount: number; kind: string }[] }>(baseUrl, '/api/wallet/ledger', {
      headers: { Authorization: `Bearer ${tokenC}` },
    });
    // Khởi tạo 1.000.000 + điểm danh 300.000 + 1 lần refill 1.000.000 = 2.300.000
    expect(ledgerRes.body.data?.balance).toBe(2_300_000);
    expect(ledgerRes.body.data?.ledger.filter((x) => x.kind === 'reward_refill').length).toBe(1);
  });

  it('khôi phục phòng Tiến Lên Online sau khi khởi động lại server, chống trạng thái cũ (409) và không lộ bài ẩn', async () => {
    const created = await req<{ code: string; version: number }>(baseUrl, '/api/rooms/create', {
      method: 'POST',
      body: JSON.stringify({ playerId: 'p_restart_1', playerName: 'Chủ Phòng', bet: 5_000, maxPlayers: 2 }),
    });
    expect(created.status).toBe(200);
    const code = created.body.data!.code;

    await req(baseUrl, '/api/rooms/join', {
      method: 'POST',
      body: JSON.stringify({ code, playerId: 'p_restart_2', playerName: 'Bạn Chơi' }),
    });
    const started = await req<{ version: number; view: { hand: number[]; turn: number } & Record<string, unknown> }>(
      baseUrl,
      '/api/rooms/start',
      {
        method: 'POST',
        body: JSON.stringify({ code, playerId: 'p_restart_1' }),
      },
    );
    expect(started.status).toBe(200);
    // Không bao giờ gửi trường `hands` (bài đối thủ) trong PlayerView
    expect(started.body.data?.view?.hands).toBeUndefined();

    // Khởi động lại server thứ 2 đọc cùng file db.json
    const srv2 = await startTestServer(dbFile);
    try {
      const recovered = await req<{ code: string; status: string; version: number; view: { hand: number[] } | null }>(
        srv2.url,
        `/api/rooms/state?code=${code}&playerId=p_restart_1`,
      );
      expect(recovered.status).toBe(200);
      expect(recovered.body.data?.status).toBe('playing');
      expect(recovered.body.data?.view?.hand.length).toBe(13);

      // Gửi nước đi với expectedVersion đã cũ -> bị từ chối 409 Conflict
      const stale = await req(srv2.url, '/api/rooms/move', {
        method: 'POST',
        body: JSON.stringify({ code, playerId: 'p_restart_1', move: { type: 'pass' }, expectedVersion: 0 }),
      });
      expect(stale.status).toBe(409);
    } finally {
      await new Promise<void>((resolve) => srv2.srv.close(() => resolve()));
    }
  });
});
