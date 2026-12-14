import { useEffect, useState } from 'react';
import { type LiveTableSummaryItem, apiListLiveTables } from '../../api/client';
import { BaccaratSetup } from '../../lobby/BaccaratSetup';
import { useApp } from '../../store/appStore';
import { DISCLAIMER } from '../../ui/components/Dialog';
import { formatGold } from '../../ui/format';
import { enterBaccarat } from '../../wallet/sessionController';

/** Danh sách 4 bàn Baccarat Live đồng bộ cầu 50 ván + Bàn Học Tập (Solo 8 bộ lá cắt). */
export function BaccaratRooms() {
  const go = useApp((s) => s.go);
  const [tables, setTables] = useState<LiveTableSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [soloSetup, setSoloSetup] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const r = await apiListLiveTables();
      if (!alive) return;
      if (r.ok && r.data) {
        setTables(r.data.filter((t) => t.def.game === 'baccarat'));
        setErr(null);
      } else {
        setErr(r.error ?? 'Không tải được danh sách bàn Baccarat Live.');
      }
      setLoading(false);
    };
    void load();
    const id = setInterval(() => void load(), 1500);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  return (
    <div className="h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,#4a101d_0%,#0c070a_78%)] scroll-thin">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-amber-300/20 bg-black/50 px-4 py-2.5 backdrop-blur">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => go('lobby')} className="btn-secondary min-h-[40px] rounded-full px-4 text-sm font-bold">
            ← Sảnh
          </button>
          <div>
            <h1 className="text-lg font-extrabold text-amber-300">Baccarat — Bàn Live &amp; Bàn Học Tập</h1>
            <p className="text-xs text-slate-300">Bàn Live: mọi người chung 1 cầu 50 ván (15s đặt cược → 20s tự lật/tự mở)</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5 space-y-5">
        {err && <div className="rounded-xl border border-red-400/40 bg-red-950/60 p-3 text-sm text-red-200">{err}</div>}

        {/* Thẻ Bàn Học Tập Solo */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-emerald-400/40 bg-emerald-950/45 p-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-emerald-500/25 px-2.5 py-0.5 text-xs font-bold text-emerald-200">Học chơi · Chủ động</span>
              <h2 className="text-lg font-extrabold text-white">Bàn Học Tập Baccarat (Shoe 8 bộ chuẩn lá cắt)</h2>
            </div>
            <p className="text-xs text-slate-300">
              Tự bấm chia bài theo nhịp của bạn, giữ nguyên luật lá cắt 14–20 lá cuối, giải thích từng ván + ma trận rút lá thứ 3 + nặn bài không giới hạn thời gian.
            </p>
          </div>
          <button type="button" onClick={() => setSoloSetup(true)} className="btn-secondary min-h-[44px] rounded-xl px-5 text-sm font-extrabold">
            Mở Bàn Học Tập
          </button>
        </section>

        {/* Danh sách 4 bàn Live */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-amber-300">Các bàn Baccarat Live đang mở (Chung cầu 50 ván)</h2>
            {loading && <span className="text-xs text-slate-300">Đang đồng bộ…</span>}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {tables.map((item) => {
              const { def, clock, playersOnline, recentBaccarat } = item;
              const phaseLabel =
                clock.phase === 'betting'
                  ? `Đặt cược ${clock.phaseRemainingSec}s`
                  : clock.phase === 'action'
                    ? `Đang chia ${clock.phaseRemainingSec}s`
                    : `Mở bài ${clock.phaseRemainingSec}s`;
              const phaseCls =
                clock.phase === 'betting' ? 'bg-emerald-500/25 text-emerald-200' : clock.phase === 'action' ? 'bg-amber-500/25 text-amber-200' : 'bg-sky-500/25 text-sky-200';
              return (
                <div key={def.id} className="flex flex-col rounded-3xl border border-amber-300/30 bg-black/45 p-4 shadow-xl">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-extrabold text-amber-300">{def.name}</span>
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-200">
                          {def.tableType === 'noCommission' ? 'Không hoa hồng' : 'Có hoa hồng'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300">{def.subtitle}</div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${phaseCls}`}>{phaseLabel}</span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300">
                    <span>Ván: <b className="text-white">{clock.roundInShoe}/{clock.roundsPerShoe}</b></span>
                    <span>Cược: <b className="text-amber-200">{formatGold(def.minBet)} – {formatGold(def.maxBet)}</b></span>
                    <span>Người chơi: <b className="text-emerald-300">{playersOnline}</b></span>
                  </div>

                  {/* Cầu mini gần nhất */}
                  <div className="mt-3 rounded-xl border border-slate-300/60 bg-[#f8fafc] p-2">
                    <div className="mb-1 text-[10px] font-bold text-slate-600">Cầu gần nhất (Cầu #{clock.shoeIndex})</div>
                    <div className="flex flex-wrap gap-1">
                      {recentBaccarat.length === 0 ? (
                        <span className="text-[11px] text-slate-500">Đang khởi tạo cầu 50 ván mới…</span>
                      ) : (
                        recentBaccarat.map((r, idx) => (
                          <span
                            key={idx}
                            className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-extrabold text-white ${
                              r.winner === 'B' ? 'bg-red-600' : r.winner === 'P' ? 'bg-blue-600' : 'bg-emerald-600'
                            }`}
                          >
                            {r.winner === 'B' ? 'Cái' : r.winner === 'P' ? 'Con' : 'Hòa'}
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => go('baccarat-live', def.id)}
                    className="btn-primary mt-4 min-h-[44px] w-full rounded-xl text-sm font-extrabold"
                  >
                    Vào bàn Live này
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        <footer className="pb-4 text-center text-xs text-white/55">{DISCLAIMER}</footer>
      </main>

      {soloSetup && (
        <BaccaratSetup
          onCancel={() => setSoloSetup(false)}
          onEnter={(tableType, amount) => {
            try {
              enterBaccarat(tableType, amount);
              setSoloSetup(false);
            } catch (e) {
              setErr(e instanceof Error ? e.message : 'Không vào bàn được.');
              setSoloSetup(false);
            }
          }}
        />
      )}
    </div>
  );
}
