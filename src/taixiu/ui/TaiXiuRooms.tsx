import { useEffect, useState } from 'react';
import { type LiveTableSummaryItem, apiListLiveTables } from '../../api/client';
import { useApp } from '../../store/appStore';
import { DISCLAIMER } from '../../ui/components/Dialog';
import { formatGold } from '../../ui/format';

/** Danh sách các bàn Tài Xỉu Xúc Xắc 3D đang chạy đồng bộ trên server. */
export function TaiXiuRooms() {
  const go = useApp((s) => s.go);
  const [tables, setTables] = useState<LiveTableSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const r = await apiListLiveTables();
      if (!active) return;
      if (r.ok && r.data) {
        setTables(r.data.filter((t) => t.def.game === 'taixiu'));
        setErr(null);
      } else {
        setErr(r.error ?? 'Không tải được danh sách bàn Tài Xỉu.');
      }
      setLoading(false);
    };
    void load();
    const id = setInterval(() => void load(), 1500);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  return (
    <div className="h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,#1a3b2e_0%,#071510_75%)] scroll-thin">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-amber-300/20 bg-black/45 px-4 py-2.5 backdrop-blur">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => go('lobby')} className="btn-secondary min-h-[40px] rounded-full px-4 text-sm font-bold">
            ← Sảnh
          </button>
          <div>
            <h1 className="text-lg font-extrabold text-amber-300">Tài Xỉu Xúc Xắc 3D — Bàn Live</h1>
            <p className="text-xs text-slate-300">Chu kỳ liên tục 15s đặt cược → 3s lắc bát → 20s kéo mở bát · Mỗi 50 phiên tạo cầu mới</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-5 space-y-4">
        {err && <div className="rounded-xl border border-red-400/40 bg-red-950/60 p-3 text-sm text-red-200">{err}</div>}
        {loading && <div className="text-center text-sm text-slate-300">Đang đồng bộ danh sách bàn Live…</div>}

        <div className="grid gap-4 md:grid-cols-3">
          {tables.map((item) => {
            const { def, clock, playersOnline, recentTaiXiu } = item;
            const phaseLabel =
              clock.phase === 'betting'
                ? `Đặt cược ${clock.phaseRemainingSec}s`
                : clock.phase === 'action'
                  ? `Đang lắc ${clock.phaseRemainingSec}s`
                  : `Mở bát ${clock.phaseRemainingSec}s`;
            const phaseColor =
              clock.phase === 'betting' ? 'bg-emerald-500/25 text-emerald-200' : clock.phase === 'action' ? 'bg-amber-500/25 text-amber-200' : 'bg-sky-500/25 text-sky-200';
            return (
              <div key={def.id} className="flex flex-col rounded-3xl border border-amber-300/30 bg-black/40 p-4 shadow-xl">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-lg font-extrabold text-amber-300">{def.name}</div>
                    <div className="text-xs text-slate-300">{def.subtitle}</div>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${phaseColor}`}>{phaseLabel}</span>
                </div>

                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300">
                  <span>Phiên: <b className="text-white">{clock.roundInShoe}/{clock.roundsPerShoe}</b></span>
                  <span>Cược: <b className="text-amber-200">{formatGold(def.minBet)} – {formatGold(def.maxBet)}</b></span>
                  <span>Đang xem: <b className="text-emerald-300">{playersOnline}</b></span>
                </div>

                {/* Cầu mini gần nhất */}
                <div className="mt-3 rounded-xl border border-white/10 bg-[#f8fafc] p-2">
                  <div className="mb-1 text-[10px] font-bold text-slate-600">Cầu gần nhất (mọi người chung 1 cầu)</div>
                  <div className="flex flex-wrap gap-1">
                    {recentTaiXiu.length === 0 ? (
                      <span className="text-[11px] text-slate-500">Đang mở cầu mới 50 phiên…</span>
                    ) : (
                      recentTaiXiu.map((r) => (
                        <span
                          key={r.roundInShoe}
                          title={`Phiên #${r.roundInShoe}: ${r.dice.join('-')} = ${r.total}`}
                          className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-extrabold text-white ${
                            r.outcome === 'triple' ? 'bg-amber-500 text-amber-950' : r.outcome === 'tai' ? 'bg-red-600' : 'bg-blue-600'
                          }`}
                        >
                          {r.outcome === 'triple' ? 'B' : r.outcome === 'tai' ? 'T' : 'X'}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => go('taixiu-live', def.id)}
                  className="btn-primary mt-4 min-h-[44px] w-full rounded-xl text-sm font-extrabold"
                >
                  Vào bàn ngay
                </button>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/30 p-3.5 text-xs text-slate-300">
          <b className="text-amber-200">Lưu ý xác suất:</b> Mỗi phiên lắc 3 viên xúc xắc độc lập (216 tổ hợp). Xác suất ra Tài (11–17, trừ bão) là 48,61%, Xỉu (4–10, trừ bão) là 48,61%, Bộ ba đồng nhất (Bão) là 2,78%. Chuỗi cầu trước đó không làm thay đổi xác suất phiên sau.
        </div>

        <footer className="pb-4 text-center text-xs text-white/55">{DISCLAIMER}</footer>
      </main>
    </div>
  );
}
