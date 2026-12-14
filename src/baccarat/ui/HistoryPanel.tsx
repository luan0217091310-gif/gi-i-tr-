import { signedGold } from '../../ui/format';
import { bCardLabel } from '../engine/cards';
import { cardsRemaining, isLastCoup } from '../engine/shoe';
import type { BacTable, CoupRecord } from '../tableLogic';

const WINNER_BADGE: Record<'P' | 'B' | 'T', { short: string; cls: string }> = {
  P: { short: 'C', cls: 'bg-blue-600 text-white' },
  B: { short: 'B', cls: 'bg-red-600 text-white' },
  T: { short: 'H', cls: 'bg-emerald-600 text-white' },
};

/** Thanh bên / danh sách lịch sử 100 ván gần nhất và thông tin shoe. */
export function HistoryPanel({ table, onSelect }: { table: BacTable; onSelect: (r: CoupRecord) => void }) {
  const counts = table.results.reduce(
    (acc, r) => {
      acc[r.winner]++;
      return acc;
    },
    { B: 0, P: 0, T: 0 },
  );
  const lastCoup = isLastCoup(table.shoe);
  const rem = cardsRemaining(table.shoe);

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-amber-300/30 bg-black/40 p-[clamp(6px,1.2vmin,12px)]">
      {/* Thông tin shoe */}
      <div className="mb-1.5 border-b border-white/10 pb-1.5 text-[clamp(10px,1.6vmin,13px)]">
        <div className="flex items-center justify-between gap-1 font-bold text-amber-200">
          <span>Shoe #{table.shoe.number}</span>
          <span className="text-slate-300">Còn {rem} lá</span>
        </div>
        <div className="mt-0.5 text-[clamp(9px,1.4vmin,11px)] text-slate-300">
          Lá đầu: <b>{bCardLabel(table.shoe.burnCard)}</b> · đốt {table.shoe.burnCount} lá
        </div>
        {lastCoup && (
          <div className="blink mt-1 rounded bg-amber-500/25 px-1.5 py-0.5 text-center text-[10px] font-bold text-amber-200">
            Ván cuối của shoe!
          </div>
        )}
      </div>

      {/* Đếm nhanh B / P / T */}
      <div className="mb-1.5 grid grid-cols-3 gap-1 text-center text-[clamp(10px,1.6vmin,13px)] font-bold">
        <div className="rounded-lg bg-red-600/25 py-0.5 text-red-200">Cái {counts.B}</div>
        <div className="rounded-lg bg-blue-600/25 py-0.5 text-blue-200">Con {counts.P}</div>
        <div className="rounded-lg bg-emerald-600/25 py-0.5 text-emerald-200">Hòa {counts.T}</div>
      </div>

      {/* Lịch sử 100 ván */}
      <div className="mb-1 flex items-center justify-between text-[clamp(10px,1.5vmin,12px)] text-slate-300">
        <span className="font-semibold">Lịch sử ván ({table.history.length})</span>
        <span className="opacity-70">Chạm để xem</span>
      </div>
      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5 scroll-thin">
        {table.history.length === 0 && <div className="py-4 text-center text-xs text-white/45">Chưa có ván nào.</div>}
        {table.history.map((r) => {
          const b = WINNER_BADGE[r.coup.winner];
          const staked = r.settlement.totalStake > 0;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => onSelect(r)}
              className="flex w-full items-center gap-1.5 rounded-lg bg-white/5 px-1.5 py-1 text-left text-[clamp(10px,1.5vmin,12px)] transition hover:bg-white/15"
            >
              <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-extrabold ${b.cls}`}>
                {b.short}
              </span>
              <span className="font-semibold text-slate-100">
                {r.coup.playerTotal}–{r.coup.bankerTotal}
              </span>
              {r.coup.natural && <span className="rounded bg-amber-400/20 px-1 text-[9px] font-bold text-amber-300">N</span>}
              {(r.coup.playerPair || r.coup.bankerPair) && (
                <span className="text-[9px] font-bold text-sky-300">
                  {r.coup.playerPair ? 'ĐC' : ''}
                  {r.coup.bankerPair ? 'ĐB' : ''}
                </span>
              )}
              <span className="ml-auto truncate text-[10px] font-bold">
                {staked ? (
                  <span className={r.settlement.net > 0 ? 'text-emerald-300' : r.settlement.net === 0 ? 'text-slate-300' : 'text-red-300'}>
                    {signedGold(r.settlement.net)}
                  </span>
                ) : (
                  <span className="text-white/40">Xem</span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
