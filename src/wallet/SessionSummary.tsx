import { formatDuration, formatGold, signedGold } from '../ui/format';
import { GAME_NAMES } from './wallet.config';
import type { SessionRecord } from './walletLogic';

/** Bảng tổng kết phiên sau khi rời bàn. */
export function SessionSummary({ record, onClose }: { record: SessionRecord; onClose: () => void }) {
  const rows: [string, string][] = [
    ['Mang vào', `${formatGold(record.broughtIn)} vàng`],
    ['Mang ra', `${formatGold(record.broughtOut)} vàng`],
    ['Số ván', String(record.games)],
    ['Thời gian chơi', formatDuration(record.endedAt - record.startedAt)],
  ];
  const up = record.profit >= 0;
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/65 p-2" role="dialog" aria-modal="true">
      <div className="panel max-h-[96vh] w-full max-w-sm overflow-y-auto rounded-2xl p-4 text-white scroll-thin">
        <h2 className="text-center text-lg font-extrabold text-amber-300">Tổng kết phiên</h2>
        <p className="mb-1.5 text-center text-xs text-slate-300">{GAME_NAMES[record.game]}</p>
        <div className={`mb-2.5 text-center text-3xl font-extrabold ${up ? 'text-emerald-300' : 'text-red-300'}`}>
          {signedGold(record.profit)}
          <div className="text-xs font-semibold text-slate-300">{up ? 'Lãi' : 'Lỗ'} (vàng ảo)</div>
        </div>
        <div className="space-y-1 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between rounded-lg bg-white/5 px-3 py-1.5">
              <span className="text-slate-300">{k}</span>
              <b>{v}</b>
            </div>
          ))}
        </div>
        {record.note && <p className="mt-2 text-center text-xs text-amber-200">{record.note}</p>}
        <button type="button" className="btn-primary mt-3 min-h-[44px] w-full rounded-xl text-base font-extrabold" onClick={onClose}>
          Về sảnh
        </button>
      </div>
    </div>
  );
}
