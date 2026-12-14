import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_RULES, applyMove, createCustomState, forfeitPenalty } from '../../src/engine';
import { WALLET_CONFIG } from '../../src/wallet/wallet.config';
import {
  WalletError,
  addToTable,
  buyIn,
  canClaimFree,
  claimFree,
  createWallet,
  leaveTable,
  minBuyIn,
  sanitizeWallet,
  setTableGold,
} from '../../src/wallet/walletLogic';
import { C } from '../helpers';

describe('Ví vàng — logic thuần', () => {
  it('lần đầu có 1.000.000 vàng', () => {
    expect(createWallet().balance).toBe(WALLET_CONFIG.initialBalance);
    expect(WALLET_CONFIG.initialBalance).toBe(1_000_000);
  });

  it('mang vàng vào bàn rồi rời bàn → số dư ví đúng', () => {
    let w = createWallet(0);
    w = buyIn(w, 'tienlen', 200_000, minBuyIn('tienlen', 1000), { bet: 1000 }, 1000);
    expect(w.balance).toBe(800_000);
    expect(w.session?.tableGold).toBe(200_000);
    w = setTableGold(w, 245_500, 3);
    const { wallet, record } = leaveTable(w, 61_000);
    expect(wallet.balance).toBe(1_045_500);
    expect(wallet.session).toBeNull();
    expect(record?.profit).toBe(45_500);
    expect(record?.broughtOut).toBe(245_500);
    expect(record?.games).toBe(3);
    expect(wallet.history[0].id).toBe(record?.id);
  });

  it('thêm vàng giữa hai ván cộng vào số mang vào', () => {
    let w = buyIn(createWallet(), 'tienlen', 100_000, 20_000);
    w = addToTable(w, 50_000);
    expect(w.balance).toBe(850_000);
    expect(w.session?.broughtIn).toBe(150_000);
    expect(w.session?.tableGold).toBe(150_000);
    const { wallet, record } = leaveTable(setTableGold(w, 120_000));
    expect(record?.profit).toBe(-30_000);
    expect(wallet.balance).toBe(970_000);
  });

  it('không cho mang quá số dư, dưới mức tối thiểu, hoặc 2 phiên cùng lúc', () => {
    const w = createWallet();
    expect(() => buyIn(w, 'tienlen', 1_000_001, 20_000)).toThrow(WalletError);
    expect(() => buyIn(w, 'tienlen', 19_999, minBuyIn('tienlen', 1000))).toThrow(WalletError);
    expect(() => buyIn(w, 'baccarat', 9_000, minBuyIn('baccarat', 1000))).toThrow(WalletError);
    const w2 = buyIn(w, 'tienlen', 20_000, 20_000);
    expect(() => buyIn(w2, 'baccarat', 20_000, 10_000)).toThrow(WalletError);
    expect(() => addToTable(w2, 10_000_000)).toThrow(WalletError);
  });

  it('mức tối thiểu: Tiến Lên 20 × cược, Baccarat 10 × cược tối thiểu', () => {
    expect(minBuyIn('tienlen', 5000)).toBe(100_000);
    expect(minBuyIn('baccarat', 1000)).toBe(10_000);
  });

  it('nhận vàng miễn phí chỉ khi ví + bàn < 10.000', () => {
    let w = createWallet();
    expect(canClaimFree(w)).toBe(false);
    expect(() => claimFree(w)).toThrow(WalletError);
    w = { ...w, balance: 9_999 };
    expect(canClaimFree(w)).toBe(true);
    w = claimFree(w);
    expect(w.balance).toBe(1_009_999);
    // vàng đang ở bàn cũng tính
    const w3 = buyIn({ ...createWallet(), balance: 30_000 }, 'tienlen', 25_000, 20_000);
    expect(canClaimFree(w3)).toBe(false);
  });

  it('tải lại trang giữa phiên (JSON → sanitize) không mất vàng', () => {
    let w = buyIn(createWallet(), 'tienlen', 300_000, 20_000);
    w = setTableGold(w, 280_000, 2);
    const restored = sanitizeWallet(JSON.parse(JSON.stringify(w)));
    expect(restored.balance + (restored.session?.tableGold ?? 0)).toBe(980_000);
    const { wallet } = leaveTable(restored);
    expect(wallet.balance).toBe(980_000);
  });

  it('dữ liệu hỏng → ví mới, không ném lỗi', () => {
    expect(sanitizeWallet('rác').balance).toBe(WALLET_CONFIG.initialBalance);
    expect(sanitizeWallet({ balance: 'x' }).balance).toBe(WALLET_CONFIG.initialBalance);
    expect(sanitizeWallet({ balance: 500, session: { game: 'khác' } }).session).toBeNull();
  });
});

describe('Ví vàng — store + khôi phục khi tải lại trang', () => {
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

  it('localStorage lỗi khi ghi → app vẫn chạy, vàng trong bộ nhớ đúng', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('hỏng');
      },
      setItem: () => {
        throw new Error('đầy');
      },
      removeItem: () => undefined,
    });
    const { useWallet } = await import('../../src/wallet/walletStore');
    expect(useWallet.getState().balance).toBe(1_000_000);
    useWallet.getState().buyIn('tienlen', 100_000, 20_000);
    expect(useWallet.getState().balance).toBe(900_000);
  });

  it('tải lại giữa phiên Tiến Lên: khôi phục bàn và vàng trên bàn', async () => {
    const rndSpy = vi.spyOn(Math, 'random').mockReturnValue(0.25);
    try {
      const ctl = await import('../../src/wallet/sessionController');
      const { useWallet } = await import('../../src/wallet/walletStore');
      const { useTienLen } = await import('../../src/store/gameStore');
      ctl.bootstrapSession();
      ctl.enterTienLen({ mode: 'quick', numPlayers: 4, botLevel: 'medium', endMode: 'ranking', bet: 1000 }, 150_000);
      expect(useWallet.getState().balance).toBe(850_000);
      // giả lập vàng thay đổi trên bàn
      useTienLen.getState().addHumanGold(-7_000);
      expect(useWallet.getState().session?.tableGold).toBe(143_000);
      useTienLen.getState().closeTable();

      // "Tải lại trang": nạp lại toàn bộ module, đọc từ localStorage
      vi.resetModules();
      const ctl2 = await import('../../src/wallet/sessionController');
      const wallet2 = (await import('../../src/wallet/walletStore')).useWallet;
      const tl2 = (await import('../../src/store/gameStore')).useTienLen;
      const app2 = (await import('../../src/store/appStore')).useApp;
      ctl2.bootstrapSession();
      expect(app2.getState().screen).toBe('tienlen');
      expect(tl2.getState().seats[0].gold).toBe(143_000);
      expect(wallet2.getState().balance + (wallet2.getState().session?.tableGold ?? 0)).toBe(993_000);
      ctl2.leaveTienLen();
      expect(wallet2.getState().balance).toBe(993_000);
      tl2.getState().closeTable();
    } finally {
      rndSpy.mockRestore();
    }
  });

  it('tải lại mà không khôi phục được bàn → trả vàng về ví', async () => {
    const { useWallet } = await import('../../src/wallet/walletStore');
    useWallet.getState().buyIn('tienlen', 400_000, 20_000);
    delete mem['tlt.tienlen.session.v1'];
    vi.resetModules();
    const ctl2 = await import('../../src/wallet/sessionController');
    const wallet2 = (await import('../../src/wallet/walletStore')).useWallet;
    ctl2.bootstrapSession();
    expect(wallet2.getState().session).toBeNull();
    expect(wallet2.getState().balance).toBe(1_000_000);
    expect(wallet2.getState().lastRecord?.note).toMatch(/gián đoạn/);
  });

  it('rời bàn khi ván đang chơi: tính như về Bét', async () => {
    const ctl = await import('../../src/wallet/sessionController');
    const { useWallet } = await import('../../src/wallet/walletStore');
    const { useTienLen } = await import('../../src/store/gameStore');
    ctl.bootstrapSession();
    ctl.enterTienLen({ mode: 'quick', numPlayers: 4, botLevel: 'medium', endMode: 'ranking', bet: 1000 }, 100_000);
    const g = useTienLen.getState().game;
    expect(g?.phase).toBe('playing');
    const pen = g ? forfeitPenalty(g, 0) : null;
    expect(pen).not.toBeNull();
    useTienLen.getState().forfeit();
    ctl.leaveTienLen();
    const expected = 1_000_000 - Math.round((pen?.amount ?? 0) * 1000);
    expect(useWallet.getState().balance).toBe(expected);
    expect(useWallet.getState().history[0].games).toBe(1);
  });
});

describe('Phạt rời bàn (engine)', () => {
  it('4 người, Xếp hạng: 2B + thối heo', () => {
    let s = createCustomState({ rules: { ...DEFAULT_RULES, direction: 'cw' }, hands: [C('2H 5S 9C'), C('3S 4S'), C('6S'), C('7S 8S')], turn: 1 });
    s = applyMove(s, 1, { type: 'play', cards: C('3S') });
    const pen = forfeitPenalty(s, 0);
    expect(pen?.amount).toBe(3);
    expect(pen?.to).toBe(1);
  });

  it('Đếm lá: số lá × 0,1B + thối', () => {
    const s = createCustomState({ rules: { ...DEFAULT_RULES, direction: 'cw', endMode: 'count' }, hands: [C('2S 5S 9C 10D'), C('3S 4S'), C('6S'), C('7S 8S')], turn: 1 });
    expect(forfeitPenalty(s, 0)?.amount).toBe(0.9);
  });
});
