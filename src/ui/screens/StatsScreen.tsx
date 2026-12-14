import { LEVEL_LABELS } from '../../ai/types';
import { useApp } from '../../store/appStore';
import { useStats } from '../../store/statsStore';
import { GAME_NAMES, type GameId } from '../../wallet/wallet.config';
import { summarize } from '../../wallet/walletHistory';
import { useWallet } from '../../wallet/walletStore';
import { DISCLAIMER } from '../components/Dialog';
import { pct, shortGold } from '../format';

/** Thống kê chi tiết Tiến Lên (kèm 20 ván gần nhất để xem lại) và tổng hợp Baccarat. */
export function StatsScreen() {
  const go = useApp((s) => s.go);
  const history = useWallet((w) => w.history);
  const { stats, records } = useStats();

  const winRate = stats.games ? stats.wins / stats.games : 0;
  const avgAccuracy = stats.accuracyGames ? Math.round(stats.accuracySum / stats.accuracyGames) : null;
  const mistakes = Object.entries(stats.mistakeCounts).sort((a, b) => b[1] - a[1]);

  return (
    <div className="h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,#12402d_0%,#071a12_70%)] scroll-thin">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-amber-300/20 bg-black/40 px-3 py-2 backdrop-blur">
        <button type="button" className="btn-secondary min-h-[44px] rounded-full px-4 font-bold" onClick={() => go('lobby')}>
          ← Sảnh
        </button>
        <h1 className="text-xl font-extrabold text-amber-300">Thống kê</h1>
      </header>

      <main className="mx-auto max-w-5xl space-y-4 px-3 py-4">
        {/* Tổng hợp phiên ví theo 3 game */}
        <div className="grid gap-4 md:grid-cols-3">
          {(['tienlen', 'baccarat', 'taixiu'] as GameId[]).map((g) => {
            const s = summarize(history, g);
            return (
              <section key={g} className="rounded-2xl bg-black/30 p-4 ring-1 ring-white/10">
                <h2 className="mb-2 text-lg font-bold text-amber-200">{GAME_NAMES[g]} — theo phiên</h2>
                <dl className="grid grid-cols-2 gap-1.5 text-sm">
                  <dt className="text-slate-300">Số phiên</dt>
                  <dd className="text-right font-semibold">{s.sessions}</dd>
                  <dt className="text-slate-300">Số ván</dt>
                  <dd className="text-right font-semibold">{s.games}</dd>
                  <dt className="text-slate-300">Lãi/lỗ</dt>
                  <dd className={`text-right font-semibold ${s.profit >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>{shortGold(s.profit)}</dd>
                  <dt className="text-slate-300">Phiên tốt nhất</dt>
                  <dd className="text-right font-semibold">{shortGold(s.best)}</dd>
                  <dt className="text-slate-300">Phiên tệ nhất</dt>
                  <dd className="text-right font-semibold">{shortGold(s.worst)}</dd>
                </dl>
              </section>
            );
          })}
        </div>

        {/* Thống kê kỹ năng Tiến Lên */}
        <section className="rounded-2xl bg-black/30 p-4 ring-1 ring-white/10">
          <h2 className="mb-3 text-lg font-bold text-amber-200">Kỹ năng Tiến Lên Miền Nam</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-white/5 p-3">
              <div className="text-xs text-slate-300">Số ván đã chơi</div>
              <div className="text-2xl font-extrabold text-white">{stats.games}</div>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <div className="text-xs text-slate-300">Tỉ lệ về Nhất</div>
              <div className="text-2xl font-extrabold text-emerald-300">{stats.games ? pct(winRate, 1) : '–'}</div>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <div className="text-xs text-slate-300">Chuỗi thắng (kỷ lục)</div>
              <div className="text-2xl font-extrabold text-amber-300">
                {stats.currentStreak} <span className="text-sm text-slate-300">({stats.bestStreak})</span>
              </div>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <div className="text-xs text-slate-300">Độ chính xác TB</div>
              <div className="text-2xl font-extrabold text-sky-300">{avgAccuracy !== null ? `${avgAccuracy}%` : '–'}</div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-300">
            <span>Nhất/Nhì/Ba/Bét: <b>{stats.places.join(' / ')}</b></span>
            <span>· Chặt được: <b>{stats.totalChops}</b></span>
            <span>· Tới trắng: <b>{stats.totalInstantWins}</b></span>
            <span>· Bị cóng: <b>{stats.totalCong}</b></span>
          </div>

          {mistakes.length > 0 && (
            <div className="mt-3 rounded-xl bg-white/5 p-3">
              <div className="mb-1.5 text-xs font-bold text-amber-200">Lỗi hay gặp cần khắc phục</div>
              <div className="flex flex-wrap gap-2">
                {mistakes.slice(0, 5).map(([tag, count]) => (
                  <span key={tag} className="rounded-full bg-red-500/20 px-2.5 py-1 text-xs font-semibold text-red-200">
                    {tag} ({count})
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 20 ván gần nhất để Xem lại */}
        <section className="rounded-2xl bg-black/30 p-4 ring-1 ring-white/10">
          <h2 className="mb-2 text-lg font-bold text-amber-200">20 ván Tiến Lên gần nhất</h2>
          {records.length === 0 ? (
            <p className="text-sm text-slate-400">Chơi xong một ván Tiến Lên để xem lại và phân tích nước đi tại đây.</p>
          ) : (
            <div className="space-y-1.5">
              {records.map((r) => {
                const place = r.result.ranking.indexOf(0);
                const placeLabel = place === 0 ? 'Nhất' : place === r.names.length - 1 ? 'Bét' : ['Nhất', 'Nhì', 'Ba', 'Bét'][place] ?? `#${place + 1}`;
                return (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2 text-sm">
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${place === 0 ? 'bg-emerald-500/25 text-emerald-300' : 'bg-white/10 text-slate-200'}`}>
                        {placeLabel}
                      </span>
                      <span className="font-semibold text-white">{LEVEL_LABELS[r.botLevel]}</span>
                      <span className="text-xs text-slate-400">· {new Date(r.time).toLocaleString('vi-VN')}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {r.accuracy !== null && <span className="text-xs font-bold text-sky-300">{r.accuracy}% chính xác</span>}
                      <button type="button" onClick={() => go('review', r.id)} className="btn-secondary min-h-[34px] rounded-lg px-3 text-xs font-bold">
                        Xem lại
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <footer className="pb-4 text-center text-sm text-white/60">{DISCLAIMER}</footer>
      </main>
    </div>
  );
}
