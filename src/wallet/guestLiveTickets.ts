import { loadJSON, removeKey, saveJSON } from '../store/storage';

/**
 * Phiếu cược bàn Live chế độ khách (chưa đăng nhập).
 * Lưu trong localStorage để nếu người chơi đổi tab, rời bàn hoặc tải lại trang giữa ván,
 * phiếu cược vẫn được đối chiếu kết quả server và trả thưởng đúng — không bao giờ mất vàng.
 */
export interface GuestLiveTicket<TBets = Record<string, number>> {
  tableId: string;
  roundId: string;
  bets: TBets;
  totalStake: number;
  settled: boolean;
}

const PREFIX = 'sb.live.guest.';

export function loadGuestTicket<TBets = Record<string, number>>(tableId: string): GuestLiveTicket<TBets> | null {
  const raw = loadJSON<GuestLiveTicket<TBets> | null>(`${PREFIX}${tableId}`, null);
  if (!raw || typeof raw !== 'object' || typeof raw.roundId !== 'string' || !raw.bets || typeof raw.totalStake !== 'number') {
    return null;
  }
  return raw;
}

export function saveGuestTicket<TBets = Record<string, number>>(ticket: GuestLiveTicket<TBets>): void {
  saveJSON(`${PREFIX}${ticket.tableId}`, ticket);
}

export function clearGuestTicket(tableId: string): void {
  removeKey(`${PREFIX}${tableId}`);
}
