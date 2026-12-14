import { pct } from '../../ui/format';
import { BACCARAT_CONFIG } from '../engine/baccarat.config';
import { bCardLabel } from '../engine/cards';
import { cardsRemaining, isLastCoup } from '../engine/shoe';
import { computeShoeStats } from '../roads/roads';
import type { BacTable } from '../tableLogic';

/** Thống kê shoe hiện tại (so sánh với lý thuyết 8 bộ) + lịch sử các shoe đã đóng. */
export function ShoeStatsPanel({ table }: { table: BacTable }) {
  const s = computeShoeStats(table.results);
  const rem = cardsRemaining(table.shoe);
  const lastCoup = isLastCoup(table.shoe);
  const n = s.total || 1;

  const rows: { label: string; count: number; ratio: number; theory?: number; color: string }[] = [
    { label: 'Cái thắng', count: s.banker, ratio: s.banker / n, theory: BACCARAT_CONFIG.theory.banker, color: 'text-red-300' },
    { label: 'Con thắng', count: s.player, ratio: s.player / n, theory: BACCARAT_CONFIG.theory.player, color: 'text-blue-300' },
    { label: 'Hòa', count: s.tie, ratio: s.tie / n, theory: BACCARAT_CONFIG.theory.tie, color: 'text-emerald-300' },
    { label: 'Con Đôi', count: s.playerPair, ratio: s.playerPair / n, color: 'text-sky-200' },
    { label: 'Cái Đôi', count: s.bankerPair, ratio: s.bankerPair / n, color: 'text-rose-200' },
    { label: 'Natural (8/9)', count: s.natural, ratio: s.natural / n, color: 'text-amber-300' },
  ];

  return (
    <div className="flex h-full flex-col gap-2 overflow-y-auto pr-0.5 text-[11px] scroll-thin">
      <div className="rounded-xl bg-white/5 p-2">
        <div className="flex items-center justify-between font-bold text-amber-200">
          <span>Shoe #{table.shoe.number}</span>
          <span>Còn {rem}/416 lá</span>
        </div>
        <div className="mt-0.5 text-[10px] text-slate-300">
          Lá đầu: <b>{bCardLabel(table.shoe.burnCard)}</b> · đốt {table.shoe.burnCount} lá · đã chia {s.total} ván
        </div>
        {lastCoup && (
          <div className="blink mt-1 rounded bg-amber-500/25 px-1.5 py-0.5 text-center text-[10px] font-bold text-amber-200">
            Lá cắt đã ra — đây là ván cuối của shoe!
          </div>
        )}
      </div>

      <div className="rounded-xl bg-white/5 p-2">
        <div className="mb-1 flex justify-between text-[10px] font-bold text-slate-300">
          <span>Cửa / Sự kiện</span>
          <span>Thực tế (Lý thuyết)</span>
        </div>
        <div className="space-y-1">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center justify-between gap-1">
              <span className={`font-semibold ${r.color}`}>{r.label}</span>
              <span className="text-right tabular-nums text-slate-100">
                <b>{r.count}</b> ({s.total ? pct(r.ratio, 1) : '–'})
                {r.theory !== undefined && <span className="ml-1 text-[10px] text-slate-400">({pct(r.theory, 2)})</span>}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-lg bg-black/30 px-2 py-1.5 text-[10px] text-slate-300">
        Mỗi ván độc lập — thống kê và bảng cầu chỉ ghi lại quá khứ, không dự đoán được ván tiếp theo.
      </div>

      {table.shoeHistory.length > 0 && (
        <div className="rounded-xl bg-white/5 p-2">
          <div className="mb-1 font-bold text-amber-200">Các shoe đã qua ({table.shoeHistory.length})</div>
          <div className="space-y-1">
            {table.shoeHistory.map((sh) => {
              const st = computeShoeStats(sh.results);
              return (
                <div key={sh.number} className="flex justify-between rounded bg-black/25 px-2 py-1 text-[10px]">
                  <span>
                    Shoe #{sh.number} ({sh.coups} ván)
                  </span>
                  <span className="font-semibold">
                    <span className="text-red-300">B {st.banker}</span> · <span className="text-blue-300">P {st.player}</span> ·{' '}
                    <span className="text-emerald-300">T {st.tie}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
