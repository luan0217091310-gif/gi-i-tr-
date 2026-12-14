import { useSettings } from '../../store/settingsStore';
import { Dialog } from '../../ui/components/Dialog';
import { formatGold, signedGold } from '../../ui/format';
import { BET_LABELS } from '../engine/baccarat.config';
import { explainCoup } from '../explain/explainCoup';
import type { CoupRecord } from '../tableLogic';
import { BacCard } from './BacCard';

const OUTCOME_LABEL = { win: 'Thắng', push: 'Hoàn', lose: 'Thua' } as const;

/** Xem lại chi tiết và lời giải thích từng bước của một ván Baccarat. */
export function CoupDetailModal({
  record,
  onClose,
  onOpenRuleMatrix,
}: {
  record: CoupRecord;
  onClose: () => void;
  onOpenRuleMatrix?: (cell: { b2: number; x: number | null } | null) => void;
}) {
  const fourColor = useSettings((s) => s.fourColor);
  const c = record.coup;
  const exp = explainCoup(c, record.tableType, record.settlement);

  return (
    <Dialog title={`Shoe #${record.shoe} · Ván #${record.coupNo} — ${exp.headline}`} onClose={onClose} wide>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className={`rounded-xl border p-2.5 ${c.winner === 'P' ? 'border-blue-400 bg-blue-950/40' : 'border-white/15 bg-black/25'}`}>
            <div className="mb-2 flex items-center justify-between">
              <span className="font-extrabold text-blue-300">CON</span>
              <span className="rounded-full bg-blue-600 px-2.5 py-0.5 text-sm font-extrabold">{c.playerTotal} điểm</span>
            </div>
            <div className="flex h-20 items-center justify-center gap-1.5">
              {c.player.map((card, i) => (
                <div key={`${i}-${card}`} className={i === 2 ? 'h-[72%] px-2' : 'h-full'}>
                  <BacCard card={card} sideways={i === 2} instant fourColor={fourColor} />
                </div>
              ))}
            </div>
          </div>

          <div className={`rounded-xl border p-2.5 ${c.winner === 'B' ? 'border-red-400 bg-red-950/40' : 'border-white/15 bg-black/25'}`}>
            <div className="mb-2 flex items-center justify-between">
              <span className="font-extrabold text-red-300">CÁI</span>
              <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-sm font-extrabold">{c.bankerTotal} điểm</span>
            </div>
            <div className="flex h-20 items-center justify-center gap-1.5">
              {c.banker.map((card, i) => (
                <div key={`${i}-${card}`} className={i === 2 ? 'h-[72%] px-2' : 'h-full'}>
                  <BacCard card={card} sideways={i === 2} instant fourColor={fourColor} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Giải thích từng bước */}
        <div className="rounded-xl border border-amber-300/25 bg-black/30 p-3 text-xs sm:text-sm">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-amber-200">Giải thích ván bài</span>
            {onOpenRuleMatrix && exp.highlightCell && (
              <button
                type="button"
                onClick={() => onOpenRuleMatrix(exp.highlightCell)}
                className="btn-secondary min-h-[32px] rounded-lg px-2.5 text-xs font-bold"
              >
                Xem trên bảng rút lá →
              </button>
            )}
          </div>
          <ol className="list-decimal space-y-1 pl-4 text-slate-200">
            {exp.steps.map((s, idx) => (
              <li key={idx}>{s}</li>
            ))}
          </ol>
        </div>

        {record.settlement.results.length > 0 ? (
          <div className="rounded-xl bg-black/30 p-3 text-sm">
            <div className="mb-2 flex justify-between font-bold text-amber-200">
              <span>Chi tiết cược</span>
              <span className={record.settlement.net >= 0 ? 'text-emerald-300' : 'text-red-300'}>
                {signedGold(record.settlement.net)} vàng
              </span>
            </div>
            <div className="space-y-1">
              {record.settlement.results.map((r, i) => (
                <div key={r.bet} className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                  <span>
                    <b>{BET_LABELS[r.bet]}</b> · đặt {formatGold(r.stake)}
                    {exp.betNotes[i] && <span className="ml-1 text-slate-400">— {exp.betNotes[i].replace(`${BET_LABELS[r.bet]}: `, '')}</span>}
                  </span>
                  <span className={r.outcome === 'win' ? 'shrink-0 font-bold text-emerald-300' : r.outcome === 'push' ? 'shrink-0 text-slate-300' : 'shrink-0 text-red-300'}>
                    {OUTCOME_LABEL[r.outcome]} ({signedGold(r.profit)})
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-black/25 p-3 text-center text-sm text-white/60">Ván này bạn không đặt cược (chỉ xem).</div>
        )}
      </div>
    </Dialog>
  );
}
