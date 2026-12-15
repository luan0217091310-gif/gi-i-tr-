import { useAuth } from '../auth/authStore';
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

function syncAuthBal(): void {
  useAuth.getState().syncLocalBalance(useWallet.getState().balance);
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
    w.leave('Phiên trước bị gián đoạn. Vàng còn trên bàn đã được trả đủ về ví.');
    syncAuthBal();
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
  syncAuthBal();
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
  syncAuthBal();
  tl.closeTable();
  clearTienLenSnapshot();
  useApp.getState().go('lobby');
}

/** Thêm vàng từ ví vào bàn Tiến Lên (chỉ giữa hai ván). */
export function addGoldTienLen(amount: number): void {
  const tl = useTienLen.getState();
  if (tl.inProgress()) throw new Error('Chỉ thêm vàng được giữa hai ván.');
  useWallet.getState().addToTable(amount);
  syncAuthBal();
  tl.addHumanGold(amount);
}

/** Baccarat: mang vàng vào bàn có/không hoa hồng. */
export function enterBaccarat(tableType: TableType, amount: number): void {
  const w = useWallet.getState();
  w.buyIn('baccarat', amount, minBuyIn('baccarat', BACCARAT_CONFIG.limits.mainMin), { tableType });
  syncAuthBal();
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
  syncAuthBal();
  useBaccarat.getState().close();
  useApp.getState().go('lobby');
}

const LOST_NOTE = 'Không mở lại được bàn đang dở. Vàng còn trên bàn đã được trả đủ về ví.';

/**
 * Bàn tự chơi vẫn giữ vàng nhưng người chơi đang ở màn khác (bấm Back, sửa đường dẫn, mở màn xem lại…).
 * Mở lại đúng bàn đó. Bàn không còn trong bộ nhớ thì khôi phục từ bản lưu; không được nữa thì trả vàng về ví.
 * Trả về true nếu đã đưa người chơi về bàn.
 */
export function resumeSession(): boolean {
  const s = useWallet.getState().session;
  if (!s) return false;
  if (s.game === 'tienlen') {
    const tl = useTienLen.getState();
    const alive = !!tl.config && tl.sessionId === s.id && tl.seats.length > 0;
    if (!alive && !restoreTienLen(s.id)) {
      useWallet.getState().leave(LOST_NOTE);
      return false;
    }
    useApp.getState().go('tienlen');
    if (!useTienLen.getState().game) useTienLen.getState().startGame();
    return true;
  }
  if (s.game === 'baccarat') {
    const b = useBaccarat.getState();
    const alive = !!b.table && b.sessionId === s.id;
    if (!alive && !b.restore(s.id)) {
      useWallet.getState().leave(LOST_NOTE);
      return false;
    }
    useApp.getState().go('baccarat');
    return true;
  }
  useWallet.getState().leave(LOST_NOTE);
  return false;
}

/** Ván Tiến Lên của phiên đang dở có đang chơi không (rời lúc này sẽ tính như về Bét). */
export function sessionGameInProgress(): boolean {
  const s = useWallet.getState().session;
  if (!s || s.game !== 'tienlen') return false;
  const tl = useTienLen.getState();
  return tl.sessionId === s.id && tl.inProgress();
}

/**
 * Rời bàn đang dở từ ngoài màn bàn và thu hồi vàng về ví, theo đúng luật rời bàn của từng trò:
 * Tiến Lên giữa ván thì tính như về Bét (người gọi đã hỏi xác nhận), Baccarat đang lật thì thanh toán ngay.
 * Gọi hai lần cũng không cộng vàng hai lần: lần sau không còn phiên nên không làm gì.
 */
export function leaveActiveSession(): void {
  const s = useWallet.getState().session;
  if (!s) return;
  if (s.game === 'tienlen') {
    const tl = useTienLen.getState();
    if (tl.sessionId === s.id && tl.config) {
      if (tl.inProgress()) tl.forfeit();
      leaveTienLen();
      return;
    }
    clearTienLenSnapshot();
    useWallet.getState().leave();
    syncAuthBal();
    return;
  }
  if (s.game === 'baccarat') {
    const b = useBaccarat.getState();
    if (b.sessionId === s.id && b.table) {
      leaveBaccarat();
      return;
    }
    if (b.restore(s.id)) {
      leaveBaccarat();
      return;
    }
  }
  useWallet.getState().leave();
  syncAuthBal();
}

export function addGoldBaccarat(amount: number): void {
  const b = useBaccarat.getState();
  if (!b.canAddGold()) throw new Error('Chỉ thêm vàng được giữa hai ván.');
  useWallet.getState().addToTable(amount);
  syncAuthBal();
  b.addGold(amount);
}
