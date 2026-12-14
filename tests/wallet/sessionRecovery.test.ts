import { beforeEach, describe, expect, it, vi } from 'vitest';
import { forfeitPenalty } from '../../src/engine';

/**
 * Hồi quy lỗi "kẹt phiên": người chơi rời màn bàn tự chơi bằng nút Back, sửa đường dẫn hay mở màn xem lại
 * mà không bấm "Rời bàn". Vàng phải luôn quay lại được (về bàn hoặc về ví), không mất và không nhân đôi.
 */
describe('Phiên dở trên Sảnh: quay lại bàn hoặc thu hồi vàng', () => {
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

  const TL = { mode: 'quick', numPlayers: 4, botLevel: 'medium', endMode: 'ranking', bet: 1000 } as const;

  async function load() {
    const ctl = await import('../../src/wallet/sessionController');
    const { useWallet } = await import('../../src/wallet/walletStore');
    const { useApp } = await import('../../src/store/appStore');
    const { useTienLen } = await import('../../src/store/gameStore');
    const { useBaccarat } = await import('../../src/baccarat/store');
    const { useSettings } = await import('../../src/store/settingsStore');
    useSettings.getState().set({ bacSpeed: 'instant', bacLive: false });
    ctl.bootstrapSession();
    /** Như khi trình duyệt đổi màn mà không qua nút Rời bàn (Back, sửa đường dẫn). */
    const wanderTo = (screen: 'lobby' | 'review') => useApp.setState({ screen, param: null });
    const total = () => useWallet.getState().balance + (useWallet.getState().session?.tableGold ?? 0);
    return { ctl, useWallet, useApp, useTienLen, useBaccarat, wanderTo, total };
  }

  it('Baccarat bàn học: Back về Sảnh, quay lại đúng bàn, rồi rời bàn thu đủ vàng một lần', async () => {
    const { ctl, useWallet, useApp, useBaccarat, wanderTo, total } = await load();
    ctl.enterBaccarat('commission', 200_000);
    wanderTo('lobby');

    // Còn phiên dở: không mở được bàn mới, vàng vẫn còn đủ.
    expect(useWallet.getState().session?.game).toBe('baccarat');
    expect(() => ctl.enterTienLen(TL, 100_000)).toThrow(/phiên chơi khác/);
    expect(total()).toBe(1_000_000);

    expect(ctl.resumeSession()).toBe(true);
    expect(useApp.getState().screen).toBe('baccarat');
    expect(useBaccarat.getState().table?.tableGold).toBe(200_000);
    expect(useWallet.getState().balance).toBe(800_000);

    wanderTo('lobby');
    ctl.leaveActiveSession();
    expect(useWallet.getState().session).toBeNull();
    expect(useBaccarat.getState().table).toBeNull();
    expect(useWallet.getState().balance).toBe(1_000_000);

    // Bấm lần nữa (bấm đúp, hai tab…) không cộng vàng lần hai.
    ctl.leaveActiveSession();
    expect(useWallet.getState().balance).toBe(1_000_000);
    expect(useWallet.getState().history).toHaveLength(1);
  });

  it('Baccarat: bàn đã mất khỏi bộ nhớ nhưng còn bản lưu → thu hồi vẫn trả đủ vàng trên bàn', async () => {
    const { ctl, useWallet, useBaccarat, wanderTo } = await load();
    ctl.enterBaccarat('noCommission', 300_000);
    useBaccarat.getState().setChip(50_000);
    useBaccarat.getState().place('banker');
    useBaccarat.getState().dealNow();
    const onTable = useBaccarat.getState().table?.tableGold ?? 0;
    wanderTo('lobby');
    useBaccarat.setState({ table: null, sessionId: null });

    ctl.leaveActiveSession();
    expect(useWallet.getState().session).toBeNull();
    expect(useWallet.getState().balance).toBe(700_000 + onTable);
    useBaccarat.getState().close();
  });

  it('Tiến Lên giữa ván: Back về Sảnh rồi rời bàn → tính như về Bét, không hơn không kém', async () => {
    const { ctl, useWallet, useTienLen, wanderTo } = await load();
    ctl.enterTienLen(TL, 100_000);
    const g = useTienLen.getState().game;
    expect(g?.phase).toBe('playing');
    const pen = g ? forfeitPenalty(g, 0) : null;
    expect(pen).not.toBeNull();

    wanderTo('lobby');
    expect(ctl.sessionGameInProgress()).toBe(true);
    ctl.leaveActiveSession();
    expect(useWallet.getState().session).toBeNull();
    expect(useWallet.getState().balance).toBe(1_000_000 - Math.round((pen?.amount ?? 0) * 1000));
    expect(useWallet.getState().history[0].games).toBe(1);

    const after = useWallet.getState().balance;
    ctl.leaveActiveSession();
    expect(useWallet.getState().balance).toBe(after);
    expect(useTienLen.getState().config).toBeNull();
  });

  it('Tiến Lên: từ màn xem lại ván ra Sảnh, quay lại bàn giữ nguyên vàng trên bàn', async () => {
    const { ctl, useWallet, useApp, useTienLen, wanderTo, total } = await load();
    ctl.enterTienLen(TL, 150_000);
    useTienLen.getState().addHumanGold(-4_000);
    wanderTo('review');
    wanderTo('lobby');

    expect(ctl.resumeSession()).toBe(true);
    expect(useApp.getState().screen).toBe('tienlen');
    expect(useTienLen.getState().seats[0].gold).toBe(146_000);
    expect(total()).toBe(996_000);

    useTienLen.getState().forfeit();
    ctl.leaveTienLen();
    expect(useWallet.getState().session).toBeNull();
    expect(useWallet.getState().balance).toBe(useWallet.getState().history[0].broughtOut + 850_000);
  });

  it('Tiến Lên: bàn mất khỏi bộ nhớ, còn bản lưu → quay lại khôi phục đúng bàn', async () => {
    const { ctl, useWallet, useApp, useTienLen, wanderTo, total } = await load();
    ctl.enterTienLen(TL, 120_000);
    const gold = useTienLen.getState().seats[0].gold;
    wanderTo('lobby');
    useTienLen.getState().closeTable();

    expect(ctl.resumeSession()).toBe(true);
    expect(useApp.getState().screen).toBe('tienlen');
    expect(useTienLen.getState().seats[0].gold).toBe(gold);
    expect(total()).toBe(1_000_000);
    ctl.leaveActiveSession();
    expect(useWallet.getState().session).toBeNull();
  });

  it('không còn bản lưu nào của bàn → quay lại trả đủ vàng về ví thay vì kẹt', async () => {
    const { ctl, useWallet } = await load();
    useWallet.getState().buyIn('tienlen', 400_000, 20_000);
    expect(ctl.resumeSession()).toBe(false);
    expect(useWallet.getState().session).toBeNull();
    expect(useWallet.getState().balance).toBe(1_000_000);
    expect(useWallet.getState().lastRecord?.note).toMatch(/trả đủ về ví/);
  });
});
