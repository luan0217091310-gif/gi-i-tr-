import { signedGold } from '../../ui/format';
import { bCardLabel } from '../engine/cards';
import type { BacTable, CoupRecord } from '../tableLogic';

const W_LABEL = { P: 'Con', B: 'Cái', T: 'Hòa' } as const;
const W_CLASS = { P: 'bg-blue-600', B: 'bg-red-600', T: 'bg-emerald-600' } as const;

function time(t: number): string {
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Tab Lịch sử trong thanh bên: 100 ván gần nhất; chạm một ván để xem chi tiết. */
export function HistoryPanel({ table, onSelect }: { table: BacTable; onSelect: (r: CoupRecord) => void }) {
  const history = table.history;
  if (history.length === 0) {
    return <div className="grid h-full place-items-center px-2 text-center text-[11px] text-slate-400">Chưa có ván nào trong phiên này.</div>;
  }
  return (
    <ul className="flex h-full flex-col gap-1 overflow-y-auto pr-0.5 text-[11px] scroll-thin">
      {history.map((r) => {
        const c = r.coup;
        const stake = r.settlement.totalStake;
        const net = r.settlement.net;
        return (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => onSelect(r)}
              className="flex min-h-[36px] w-full items-center gap-1.5 rounded-lg bg-white/5 px-2 py-1 text-left transition hover:bg-white/10"
              aria-label={`Shoe ${r.shoe} ván ${r.coupNo}: ${W_LABEL[c.winner]} ${c.playerTotal}–${c.bankerTotal}. Xem chi tiết`}
            >
              <span className={`w-9 shrink-0 rounded px-1 py-0.5 text-center text-[10px] font-bold text-white ${W_CLASS[c.winner]}`}>{W_LABEL[c.winner]}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold tabular-nums">
                  <span className="text-blue-300">{c.playerTotal}</span>
                  <span className="text-slate-400"> – </span>
                  <span className="text-red-300">{c.bankerTotal}</span>
                  {c.natural && <span className="ml-1 text-[9px] font-bold text-amber-300">NATURAL</span>}
                  <span className="ml-1 text-[9px] font-normal text-slate-500">
                    #{r.shoe}·{r.coupNo} · {time(r.time)}
                  </span>
                </span>
                <span className="block truncate text-[10px] text-slate-400">
                  {c.player.map(bCardLabel).join(' ')} | {c.banker.map(bCardLabel).join(' ')}
                </span>
              </span>
              <span className={`shrink-0 text-right font-bold tabular-nums ${stake === 0 ? 'text-slate-500' : net > 0 ? 'text-emerald-300' : net < 0 ? 'text-red-300' : 'text-slate-200'}`}>
                {stake === 0 ? '—' : signedGold(net)}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
