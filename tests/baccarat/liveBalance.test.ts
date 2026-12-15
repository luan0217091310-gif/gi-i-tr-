import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApiHandler } from '../../server/app';
import { LIVE_TABLES, getLiveRoundResult, getTableClock } from '../../server/liveTables';
import { dealCoup, settleBets } from '../../src/baccarat/engine';
import { WalletError, adjustBalance, createWallet } from '../../src/wallet/walletLogic';

describe('Ví vàng — adjustBalance (trừ cược & cộng thưởng bàn Live)', () => {
  it('thắng Baccarat (Con 1:1): trừ cược rồi cộng trả thưởng = +net', () => {
    let w = createWallet(0);
    // Đặt 100.000 vào Con
    w = adjustBalance(w, -100_000, 1000);
    expect(w.balance).toBe(900_000);
    // Con thắng (9 vs 5): totalReturned = 200.000
    const seq = [8 * 4, 4 * 4, 9 * 4, 9 * 4 + 1];
    const coup = dealCoup(() => seq.shift()!);
    const s = settleBets({ player: 100_000 }, coup, 'commission');
    expect(s.totalReturned).toBe(200_000);
    expect(s.net).toBe(100_000);
    w = adjustBalance(w, s.totalReturned, 2000);
    expect(w.balance).toBe(1_100_000);
  });

  it('thua Baccarat: trừ đúng tiền cược và không cộng lại', () => {
    let w = createWallet(0);
    w = adjustBalance(w, -150_000, 1000);
    expect(w.balance).toBe(850_000);
    // P=5, B=9 (Natural)
    const seq = [4 * 4, 8 * 4, 9 * 4, 9 * 4 + 1];
    const coup = dealCoup(() => seq.shift()!);
    const s = settleBets({ player: 150_000 }, coup, 'commission');
    expect(s.totalReturned).toBe(0);
    expect(s.net).toBe(-150_000);
    w = adjustBalance(w, s.totalReturned, 2000);
    expect(w.balance).toBe(850_000);
  });

  it('hòa Baccarat: hoàn đủ tiền gốc cho cửa Con/Cái', () => {
    let w = createWallet(0);
    w = adjustBalance(w, -100_000, 1000);
    // P=8, B=8 (Natural Tie)
    const seq = [7 * 4, 7 * 4 + 1, 9 * 4, 9 * 4 + 1];
    const coup = dealCoup(() => seq.shift()!);
    const s = settleBets({ player: 100_000 }, coup, 'commission');
    expect(s.totalReturned).toBe(100_000);
    expect(s.net).toBe(0);
    w = adjustBalance(w, s.totalReturned, 2000);
    expect(w.balance).toBe(1_000_000);
  });

  it('không cho trừ quá số dư ví hiện có', () => {
    const w = createWallet(0);
    expect(() => adjustBalance(w, -1_000_001)).toThrow(WalletError);
  });
});

describe('Lưu phiếu cược khách (guestLiveTickets)', () => {
  let mem: Record<string, string>;
  beforeEach(() => {
    mem = {};
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => (k in mem ? mem[k] : null),
      setItem: (k: string, v: string) => {
        mem[k] = String(v);
      },
      removeItem: (k: string) => {
        delete mem[k];
      },
    });
    vi.resetModules();
  });

  it('lưu, đọc và xoá phiếu cược khách theo tableId', async () => {
    const mod = await import('../../src/wallet/guestLiveTickets');
    expect(mod.loadGuestTicket('bac-hall')).toBeNull();
    mod.saveGuestTicket({
      tableId: 'bac-hall',
      roundId: 'bac-hall-s1-r10',
      bets: { player: 50_000 },
      totalStake: 50_000,
      settled: false,
    });
    const loaded = mod.loadGuestTicket('bac-hall');
    expect(loaded?.roundId).toBe('bac-hall-s1-r10');
    expect(loaded?.totalStake).toBe(50_000);
    mod.clearGuestTicket('bac-hall');
    expect(mod.loadGuestTicket('bac-hall')).toBeNull();
  });
});

describe('API /api/live/result — đối chiếu kết quả ván Live an toàn', () => {
  let server: Server;
  let baseUrl: string;
  let tempDir: string;

  beforeAll(async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'baivui-live-res-'));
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

  it('trả về kết quả chính xác cho ván đã qua, không lộ ván tương lai', async () => {
    const def = LIVE_TABLES.find((t) => t.id === 'bac-hall')!;
    const now = Date.now();
    const cur = getTableClock(def, now);
    // Ván trước đó (chắc chắn đã ready)
    const pastShoe = cur.roundInShoe > 1 ? cur.shoeIndex : cur.shoeIndex - 1;
    const pastRound = cur.roundInShoe > 1 ? cur.roundInShoe - 1 : 50;
    const pastId = `${def.id}-s${pastShoe}-r${pastRound}`;

    const resPast = await fetch(`${baseUrl}/api/live/result?tableId=${def.id}&roundId=${pastId}`);
    const bodyPast = (await resPast.json()) as { ok: boolean; data?: { ready: boolean; coup?: { winner: string } } };
    expect(resPast.status).toBe(200);
    expect(bodyPast.ok).toBe(true);
    expect(bodyPast.data?.ready).toBe(true);
    expect(bodyPast.data?.coup?.winner).toBe(getLiveRoundResult(def.id, pastId, now)?.coup?.winner);

    // Ván tương lai -> không bao giờ lộ bài
    const futureId = `${def.id}-s${cur.shoeIndex + 5}-r1`;
    const resFuture = await fetch(`${baseUrl}/api/live/result?tableId=${def.id}&roundId=${futureId}`);
    const bodyFuture = (await resFuture.json()) as { ok: boolean; data?: { ready: boolean; coup?: unknown } };
    expect(resFuture.status).toBe(200);
    expect(bodyFuture.data?.ready).toBe(false);
    expect(bodyFuture.data?.coup).toBeUndefined();
  });
});
