import { Dialog } from '../ui/components/Dialog';
import { formatDuration, formatGold } from '../ui/format';
import { Gold } from '../ui/kit/AppShell';
import { GAME_NAMES } from './wallet.config';
import type { SessionRecord } from './walletLogic';

/** Bảng tổng kết phiên sau khi rời bàn (hoặc khi phiên trước bị gián đoạn và vàng đã được trả về ví). */
export function SessionSummary({ record, onClose }: { record: SessionRecord; onClose: () => void }) {
  const rows: [string, string][] = [
    ['Mang vào', `${formatGold(record.broughtIn)} vàng`],
    ['Mang ra', `${formatGold(record.broughtOut)} vàng`],
    ['Số ván', String(record.games)],
    ['Thời gian chơi', formatDuration(record.endedAt - record.startedAt)],
  ];
  const label = record.profit > 0 ? 'Lãi' : record.profit < 0 ? 'Lỗ' : 'Hoà vốn';
  return (
    <Dialog title={`Tổng kết phiên ${GAME_NAMES[record.game]}`} onClose={onClose}>
      <div className="mb-4 text-center">
        <p className="text-[14px] text-tro">{label} (vàng ảo)</p>
        <div className="mt-1">
          <Gold value={record.profit} size="xl" signed />
        </div>
      </div>
      <dl className="space-y-1.5 text-[15px]">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between rounded-xl bg-then px-4 py-2.5">
            <dt className="text-tro">{k}</dt>
            <dd className="font-semibold tabular text-trung">{v}</dd>
          </div>
        ))}
      </dl>
      {record.note && <p className="mt-3 rounded-xl bg-then-3 px-4 py-2.5 text-[14px] text-trung">{record.note}</p>}
      <button type="button" className="btn-primary mt-4 min-h-[48px] w-full rounded-xl text-[16px] font-bold" onClick={onClose}>
        Về sảnh
      </button>
    </Dialog>
  );
}
