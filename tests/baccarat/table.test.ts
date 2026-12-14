import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BACCARAT_CONFIG, seededRandom } from '../../src/baccarat/engine';
import {
  BetError,
  addGold,
  clearBets,
  createTable,
  deal,
  doubleBets,
  maybeNewShoe,
  placeChip,
  rebet,
  recover,
  settle,
  undoBet,
} from '../../src/baccarat/tableLogic';
import { trueTableGold } from '../../src/baccarat/store';

describe('Logic bàn Baccarat (B3)', () => {
  it('đặt chip, hoàn tác, xoá cược, cược lại, gấp đôi', () => {
    const rnd = seededRandom(42);
    let t = createTable('commission', 100_000, rnd);
    t = placeChip(t, 'player', 10_000);
    t = placeChip(t, 'playerPair', 5_000);
    expect(t.bets).toEqual({ player: 10_000, playerPair: 5_000 });
    t = undoBet(t);
    expect(t.bets).toEqual({ player: 10_000 });
    t = clearBets(t);
    expect(t.bets).toEqual({});

    t = placeChip(t, 'banker', 20_000);
    t = deal(t, 1000);
    expect(t.tableGold).toBe(80_000);
    expect(t.pending?.paid).toBe(false);
    t = settle(t);
    expect(t.pending?.paid).toBe(true);
    expect(t.history.length).toBe(1);
    expect(t.results.length).toBe(1);

    t = rebet(t);
    expect(t.bets).toEqual({ banker: 20_000 });
    t = doubleBets(t);
    expect(t.bets).toEqual({ banker: 40_000 });
  });

  it('không đặt được cùng lúc Con và Cái; không đặt quá số vàng trên bàn', () => {
    let t = createTable('commission', 50_000, seededRandom(7));
    t = placeChip(t, 'player', 30_000);
    expect(() => placeChip(t, 'banker', 10_000)).toThrow(BetError);
    expect(() => placeChip(t, 'tie', 30_000)).toThrow(BetError);
    t = placeChip(t, 'tie', 20_000);
    expect(t.bets).toEqual({ player: 30_000, tie: 20_000 });
  });

  it('vẫn chia được khi không đặt cược (chỉ xem)', () => {
    let t = createTable('noCommission', 50_000, seededRandom(9));
    t = deal(t, 1000);
    t = settle(t);
    expect(t.tableGold).toBe(50_000);
    expect(t.coupsPlayed).toBe(0);
    expect(t.history.length).toBe(1);
  });

  it('khôi phục bàn đang chia dở không làm mất vàng', () => {
    const rnd = seededRandom(11);
    let t = createTable('commission', 200_000, rnd);
    t = placeChip(t, 'player', 50_000);
    t = deal(t, 1000);
    const expected = t.tableGold + (t.pending?.record.settlement.totalReturned ?? 0);
    expect(trueTableGold(t)).toBe(expected);

    const recovered = recover(JSON.parse(JSON.stringify(t)), rnd);
    expect(recovered.pending?.paid).toBe(true);
    expect(recovered.tableGold).toBe(expected);
    expect(recovered.history.length).toBe(1);
  });

  it('lịch sử giữ tối đa 100 ván và tự đổi shoe sau lá cắt + 1 ván', () => {
    const rnd = seededRandom(99);
    let t = createTable('commission', 1_000_000, rnd);
    let sawNewShoe = false;
    for (let i = 0; i < 120; i++) {
      t = settle(deal(t, i));
      const next = maybeNewShoe(t, rnd, i);
      if (next !== t) sawNewShoe = true;
      t = next;
    }
    expect(sawNewShoe).toBe(true);
    expect(t.history.length).toBe(BACCARAT_CONFIG.historyLimit);
    expect(t.shoeHistory.length).toBeGreaterThanOrEqual(1);
  });

  it('chỉ thêm vàng được giữa hai ván', () => {
    let t = createTable('commission', 50_000, seededRandom(3));
    t = addGold(t, 50_000);
    expect(t.tableGold).toBe(100_000);
    t = settle(deal(placeChip(t, 'player', 10_000)));
    expect(t.pending?.paid).toBe(true);
    t = addGold(t, 10_000);
    expect(t.tableGold).toBeGreaterThanOrEqual(90_000);
    const tDealing = deal(t);
    expect(() => addGold(tDealing, 10_000)).toThrow(BetError);
  });
});

describe('Store Baccarat + ví vàng + tải lại trang (B3)', () => {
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

  it('vào bàn Baccarat, đặt cược, chia tức thì, rời bàn → số dư ví đúng', async () => {
    const ctl = await import('../../src/wallet/sessionController');
    const { useWallet } = await import('../../src/wallet/walletStore');
    const { useBaccarat } = await import('../../src/baccarat/store');
    const { useSettings } = await import('../../src/store/settingsStore');

    useSettings.getState().set({ bacSpeed: 'instant', bacLive: false });
    ctl.bootstrapSession();
    ctl.enterBaccarat('commission', 200_000);
    expect(useWallet.getState().balance).toBe(800_000);

    const bac = useBaccarat.getState();
    bac.setChip(10_000);
    bac.place('player');
    bac.dealNow();

    const t = useBaccarat.getState().table;
    expect(t?.pending?.paid).toBe(true);
    const finalGold = t?.tableGold ?? 0;

    ctl.leaveBaccarat();
    expect(useWallet.getState().session).toBeNull();
    expect(useWallet.getState().balance).toBe(800_000 + finalGold);
    expect(useWallet.getState().history[0]?.game).toBe('baccarat');
  });

  it('tải lại trang khi đang lật bài dở → khôi phục bàn và không mất vàng', async () => {
    const ctl = await import('../../src/wallet/sessionController');
    const { useWallet } = await import('../../src/wallet/walletStore');
    const { useBaccarat, trueTableGold } = await import('../../src/baccarat/store');
    const { useSettings } = await import('../../src/store/settingsStore');

    useSettings.getState().set({ bacSpeed: 'suspense', bacLive: false });
    ctl.bootstrapSession();
    ctl.enterBaccarat('noCommission', 300_000);
    useBaccarat.getState().setChip(50_000);
    useBaccarat.getState().place('banker');
    useBaccarat.getState().dealNow();

    expect(useBaccarat.getState().phase).toBe('dealing');
    const expectedTableGold = trueTableGold(useBaccarat.getState().table!);
    expect(useWallet.getState().balance + expectedTableGold).toBe(1_000_000 + (expectedTableGold - 300_000));

    // Chụp snapshot trước khi huỷ timer để test sạch không rò rỉ timer
    const snapshotMem = { ...mem };
    useBaccarat.getState().close();
    Object.assign(mem, snapshotMem);

    // Mô phỏng tải lại trang
    vi.resetModules();
    const ctl2 = await import('../../src/wallet/sessionController');
    const wallet2 = (await import('../../src/wallet/walletStore')).useWallet;
    const bac2 = (await import('../../src/baccarat/store')).useBaccarat;
    const app2 = (await import('../../src/store/appStore')).useApp;

    ctl2.bootstrapSession();
    expect(app2.getState().screen).toBe('baccarat');
    expect(bac2.getState().table?.tableGold).toBe(expectedTableGold);
    expect(wallet2.getState().balance + (wallet2.getState().session?.tableGold ?? 0)).toBe(700_000 + expectedTableGold);

    ctl2.leaveBaccarat();
    expect(wallet2.getState().balance).toBe(700_000 + expectedTableGold);
  });

  it('nặn bài tạm dừng ở lá thứ 4 và tiếp tục đến khi trả thưởng', async () => {
    vi.useFakeTimers();
    try {
      const ctl = await import('../../src/wallet/sessionController');
      const { useBaccarat } = await import('../../src/baccarat/store');
      const { useSettings } = await import('../../src/store/settingsStore');

      useSettings.getState().set({ bacSpeed: 'fast', bacLive: false, bacSqueeze: true, reducedMotion: false });
      ctl.bootstrapSession();
      ctl.enterBaccarat('commission', 200_000);
      useBaccarat.getState().setChip(10_000);
      useBaccarat.getState().place('player');
      useBaccarat.getState().dealNow();

      // Đưa thời gian qua 4 lá đầu
      await vi.advanceTimersByTimeAsync(2000);
      expect(useBaccarat.getState().phase).toBe('dealing');
      expect(useBaccarat.getState().revealed).toBe(4);
      expect(useBaccarat.getState().squeezeWaiting).toBe(true);

      // Nặn tiếp đến khi ván xong
      let guard = 0;
      while (useBaccarat.getState().phase === 'dealing' && guard++ < 5) {
        if (useBaccarat.getState().squeezeWaiting) useBaccarat.getState().squeezeReveal();
        await vi.advanceTimersByTimeAsync(1000);
      }
      expect(useBaccarat.getState().phase).toBe('result');
      expect(useBaccarat.getState().table?.pending?.paid).toBe(true);
      ctl.leaveBaccarat();
    } finally {
      vi.useRealTimers();
    }
  });
});
