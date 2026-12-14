import { useState } from 'react';
import { Dialog, Segmented } from '../../ui/components/Dialog';
import { pct } from '../../ui/format';
import { ALL_BETS, BACCARAT_CONFIG, BET_LABELS, type TableType, payoutLabel } from '../engine/baccarat.config';
import { bankerDraws } from '../engine/rules';
import { BET_GUIDES, type CachedEdgeReport, edgeFor, loadCachedEdges, runAndCacheEdgeSim } from '../explain/betInfo';

const X_COLS: (number | null)[] = [null, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** Bảng luật Baccarat, ma trận rút lá thứ 3 tương tác và lợi thế nhà cái. */
export function RulesModal({
  tableType,
  highlightCell,
  initialTab = 'rules',
  onClose,
}: {
  tableType: TableType;
  highlightCell?: { b2: number; x: number | null } | null;
  initialTab?: 'rules' | 'edge';
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'rules' | 'edge'>(initialTab);
  const [cached, setCached] = useState<CachedEdgeReport | null>(() => loadCachedEdges());
  const [running, setRunning] = useState(false);

  const runSim = () => {
    if (running) return;
    setRunning(true);
    setTimeout(() => {
      const r = runAndCacheEdgeSim(100_000);
      setCached(r);
      setRunning(false);
    }, 30);
  };

  return (
    <Dialog title="Chế độ học Baccarat" onClose={onClose} wide>
      <div className="space-y-3 text-sm">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'rules', label: 'Luật & Bảng rút lá' },
            { value: 'edge', label: 'Trả thưởng & Lợi thế nhà cái' },
          ]}
        />

        {tab === 'rules' && (
          <div className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl bg-white/5 p-3">
                <div className="mb-1 font-bold text-amber-200">1. Cách tính điểm</div>
                <ul className="list-disc space-y-0.5 pl-4 text-xs text-slate-200">
                  <li>
                    <b>A = 1</b>, lá <b>2–9</b> đúng số, <b>10 / J / Q / K = 0</b>.
                  </li>
                  <li>
                    Tổng điểm lấy <b>hàng đơn vị</b> (vd 7 + 8 = 15 → 5 điểm; cao nhất 9).
                  </li>
                  <li>
                    Hai lá đầu đạt <b>8 hoặc 9</b> gọi là <b>Natural</b> — dừng ngay, bên lớn hơn thắng.
                  </li>
                </ul>
              </div>
              <div className="rounded-xl bg-white/5 p-3">
                <div className="mb-1 font-bold text-amber-200">2. Luật rút lá của Con</div>
                <ul className="list-disc space-y-0.5 pl-4 text-xs text-slate-200">
                  <li>
                    Tổng 2 lá từ <b>0–5</b>: rút thêm 1 lá thứ 3.
                  </li>
                  <li>
                    Tổng 2 lá <b>6 hoặc 7</b>: dừng, không rút.
                  </li>
                  <li>
                    Tổng <b>8–9</b>: Natural (dừng cả hai bên).
                  </li>
                </ul>
              </div>
            </div>

            <div className="rounded-xl bg-white/5 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-amber-200">3. Bảng rút lá thứ 3 của Cái (theo lá thứ 3 của Con)</span>
                {highlightCell && (
                  <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-xs font-bold text-amber-200">
                    Đang tô sáng ván đang xem: Cái {highlightCell.b2}đ · Con {highlightCell.x === null ? 'không rút' : `rút ${highlightCell.x}`}
                  </span>
                )}
              </div>
              <div className="overflow-x-auto scroll-thin">
                <table className="w-full border-collapse text-center text-xs">
                  <thead>
                    <tr className="bg-black/40 text-amber-200">
                      <th className="border border-white/15 px-1.5 py-1 text-left">Cái (2 lá)</th>
                      {X_COLS.map((x) => (
                        <th key={String(x)} className="border border-white/15 px-1 py-1">
                          {x === null ? 'Đứng' : x}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((b2) => (
                      <tr key={b2}>
                        <td className="border border-white/15 bg-black/25 px-1.5 py-1 text-left font-bold">{b2} điểm</td>
                        {X_COLS.map((x) => {
                          const draws = bankerDraws(b2, x);
                          const active = highlightCell && highlightCell.b2 === b2 && highlightCell.x === x;
                          return (
                            <td
                              key={String(x)}
                              className={`border border-white/15 px-1 py-1 font-bold ${
                                draws ? 'bg-emerald-600/35 text-emerald-200' : 'bg-slate-800/40 text-slate-400'
                              } ${active ? 'ring-2 ring-inset ring-amber-300 bg-amber-400/30 text-white' : ''}`}
                            >
                              {draws ? 'R' : 'D'}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">Ký hiệu: R = Cái rút lá thứ 3 · D = Cái dừng · Đứng = Con không rút lá thứ 3.</p>
            </div>
          </div>
        )}

        {tab === 'edge' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/5 p-3 text-xs">
              <div>
                <div className="font-bold text-amber-200">
                  {cached ? `Số liệu đo trực tiếp từ ${cached.coups.toLocaleString('vi-VN')} ván mô phỏng` : 'Số liệu tham chiếu shoe 8 bộ'}
                </div>
                <div className="text-slate-300">
                  {cached
                    ? `Cái ${pct(cached.bankerProb, 2)} · Con ${pct(cached.playerProb, 2)} · Hòa ${pct(cached.tieProb, 2)}`
                    : `Lý thuyết: Cái ${pct(BACCARAT_CONFIG.theory.banker, 2)} · Con ${pct(BACCARAT_CONFIG.theory.player, 2)} · Hòa ${pct(BACCARAT_CONFIG.theory.tie, 2)}`}
                </div>
              </div>
              <button type="button" onClick={runSim} disabled={running} className="btn-secondary min-h-[36px] rounded-lg px-3 text-xs font-bold">
                {running ? 'Đang mô phỏng…' : 'Mô phỏng 100.000 ván'}
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-white/15 scroll-thin">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-black/45 text-amber-200">
                    <th className="px-2 py-1.5">Cửa cược</th>
                    <th className="px-2 py-1.5">Trả thưởng ({tableType === 'commission' ? 'Có HH' : 'Không HH'})</th>
                    <th className="px-2 py-1.5 text-right">Lợi thế nhà cái</th>
                  </tr>
                </thead>
                <tbody>
                  {ALL_BETS.map((b) => {
                    const edge = edgeFor(b, tableType, cached);
                    const cls = edge < 0.02 ? 'text-emerald-300' : edge < 0.06 ? 'text-amber-300' : 'text-red-300';
                    return (
                      <tr key={b} className="border-t border-white/10 odd:bg-white/[0.03]">
                        <td className="px-2 py-1.5 font-semibold text-white">
                          {BET_LABELS[b]}
                          <div className="text-[10px] font-normal text-slate-400">{BET_GUIDES[b].condition}</div>
                        </td>
                        <td className="px-2 py-1.5 whitespace-nowrap text-slate-200">{payoutLabel(b, tableType)}</td>
                        <td className={`px-2 py-1.5 text-right font-extrabold tabular-nums ${cls}`}>{pct(edge, 2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl border border-amber-300/30 bg-amber-400/10 p-3 text-xs text-amber-100">
              <div className="mb-1 font-bold text-amber-300">Lưu ý xác suất (chống ngộ nhận con bạc)</div>
              Mỗi ván Baccarat gần như độc lập. Bảng cầu và chuỗi thắng dài chỉ là mẫu hình đã xảy ra trong quá khứ — chúng không làm tăng xác suất thắng ở ván kế tiếp. Về dài hạn, mọi cửa đều có lợi thế nghiêng về nhà cái (thấp nhất là Cái ~1,06% và Con ~1,24%).
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
