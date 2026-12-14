import { useWallet } from '../wallet/walletStore';
import { isValidSnapshot, takeSnapshot, useTienLen } from './gameStore';
import { KEYS, loadJSON, removeKey, saveJSON } from './storage';

let started = false;

/** Lưu bàn Tiến Lên sau mỗi thay đổi quan trọng và đồng bộ vàng trên bàn vào ví. */
export function initTienLenPersistence(): void {
  if (started) return;
  started = true;
  let lastGame: unknown = null;
  let lastSeats: unknown = null;
  let lastPlayed = -1;
  useTienLen.subscribe((s) => {
    if (!s.sessionId || !s.config) return;
    if (s.game !== lastGame || s.seats !== lastSeats || s.gamesPlayed !== lastPlayed) {
      lastGame = s.game;
      lastSeats = s.seats;
      lastPlayed = s.gamesPlayed;
      const snap = takeSnapshot(s);
      if (snap) saveJSON(KEYS.tlSession, snap);
      const w = useWallet.getState();
      if (w.session && w.session.game === 'tienlen' && w.session.id === s.sessionId && s.seats[0]) {
        w.setTableGold(s.seats[0].gold, s.gamesPlayed);
      }
    }
  });
}

/** Khôi phục bàn từ localStorage (sau khi tải lại trang). */
export function restoreTienLen(sessionId: string): boolean {
  const snap = loadJSON<unknown>(KEYS.tlSession, null);
  if (!isValidSnapshot(snap, sessionId)) return false;
  try {
    useTienLen.setState({
      ...snap,
      selected: [],
      hinted: [],
      bubbles: {},
      flights: [],
      emojiFlights: [],
      effect: null,
      toast: null,
      showResult: false,
      thinking: null,
      deadline: null,
      dealing: false,
      interrupt: null,
      undoStack: [],
      moveReasons: {},
      evaluations: [],
      lastMoveRating: null,
      lastRecordId: null,
    });
    useTienLen.getState().resume();
    return true;
  } catch {
    return false;
  }
}

export function clearTienLenSnapshot(): void {
  removeKey(KEYS.tlSession);
}
