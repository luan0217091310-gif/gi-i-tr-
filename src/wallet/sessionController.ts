import { useBaccarat } from '../baccarat/store';
import type { TableType } from '../baccarat/engine/baccarat.config';
import { BACCARAT_CONFIG } from '../baccarat/engine/baccarat.config';
import { type Screen, useApp } from '../store/appStore';
import { type TableConfig, useTienLen } from '../store/gameStore';
import { clearTienLenSnapshot, initTienLenPersistence, restoreTienLen } from '../store/tlPersistence';
import type { GameId } from './wallet.config';
import { minBuyIn } from './walletLogic';
import { useWallet } from './walletStore';

type Restorer = (sessionId: string) => boolean;
const restorers: Partial<Record<GameId, Restorer>> = {
  tienlen: restoreTienLen,
  baccarat: (id) => useBaccarat.getState().restore(id),
};

/** Game khác (Baccarat) đăng ký hàm khôi phục của mình. */
export function registerRestorer(game: GameId, fn: Restorer): void {
  restorers[game] = fn;
}

/**
 * Khi mở app: nếu còn phiên đang ở bàn → khôi phục; không khôi phục được → trả vàng về ví.
 * Không bao giờ làm mất vàng.
 */
export function bootstrapSession(): void {
  initTienLenPersistence();
  const w = useWallet.getState();
  const s = w.session;
  if (!s) return;
  const fn = restorers[s.game];
  let ok = false;
  try {
    ok = fn ? fn(s.id) : false;
  } catch {
    ok = false;
  }
  if (ok) {
    const target: Screen = s.game === 'taixiu' ? 'taixiu-rooms' : s.game;
    useApp.getState().go(target);
  } else {
    w.leave('Phiên trước bị gián đoạn — đã trả vàng trên bàn về ví.');
  }
}

export function enterTienLen(config: TableConfig, amount: number): void {
  const w = useWallet.getState();
  w.buyIn('tienlen', amount, minBuyIn('tienlen', config.bet), {
    bet: config.bet,
    mode: config.mode,
    numPlayers: config.numPlayers,
    botLevel: config.botLevel,
    endMode: config.endMode,
  });
  const session = useWallet.getState().session;
  const tl = useTienLen.getState();
  tl.openTable(config, amount, session?.id ?? null);
  useApp.getState().go('tienlen');
  useTienLen.getState().startGame();
}

/** Rời bàn Tiến Lên (đã xử lý ván dở trước đó): trả vàng về ví, hiện tổng kết. */
export function leaveTienLen(): void {
  const tl = useTienLen.getState();
  const w = useWallet.getState();
  if (w.session && w.session.game === 'tienlen' && tl.seats[0]) {
    w.setTableGold(tl.seats[0].gold, tl.gamesPlayed);
  }
  useWallet.getState().leave();
  tl.closeTable();
  clearTienLenSnapshot();
  useApp.getState().go('lobby');
}

/** Thêm vàng từ ví vào bàn Tiến Lên (chỉ giữa hai ván). */
export function addGoldTienLen(amount: number): void {
  const tl = useTienLen.getState();
  if (tl.inProgress()) throw new Error('Chỉ thêm vàng được giữa hai ván.');
  useWallet.getState().addToTable(amount);
  tl.addHumanGold(amount);
}

/** Baccarat: mang vàng vào bàn có/không hoa hồng. */
export function enterBaccarat(tableType: TableType, amount: number): void {
  const w = useWallet.getState();
  w.buyIn('baccarat', amount, minBuyIn('baccarat', BACCARAT_CONFIG.limits.mainMin), { tableType });
  const session = useWallet.getState().session;
  useBaccarat.getState().open(tableType, amount, session?.id ?? null);
  useApp.getState().go('baccarat');
}

/** Rời bàn Baccarat: ván đang lật dở được thanh toán ngay; cược chưa chia trả lại. */
export function leaveBaccarat(): void {
  const b = useBaccarat.getState();
  if (b.phase === 'dealing') b.revealAll();
  const t = useBaccarat.getState().table;
  const w = useWallet.getState();
  if (t && w.session && w.session.game === 'baccarat') w.setTableGold(t.tableGold, t.coupsPlayed);
  useWallet.getState().leave();
  useBaccarat.getState().close();
  useApp.getState().go('lobby');
}

export function addGoldBaccarat(amount: number): void {
  const b = useBaccarat.getState();
  if (!b.canAddGold()) throw new Error('Chỉ thêm vàng được giữa hai ván.');
  useWallet.getState().addToTable(amount);
  b.addGold(amount);
}
